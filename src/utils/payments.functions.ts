import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getPlanByKey, isPixSubscriptionId, pickBestSubscription, resolvePlanFromSubscription } from "@/lib/bw/plans";

const ResolvePriceInput = z.object({
  priceId: z.string().min(1).max(120),
  environment: z.enum(["sandbox", "live"]),
});

export const resolvePaddlePrice = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => ResolvePriceInput.parse(data))
  .handler(async ({ data }) => {
    const { gatewayFetch } = await import("@/lib/paddle.server");
    const response = await gatewayFetch(
      data.environment,
      `/prices?external_id=${encodeURIComponent(data.priceId)}`,
    );
    if (!response.ok) {
      throw new Error("Não foi possível consultar o preço do plano.");
    }
    const result = (await response.json()) as { data?: Array<{ id?: string }> };
    const id = result.data?.[0]?.id;
    if (!id) throw new Error("Preço do plano não encontrado.");
    return id;
  });

const PortalInput = z.object({
  environment: z.enum(["sandbox", "live"]),
  action: z.enum(["overview", "update_payment", "cancel"]).optional(),
});

export const createCustomerPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PortalInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_customer_id, paddle_subscription_id, product_id, price_id, status, current_period_end, environment")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(10);

    const sub = pickBestSubscription(rows, data.environment);
    if (error || !sub) {
      return { url: null as string | null, error: "Nenhuma assinatura ativa encontrada nesta conta." };
    }
    if (isPixSubscriptionId(sub.paddle_subscription_id) || sub.paddle_customer_id.startsWith("pix_")) {
      return {
        url: null as string | null,
        error: "Sua assinatura foi contratada via Pix avulso na chave (21) 97928-8752 e não possui cobrança recorrente no cartão.",
      };
    }

    const { getPaddleClient } = await import("@/lib/paddle.server");
    const paddle = getPaddleClient(sub.environment === "live" ? "live" : "sandbox");
    const session = await paddle.customerPortalSessions.create(sub.paddle_customer_id, [
      sub.paddle_subscription_id,
    ]);
    const subUrls = session.urls.subscriptions?.[0];
    let url = session.urls.general.overview;
    if (data.action === "update_payment" && subUrls?.updateSubscriptionPaymentMethod) {
      url = subUrls.updateSubscriptionPaymentMethod;
    } else if (data.action === "cancel" && subUrls?.cancelSubscription) {
      url = subUrls.cancelSubscription;
    }
    return { url, error: null as string | null };
  });

const EnvInput = z.object({
  environment: z.enum(["sandbox", "live"]),
});

export interface BillingTransactionItem {
  id: string;
  status: string;
  billedAt: string | null;
  amountFormatted: string;
  currencyCode: string;
  invoiceNumber: string | null;
  description: string;
}

export interface BillingOverviewData {
  isOwner: boolean;
  isSiteAdmin: boolean;
  planKey: "free" | "pro" | "enterprise";
  planName: string;
  subscription: {
    id: string;
    status: string;
    priceId: string;
    productId: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    isPix: boolean;
  } | null;
  transactions: BillingTransactionItem[];
}

function formatPaddleAmount(rawAmount: string | undefined, currencyCode: string): string {
  const cents = Number(rawAmount ?? 0);
  if (!Number.isFinite(cents)) return "—";
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: currencyCode || "BRL",
    }).format(cents / 100);
  } catch {
    return `${currencyCode} ${(cents / 100).toFixed(2)}`;
  }
}

