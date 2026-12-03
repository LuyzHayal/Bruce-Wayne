import { Suspense, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, CreditCard, LoaderCircle, QrCode, RefreshCw, ShieldCheck, Users, CircleAlert, CircleX, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAdminDashboard } from "@/utils/admin.functions";
import { reviewPixOrder } from "@/utils/pix.functions";
import { ADMIN_PAGE_SIZE } from "@/lib/admin";
import { formatBrlCurrency } from "@/lib/pix";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [
    { title: "Administração — BRUCE" },
    { name: "description", content: "Painel privado de administração de usuários e assinaturas do BRUCE." },
    { property: "og:title", content: "Administração — BRUCE" },
    { property: "og:description", content: "Visão administrativa privada de contas, planos e renovações do BRUCE." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: AdminPage,
});

const statusLabels: Record<string, string> = { active: "Ativa", trialing: "Em avaliação", past_due: "Pagamento pendente", canceled: "Cancelada", paused: "Pausada" };
const roleLabels: Record<string, string> = { owner: "Proprietário", admin: "Administrador", user: "Usuário" };
const pixStatusLabels: Record<string, string> = { pending: "Aguardando Pix", reported_paid: "Pago (confirmar)", approved: "Confirmado", rejected: "Recusado", canceled: "Cancelado" };
function dateLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}
function Loading() {
  return <div role="status" className="flex items-center gap-3 py-20 text-bw-muted"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />Carregando painel…</div>;
}
function AdminPage() {
  const { userId } = Route.useRouteContext();
  const [environment, setEnvironment] = useState<"live" | "sandbox">("live");
  const [view, setView] = useState<"users" | "subscriptions" | "pix">("users");
  const [page, setPage] = useState(0);
  return <main className="min-h-dvh bg-bw-bg px-5 py-8 text-bw-ink sm:px-8">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-5 border-b border-bw-line pb-6">
        <div><div className="flex items-center gap-2 font-mono text-xs text-bw-dim"><ShieldCheck className="size-4" />BRUCE / ADMINISTRAÇÃO</div><h1 className="mt-3 font-heading text-3xl font-semibold">Painel de administrador</h1></div>
        <Button asChild variant="outline"><Link to="/"><ArrowLeft />Workspace</Link></Button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-4 py-6">
        <nav aria-label="Áreas administrativas" className="flex flex-wrap gap-2">
          <Button variant={view === "users" ? "default" : "ghost"} aria-pressed={view === "users"} onClick={() => { setView("users"); setPage(0); }}><Users />Usuários</Button>
          <Button variant={view === "subscriptions" ? "default" : "ghost"} aria-pressed={view === "subscriptions"} onClick={() => { setView("subscriptions"); setPage(0); }}><CreditCard />Assinaturas</Button>
          <Button variant={view === "pix" ? "default" : "ghost"} aria-pressed={view === "pix"} onClick={() => { setView("pix"); setPage(0); }}><QrCode />Pagamentos Pix</Button>
        </nav>
        <label className="flex items-center gap-3 text-sm text-bw-muted">Pagamentos<select aria-label="Ambiente de pagamentos" className="rounded-md border border-bw-line bg-bw-panel px-3 py-2 text-bw-ink" value={environment} onChange={(event) => { setEnvironment(event.target.value === "sandbox" ? "sandbox" : "live"); setPage(0); }}><option value="live">Reais</option><option value="sandbox">Teste</option></select></label>
      </div>
      <Suspense fallback={<Loading />}><AdminContent key={`${userId}:${view}:${environment}:${page}`} userId={userId} environment={environment} view={view} page={page} setPage={setPage} /></Suspense>
    </div>
  </main>;
}

