import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ExternalLink, RefreshCw } from "lucide-react";
import { useEnterprise } from "@/lib/enterprise/context";
import { getEnterpriseDashboard } from "@/lib/enterprise/enterprise.functions";
import { getAdminDashboard } from "@/utils/admin.functions";
import { formatCurrencyCents } from "@/lib/enterprise/types";
import { EntKpiGrid, EntPageHeader } from "@/components/enterprise/EnterpriseUi";
import { EnterpriseChatPanel } from "@/components/enterprise/EnterpriseChatPanel";

export const Route = createFileRoute("/enterprise/")({
  head: () => ({
    meta: [
      { title: "BRUCE ENTERPRISE — Visão Executiva" },
      { name: "description", content: "Painel executivo privado do ecossistema BRUCE ENTERPRISE." },
      { property: "og:title", content: "BRUCE ENTERPRISE — Visão Executiva" },
      { property: "og:description", content: "Gestão comercial, empresarial, financeira, administrativa e inteligência empresarial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EnterpriseHomePage,
});

type SiteDashboard = Awaited<ReturnType<typeof getAdminDashboard>>;

function dateLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}

function EnterpriseHomePage() {
  const { company, session, can } = useEnterprise();
  const [dash, setDash] = useState<Awaited<ReturnType<typeof getEnterpriseDashboard>> | null>(null);
  const [site, setSite] = useState<SiteDashboard | null>(null);
  const [siteError, setSiteError] = useState(false);
  const dashFn = useServerFn(getEnterpriseDashboard);
  const siteFn = useServerFn(getAdminDashboard);

  const load = useCallback(async () => {
    if (!company) return;
    const [companyResult, siteResult] = await Promise.allSettled([
      dashFn({ data: { companyId: company.id } }),
      siteFn({ data: { environment: "live", view: "subscriptions", page: 0 } }),
    ]);
    setDash(companyResult.status === "fulfilled" ? companyResult.value : null);
    setSite(siteResult.status === "fulfilled" ? siteResult.value : null);
    setSiteError(siteResult.status === "rejected");
  }, [company, dashFn, siteFn]);

  useEffect(() => {
    void load();
  }, [load]);

  const kpis: Array<{ label: string; value: string; hint?: string }> = [];
  if (dash?.commercial) {
    kpis.push({
      label: "Pipeline Comercial",
      value: formatCurrencyCents(dash.commercial.pipelineCents),
      hint: `${dash.commercial.openDeals} negociações · ${dash.commercial.conversionRate}% conv.`,
    });
  }
  if (dash?.finance) {
    kpis.push({
      label: "Fluxo de Caixa Líquido",
      value: formatCurrencyCents(dash.finance.netCashflowCents),
      hint: `Faturado: ${formatCurrencyCents(dash.finance.billedCents)}`,
    });
  }
  if (dash?.operations) {
    kpis.push({
      label: "Operações & Estoque",
      value: `${dash.operations.openTickets} chamados`,
      hint: `${dash.operations.lowStockItems} itens em estoque crítico`,
    });
  }
  if (dash?.admin) {
    kpis.push({
      label: "Produtividade",
      value: `${dash.admin.productivityPct}%`,
      hint: `${dash.admin.openTasks} tarefas abertas · ${dash.admin.activeProjects} projetos`,
    });
  }

  const cards: Array<{ to: "/enterprise/assinaturas" | "/enterprise/comercial" | "/enterprise/empresarial" | "/enterprise/financeiro" | "/enterprise/administrativo" | "/enterprise/inteligencia"; title: string; desc: string; ok: boolean }> = [
    { to: "/enterprise/assinaturas", title: "Assinaturas Reais e Pix", desc: "Gerencie assinantes reais, renovações e confirme pagamentos Pix na chave (21) 97928-8752.", ok: true },
    { to: "/enterprise/comercial", title: "Gestão Comercial", desc: "Clientes, leads, funil de vendas, propostas, contratos e metas.", ok: can("comercial") },
    { to: "/enterprise/empresarial", title: "Gestão Empresarial", desc: "Marketing, atendimento, pós-venda, produtos, estoque, fornecedores e compras.", ok: can("empresarial") },
    { to: "/enterprise/financeiro", title: "Gestão Financeira", desc: "Faturamento, receitas, despesas, fluxo de caixa, cobranças e relatórios.", ok: can("financeiro") },
    { to: "/enterprise/administrativo", title: "Gestão Administrativa", desc: "Equipes, departamentos, cargos e permissões, projetos, tarefas e auditoria.", ok: can("administrativo") || can("auditoria") },
    { to: "/enterprise/inteligencia", title: "Inteligência Empresarial", desc: "Relatórios automáticos, análises e previsões pelo BRUCE AI Core.", ok: can("inteligencia") },
  ];
  const displayName = (session?.userEmail.split("@")[0] ?? "Administrador")
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div>
      <EntPageHeader
        eyebrow="BRUCE ENTERPRISE · VISÃO EXECUTIVA"
        title={company?.name ?? "BRUCE Enterprise"}
        description="Ambiente administrativo separado do BRUCE APP, conectado à mesma infraestrutura e inteligência artificial."
        action={
          <button type="button" className="bw-btn sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Atualizar dados</span>
          </button>
        }
      />

      <EnterpriseChatPanel displayName={displayName} onDataUpdated={() => void load()} />

      <section aria-labelledby="site-real-data" className="mb-8 rounded-2xl border border-bw-line2 bg-bw-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-bw-line pb-4">
          <div>
            <p className="m-0 font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.18em] text-bw-dim uppercase">Dados reais do site</p>
            <h2 id="site-real-data" className="mt-1.5 mb-0 font-[family-name:var(--font-heading)] text-[18px] font-semibold">brucewayne-com-br.lovable.app</h2>
            <p className="mt-1 mb-0 text-[12.5px] text-bw-muted">Contas, assinaturas e pagamentos do ambiente Real. Nenhum dado de demonstração.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/enterprise/assinaturas" className="bw-btn sm pri">
              <span>Gerenciar assinaturas</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link to="/admin" className="bw-btn sm">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Administração</span>
            </Link>
          </div>
        </div>

        {siteError ? (
          <div className="py-5" role="alert">
            <p className="m-0 text-[13px] text-bw-muted">Não foi possível carregar os dados reais agora.</p>
            <button type="button" className="bw-btn sm mt-3" onClick={() => void load()}>Tentar novamente</button>
          </div>
        ) : !site ? (
          <p className="py-5 text-[13px] text-bw-dim" role="status">Carregando dados reais do site…</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 py-5 lg:grid-cols-4">
              {[
                { label: "Usuários cadastrados", value: site.counts.users },
                { label: "Assinaturas ativas", value: site.counts.active },
                { label: "Pix aguardando confirmação", value: site.counts.pixPending },
                { label: "Pagamentos pendentes", value: site.counts.pending },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-bw-line bg-bw-bg p-3.5">
                  <div className="font-[family-name:var(--font-heading)] text-[24px] font-semibold tabular-nums">{item.value.toLocaleString("pt-BR")}</div>
                  <div className="mt-1 text-[11.5px] leading-snug text-bw-muted">{item.label}</div>
                </div>
              ))}
            </div>
            <div className="border-t border-bw-line pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 text-[13.5px] font-medium">Assinaturas recentes · ambiente Real</h3>
                <span className="text-[11.5px] text-bw-dim">Atualizado às {new Date(site.updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              {site.subscriptions.length === 0 ? (
                <p className="m-0 text-[13px] text-bw-muted">Nenhuma assinatura registrada no ambiente Real.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {site.subscriptions.map((subscription) => (
                    <div key={subscription.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-bw-line bg-bw-bg px-3 py-2.5 text-[12.5px]">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-bw-ink">{subscription.name || subscription.email}</div>
                        {subscription.name && <div className="truncate text-[11.5px] text-bw-muted">{subscription.email}</div>}
                      </div>
                      <div className="text-right text-[11.5px] text-bw-muted">
                        <div>{subscription.plan} · {subscription.status}</div>
                        <div>Próximo pagamento: {dateLabel(subscription.nextPayment)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {kpis.length > 0 && <EntKpiGrid items={kpis} />}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards
          .filter((c) => c.ok)
          .map((c) => (
            <Link
              key={c.to}
              to={c.to}
              className="group flex flex-col justify-between rounded-xl border border-bw-line bg-bw-panel p-5 transition hover:border-bw-ink"
            >
              <div>
                <h2 className="m-0 font-[family-name:var(--font-heading)] text-[15px] font-semibold text-bw-ink">
                  {c.title}
                </h2>
                <p className="mt-1.5 mb-0 text-[13px] leading-relaxed text-bw-muted">{c.desc}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-bw-ink">
                <span>Acessar módulo</span>
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
      </div>

      {dash && dash.recentAudit.length > 0 && (
        <section className="mt-8 rounded-xl border border-bw-line bg-bw-panel p-5">
          <h2 className="m-0 font-[family-name:var(--font-heading)] text-[14px] font-semibold">
            Últimas atividades auditadas
          </h2>
          <div className="mt-3 flex flex-col gap-2 text-[12.5px]">
            {dash.recentAudit.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-bw-line pb-2 last:border-b-0">
                <span className="text-bw-ink">
                  <strong>{ev.action}</strong> · {ev.module} ({ev.actor_email || "sistema"})
                </span>
                <span className="font-[family-name:var(--font-mono)] text-bw-dim">
                  {new Date(ev.created_at).toLocaleString("pt-BR")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
