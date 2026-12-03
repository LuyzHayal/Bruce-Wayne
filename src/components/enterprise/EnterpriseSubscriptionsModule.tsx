import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Check, ChevronLeft, ChevronRight, CircleAlert, CircleX,
  CreditCard, LoaderCircle, QrCode, RefreshCw, Users, X,
} from "lucide-react";
import { ADMIN_PAGE_SIZE } from "@/lib/admin";
import { useEnterprise } from "@/lib/enterprise/context";
import { BRUCE_PIX_KEY_DISPLAY, formatBrlCurrency } from "@/lib/pix";
import { getAdminDashboard } from "@/utils/admin.functions";
import { reviewPixOrder } from "@/utils/pix.functions";
import { EntPageHeader } from "@/components/enterprise/EnterpriseUi";

const STATUS_LABELS: Record<string, string> = {
  active: "Ativa", trialing: "Em avaliação", past_due: "Pagamento pendente", canceled: "Cancelada", paused: "Pausada",
};
const ROLE_LABELS: Record<string, string> = { owner: "Proprietário", admin: "Administrador", user: "Membro" };
const PIX_LABELS: Record<string, string> = {
  pending: "Aguardando Pix", reported_paid: "Pago (confirmar)", approved: "Confirmado", rejected: "Recusado", canceled: "Cancelado",
};

type AdminDashboardData = Awaited<ReturnType<typeof getAdminDashboard>>;
type SubTab = "subscriptions" | "pix" | "users";

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}