export const getBillingOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => EnvInput.parse(data))
  .handler(async ({ data, context }): Promise<BillingOverviewData> => {
    const [subRes, ownerRes, adminRes] = await Promise.all([
      context.supabase
        .from("subscriptions")
        .select(
          "paddle_subscription_id, paddle_customer_id, product_id, price_id, status, current_period_start, current_period_end, cancel_at_period_end, environment",
        )
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(10),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);

    const sub = pickBestSubscription(subRes.data, data.environment);
    const isOwner = Boolean(ownerRes.data);
    const isSiteAdmin = isOwner || Boolean(adminRes.data);
    const planKey = resolvePlanFromSubscription(sub);
    const plan = getPlanByKey(planKey);
    const transactions: BillingTransactionItem[] = [];
    const isPixSub = Boolean(sub && (isPixSubscriptionId(sub.paddle_subscription_id) || sub.paddle_customer_id.startsWith("pix_")));

    if (sub?.paddle_customer_id && !isPixSub) {
      try {
        const { gatewayFetch } = await import("@/lib/paddle.server");
        const env = sub.environment === "live" ? "live" : "sandbox";
        const res = await gatewayFetch(
          env,
          `/transactions?customer_id=${encodeURIComponent(sub.paddle_customer_id)}&per_page=10&order_by=created_at[DESC]`,
        );
        if (res.ok) {
          const json = (await res.json()) as {
            data?: Array<{
              id?: string;
              status?: string;
              billed_at?: string | null;
              created_at?: string | null;
              currency_code?: string;
              invoice_number?: string | null;
              details?: {
                totals?: { grand_total?: string; total?: string; currency_code?: string };
                line_items?: Array<{ product?: { name?: string } }>;
              };
            }>;
          };
          for (const tx of json.data ?? []) {
            if (!tx.id) continue;
            const currency = tx.details?.totals?.currency_code ?? tx.currency_code ?? "BRL";
            const rawTotal = tx.details?.totals?.grand_total ?? tx.details?.totals?.total ?? "0";
            const prodName = tx.details?.line_items?.[0]?.product?.name ?? plan.name;
            transactions.push({
              id: tx.id,
              status: tx.status ?? "completed",
              billedAt: tx.billed_at ?? tx.created_at ?? null,
              amountFormatted: formatPaddleAmount(rawTotal, currency),
              currencyCode: currency,
              invoiceNumber: tx.invoice_number ?? null,
              description: prodName,
            });
          }
        }
      } catch (err) {
        console.error("Failed to fetch Paddle transactions:", err);
      }
    }

    return {
      isOwner,
      isSiteAdmin,
      planKey,
      planName: plan.name,
      subscription: sub
        ? {
            id: sub.paddle_subscription_id,
            status: sub.status,
            priceId: sub.price_id,
            productId: sub.product_id,
            currentPeriodStart: sub.current_period_start,
            currentPeriodEnd: sub.current_period_end,
            cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
            isPix: isPixSub,
          }
        : null,
      transactions,
    };
  });

export const cancelActiveSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => EnvInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_subscription_id, product_id, price_id, status, current_period_end, environment")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(10);

    const sub = pickBestSubscription(rows, data.environment);
    if (error || !sub || (sub.status !== "active" && sub.status !== "trialing" && sub.status !== "past_due")) {
      return { ok: false, error: "Nenhuma assinatura ativa encontrada para cancelar." };
    }
    if (isPixSubscriptionId(sub.paddle_subscription_id)) {
      return { ok: false, error: "Assinaturas pagas via Pix não possuem renovação automática." };
    }

    const env = sub.environment === "live" ? "live" : "sandbox";
    const { getPaddleClient } = await import("@/lib/paddle.server");
    const paddle = getPaddleClient(env);
    await paddle.subscriptions.cancel(sub.paddle_subscription_id, {
      effectiveFrom: "next_billing_period",
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("subscriptions")
      .update({ cancel_at_period_end: true, updated_at: new Date().toISOString() })
      .eq("paddle_subscription_id", sub.paddle_subscription_id)
      .eq("user_id", context.userId)
      .eq("environment", env);

    return { ok: true, error: null as string | null };
  });

export const resumeActiveSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => EnvInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_subscription_id, product_id, price_id, status, current_period_end, cancel_at_period_end, environment")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(10);

    const sub = pickBestSubscription(rows, data.environment);
    if (error || !sub || !sub.cancel_at_period_end) {
      return { ok: false, error: "Não há cancelamento agendado nesta assinatura." };
    }
    if (isPixSubscriptionId(sub.paddle_subscription_id)) {
      return { ok: false, error: "Assinaturas pagas via Pix não possuem renovação automática." };
    }

    const env = sub.environment === "live" ? "live" : "sandbox";
    const { getPaddleClient } = await import("@/lib/paddle.server");
    const paddle = getPaddleClient(env);
    await paddle.subscriptions.update(sub.paddle_subscription_id, {
      scheduledChange: null,
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("subscriptions")
      .update({ cancel_at_period_end: false, updated_at: new Date().toISOString() })
      .eq("paddle_subscription_id", sub.paddle_subscription_id)
      .eq("user_id", context.userId)
      .eq("environment", env);

    return { ok: true, error: null as string | null };
  });

const SyncTransactionInput = z.object({
  transactionId: z.string().regex(/^txn_[a-zA-Z0-9]+$/),
  environment: z.enum(["sandbox", "live"]),
});

export const syncCheckoutTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SyncTransactionInput.parse(data))
  .handler(async ({ data, context }) => {
    const { gatewayFetch } = await import("@/lib/paddle.server");
    const txRes = await gatewayFetch(
      data.environment,
      `/transactions/${encodeURIComponent(data.transactionId)}`,
    );
    if (!txRes.ok) {
      return { synced: false, status: "pending" as const };
    }
    const txJson = (await txRes.json()) as {
      data?: {
        id?: string;
        status?: string;
        customer_id?: string | null;
        subscription_id?: string | null;
        custom_data?: { userId?: string } | null;
        billing_period?: { starts_at?: string; ends_at?: string } | null;
        items?: Array<{
          price?: { import_meta?: { external_id?: string | null } | null };
          product?: { import_meta?: { external_id?: string | null } | null };
        }>;
      };
    };
    const tx = txJson.data;
    if (!tx || tx.custom_data?.userId !== context.userId || !tx.subscription_id || !tx.customer_id) {
      return { synced: false, status: "pending" as const };
    }

    const subRes = await gatewayFetch(
      data.environment,
      `/subscriptions/${encodeURIComponent(tx.subscription_id)}`,
    );
    if (!subRes.ok) {
      return { synced: false, status: "pending" as const };
    }
    const subJson = (await subRes.json()) as {
      data?: {
        id?: string;
        status?: string;
        customer_id?: string;
        current_billing_period?: { starts_at?: string; ends_at?: string } | null;
        scheduled_change?: { action?: string } | null;
        items?: Array<{
          price?: { import_meta?: { external_id?: string | null } | null };
          product?: { import_meta?: { external_id?: string | null } | null };
        }>;
      };
    };
    const sub = subJson.data;
    const item = sub?.items?.[0] ?? tx.items?.[0];
    const priceId = item?.price?.import_meta?.external_id ?? null;
    const productId = item?.product?.import_meta?.external_id ?? null;
    if (!sub?.id || !priceId || !productId) {
      return { synced: false, status: "pending" as const };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("subscriptions").upsert(
      {
        user_id: context.userId,
        paddle_subscription_id: sub.id,
        paddle_customer_id: sub.customer_id ?? tx.customer_id,
        product_id: productId,
        price_id: priceId,
        status: sub.status ?? "active",
        current_period_start: sub.current_billing_period?.starts_at ?? tx.billing_period?.starts_at ?? null,
        current_period_end: sub.current_billing_period?.ends_at ?? tx.billing_period?.ends_at ?? null,
        cancel_at_period_end: sub.scheduled_change?.action === "cancel",
        environment: data.environment,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "paddle_subscription_id" },
    );
    if (error) {
      console.error("Failed to sync checkout subscription:", error.message);
      return { synced: false, status: "error" as const };
    }
    return { synced: true, status: sub.status ?? "active" };
  });