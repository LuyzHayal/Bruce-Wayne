import { createFileRoute } from "@tanstack/react-router";
import { GatewayError, streamMessage } from "@lovable.dev/ai-gateway";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getPlanByKey, pickBestSubscription, resolvePlanFromSubscription } from "@/lib/bw/plans";
import {
  ALL_ENTERPRISE_MODULES,
  canAccessModule,
  type EnterpriseModule,
} from "@/lib/enterprise/types";
import { getSiteAdminRole, listSiteAdminCompanies } from "@/lib/enterprise/access";

function isOpaqueSupabaseKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

async function verifyBearerUser(
  request: Request,
): Promise<{ userId: string; supabase: SupabaseClient } | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.split(".").length !== 3) return null;

  const supabaseUrl = process.env["SUPABASE_URL"];
  const supabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!supabaseUrl || !supabaseKey) return null;

  const client = createClient(supabaseUrl, supabaseKey, {
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        }
        if (isOpaqueSupabaseKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", supabaseKey);
        return fetch(input, { ...init, headers });
      },
      headers: { Authorization: `Bearer ${token}` },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return { userId: String(data.claims.sub), supabase: client };
}

function getServerPaymentEnv(): "sandbox" | "live" {
  const token = import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"] as string | undefined;
  return token?.startsWith("test_") ? "sandbox" : "live";
}

const ToolBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("image"),
    source: z.object({
      type: z.literal("base64"),
      media_type: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
      data: z.string(),
    }),
  }),
  z.object({
    type: z.literal("tool_use"),
    id: z.string(),
    name: z.string(),
    input: z.record(z.string(), z.unknown()),
  }),
  z.object({
    type: z.literal("tool_result"),
    tool_use_id: z.string(),
    content: z.string(),
    is_error: z.boolean().optional(),
  }),
]);

const RequestSchema = z.object({
  tier: z.enum(["quick", "default", "complex"]).default("default"),
  system: z.string().max(120000),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.union([z.string(), z.array(ToolBlockSchema)]),
      }),
    )
    .min(1)
    .max(50),
  enableTools: z.boolean().default(true),
  enterpriseCompanyId: z.string().uuid().optional(),
});

