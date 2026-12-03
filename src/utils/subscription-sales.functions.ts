import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { nextPayment, requireSalesOwner, salesPlan } from "@/lib/subscription-sales";

export const getSubscriptionSales = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    environment: z.enum(["live", "sandbox"]),
    page: z.number().int().min(0).max(10000),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const [owner, admin] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    requireSalesOwner(owner, admin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, count, error } = await supabaseAdmin.from("subscriptions")
      .select("id, user_id, product_id, price_id, status, current_period_end, cancel_at_period_end, created_at", { count: "exact" })
      .eq("environment", data.environment)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(data.page * 25, data.page * 25 + 24);
    if (error) throw new Error("Não foi possível consultar as assinaturas.");
    const identities = new Map<string, { email: string; name: string }>();
    await Promise.all([...new Set((rows ?? []).map((row) => row.user_id))].map(async (userId) => {
      const { data: identity, error: identityError } = await supabaseAdmin.auth.admin.getUserById(userId);
      const user = identity.user;
      if (identityError || !user) return;
      const name: unknown = user.user_metadata?.['full_name'] ?? user.user_metadata?.['name'];
      identities.set(userId, { email: user.email ?? "E-mail indisponível", name: typeof name === "string" ? name : "" });
    }));
    return {
      total: count ?? 0,
      rows: (rows ?? []).map((row) => ({
        id: row.id, email: identities.get(row.user_id)?.email ?? "Conta removida ou indisponível",
        name: identities.get(row.user_id)?.name ?? "", plan: salesPlan(row.product_id, row.price_id),
        status: row.status, nextPayment: nextPayment(row),
        periodEnd: row.current_period_end, cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
        createdAt: row.created_at,
      })),
    };
  });