export type BrucePlanKey = "free" | "pro" | "enterprise";
export type BillingCycle = "month" | "year";

export interface BrucePlanDef {
  key: BrucePlanKey;
  name: string;
  subtitle: string;
  monthlyCredits: number;
  monthlyPriceBrl: number;
  yearlyPriceBrl: number;
  productId?: string;
  priceIds?: { month: string; year: string };
  ctaLabel: string;
  features: string[];
  highlighted?: boolean;
}

export const BRUCE_PLANS: BrucePlanDef[] = [
  {
    key: "free",
    name: "BRUCE FREE",
    subtitle: "Gratuito",
    monthlyCredits: 100,
    monthlyPriceBrl: 0,
    yearlyPriceBrl: 0,
    ctaLabel: "Plano atual",
    features: [
      "Créditos limitados de IA.",
      "Acesso às funcionalidades básicas.",
      "Memória conforme os limites do plano.",
      "Recursos essenciais.",
    ],
  },
  {
    key: "pro",
    name: "BRUCE PRO",
    subtitle: "Plano individual premium",
    monthlyCredits: 2000,
    monthlyPriceBrl: 49,
    yearlyPriceBrl: 490,
    productId: "bruce_pro",
    priceIds: { month: "bruce_pro_monthly", year: "bruce_pro_yearly" },
    ctaLabel: "Assinar BRUCE PRO",
    highlighted: true,
    features: [
      "Maior quantidade de créditos de IA.",
      "Acesso ampliado aos modelos disponíveis.",
      "Memória e contexto ampliados.",
      "Recursos avançados de inteligência artificial.",
      "Maior capacidade de utilização.",
      "Ferramentas de produtividade.",
    ],
  },
  {
    key: "enterprise",
    name: "BRUCE ENTERPRISE",
    subtitle: "Inteligência empresarial",
    monthlyCredits: 10000,
    monthlyPriceBrl: 149,
    yearlyPriceBrl: 1490,
    productId: "bruce_enterprise",
    priceIds: { month: "bruce_enterprise_monthly", year: "bruce_enterprise_yearly" },
    ctaLabel: "Assinar BRUCE ENTERPRISE",
    features: [
      "CRM empresarial completo.",
      "Gestão de clientes e leads.",
      "Gestão comercial e financeira.",
      "Gestão de equipes e projetos.",
      "Relatórios e inteligência empresarial.",
      "Automações empresariais.",
      "Controle administrativo e permissões.",
      "Recursos de IA para operações empresariais.",
    ],
  },
];

export interface SubscriptionLike {
  status: string;
  product_id: string;
  price_id: string;
  current_period_end: string | null;
  cancel_at_period_end?: boolean;
  environment?: string | null;
  paddle_subscription_id?: string | null;
}

export function isPixSubscriptionId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith("pix_"));
}

export function pickBestSubscription<T extends SubscriptionLike>(
  rows: readonly T[] | null | undefined,
  activeEnv: "live" | "sandbox",
  nowMs = Date.now(),
): T | null {
  if (!rows || rows.length === 0) return null;
  const eligible = rows.filter(
    (row) =>
      row.environment === activeEnv ||
      (row.environment === "live" && isPixSubscriptionId(row.paddle_subscription_id)),
  );
  if (eligible.length === 0) return null;
  const entitledLivePix = eligible.find(
    (row) => row.environment === "live" && isPixSubscriptionId(row.paddle_subscription_id) && isSubscriptionEntitled(row, nowMs),
  );
  if (entitledLivePix) return entitledLivePix;
  const entitledAny = eligible.find((row) => isSubscriptionEntitled(row, nowMs));
  return entitledAny ?? eligible[0] ?? null;
}

export function isSubscriptionEntitled(sub: SubscriptionLike | null | undefined, nowMs = Date.now()): boolean {
  if (!sub) return false;
  const endMs = sub.current_period_end ? Date.parse(sub.current_period_end) : null;
  if (sub.status === "active" || sub.status === "trialing" || sub.status === "past_due") {
    return endMs === null || Number.isNaN(endMs) || endMs > nowMs;
  }
  if (sub.status === "canceled") {
    return endMs !== null && !Number.isNaN(endMs) && endMs > nowMs;
  }
  return false;
}

export function resolvePlanFromSubscription(
  sub: SubscriptionLike | null | undefined,
  nowMs = Date.now(),
): BrucePlanKey {
  if (!sub || !isSubscriptionEntitled(sub, nowMs)) return "free";
  if (sub.product_id === "bruce_enterprise" || sub.price_id.startsWith("bruce_enterprise")) {
    return "enterprise";
  }
  if (sub.product_id === "bruce_pro" || sub.price_id.startsWith("bruce_pro")) {
    return "pro";
  }
  return "pro";
}

export function getPlanByKey(key: BrucePlanKey): BrucePlanDef {
  return BRUCE_PLANS.find((p) => p.key === key) ?? BRUCE_PLANS[0]!;
}

export function formatBrlInt(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}

export interface CreditsOverview {
  used: number;
  limit: number;
  left: number;
  unlimited: boolean;
  exhausted: boolean;
  percentUsed: number;
}

export function canSeeOwnerArea(isSiteAdmin: boolean): boolean {
  return isSiteAdmin;
}

export function computeCreditsOverview(
  usedThisMonth: number,
  planMonthlyCredits: number,
  isOwner: boolean,
): CreditsOverview {
  const used = Math.max(0, Math.floor(usedThisMonth));
  if (isOwner) {
    return {
      used,
      limit: Number.POSITIVE_INFINITY,
      left: Number.POSITIVE_INFINITY,
      unlimited: true,
      exhausted: false,
      percentUsed: 0,
    };
  }
  const limit = Math.max(1, Math.floor(planMonthlyCredits));
  const left = Math.max(0, limit - used);
  return {
    used,
    limit,
    left,
    unlimited: false,
    exhausted: left <= 0,
    percentUsed: Math.min(100, Math.round((used / limit) * 100)),
  };
}