const BRUCE_TOOLS = [
  {
    name: "abrir_area",
    description: "Abre uma das áreas do app.",
    input_schema: {
      type: "object" as const,
      properties: {
        area: {
          type: "string",
          enum: ["workspace", "bruce", "estudos", "rotina", "financas", "configuracoes"],
        },
      },
      required: ["area"],
    },
  },
  {
    name: "buscar",
    description: "Busca nas páginas de Estudos e na Rotina. Retorna até 8 resultados.",
    input_schema: {
      type: "object" as const,
      properties: { consulta: { type: "string" } },
      required: ["consulta"],
    },
  },
  {
    name: "ler_pagina",
    description: "Lê o conteúdo de uma página de Estudos pelo título.",
    input_schema: {
      type: "object" as const,
      properties: { titulo: { type: "string" } },
      required: ["titulo"],
    },
  },
  {
    name: "criar_pagina",
    description:
      "Cria uma página em Estudos. Se a categoria não existir, ela é criada. Pode ser subpágina informando pagina_mae (título).",
    input_schema: {
      type: "object" as const,
      properties: {
        categoria: { type: "string" },
        titulo: { type: "string" },
        conteudo: { type: "string" },
        pagina_mae: { type: "string" },
      },
      required: ["categoria", "titulo", "conteudo"],
    },
  },
  {
    name: "escrever_em_pasta",
    description:
      "Redige um texto completo em Markdown e salva em uma pasta de Estudos. Cria a pasta se não existir.",
    input_schema: {
      type: "object" as const,
      properties: {
        area: { type: "string", enum: ["estudos"] },
        pasta: { type: "string" },
        titulo: { type: "string" },
        conteudo: { type: "string" },
        modo: { type: "string", enum: ["nova_pagina", "acrescentar"] },
      },
      required: ["area", "pasta", "titulo", "conteudo"],
    },
  },
  {
    name: "anexar_a_pagina",
    description: "Acrescenta texto ao final de uma página existente sem substituir o conteúdo.",
    input_schema: {
      type: "object" as const,
      properties: { titulo: { type: "string" }, conteudo: { type: "string" } },
      required: ["titulo", "conteudo"],
    },
  },
  {
    name: "criar_categoria",
    description: "Cria uma categoria em Estudos.",
    input_schema: {
      type: "object" as const,
      properties: { nome: { type: "string" } },
      required: ["nome"],
    },
  },
  {
    name: "registrar_rotina",
    description: "Cria um hábito, objetivo ou atividade em Minha Rotina. Data AAAA-MM-DD opcional.",
    input_schema: {
      type: "object" as const,
      properties: {
        tipo: { type: "string", enum: ["habito", "objetivo", "atividade"] },
        titulo: { type: "string" },
        data: { type: "string" },
        notas: { type: "string" },
      },
      required: ["tipo", "titulo"],
    },
  },
  {
    name: "criar_bloco_de_notas",
    description: "Cria um bloco de notas em Minha Rotina com título e texto.",
    input_schema: {
      type: "object" as const,
      properties: { titulo: { type: "string" }, conteudo: { type: "string" } },
      required: ["titulo", "conteudo"],
    },
  },
  {
    name: "criar_registro",
    description: "Registra um treino (com duracao_min opcional).",
    input_schema: {
      type: "object" as const,
      properties: {
        area: { type: "string", enum: ["treino"] },
        categoria: { type: "string" },
        titulo: { type: "string" },
        notas: { type: "string" },
        duracao_min: { type: "number" },
        data: { type: "string" },
      },
      required: ["area", "titulo"],
    },
  },
  {
    name: "calcular",
    description:
      "Calcula uma expressão matemática (números, + - * / ^ % e parênteses). Use para conferir contas.",
    input_schema: {
      type: "object" as const,
      properties: { expressao: { type: "string" } },
      required: ["expressao"],
    },
  },
  {
    name: "gerar_arquivo",
    description:
      "Gera um arquivo para download: pdf ou docx (Markdown), xlsx/csv (CSV), md, txt, html, svg ou json.",
    input_schema: {
      type: "object" as const,
      properties: {
        nome: { type: "string" },
        tipo: {
          type: "string",
          enum: ["pdf", "docx", "xlsx", "csv", "md", "txt", "html", "svg", "json"],
        },
        conteudo: { type: "string" },
      },
      required: ["nome", "tipo", "conteudo"],
    },
  },
  {
    name: "criar_alarme",
    description: "Cria um alarme ou lembrete em um horário HH:MM (24h) com um nome.",
    input_schema: {
      type: "object" as const,
      properties: { hora: { type: "string" }, nome: { type: "string" } },
      required: ["hora"],
    },
  },
  {
    name: "lembrar",
    description: "Guarda um fato curto e duradouro sobre a pessoa na memória do Bruce.",
    input_schema: {
      type: "object" as const,
      properties: {
        fato: { type: "string" },
        tipo: { type: "string", enum: ["preferencia", "fato", "contexto"] },
      },
      required: ["fato"],
    },
  },
];

const ENTERPRISE_TOOLS = [
  {
    name: "consultar_enterprise",
    description:
      "Consulta dados empresariais autorizados no BRUCE ENTERPRISE (desempenho comercial, clientes, leads, funil, operações, financeiro, tarefas, projetos e equipe). Respeita rigorosamente as permissões do usuário.",
    input_schema: {
      type: "object" as const,
      properties: {
        modulo: {
          type: "string",
          enum: ["resumo", "comercial", "empresarial", "financeiro", "administrativo"],
        },
        consulta: { type: "string" },
      },
      required: ["modulo"],
    },
  },
  {
    name: "criar_registro_enterprise",
    description:
      "Cria um registro no BRUCE ENTERPRISE (lead, cliente, negociação, proposta, contrato, lançamento financeiro, tarefa, projeto ou chamado) caso o usuário possua permissão no módulo.",
    input_schema: {
      type: "object" as const,
      properties: {
        modulo: {
          type: "string",
          enum: ["comercial", "empresarial", "financeiro", "administrativo"],
        },
        tipo: { type: "string" },
        titulo: { type: "string" },
        empresa_cliente: { type: "string" },
        estagio: { type: "string" },
        valor_reais: { type: "number" },
        departamento: { type: "string" },
        responsavel: { type: "string" },
        status: { type: "string" },
        notas: { type: "string" },
      },
      required: ["modulo", "tipo", "titulo"],
    },
  },
  {
    name: "atualizar_registro_enterprise",
    description:
      "Atualiza estágio, status, valor ou progresso de um registro existente no BRUCE ENTERPRISE pelo ID.",
    input_schema: {
      type: "object" as const,
      properties: {
        modulo: {
          type: "string",
          enum: ["comercial", "financeiro", "administrativo"],
        },
        id: { type: "string" },
        estagio: { type: "string" },
        status: { type: "string" },
        valor_reais: { type: "number" },
        progresso: { type: "number" },
      },
      required: ["modulo", "id"],
    },
  },
];

