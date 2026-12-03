import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";
import logoMono from "@/assets/logo-mono.png";
import {
  BRUCE_PLANS,
  formatBrlInt,
  type BillingCycle,
  type BrucePlanDef,
  type BrucePlanKey,
} from "@/lib/bw/plans";
import { ratingProofLabel } from "@/lib/bw/ratings";
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";
import {
  cancelActiveSubscription,
  createCustomerPortalSession,
  getBillingOverview,
  resumeActiveSubscription,
  syncCheckoutTransaction,
  type BillingOverviewData,
} from "@/utils/payments.functions";
import { getPaddleEnvironment } from "@/lib/paddle";
import { BRUCE_PIX_KEY, BRUCE_PIX_KEY_DISPLAY, formatBrlCurrency } from "@/lib/pix";
import { createPixOrder, getMyPixOrders, type PixOrderDto } from "@/utils/pix.functions";
import { getRealSocialProof, type RealSocialProofData } from "@/utils/social-proof.functions";
import { PixCheckoutModal } from "@/components/bw/PixCheckoutModal";
import { RatingPanel } from "@/components/bw/RatingPanel";

interface UpgradeViewProps {
  userId?: string | null;
  userEmail?: string | null;
  currentPlanKey: BrucePlanKey;
  creditsUsed?: number;
  creditsLimit?: number;
  isOwner?: boolean;
  limitReached?: boolean;
  isPastDue?: boolean;
  hasPaidSubscription?: boolean;
  onRefreshSubscription?: () => Promise<void>;
  onBack?: () => void;
  onNotify?: (msg: string) => void;
}

function formatPtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(ts));
}

function statusLabel(status: string, cancelAtPeriodEnd?: boolean): string {
  if (cancelAtPeriodEnd && (status === "active" || status === "trialing")) {
    return "Cancelamento agendado";
  }
  switch (status) {
    case "active":
    case "completed":
    case "paid":
      return "Ativo";
    case "billed":
      return "Faturado";
    case "trialing":
      return "Em teste";
    case "past_due":
      return "Pagamento pendente";
    case "canceled":
      return "Cancelado";
    case "draft":
    case "ready":
      return "Pendente";
    default:
      return status;
  }
}

