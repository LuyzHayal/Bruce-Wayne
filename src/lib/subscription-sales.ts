export function requireSalesOwner(
  owner: { data: unknown; error: unknown },
  admin?: { data: unknown; error: unknown },
) {
  if (owner.error || admin?.error || (owner.data !== true && admin?.data !== true)) {
    throw new Error("Acesso restrito a proprietários e administradores.");
  }
}

export function salesPlan(productId: string, priceId: string) {
  if (productId === "bruce_enterprise" || priceId.startsWith("bruce_enterprise")) return "BRUCE ENTERPRISE";
  if (productId === "bruce_pro" || priceId.startsWith("bruce_pro")) return "BRUCE PRO";
  return "Plano não identificado";
}

export function nextPayment(sub: { status: string; cancel_at_period_end: boolean | null; current_period_end: string | null }) {
  if (sub.cancel_at_period_end || !["active", "trialing", "past_due"].includes(sub.status)) return null;
  return sub.current_period_end;
}