import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Send, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { renderMarkdown } from "@/lib/bw/markdown";
import { useEnterprise } from "@/lib/enterprise/context";
import { executeEnterpriseAiTool, getEnterpriseDashboard } from "@/lib/enterprise/enterprise.functions";
import { formatCurrencyCents } from "@/lib/enterprise/types";
import { ENT_INPUT_CLS, EntAccessDenied, EntKpiGrid, EntPageHeader } from "./EnterpriseUi";

const PRESET_REPORTS = [
  {
    label: "Relatório executivo automático",
    prompt:
      "Consulte todos os módulos autorizados da empresa e gere um relatório executivo objetivo com os principais indicadores, pontos de atenção e ações prioritárias.",
  },
  {
    label: "Análise de desempenho comercial",
    prompt:
      "Consulte o módulo comercial da empresa e faça uma análise completa do funil de vendas, conversão, gargalos e oportunidades de fechamento.",
  },
  {
    label: "Previsão financeira e fluxo de caixa",
    prompt:
      "Consulte os dados financeiros e comerciais da empresa e apresente uma previsão de fluxo de caixa, riscos de inadimplência e recomendações de margem.",
  },
  {
    label: "Recomendações estratégicas",
    prompt:
      "Com base nos dados reais autorizados da empresa (comercial, operações, financeiro e administrativo), identifique 5 oportunidades estratégicas e um plano de ação imediato.",
  },
];