export function UpgradeView({
  userId,
  userEmail,
  currentPlanKey,
  creditsUsed = 0,
  creditsLimit = 100,
  limitReached = false,
  isPastDue = false,
  hasPaidSubscription = false,
  onRefreshSubscription,
  onBack,
  onNotify,
}: UpgradeViewProps) {
  const [cycle, setCycle] = useState<BillingCycle>("month");
  const [portalLoading, setPortalLoading] = useState(false);
  const [subActionLoading, setSubActionLoading] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [billing, setBilling] = useState<BillingOverviewData | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const [pixOrders, setPixOrders] = useState<PixOrderDto[]>([]);
  const [activePixOrder, setActivePixOrder] = useState<PixOrderDto | null>(null);
  const [pixLoadingKey, setPixLoadingKey] = useState<string | null>(null);
  const [copiedPixKey, setCopiedPixKey] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [proof, setProof] = useState<RealSocialProofData | null>(null);
  const openPortalFn = useServerFn(createCustomerPortalSession);
  const billingOverviewFn = useServerFn(getBillingOverview);
  const cancelSubFn = useServerFn(cancelActiveSubscription);
  const resumeSubFn = useServerFn(resumeActiveSubscription);
  const syncTxFn = useServerFn(syncCheckoutTransaction);
  const createPixFn = useServerFn(createPixOrder);
  const myPixOrdersFn = useServerFn(getMyPixOrders);
  const realProofFn = useServerFn(getRealSocialProof);

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
    else setLocalMsg(msg);
  };

  const loadBilling = useCallback(async () => {
    if (!userId) {
      setBilling(null);
      setPixOrders([]);
      return;
    }
    setBillingLoading(true);
    try {
      const env = getPaddleEnvironment();
      const [data, orders] = await Promise.all([
        billingOverviewFn({ data: { environment: env } }),
        myPixOrdersFn({ data: { environment: "live" } }).catch(() => [] as PixOrderDto[]),
      ]);
      setBilling(data);
      setPixOrders(orders);
    } catch {
      // Keep graceful UI without blocking plan selection
    } finally {
      setBillingLoading(false);
    }
  }, [billingOverviewFn, myPixOrdersFn, userId]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  useEffect(() => {
    let active = true;
    void realProofFn()
      .then((data) => {
        if (active) setProof(data);
      })
      .catch(() => {
        // Keep static verified facts if network fails
      });
    return () => {
      active = false;
    };
  }, [realProofFn]);

  const handleCheckoutCompleted = useCallback(
    (transactionId: string | null) => {
      void (async () => {
        if (transactionId && userId) {
          try {
            await syncTxFn({ data: { transactionId, environment: getPaddleEnvironment() } });
          } catch {
            // Webhook fallback will sync the subscription
          }
        }
        await Promise.all([loadBilling(), onRefreshSubscription?.()]);
      })();
    },
    [loadBilling, onRefreshSubscription, syncTxFn, userId],
  );

  const { openCheckout, loadingPriceId } = usePaddleCheckout(handleCheckoutCompleted);

  const scrollToPlans = () => {
    document.getElementById("bruce-planos")?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToPixForm = () => {
    document.getElementById("pix-direto")?.scrollIntoView({ behavior: "smooth" });
  };

  async function handleCopyPixKey() {
    try {
      await navigator.clipboard.writeText(BRUCE_PIX_KEY);
      setCopiedPixKey(true);
      notify(`Chave Pix ${BRUCE_PIX_KEY_DISPLAY} copiada.`);
      setTimeout(() => setCopiedPixKey(false), 2500);
    } catch {
      notify(`Copie a chave Pix: ${BRUCE_PIX_KEY_DISPLAY}`);
    }
  }

  async function handleSubscribe(plan: BrucePlanDef) {
    if (!plan.priceIds) return;
    if (!userId) {
      notify("Entre na sua conta para concluir a assinatura.");
      scrollToPixForm();
      return;
    }
    const priceId = cycle === "year" ? plan.priceIds.year : plan.priceIds.month;
    try {
      await openCheckout({
        priceId,
        quantity: 1,
        userId,
        customerEmail: userEmail ?? null,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível abrir o checkout.");
    }
  }

  async function handleOpenPix(plan: BrucePlanDef) {
    if (plan.key === "free") return;
    if (!userId) {
      notify("Entre na sua conta para gerar o Pix e vincular os créditos à sua conta.");
      scrollToPixForm();
      return;
    }
    setPixLoadingKey(plan.key);
    try {
      const order = await createPixFn({
        data: {
          planKey: plan.key,
          cycle,
          environment: "live",
        },
      });
      setActivePixOrder(order);
      setPixOrders((prev) => [order, ...prev.filter((item) => item.id !== order.id)].slice(0, 5));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Não foi possível gerar o pagamento Pix agora.");
    } finally {
      setPixLoadingKey(null);
    }
  }

  async function handleManageSubscription(action: "overview" | "update_payment" | "cancel" = "overview") {
    if (!userId || !hasPaidSubscription) {
      notify("Você está no BRUCE FREE. Escolha um plano acima para assinar.");
      scrollToPlans();
      return;
    }
    if (activeSub?.isPix) {
      notify(`Sua assinatura atual foi paga via Pix na chave ${BRUCE_PIX_KEY_DISPLAY} (sem cobrança automática no cartão).`);
      return;
    }
    setPortalLoading(true);
    try {
      const res = await openPortalFn({
        data: { environment: getPaddleEnvironment(), action },
      });
      if (res.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
      } else {
        notify(res.error ?? "Nenhuma assinatura encontrada para gerenciar.");
      }
    } catch {
      notify("Não foi possível abrir o portal da assinatura agora.");
    } finally {
      setPortalLoading(false);
    }
  }

  async function handleCancelRenewal() {
    setSubActionLoading(true);
    try {
      const res = await cancelSubFn({ data: { environment: getPaddleEnvironment() } });
      if (!res.ok) {
        notify(res.error ?? "Não foi possível cancelar a renovação.");
        return;
      }
      setConfirmCancel(false);
      notify("Renovação cancelada. Seu plano segue ativo até o fim do período atual.");
      await Promise.all([loadBilling(), onRefreshSubscription?.()]);
    } catch {
      notify("Não foi possível cancelar a renovação agora.");
    } finally {
      setSubActionLoading(false);
    }
  }

  async function handleResumeRenewal() {
    setSubActionLoading(true);
    try {
      const res = await resumeSubFn({ data: { environment: getPaddleEnvironment() } });
      if (!res.ok) {
        notify(res.error ?? "Não foi possível reativar a renovação.");
        return;
      }
      notify("Renovação automática reativada.");
      await Promise.all([loadBilling(), onRefreshSubscription?.()]);
    } catch {
      notify("Não foi possível reativar a renovação agora.");
    } finally {
      setSubActionLoading(false);
    }
  }

  async function handleSyncStatus() {
    await Promise.all([loadBilling(), onRefreshSubscription?.()]);
    notify("Status de pagamentos atualizado.");
  }

  const activeSub = billing?.subscription ?? null;

  const realProofItems = [
    { value: BRUCE_PIX_KEY_DISPLAY, label: "Chave Pix oficial verificada" },
    {
      value: proof ? String(proof.activeSubscriptions) : "—",
      label: "Assinaturas reais ativas agora",
    },
    {
      value: proof ? String(proof.confirmedPixPayments) : "—",
      label: "Pagamentos Pix reais confirmados",
    },
    {
      value: ratingProofLabel(proof?.ratingAverage ?? null, proof?.ratingTotal ?? 0),
      label: "Avaliação média dos assinantes",
    },
  ];

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-bw-bg text-bw-ink">
      <header className="sticky top-0 z-20 border-b border-bw-line bg-bw-bg/90 backdrop-blur">
        <div className="mx-auto grid w-full max-w-[1040px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:flex sm:justify-between sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="bw-logo shrink-0">
              <img src={logoMono} alt="BRUCE" />
            </div>
            <span className="truncate font-[family-name:var(--font-heading)] text-[14px] font-semibold tracking-[0.22em]">
              BRUCE
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onBack ? (
              <button type="button" className="bw-btn sm" onClick={onBack}>
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
            ) : (
              <Link to="/" className="bw-btn sm">
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-8 sm:py-10">
        {localMsg && (
          <div className="mb-6 rounded-xl border border-bw-line2 bg-bw-panel px-4 py-3 text-[13.5px] text-bw-ink" role="status">
            {localMsg}
          </div>
        )}

        {isPastDue && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bw-danger bg-bw-panel px-4 py-3 text-[13.5px]">
            <span>
              Houve uma falha na cobrança da sua assinatura. Atualize a forma de pagamento para manter seus créditos ativos.
            </span>
            <button
              type="button"
              className="bw-btn sm"
              onClick={() => void handleManageSubscription("update_payment")}
              disabled={portalLoading}
            >
              Atualizar pagamento
            </button>
          </div>
        )}

        {/* Hero */}
        <section className="border-b border-bw-line pb-10">
          <p className="m-0 font-[family-name:var(--font-heading)] text-[12px] font-semibold tracking-[0.24em] text-bw-dim uppercase">
            ASSINATURA BRUCE · PIX REAL <span className="whitespace-nowrap">{BRUCE_PIX_KEY_DISPLAY}</span>
          </p>
          <h1 className="mt-3 mb-0 max-w-[740px] font-[family-name:var(--font-heading)] text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[46px]">
            Mais créditos de IA, respostas rápidas e foco total no seu dia.
          </h1>
          <p className="mt-3 mb-0 max-w-[640px] text-[15px] leading-relaxed text-bw-muted sm:text-[16px]">
            Feito para profissionais, estudantes e equipes que usam o BRUCE no celular e no computador. Assine em segundos com pagamento real via Pix na chave{" "}
            <strong className="font-medium text-bw-ink">{BRUCE_PIX_KEY_DISPLAY}</strong> ou cartão.
          </p>
          <div className="mt-6 max-w-[660px] rounded-2xl border border-bw-line2 bg-bw-panel p-5 sm:p-6">
            <h2 className="m-0 font-[family-name:var(--font-heading)] text-[18px] font-semibold text-bw-ink sm:text-[20px]">
              {limitReached
                ? "Seus créditos chegaram ao limite."
                : "Escolha seu plano e libere mais capacidade agora."}
            </h2>
            <p className="mt-2 mb-0 text-[14.5px] leading-relaxed text-bw-muted">
              {limitReached
                ? "Você utilizou todos os créditos disponíveis no seu plano atual. Faça upgrade via Pix ou cartão para continuar conversando com o BRUCE sem interrupções."
                : userId
                  ? `Você utilizou ${creditsUsed} de ${creditsLimit} créditos neste mês. Faça upgrade para até 10.000 créditos mensais com garantia de 30 dias.`
                  : "Comece no gratuito com 100 créditos/mês ou ative o BRUCE PRO por R$ 49/mês com pagamento real via Pix e garantia de 30 dias."}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button type="button" className="bw-btn pri w-full sm:w-auto" onClick={() => scrollToPixForm()}>
                <QrCode className="h-4 w-4" />
                <span>Assinar via Pix agora</span>
              </button>
              <button type="button" className="bw-btn w-full sm:w-auto" onClick={scrollToPlans}>
                <span>Comparar planos</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {hasPaidSubscription && !activeSub?.isPix && (
                <button
                  type="button"
                  className="bw-btn w-full sm:w-auto"
                  onClick={() => void handleManageSubscription("overview")}
                  disabled={portalLoading}
                >
                  <span>{portalLoading ? "Abrindo…" : "Gerenciar Assinatura"}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Histórico pessoal de cobranças e Pix recentes do cliente */}
        {userId && (hasPaidSubscription || pixOrders.length > 0 || (billing?.transactions.length ?? 0) > 0) && (
          <section className="border-b border-bw-line py-10">
              <div className="rounded-2xl border border-bw-line bg-bw-panel p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="m-0 font-[family-name:var(--font-heading)] text-[16px] font-semibold">
                      Pagamentos e faturas
                    </h2>
                    <p className="mt-0.5 mb-0 text-[12.5px] text-bw-dim">
                      {activeSub?.isPix
                        ? `Plano ativo via Pix · Chave ${BRUCE_PIX_KEY_DISPLAY}`
                        : activeSub
                          ? `${statusLabel(activeSub.status, activeSub.cancelAtPeriodEnd)} · até ${formatPtDate(activeSub.currentPeriodEnd)}`
                          : "Acompanhe seus pedidos Pix e comprovantes"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="bw-btn sm"
                    onClick={() => void handleSyncStatus()}
                    disabled={billingLoading}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${billingLoading ? "animate-spin" : ""}`} />
                    <span>{billingLoading ? "Atualizando…" : "Atualizar status"}</span>
                  </button>
                </div>

                {billingLoading && !billing ? (
                  <p className="mt-4 mb-0 text-[13.5px] text-bw-dim">Carregando histórico…</p>
                ) : billing && billing.transactions.length > 0 ? (
                  <div className="mt-3 divide-y divide-bw-line">
                    {billing.transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-bw-ink">{tx.description}</div>
                          <div className="text-[12px] text-bw-dim">
                            {formatPtDate(tx.billedAt)}
                            {tx.invoiceNumber ? ` · Fatura ${tx.invoiceNumber}` : ""}
                          </div>
                        </div>
                        <div className="flex-none text-right">
                          <div className="font-medium tabular-nums text-bw-ink">{tx.amountFormatted}</div>
                          <div className="text-[11.5px] text-bw-muted">{statusLabel(tx.status)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 mb-0 text-[13.5px] leading-relaxed text-bw-dim">
                    Nenhuma cobrança registrada ainda. Quando você contratar um plano pago, suas faturas aparecerão aqui.
                  </p>
                )}

                {pixOrders.length > 0 && (
                  <div className="mt-4 border-t border-bw-line pt-3">
                    <div className="text-[11.5px] uppercase tracking-[0.14em] text-bw-dim">Pedidos Pix recentes</div>
                    <div className="mt-2 divide-y divide-bw-line">
                      {pixOrders.slice(0, 3).map((order) => (
                        <div key={order.id} className="flex items-center justify-between gap-2 py-2 text-[12.5px]">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-bw-ink">
                              {order.planName} · {order.cycle === "year" ? "Anual" : "Mensal"}
                            </div>
                            <div className="text-[11.5px] text-bw-dim">
                              {formatBrlCurrency(order.amountBrl)} · {order.status === "approved" ? "Confirmado" : order.status === "reported_paid" ? "Em confirmação" : order.status === "rejected" ? "Recusado" : "Aguardando Pix"}
                            </div>
                          </div>
                          {order.status !== "approved" && order.status !== "rejected" && (
                            <button
                              type="button"
                              className="bw-btn sm flex-none"
                              onClick={() => setActivePixOrder(order)}
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              <span>QR Code</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {hasPaidSubscription && !activeSub?.isPix && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-bw-line pt-4">
                    <button
                      type="button"
                      className="bw-btn sm"
                      disabled={portalLoading}
                      onClick={() => void handleManageSubscription("update_payment")}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Forma de pagamento</span>
                    </button>
                    <button
                      type="button"
                      className="bw-btn sm"
                      disabled={portalLoading}
                      onClick={() => void handleManageSubscription("overview")}
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Portal e recibos</span>
                    </button>
                    {activeSub?.cancelAtPeriodEnd ? (
                      <button
                        type="button"
                        className="bw-btn sm pri"
                        disabled={subActionLoading}
                        onClick={() => void handleResumeRenewal()}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{subActionLoading ? "Reativando…" : "Reativar renovação"}</span>
                      </button>
                    ) : !confirmCancel ? (
                      <button
                        type="button"
                        className="bw-btn sm danger"
                        disabled={subActionLoading}
                        onClick={() => setConfirmCancel(true)}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancelar renovação</span>
                      </button>
                    ) : (
                      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-bw-line2 bg-bw-bg px-3 py-2 text-[12.5px]">
                        <span className="text-bw-muted">
                          Cancelar ao fim do período atual ({formatPtDate(activeSub?.currentPeriodEnd)})?
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            className="bw-btn sm danger"
                            disabled={subActionLoading}
                            onClick={() => void handleCancelRenewal()}
                          >
                            {subActionLoading ? "Cancelando…" : "Confirmar"}
                          </button>
                          <button
                            type="button"
                            className="bw-btn sm"
                            disabled={subActionLoading}
                            onClick={() => setConfirmCancel(false)}
                          >
                            Voltar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
          </section>
        )}

        {/* Escolha seu plano */}
        <section id="bruce-planos" className="border-b border-bw-line py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="m-0 font-[family-name:var(--font-heading)] text-[11.5px] font-semibold tracking-[0.2em] text-bw-dim uppercase">
                ESCOLHA SEU PLANO
              </p>
              <h2 className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold sm:text-[26px]">
                Encontre a assinatura ideal para sua experiência com o BRUCE.
              </h2>
            </div>
            <div className="inline-flex rounded-xl border border-bw-line2 bg-bw-panel p-1" role="group" aria-label="Periodicidade da assinatura">
              <button
                type="button"
                onClick={() => setCycle("month")}
                aria-pressed={cycle === "month"}
                className={`rounded-lg px-3.5 py-2 text-[13px] font-medium transition ${
                  cycle === "month" ? "bg-bw-ink text-bw-bg" : "text-bw-muted hover:text-bw-ink"
                }`}
              >
                Mensal
              </button>
              <button
                type="button"
                onClick={() => setCycle("year")}
                aria-pressed={cycle === "year"}
                className={`rounded-lg px-3.5 py-2 text-[13px] font-medium transition ${
                  cycle === "year" ? "bg-bw-ink text-bw-bg" : "text-bw-muted hover:text-bw-ink"
                }`}
              >
                Anual · 2 meses grátis
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {BRUCE_PLANS.map((plan) => {
              const isCurrent = currentPlanKey === plan.key;
              const priceId = plan.priceIds ? (cycle === "year" ? plan.priceIds.year : plan.priceIds.month) : null;
              const isLoadingThis = Boolean(priceId && loadingPriceId === priceId);
              const displayAmount = cycle === "year" ? plan.yearlyPriceBrl : plan.monthlyPriceBrl;

              return (
                <article
                  key={plan.key}
                  className={`flex flex-col justify-between rounded-2xl border p-5 sm:p-6 ${
                    plan.highlighted ? "border-bw-ink bg-bw-panel" : "border-bw-line2 bg-bw-panel/70"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="m-0 font-[family-name:var(--font-heading)] text-[16px] font-semibold tracking-[0.12em]">
                        {plan.name}
                      </h3>
                      {isCurrent && (
                        <span className="rounded-full border border-bw-line2 bg-bw-soft px-2.5 py-0.5 text-[11.5px] text-bw-ink">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="mt-1 mb-0 text-[13.5px] text-bw-dim">{plan.subtitle}</p>

                    <div className="mt-5 border-y border-bw-line py-4">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-[family-name:var(--font-heading)] text-[28px] font-semibold tabular-nums">
                          {displayAmount === 0 ? "R$ 0" : formatBrlInt(displayAmount)}
                        </span>
                        {displayAmount > 0 && (
                          <span className="text-[13px] text-bw-dim">/{cycle === "year" ? "ano" : "mês"}</span>
                        )}
                      </div>
                      <p className="mt-1 mb-0 text-[12.5px] text-bw-muted">
                        {plan.monthlyCredits.toLocaleString("pt-BR")} créditos mensais de IA
                      </p>
                    </div>

                    <ul className="mt-4 mb-0 flex list-none flex-col gap-2.5 p-0 text-[13.5px] text-bw-muted">
                      {plan.features
                        .filter((feat) => !feat.toLowerCase().includes("crm"))
                        .map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 flex-none text-bw-ink" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6">
                    {isCurrent || plan.key === "free" ? (
                      <button type="button" className="bw-btn w-full" disabled>
                        {isCurrent ? "Plano atual" : "Plano básico"}
                      </button>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          className={`bw-btn w-full ${plan.highlighted ? "pri" : ""}`}
                          disabled={pixLoadingKey === plan.key}
                          onClick={() => void handleOpenPix(plan)}
                        >
                          <QrCode className="h-4 w-4" />
                          <span>
                            {pixLoadingKey === plan.key
                              ? "Gerando Pix…"
                              : `Pagar com Pix · ${formatBrlInt(displayAmount)}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="bw-btn w-full"
                          disabled={isLoadingThis}
                          onClick={() => void handleSubscribe(plan)}
                        >
                          <CreditCard className="h-4 w-4" />
                          <span>{isLoadingThis ? "Abrindo pagamento…" : "Pagar com cartão"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Formulário enxuto · Pagamento Pix real garantido */}
        <section id="pix-direto" className="border-b border-bw-line py-10">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="m-0 font-[family-name:var(--font-heading)] text-[11.5px] font-semibold tracking-[0.2em] text-bw-dim uppercase">
                PIX DIRETO · PAGAMENTO REAL
              </p>
              <h2 className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold sm:text-[26px]">
                Ative seu plano sem burocracia pela chave {BRUCE_PIX_KEY_DISPLAY}.
              </h2>
              <p className="mt-2.5 mb-0 text-[14.5px] leading-relaxed text-bw-muted">
                Geramos o QR Code oficial e o código Copia e Cola no valor exato do plano escolhido, direto para a chave Pix telefone do titular.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bw-line2 bg-bw-panel p-4">
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-bw-dim">Chave Pix oficial (telefone)</div>
                  <div className="mt-0.5 font-[family-name:var(--font-mono)] text-[15px] font-semibold text-bw-ink">
                    {BRUCE_PIX_KEY_DISPLAY}
                  </div>
                </div>
                <button type="button" className="bw-btn sm shrink-0" onClick={() => void handleCopyPixKey()}>
                  {copiedPixKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedPixKey ? "Copiada" : "Copiar chave"}</span>
                </button>
              </div>
            </div>

            <RatingPanel userId={userId ?? null} className="lg:col-span-7" onNotify={notify} />
          </div>
        </section>

        {/* Provas sociais reais */}
        <section className="border-b border-bw-line py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="m-0 font-[family-name:var(--font-heading)] text-[11.5px] font-semibold tracking-[0.2em] text-bw-dim uppercase">
                PROVAS SOCIAIS REAIS
              </p>
              <h2 className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold sm:text-[26px]">
                Números reais da plataforma em produção.
              </h2>
            </div>
            <button type="button" className="bw-btn sm pri w-full sm:w-auto" onClick={() => scrollToPixForm()}>
              <QrCode className="h-3.5 w-3.5" />
              <span>Assinar via Pix</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {realProofItems.map((item) => (
              <div key={item.label} className="min-w-0 rounded-xl border border-bw-line bg-bw-panel p-4">
                <div className="font-[family-name:var(--font-heading)] text-[15px] font-semibold tabular-nums tracking-tight text-bw-ink sm:text-[22px]">
                  {item.value}
                </div>
                <div className="mt-1 text-[12px] text-bw-muted">{item.label}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 mb-0 text-[13px] text-bw-dim">
            Dados contabilizados em tempo real diretamente do banco de produção do BRUCE · sem depoimentos fictícios.
          </p>
        </section>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-4 pt-8 text-[12.5px] text-bw-dim">
          <span>BRUCE — Intelligent Personal &amp; Business Platform.</span>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/termos" className="text-bw-muted hover:text-bw-ink">
              Termos de Serviço
            </Link>
            <span>·</span>
            <Link to="/privacidade" className="text-bw-muted hover:text-bw-ink">
              Política de Privacidade
            </Link>
            <span>·</span>
            <Link to="/reembolso" className="text-bw-muted hover:text-bw-ink">
              Política de Reembolso
            </Link>
            <span>·</span>
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] text-bw-muted hover:text-bw-ink"
              onClick={() => void handleManageSubscription()}
              disabled={portalLoading}
            >
              {portalLoading ? "Abrindo…" : "Gerenciar Assinatura"}
            </button>
          </div>
        </footer>
      </div>
      {activePixOrder && (
        <PixCheckoutModal
          order={activePixOrder}
          onClose={() => setActivePixOrder(null)}
          onOrderUpdated={(updated) => {
            setActivePixOrder(updated);
            setPixOrders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          }}
          onNotify={notify}
        />
      )}
    </div>
  );
}