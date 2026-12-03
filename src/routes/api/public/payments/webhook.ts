import { createFileRoute } from "@tanstack/react-router";
import type { PaddleEnv } from "@/lib/paddle.server";
import type { TablesUpdate } from "@/integrations/supabase/types";

interface PaddleWebhookItem {
  price?: { id?: string; importMeta?: { externalId?: string | null } | null };
  product?: { id?: string; importMeta?: { externalId?: string | null } | null };
}

interface PaddleSubscriptionPayload {
  id?: string;
  customerId?: string;
  subscriptionId?: string;
  status?: string;
  items?: PaddleWebhookItem[];
  currentBillingPeriod?: { startsAt?: string; endsAt?: string } | null;
  billingPeriod?: { startsAt?: string; endsAt?: string } | null;
  scheduledChange?: { action?: string } | null;
  customData?: { userId?: string } | null;
}

async function handleSubscriptionCreated(data: PaddleSubscriptionPayload, env: PaddleEnv) {
  const userId = data.customData?.userId;
  if (!userId || !data.id || !data.customerId) {
    console.error("Webhook subscription.created missing userId, id, or customerId");
    return;
  }

  const item = data.items?.[0];
  const priceId = item?.price?.importMeta?.externalId ?? null;
  const productId = item?.product?.importMeta?.externalId ?? null;
  if (!priceId || !productId) {
    console.warn("Skipping subscription: missing importMeta.externalId", {
      rawPriceId: item?.price?.id,
      rawProductId: item?.product?.id,
    });
    return;
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      paddle_subscription_id: data.id,
      paddle_customer_id: data.customerId,
      product_id: productId,
      price_id: priceId,
      status: data.status ?? "active",
      current_period_start: data.currentBillingPeriod?.startsAt ?? null,
      current_period_end: data.currentBillingPeriod?.endsAt ?? null,
      cancel_at_period_end: data.scheduledChange?.action === "cancel",
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "paddle_subscription_id" },
  );
  if (error) console.error("Failed to upsert subscription:", error.message);
}

async function handleSubscriptionUpdated(data: PaddleSubscriptionPayload, env: PaddleEnv) {
  if (!data.id) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const item = data.items?.[0];
  const priceId = item?.price?.importMeta?.externalId ?? undefined;
  const productId = item?.product?.importMeta?.externalId ?? undefined;
  const userId = data.customData?.userId;

  if (userId && data.customerId && priceId && productId) {
    const { error } = await supabaseAdmin.from("subscriptions").upsert(
      {
        user_id: userId,
        paddle_subscription_id: data.id,
        paddle_customer_id: data.customerId,
        product_id: productId,
        price_id: priceId,
        status: data.status ?? "active",
        current_period_start: data.currentBillingPeriod?.startsAt ?? null,
        current_period_end: data.currentBillingPeriod?.endsAt ?? null,
        cancel_at_period_end: data.scheduledChange?.action === "cancel",
        environment: env,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "paddle_subscription_id" },
    );
    if (error) console.error("Failed to upsert subscription on update:", error.message);
    return;
  }

  const patch: TablesUpdate<"subscriptions"> = {
    status: data.status ?? "active",
    current_period_start: data.currentBillingPeriod?.startsAt ?? null,
    current_period_end: data.currentBillingPeriod?.endsAt ?? null,
    cancel_at_period_end: data.scheduledChange?.action === "cancel",
    updated_at: new Date().toISOString(),
  };
  if (priceId) patch.price_id = priceId;
  if (productId) patch.product_id = productId;

  const { error } = await supabaseAdmin
    .from("subscriptions")
    .update(patch)
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env);
  if (error) console.error("Failed to update subscription:", error.message);
}

async function handleSubscriptionCanceled(data: PaddleSubscriptionPayload, env: PaddleEnv) {
  if (!data.id) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("subscriptions")
    .update({
      status: "canceled",
      cancel_at_period_end: false,
      updated_at: new Date().toISOString(),
    })
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env);
  if (error) console.error("Failed to cancel subscription:", error.message);
}

async function handleTransactionCompleted(data: PaddleSubscriptionPayload, env: PaddleEnv) {
  const subscriptionId = data.subscriptionId;
  const userId = data.customData?.userId;
  if (!subscriptionId || !userId || !data.customerId) return;
  const item = data.items?.[0];
  const priceId = item?.price?.importMeta?.externalId ?? null;
  const productId = item?.product?.importMeta?.externalId ?? null;
  if (!priceId || !productId) return;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      paddle_subscription_id: subscriptionId,
      paddle_customer_id: data.customerId,
      product_id: productId,
      price_id: priceId,
      status: "active",
      current_period_start: data.billingPeriod?.startsAt ?? null,
      current_period_end: data.billingPeriod?.endsAt ?? null,
      cancel_at_period_end: false,
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "paddle_subscription_id" },
  );
  if (error) console.error("Failed to sync subscription from transaction.completed:", error.message);
}

async function handleWebhook(req: Request, env: PaddleEnv) {
  const { EventName, verifyWebhook } = await import("@/lib/paddle.server");
  const event = await verifyWebhook(req, env);
  const payload = event.data as unknown as PaddleSubscriptionPayload;

  switch (event.eventType) {
    case EventName.SubscriptionCreated:
    case EventName.SubscriptionActivated:
      await handleSubscriptionCreated(payload, env);
      break;
    case EventName.SubscriptionUpdated:
      await handleSubscriptionUpdated(payload, env);
      break;
    case EventName.SubscriptionCanceled:
      await handleSubscriptionCanceled(payload, env);
      break;
    case EventName.TransactionCompleted:
      await handleTransactionCompleted(payload, env);
      break;
    default:
      console.log("Unhandled payment event:", event.eventType);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const rawEnv = url.searchParams.get("env");
        const env: PaddleEnv = rawEnv === "live" ? "live" : "sandbox";
        try {
          await handleWebhook(request, env);
          return Response.json({ received: true });
        } catch (err) {
          console.error("Payment webhook error:", err);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});