export function IntelligenceModule() {
  const { company, can, notify } = useEnterprise();
  const [dash, setDash] = useState<Awaited<ReturnType<typeof getEnterpriseDashboard>> | null>(null);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [actions, setActions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const dashFn = useServerFn(getEnterpriseDashboard);
  const toolFn = useServerFn(executeEnterpriseAiTool);

  const loadDash = useCallback(async () => {
    if (!company || !can("inteligencia")) return;
    try {
      setDash(await dashFn({ data: { companyId: company.id } }));
    } catch {
      setDash(null);
    }
  }, [company, can, dashFn]);

  useEffect(() => {
    void loadDash();
  }, [loadDash]);

  if (!can("inteligencia")) return <EntAccessDenied moduleName="Inteligência Empresarial" />;

  async function runAnalysis(question: string) {
    if (!company || !question.trim() || busy) return;
    setBusy(true);
    setAnswer("");
    setActions([]);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error("Sessão expirada. Entre novamente.");

      const apiMessages: Array<{ role: "user" | "assistant"; content: string | Array<Record<string, unknown>> }> = [
        { role: "user", content: question.trim() },
      ];
      const system =
        "Você é o BRUCE AI Core operando no módulo de Inteligência Empresarial do BRUCE ENTERPRISE. " +
        "Responda em português brasileiro, de forma executiva, estruturada em Markdown claro, sem inventar dados. " +
        "Sempre consulte os dados reais via consultar_enterprise antes de concluir.";

      let acc = "";
      for (let round = 0; round < 5; round++) {
        const resp = await fetch("/api/bruce", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tier: "default",
            system,
            messages: apiMessages,
            enableTools: true,
            enterpriseCompanyId: company.id,
          }),
        });
        if (resp.status === 402) throw new Error("Créditos mensais de IA esgotados.");
        if (!resp.ok || !resp.body) throw new Error("Falha ao consultar o BRUCE AI Core.");

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let roundText = "";
        const toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const chunks = buf.split("\n\n");
          buf = chunks.pop() ?? "";
          for (const chunk of chunks) {
            const line = chunk.trim();
            if (!line.startsWith("data:")) continue;
            const ev = JSON.parse(line.slice(5).trim()) as Record<string, unknown>;
            if (ev["type"] === "text" && typeof ev["text"] === "string") {
              roundText += ev["text"];
              acc += ev["text"];
              setAnswer(acc);
            } else if (ev["type"] === "tool_use") {
              toolCalls.push({
                id: String(ev["id"]),
                name: String(ev["name"]),
                input: (ev["input"] as Record<string, unknown>) ?? {},
              });
            } else if (ev["type"] === "error") {
              throw new Error(String(ev["message"] || "Erro na análise."));
            }
          }
        }

        if (!toolCalls.length) break;
        const blocks: Array<Record<string, unknown>> = [];
        if (roundText) blocks.push({ type: "text", text: roundText });
        for (const tc of toolCalls) blocks.push({ type: "tool_use", id: tc.id, name: tc.name, input: tc.input });
        apiMessages.push({ role: "assistant", content: blocks });

        const results: Array<Record<string, unknown>> = [];
        for (const tc of toolCalls) {
          if (
            tc.name === "consultar_enterprise" ||
            tc.name === "criar_registro_enterprise" ||
            tc.name === "atualizar_registro_enterprise"
          ) {
            const res = await toolFn({ data: { tool: tc.name, input: tc.input, companyId: company.id } });
            setActions((prev) => [...prev, `${tc.name} (${String(tc.input["modulo"] ?? "resumo")})`]);
            results.push({ type: "tool_result", tool_use_id: tc.id, content: res.output });
          } else {
            results.push({ type: "tool_result", tool_use_id: tc.id, content: "Ferramenta indisponível nesta visão.", is_error: true });
          }
        }
        apiMessages.push({ role: "user", content: results });
      }
      await loadDash();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao gerar análise.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    void runAnalysis(prompt);
  }

  return (
    <div className="min-w-0">
      <EntPageHeader
        eyebrow="INTELIGÊNCIA EMPRESARIAL · BRUCE AI CORE"
        title="Relatórios Automáticos, Previsões e Estratégia"
        description="Conectado diretamente ao núcleo unificado BRUCE AI, respeitando as permissões da sua conta."
        action={
          <Link to="/enterprise/assinaturas" className="bw-btn sm w-full sm:w-auto">
            <CreditCard className="h-3.5 w-3.5" />
            <span>Assinaturas e Pix</span>
          </Link>
        }
      />

      <EntKpiGrid
        items={[
          { label: "Previsão ponderada", value: formatCurrencyCents(dash?.commercial?.weightedForecastCents ?? 0), hint: `Conversão: ${dash?.commercial?.conversionRate ?? 0}%` },
          { label: "Fluxo de caixa líquido", value: formatCurrencyCents(dash?.finance?.netCashflowCents ?? 0), hint: `Faturado: ${formatCurrencyCents(dash?.finance?.billedCents ?? 0)}` },
          { label: "Alertas operacionais", value: String((dash?.operations?.lowStockItems ?? 0) + (dash?.operations?.openTickets ?? 0)), hint: "Estoque crítico + chamados" },
          { label: "Produtividade", value: `${dash?.admin?.productivityPct ?? 0}%`, hint: `${dash?.admin?.activeProjects ?? 0} projetos ativos` },
        ]}
      />

      <div className="mb-5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        {PRESET_REPORTS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="bw-btn sm w-full justify-start text-left whitespace-normal sm:w-auto sm:justify-center"
            disabled={busy}
            onClick={() => void runAnalysis(p.prompt)}
          >
            <Sparkles className="h-3.5 w-3.5 flex-none" />
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mb-6 flex flex-col gap-2 sm:flex-row">
        <input
          className={`${ENT_INPUT_CLS} min-w-0`}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Pergunte ao BRUCE sobre desempenho comercial, fluxo de caixa, riscos ou previsões…"
          disabled={busy}
        />
        <button type="submit" className="bw-btn pri sm w-full shrink-0 sm:w-auto" disabled={busy || !prompt.trim()}>
          <Send className="h-3.5 w-3.5" />
          <span>{busy ? "Analisando…" : "Consultar BRUCE"}</span>
        </button>
      </form>

      {(actions.length > 0 || answer || busy) && (
        <section className="min-w-0 overflow-x-auto rounded-2xl border border-bw-line2 bg-bw-panel p-4 sm:p-6">
          {actions.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-1.5 border-b border-bw-line pb-3">
              {actions.map((act, idx) => (
                <span key={`${act}-${idx}`} className="rounded-full border border-bw-line2 bg-bw-bg px-2.5 py-0.5 text-[11px] text-bw-muted">
                  {act}
                </span>
              ))}
            </div>
          )}
          {answer ? (
            <div
              className="bw-md break-words"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(answer, [], { staticTasks: true }) }}
            />
          ) : (
            <p className="m-0 text-[13.5px] text-bw-dim">Consultando dados autorizados da empresa…</p>
          )}
        </section>
      )}
    </div>
  );
}