export const Route = createFileRoute("/api/bruce")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await verifyBearerUser(request);
        if (!auth) {
          return Response.json({ error: "Autenticação necessária." }, { status: 401 });
        }
        const { userId, supabase: userClient } = auth;

        let parsed: z.infer<typeof RequestSchema>;
        try {
          const body = await request.json();
          parsed = RequestSchema.parse(body);
        } catch {
          return Response.json({ error: "Payload inválido." }, { status: 400 });
        }

        // Server-side monthly credit & active subscription check
        try {
          const env = getServerPaymentEnv();
          const [{ data: isOwner }, { data: subRows }, { data: cfgRow }] = await Promise.all([
            userClient.rpc("has_role", { _user_id: userId, _role: "owner" }),
            userClient
              .from("subscriptions")
              .select("status, product_id, price_id, current_period_end, environment, paddle_subscription_id")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .limit(10),
            userClient
              .from("bw_user_config")
              .select("meta")
              .eq("user_id", userId)
              .maybeSingle(),
          ]);
          const sub = pickBestSubscription(subRows, env);
          if (!isOwner) {
            const planKey = resolvePlanFromSubscription(sub);
            const planLimit = getPlanByKey(planKey).monthlyCredits;
            const monthKey = new Date().toISOString().slice(0, 7);
            const rawMeta = (cfgRow?.meta ?? null) as { cred?: { m?: string; u?: number } } | null;
            const usedThisMonth = rawMeta?.cred?.m === monthKey ? Number(rawMeta.cred.u ?? 0) : 0;
            if (usedThisMonth >= planLimit) {
              return Response.json(
                { error: "Seus créditos chegaram ao limite.", code: "CREDITS_EXHAUSTED" },
                { status: 402 },
              );
            }
          }
        } catch (creditErr) {
          console.error("Credit check failed:", creditErr);
        }

        // CRM tools are available only to the site's owner/administrators.
        let enterpriseSystemNote = "";
        let hasEnterpriseAiAccess = false;
        try {
          const siteRole = await getSiteAdminRole(userClient, userId);
          if (siteRole) {
            const companies = await listSiteAdminCompanies(userClient, userId, siteRole);
            const activeMembership = parsed.enterpriseCompanyId
              ? companies.find((company) => company.id === parsed.enterpriseCompanyId) ?? null
              : companies[0] ?? null;

            if (activeMembership) {
              hasEnterpriseAiAccess = true;
              const access = {
                role: activeMembership.role,
                crmAccessEnabled: true,
                isActive: true,
                revokedAt: null,
                permissions: activeMembership.permissions,
              };
              const allowedMods = ALL_ENTERPRISE_MODULES.filter((mod: EnterpriseModule) =>
                canAccessModule(access, mod),
              );
              enterpriseSystemNote =
                `\n\n[BRUCE ENTERPRISE — ACESSO AUTORIZADO NO SERVIDOR]\n` +
                `Empresa ativa: ${activeMembership.name} | Perfil: ${siteRole} | Módulos liberados: ${allowedMods.join(", ") || "nenhum"}.\n` +
                `Quando a pessoa perguntar sobre a empresa, vendas, clientes, financeiro, equipe, projetos, estoque ou pedir relatórios/registros empresariais, use as ferramentas consultar_enterprise, criar_registro_enterprise e atualizar_registro_enterprise.\n` +
                `Nunca invente números empresariais: consulte consultar_enterprise primeiro e responda apenas com dados dos módulos liberados.`;
            }
          }
        } catch (entErr) {
          console.error("Enterprise AI context lookup failed:", entErr);
        }

        const maxTokens = parsed.tier === "complex" ? 8192 : 4096;
        const normalizedMessages = parsed.messages.map((m) => {
          if (typeof m.content === "string") {
            return { role: m.role, content: m.content };
          }
          return {
            role: m.role,
            content: m.content.map((b) => {
              if (b.type === "tool_result") {
                return b.is_error !== undefined
                  ? { type: "tool_result" as const, tool_use_id: b.tool_use_id, content: b.content, is_error: b.is_error }
                  : { type: "tool_result" as const, tool_use_id: b.tool_use_id, content: b.content };
              }
              return b;
            }),
          };
        });
        const activeTools = hasEnterpriseAiAccess ? [...BRUCE_TOOLS, ...ENTERPRISE_TOOLS] : BRUCE_TOOLS;
        const common = {
          max_tokens: maxTokens,
          system: `${parsed.system}${enterpriseSystemNote}`,
          messages: normalizedMessages,
          ...(parsed.enableTools ? { tools: activeTools } : {}),
        };

        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (obj: Record<string, unknown>) => {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
            };
            try {
              const gwStream =
                parsed.tier === "quick"
                  ? await streamMessage(
                      { model: "anthropic/claude-haiku-5-5", ...common },
                      { signal: request.signal },
                    )
                  : parsed.tier === "complex"
                    ? await streamMessage(
                        { model: "anthropic/claude-opus-5-5", ...common },
                        { signal: request.signal },
                      )
                    : await streamMessage(
                        { model: "anthropic/claude-sonnet-5-5", ...common },
                        { signal: request.signal },
                      );

              const activeTools = new Map<
                number,
                { id: string; name: string; inputJson: string }
              >();
              let stopReason = "end_turn";

              for await (const ev of gwStream) {
                if (ev.type === "content_block_start") {
                  const block = ev.content_block;
                  if (block.type === "tool_use") {
                    activeTools.set(ev.index, {
                      id: block.id,
                      name: block.name,
                      inputJson: "",
                    });
                  }
                } else if (ev.type === "content_block_delta") {
                  const delta = ev.delta;
                  if (delta.type === "text_delta") {
                    send({ type: "text", text: delta.text });
                  } else if (delta.type === "input_json_delta") {
                    const tool = activeTools.get(ev.index);
                    if (tool) tool.inputJson += delta.partial_json;
                  }
                } else if (ev.type === "content_block_stop") {
                  const tool = activeTools.get(ev.index);
                  if (tool) {
                    let inputObj: Record<string, unknown> = {};
                    try {
                      inputObj = tool.inputJson
                        ? (JSON.parse(tool.inputJson) as Record<string, unknown>)
                        : {};
                    } catch {
                      inputObj = {};
                    }
                    send({
                      type: "tool_use",
                      id: tool.id,
                      name: tool.name,
                      input: inputObj,
                    });
                    activeTools.delete(ev.index);
                  }
                } else if (ev.type === "message_delta") {
                  if (ev.delta.stop_reason) stopReason = ev.delta.stop_reason;
                }
              }
              send({ type: "done", stop_reason: stopReason });
            } catch (err) {
              if (request.signal.aborted) {
                send({ type: "cancelled" });
              } else if (err instanceof GatewayError) {
                console.error("Bruce AI Gateway error:", err.code, err.httpStatus, err.message);
                const msg =
                  err.httpStatus === 429
                    ? "Muitas chamadas seguidas. Tente de novo em instantes."
                    : err.httpStatus === 402
                      ? "Créditos de IA esgotados no workspace."
                      : "Não foi possível concluir agora. Tente de novo.";
                send({ type: "error", message: msg });
              } else {
                console.error("Bruce AI unexpected error:", err);
                send({ type: "error", message: "Erro interno ao consultar o Bruce." });
              }
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});