export function EnterpriseSubscriptionsModule() {
  const { notify } = useEnterprise();
  const fetchDashboard = useServerFn(getAdminDashboard);
  const reviewPixFn = useServerFn(reviewPixOrder);
  const [environment, setEnvironment] = useState<"live" | "sandbox">("live");
  const [view, setView] = useState<SubTab>("subscriptions");
  const [page, setPage] = useState(0);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDashboard(await fetchDashboard({ data: { environment, view, page } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar as assinaturas reais.");
    } finally {
      setLoading(false);
    }
  }, [environment, fetchDashboard, page, view]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleReviewPix(orderId: string, decision: "approve" | "reject") {
    setReviewingId(orderId);
    setFeedback(null);
    try {
      await reviewPixFn({ data: { orderId, decision } });
      const msg = decision === "approve" ? "Pix confirmado e créditos liberados para a conta." : "Pedido Pix recusado.";
      setFeedback(msg);
      notify(msg);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível atualizar o pagamento Pix.";
      setFeedback(msg);
      notify(msg);
    } finally {
      setReviewingId(null);
    }
  }

  const total = !dashboard ? 0 : view === "users" ? dashboard.counts.users : view === "subscriptions" ? dashboard.counts.subscriptions : dashboard.counts.pixTotal;
  const empty = !dashboard || (view === "users" ? dashboard.users.length === 0 : view === "subscriptions" ? dashboard.subscriptions.length === 0 : dashboard.pixOrders.length === 0);
  const metrics = dashboard ? [
    { label: "Membros cadastrados", value: dashboard.counts.users, Icon: Users },
    { label: "Assinaturas ativas", value: dashboard.counts.active, Icon: CreditCard },
    { label: "Pix para confirmar", value: dashboard.counts.pixPending, Icon: QrCode },
    { label: "Pagamentos pendentes", value: dashboard.counts.pending, Icon: CircleAlert },
    { label: "Canceladas", value: dashboard.counts.canceled, Icon: CircleX },
  ] : [];

  return (
    <div>
      <EntPageHeader
        eyebrow={`ASSINATURAS REAIS · PIX ${BRUCE_PIX_KEY_DISPLAY}`}
        title="Gestão de Assinaturas e Pagamentos Pix"
        description="Controle assinantes reais, renovações e confirme pagamentos Pix recebidos na sua chave diretamente pelo CRM."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Ambiente de pagamentos" value={environment} onChange={(e) => { setEnvironment(e.target.value === "sandbox" ? "sandbox" : "live"); setPage(0); }} className="bw-input !h-9 !w-auto !py-0 text-[13px]">
              <option value="live">Pagamentos reais</option>
              <option value="sandbox">Teste</option>
            </select>
            <button type="button" className="bw-btn sm" disabled={loading} onClick={() => void load()}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /><span>Atualizar</span>
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Visões de assinatura">
        <button type="button" role="tab" aria-selected={view === "subscriptions"} className={`bw-btn sm ${view === "subscriptions" ? "pri" : ""}`} onClick={() => { setView("subscriptions"); setPage(0); }}>
          <CreditCard className="h-3.5 w-3.5" /><span>Assinaturas reais</span>
        </button>
        <button type="button" role="tab" aria-selected={view === "pix"} className={`bw-btn sm ${view === "pix" ? "pri" : ""}`} onClick={() => { setView("pix"); setPage(0); }}>
          <QrCode className="h-3.5 w-3.5" /><span>Pagamentos Pix{dashboard && dashboard.counts.pixPending > 0 ? ` (${dashboard.counts.pixPending})` : ""}</span>
        </button>
        <button type="button" role="tab" aria-selected={view === "users"} className={`bw-btn sm ${view === "users" ? "pri" : ""}`} onClick={() => { setView("users"); setPage(0); }}>
          <Users className="h-3.5 w-3.5" /><span>Membros</span>
        </button>
      </div>

      {dashboard && dashboard.counts.pixPending > 0 && view !== "pix" && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bw-ink bg-bw-panel px-4 py-3 text-[13.5px]">
          <span>Há {dashboard.counts.pixPending} pagamento(s) Pix aguardando confirmação na chave {BRUCE_PIX_KEY_DISPLAY}.</span>
          <button type="button" className="bw-btn sm pri" onClick={() => { setView("pix"); setPage(0); }}>Conferir Pix agora</button>
        </div>
      )}
      {feedback && <p role="status" className="mt-5 rounded-xl border border-bw-line2 bg-bw-panel px-4 py-3 text-[13.5px] text-bw-ink">{feedback}</p>}
      {error && <p role="alert" className="mt-5 rounded-xl border border-bw-danger bg-bw-panel px-4 py-3 text-[13.5px] text-bw-ink">{error}</p>}

      {dashboard && (
        <div className="mt-6 grid grid-cols-2 gap-3 border-y border-bw-line py-6 lg:grid-cols-5">
          {metrics.map(({ label, value, Icon }) => (
            <div key={label} className="min-w-0 rounded-xl border border-bw-line bg-bw-panel p-4">
              <Icon className="mb-2 h-4 w-4 text-bw-dim" />
              <p className="m-0 font-[family-name:var(--font-heading)] text-[24px] font-semibold tabular-nums">{value.toLocaleString("pt-BR")}</p>
              <p className="mt-1 mb-0 text-[12px] text-bw-muted">{label}</p>
            </div>
          ))}
        </div>
      )}

      {loading && !dashboard ? (
        <div role="status" className="flex items-center gap-2 py-12 text-bw-muted"><LoaderCircle className="h-4 w-4 animate-spin" />Carregando assinaturas reais…</div>
      ) : empty ? (
        <p className="border-b border-bw-line py-10 text-[14px] text-bw-muted">
          {view === "subscriptions" ? "Nenhuma assinatura registrada neste ambiente." : view === "pix" ? `Nenhum pagamento Pix registrado na chave ${BRUCE_PIX_KEY_DISPLAY} neste ambiente.` : "Nenhum membro encontrado."}
        </p>
      ) : (
        <div className="mt-6">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[13.5px]">
              <thead className="border-y border-bw-line text-[12px] text-bw-dim">
                <tr>{(view === "subscriptions" ? ["Assinante", "Plano", "Status", "Próximo pagamento", "Contratação"] : view === "pix" ? ["Pagador", "Plano e valor", "Código", "Status", "Ação"] : ["Membro", "Plano", "Acesso", "Cadastro", "Último acesso"]).map((h) => <th key={h} className="px-3 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {view === "subscriptions" && dashboard.subscriptions.map((sub) => (
                  <tr key={sub.id} className="border-b border-bw-line">
                    <td className="max-w-72 break-words px-3 py-3.5"><div className="font-medium">{sub.name || sub.email}</div>{sub.name && <div className="text-[12px] text-bw-muted">{sub.email}</div>}</td>
                    <td className="px-3 py-3.5">{sub.plan}</td>
                    <td className="px-3 py-3.5 text-bw-muted">{STATUS_LABELS[sub.status] ?? sub.status}</td>
                    <td className="px-3 py-3.5 tabular-nums">{formatDate(sub.nextPayment)}</td>
                    <td className="px-3 py-3.5 tabular-nums text-bw-muted">{formatDate(sub.createdAt)}</td>
                  </tr>
                ))}
                {view === "pix" && dashboard.pixOrders.map((order) => (
                  <tr key={order.id} className="border-b border-bw-line">
                    <td className="max-w-64 break-words px-3 py-3.5"><div className="font-medium">{order.name || order.email}</div>{order.name && <div className="text-[12px] text-bw-muted">{order.email}</div>}{order.payerNote && <div className="mt-0.5 text-[11.5px] text-bw-dim">Obs.: {order.payerNote}</div>}</td>
                    <td className="px-3 py-3.5"><div>{order.plan}</div><div className="tabular-nums text-bw-muted">{formatBrlCurrency(order.amountBrl)}</div></td>
                    <td className="px-3 py-3.5 font-mono text-[12px] text-bw-muted"><div>{order.txid}</div><div className="text-bw-dim">{formatDate(order.createdAt)}</div></td>
                    <td className="px-3 py-3.5 text-bw-muted">{PIX_LABELS[order.status] ?? order.status}</td>
                    <td className="px-3 py-3.5">{order.status === "approved" || order.status === "rejected" ? <span className="text-[12px] text-bw-dim">Finalizado</span> : <div className="flex gap-2"><button type="button" className="bw-btn sm pri" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "approve")}><Check className="h-3.5 w-3.5" />Confirmar</button><button type="button" className="bw-btn sm" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "reject")}><X className="h-3.5 w-3.5" />Recusar</button></div>}</td>
                  </tr>
                ))}
                {view === "users" && dashboard.users.map((u) => (
                  <tr key={u.id} className="border-b border-bw-line">
                    <td className="max-w-72 break-words px-3 py-3.5"><div className="font-medium">{u.name || u.email}</div>{u.name && <div className="text-[12px] text-bw-muted">{u.email}</div>}</td>
                    <td className="px-3 py-3.5">{u.plan}</td>
                    <td className="px-3 py-3.5 text-bw-muted">{u.roles.map((r) => ROLE_LABELS[r] ?? r).join(", ") || "Membro"}</td>
                    <td className="px-3 py-3.5 tabular-nums text-bw-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-3 py-3.5 tabular-nums text-bw-muted">{formatDate(u.lastSignIn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">
            {view === "subscriptions" && dashboard.subscriptions.map((sub) => (
              <article key={sub.id} className="rounded-xl border border-bw-line bg-bw-panel p-4 text-[13px]">
                <div className="break-words font-medium">{sub.name || sub.email}</div>
                {sub.name && <div className="break-words text-[12px] text-bw-muted">{sub.email}</div>}
                <div className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]"><div><span className="text-bw-dim">Plano:</span> {sub.plan}</div><div><span className="text-bw-dim">Status:</span> {STATUS_LABELS[sub.status] ?? sub.status}</div><div><span className="text-bw-dim">Próx.:</span> {formatDate(sub.nextPayment)}</div><div><span className="text-bw-dim">Início:</span> {formatDate(sub.createdAt)}</div></div>
              </article>
            ))}
            {view === "pix" && dashboard.pixOrders.map((order) => (
              <article key={order.id} className="rounded-xl border border-bw-line bg-bw-panel p-4 text-[13px]">
                <div className="break-words font-medium">{order.name || order.email}</div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[12.5px]"><div>{order.plan}</div><div className="tabular-nums font-medium">{formatBrlCurrency(order.amountBrl)}</div><div className="text-bw-muted">{PIX_LABELS[order.status] ?? order.status}</div><div className="break-all font-mono text-[11px] text-bw-dim">{order.txid}</div></div>
                {order.payerNote && <p className="mt-2 mb-0 text-[12px] text-bw-muted">Obs.: {order.payerNote}</p>}
                {order.status !== "approved" && order.status !== "rejected" && <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="bw-btn sm pri" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "approve")}><Check className="h-3.5 w-3.5" />Confirmar e liberar</button><button type="button" className="bw-btn sm" disabled={reviewingId === order.id} onClick={() => void handleReviewPix(order.id, "reject")}><X className="h-3.5 w-3.5" />Recusar</button></div>}
              </article>
            ))}
            {view === "users" && dashboard.users.map((u) => (
              <article key={u.id} className="rounded-xl border border-bw-line bg-bw-panel p-4 text-[13px]">
                <div className="break-words font-medium">{u.name || u.email}</div>
                {u.name && <div className="break-words text-[12px] text-bw-muted">{u.email}</div>}
                <div className="mt-2 grid grid-cols-2 gap-2 text-[12.5px]"><div><span className="text-bw-dim">Plano:</span> {u.plan}</div><div><span className="text-bw-dim">Acesso:</span> {u.roles.map((r) => ROLE_LABELS[r] ?? r).join(", ") || "Membro"}</div></div>
              </article>
            ))}
          </div>
          <footer className="mt-5 flex items-center justify-between border-t border-bw-line pt-4 text-[12px] text-bw-dim">
            <span>Página {page + 1} de {Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))}</span>
            <div className="flex gap-2">
              <button type="button" className="bw-btn sm" aria-label="Página anterior" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" className="bw-btn sm" aria-label="Próxima página" disabled={(page + 1) * ADMIN_PAGE_SIZE >= total} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></button>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}