function AdminContent({ userId, environment, view, page, setPage }: { userId: string; environment: "live" | "sandbox"; view: "users" | "subscriptions" | "pix"; page: number; setPage: (page: number) => void }) {
  const fetchDashboard = useServerFn(getAdminDashboard);
  const reviewPixFn = useServerFn(reviewPixOrder);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const { data: result, refetch, isFetching } = useSuspenseQuery({
    queryKey: ["admin-dashboard", userId, environment, view, page],
    queryFn: async () => {
      try { return { dashboard: await fetchDashboard({ data: { environment, view, page } }), error: null }; }
      catch (error) { return { dashboard: null, error: error instanceof Error ? error.message : "Não foi possível abrir o painel." }; }
    },
    staleTime: 0,
    refetchInterval: 30000,
  });
  if (!result.dashboard) return <section className="border-t border-bw-line py-12"><ShieldCheck className="mb-4 size-8 text-bw-dim" /><p role="alert" className="text-bw-muted">{result.error}</p><Button variant="outline" className="mt-5" disabled={isFetching} onClick={() => void refetch()}><RefreshCw />Tentar novamente</Button></section>;
  const dashboard = result.dashboard;
  const total = view === "users" ? dashboard.counts.users : view === "subscriptions" ? dashboard.counts.subscriptions : dashboard.counts.pixTotal;
  const empty = view === "users" ? dashboard.users.length === 0 : view === "subscriptions" ? dashboard.subscriptions.length === 0 : dashboard.pixOrders.length === 0;
  const metrics = [
    { label: "Usuários cadastrados", value: dashboard.counts.users, Icon: Users },
    { label: "Assinaturas ativas", value: dashboard.counts.active, Icon: CreditCard },
    { label: "Pix aguardando confirmação", value: dashboard.counts.pixPending, Icon: QrCode },
    { label: "Pagamentos pendentes", value: dashboard.counts.pending, Icon: CircleAlert },
    { label: "Assinaturas canceladas", value: dashboard.counts.canceled, Icon: CircleX },
  ];
  async function handleReviewPix(orderId: string, decision: "approve" | "reject") {
    setReviewingId(orderId);
    setActionFeedback(null);
    try {
      await reviewPixFn({ data: { orderId, decision } });
      setActionFeedback(decision === "approve" ? "Pix confirmado e créditos liberados para a conta." : "Pedido Pix marcado como recusado.");
      await refetch();
    } catch (error) {
      setActionFeedback(error instanceof Error ? error.message : "Não foi possível atualizar o pedido Pix.");
    } finally {
      setReviewingId(null);
    }
  }
  return <>
    <section aria-label="Resumo administrativo" className="mb-10 grid grid-cols-2 gap-5 border-y border-bw-line py-7 lg:grid-cols-5">
      {metrics.map(({ label, value, Icon }) => <div key={label}><Icon className="mb-3 size-5 text-bw-dim" /><p className="font-heading text-3xl font-semibold tabular-nums">{value.toLocaleString("pt-BR")}</p><p className="mt-2 text-xs text-bw-muted sm:text-sm">{label}</p></div>)}
    </section>
    {actionFeedback && <p role="status" className="mb-6 rounded-xl border border-bw-line2 bg-bw-panel px-4 py-3 text-sm text-bw-ink">{actionFeedback}</p>}
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="font-heading text-xl font-semibold">{view === "users" ? "Usuários e acesso" : view === "subscriptions" ? "Assinaturas e renovações" : "Pagamentos Pix · Chave (21) 97928-8752"}</h2><p className="mt-2 text-xs text-bw-dim">{environment === "live" ? "Pagamentos reais" : "Pagamentos de teste"} · Atualizado às {new Date(dashboard.updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p></div>
        <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className={isFetching ? "animate-spin motion-reduce:animate-none" : ""} />Atualizar</Button>
      </div>
      {empty ? <p className="border-y border-bw-line py-12 text-bw-muted">{view === "users" ? "Nenhum usuário encontrado." : view === "subscriptions" ? "Nenhuma assinatura registrada neste ambiente." : "Nenhum pagamento Pix registrado neste ambiente."}</p> : <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm">
          <thead className="border-y border-bw-line text-xs text-bw-dim"><tr>{(view === "users" ? ["Usuário", "Plano", "Acesso", "Cadastro", "Último acesso"] : view === "subscriptions" ? ["Assinante", "Plano", "Status", "Próximo pagamento", "Contratação"] : ["Pagador", "Plano e valor", "Identificador", "Status", "Ação"]).map((label) => <th key={label} className="px-3 py-4 font-medium">{label}</th>)}</tr></thead>
          <tbody>{view === "users" ? dashboard.users.map((user) => <tr key={user.id} className="border-b border-bw-line"><td className="max-w-72 break-words px-3 py-5"><p className="font-medium">{user.name || user.email}</p>{user.name && <p className="text-bw-muted">{user.email}</p>}{!user.confirmed && <p className="mt-1 text-xs text-bw-dim">E-mail não confirmado</p>}</td><td className="px-3 py-5">{user.plan}</td><td className="px-3 py-5 text-bw-muted">{user.roles.map((role) => roleLabels[role] ?? role).join(", ") || "Usuário"}</td><td className="px-3 py-5 tabular-nums text-bw-muted">{dateLabel(user.createdAt)}</td><td className="px-3 py-5 tabular-nums text-bw-muted">{dateLabel(user.lastSignIn)}</td></tr>) : view === "subscriptions" ? dashboard.subscriptions.map((sub) => <tr key={sub.id} className="border-b border-bw-line"><td className="max-w-72 break-words px-3 py-5"><p className="font-medium">{sub.name || sub.email}</p>{sub.name && <p className="text-bw-muted">{sub.email}</p>}</td><td className="px-3 py-5">{sub.plan}</td><td className="px-3 py-5 text-bw-muted">{statusLabels[sub.status] ?? sub.status}{sub.cancelAtPeriodEnd && <p className="mt-1 text-xs">Renovação cancelada</p>}</td><td className="px-3 py-5 tabular-nums">{dateLabel(sub.nextPayment)}</td><td className="px-3 py-5 tabular-nums text-bw-muted">{dateLabel(sub.createdAt)}</td></tr>) : dashboard.pixOrders.map((order) => <tr key={order.id} className="border-b border-bw-line"><td className="max-w-64 break-words px-3 py-5"><p className="font-medium">{order.name || order.email}</p>{order.name && <p className="text-bw-muted">{order.email}</p>}{order.payerNote && <p className="mt-1 text-xs text-bw-dim">Obs.: {order.payerNote}</p>}</td><td className="px-3 py-5"><p>{order.plan}</p><p className="tabular-nums text-bw-muted">{formatBrlCurrency(order.amountBrl)}</p></td><td className="px-3 py-5 font-mono text-xs text-bw-muted"><p>{order.txid}</p><p className="mt-1 text-bw-dim">{dateLabel(order.createdAt)}</p></td><td className="px-3 py-5 text-bw-muted">{pixStatusLabels[order.status] ?? order.status}</td><td className="px-3 py-5">{order.status === "approved" || order.status === "rejected" ? <span className="text-xs text-bw-dim">Finalizado</span> : <div className="flex gap-2"><Button size="sm" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "approve")}><Check />Confirmar</Button><Button size="sm" variant="outline" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "reject")}><X />Recusar</Button></div>}</td></tr>)}</tbody>
        </table></div>
        <div className="md:hidden">{view === "users" ? dashboard.users.map((user) => <article key={user.id} className="border-t border-bw-line py-5"><h3 className="break-words font-medium">{user.name || user.email}</h3>{user.name && <p className="mt-1 break-words text-sm text-bw-muted">{user.email}</p>}<dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-bw-dim">Plano</dt><dd>{user.plan}</dd></div><div><dt className="text-bw-dim">Acesso</dt><dd>{user.roles.map((role) => roleLabels[role] ?? role).join(", ") || "Usuário"}</dd></div><div><dt className="text-bw-dim">Cadastro</dt><dd>{dateLabel(user.createdAt)}</dd></div><div><dt className="text-bw-dim">Último acesso</dt><dd>{dateLabel(user.lastSignIn)}</dd></div></dl>{!user.confirmed && <p className="mt-3 text-xs text-bw-dim">E-mail não confirmado</p>}</article>) : view === "subscriptions" ? dashboard.subscriptions.map((sub) => <article key={sub.id} className="border-t border-bw-line py-5"><h3 className="break-words font-medium">{sub.name || sub.email}</h3>{sub.name && <p className="mt-1 break-words text-sm text-bw-muted">{sub.email}</p>}<dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-bw-dim">Plano</dt><dd>{sub.plan}</dd></div><div><dt className="text-bw-dim">Status</dt><dd>{statusLabels[sub.status] ?? sub.status}</dd></div><div><dt className="text-bw-dim">Próximo pagamento</dt><dd>{dateLabel(sub.nextPayment)}</dd></div><div><dt className="text-bw-dim">Contratação</dt><dd>{dateLabel(sub.createdAt)}</dd></div></dl>{sub.cancelAtPeriodEnd && <p className="mt-3 text-xs text-bw-muted">Renovação cancelada</p>}</article>) : dashboard.pixOrders.map((order) => <article key={order.id} className="border-t border-bw-line py-5"><h3 className="break-words font-medium">{order.name || order.email}</h3>{order.name && <p className="mt-1 break-words text-sm text-bw-muted">{order.email}</p>}<dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-bw-dim">Plano</dt><dd>{order.plan}</dd></div><div><dt className="text-bw-dim">Valor</dt><dd className="tabular-nums">{formatBrlCurrency(order.amountBrl)}</dd></div><div><dt className="text-bw-dim">Status</dt><dd>{pixStatusLabels[order.status] ?? order.status}</dd></div><div><dt className="text-bw-dim">Código</dt><dd className="break-all font-mono text-xs">{order.txid}</dd></div></dl>{order.payerNote && <p className="mt-3 text-xs text-bw-muted">Obs.: {order.payerNote}</p>}{order.status !== "approved" && order.status !== "rejected" && <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "approve")}><Check />Confirmar e liberar</Button><Button size="sm" variant="outline" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "reject")}><X />Recusar</Button></div>}</article>)}</div>
      </>}
      <footer className="mt-6 flex items-center justify-between gap-3 border-t border-bw-line pt-5"><p className="text-xs text-bw-dim">Página {page + 1} de {Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))}</p><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Página anterior" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Próxima página" disabled={(page + 1) * ADMIN_PAGE_SIZE >= total} onClick={() => setPage(page + 1)}><ChevronRight /></Button></div></footer>
    </section>
    <nav aria-label="Atalhos administrativos" className="mt-10 flex flex-wrap gap-3 border-t border-bw-line pt-6"><Button asChild variant="outline"><Link to="/proprietario"><ShieldCheck />Área do Proprietário</Link></Button><Button asChild variant="outline"><Link to="/enterprise"><ShieldCheck />Abrir CRM</Link></Button><Button asChild variant="outline"><Link to="/assinaturas"><ExternalLink />Painel de vendas</Link></Button></nav>
  </>;
}