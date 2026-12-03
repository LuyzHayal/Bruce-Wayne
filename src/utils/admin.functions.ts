import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_PAGE_SIZE, requireSiteAdmin } from "@/lib/admin";
import { getPlanByKey, resolvePlanFromSubscription } from "@/lib/bw/plans";
import { nextPayment, salesPlan } from "@/lib/subscription-sales";
import { BRUCE_PIX_KEY_DISPLAY } from "@/lib/pix";

export const getAdminDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    environment: z.enum(["live", "sandbox"]),
    page: z.number().int().min(0).max(10000),
    view: z.enum(["users", "subscriptions", "pix"]),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const [owner, admin] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    requireSiteAdmin(owner, admin);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const countStatus = (statuses: string[]) => supabaseAdmin.from("subscriptions")
      .select("id", { count: "exact", head: true }).eq("environment", data.environment).in("status", statuses);
    const [accounts, active, pending, canceled, subscriptions, pixPending, pixOrdersRes] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ page: data.view === "users" ? data.page + 1 : 1, perPage: ADMIN_PAGE_SIZE }),
      countStatus(["active", "trialing"]), countStatus(["past_due"]), countStatus(["canceled"]),
      supabaseAdmin.from("subscriptions")
        .select("id, user_id, product_id, price_id, status, current_period_end, cancel_at_period_end, created_at", { count: "exact" })
        .eq("environment", data.environment).order("created_at", { ascending: false }).order("id", { ascending: false })
        .range(data.view === "subscriptions" ? data.page * ADMIN_PAGE_SIZE : 0, data.view === "subscriptions" ? (data.page + 1) * ADMIN_PAGE_SIZE - 1 : 0),
      supabaseAdmin.from("pix_payment_orders")
        .select("id", { count: "exact", head: true }).eq("environment", data.environment).in("status", ["pending", "reported_paid"]),
      supabaseAdmin.from("pix_payment_orders")
        .select("id, txid, user_id, plan_key, cycle, amount_brl, pix_key, status, payer_note, reported_at, approved_at, created_at", { count: "exact" })
        .eq("environment", data.environment).order("created_at", { ascending: false }).order("id", { ascending: false })
        .range(data.view === "pix" ? data.page * ADMIN_PAGE_SIZE : 0, data.view === "pix" ? (data.page + 1) * ADMIN_PAGE_SIZE - 1 : 0),
    ]);
    if (accounts.error || active.error || pending.error || canceled.error || subscriptions.error || pixPending.error || pixOrdersRes.error) {
      throw new Error("Não foi possível carregar os dados administrativos.");
    }
    const accountUsers = data.view === "users" ? accounts.data.users : [];
    const ids = accountUsers.map((user) => user.id);
    const [roles, plans] = ids.length ? await Promise.all([
      supabaseAdmin.from("user_roles").select("user_id, role").in("user_id", ids),
      supabaseAdmin.from("subscriptions").select("user_id, product_id, price_id, status, current_period_end, created_at")
        .eq("environment", data.environment).in("user_id", ids).order("created_at", { ascending: false }),
    ]) : [{ data: [], error: null }, { data: [], error: null }];
    if (roles.error || plans.error) throw new Error("Não foi possível consultar os planos dos usuários.");
    const displaySubscriptions = data.view === "subscriptions" ? subscriptions.data ?? [] : [];
    const displayPix = data.view === "pix" ? pixOrdersRes.data ?? [] : [];
    const identityIds = [...new Set([
      ...displaySubscriptions.map((sub) => sub.user_id),
      ...displayPix.map((order) => order.user_id),
    ])];
    const identities = new Map<string, { email: string; name: string }>();
    await Promise.all(identityIds.map(async (id) => {
      const { data: identity, error } = await supabaseAdmin.auth.admin.getUserById(id);
      if (error || !identity.user) return;
      const name: unknown = identity.user.user_metadata['full_name'] ?? identity.user.user_metadata['name'];
      identities.set(id, { email: identity.user.email ?? "Sem e-mail", name: typeof name === "string" ? name : "" });
    }));
    return {
      isOwner: owner.data === true,
      counts: {
        users: accounts.data.total ?? accounts.data.users.length,
        active: active.count ?? 0,
        pending: pending.count ?? 0,
        canceled: canceled.count ?? 0,
        subscriptions: subscriptions.count ?? 0,
        pixPending: pixPending.count ?? 0,
        pixTotal: pixOrdersRes.count ?? 0,
      },
      updatedAt: new Date().toISOString(),
      users: accountUsers.map((user) => {
        const name: unknown = user.user_metadata['full_name'] ?? user.user_metadata['name'];
        const userRoles = (roles.data ?? []).filter((role) => role.user_id === user.id).map((role) => role.role);
        const sub = (plans.data ?? []).find((plan) => plan.user_id === user.id);
        return { id: user.id, email: user.email ?? "Sem e-mail", name: typeof name === "string" ? name : "", roles: userRoles,
          plan: userRoles.includes("owner") ? "Proprietário · Ilimitado" : getPlanByKey(resolvePlanFromSubscription(sub)).name,
          createdAt: user.created_at, lastSignIn: user.last_sign_in_at ?? null, confirmed: Boolean(user.email_confirmed_at) };
      }),
      subscriptions: displaySubscriptions.map((sub) => ({ id: sub.id, email: identities.get(sub.user_id)?.email ?? "Conta indisponível",
        name: identities.get(sub.user_id)?.name ?? "", plan: salesPlan(sub.product_id, sub.price_id), status: sub.status,
        nextPayment: nextPayment(sub), cancelAtPeriodEnd: sub.cancel_at_period_end, createdAt: sub.created_at })),
      pixOrders: displayPix.map((order) => ({
        id: order.id,
        txid: order.txid,
        email: identities.get(order.user_id)?.email ?? "Conta indisponível",
        name: identities.get(order.user_id)?.name ?? "",
        plan: `${getPlanByKey(order.plan_key === "enterprise" ? "enterprise" : "pro").name} · ${order.cycle === "year" ? "Anual" : "Mensal"}`,
        amountBrl: Number(order.amount_brl),
        pixKeyDisplay: BRUCE_PIX_KEY_DISPLAY,
        status: order.status,
        payerNote: order.payer_note,
        reportedAt: order.reported_at,
        approvedAt: order.approved_at,
        createdAt: order.created_at,
      })),
    };
  });