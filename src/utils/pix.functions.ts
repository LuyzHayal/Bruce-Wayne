import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireSiteAdmin } from "@/lib/admin";
import { getPlanByKey } from "@/lib/bw/plans";
import {
  BRUCE_PIX_KEY,
  BRUCE_PIX_KEY_DISPLAY,
  buildPixBrCode,
  computePixPeriodEnd,
  generatePixTxid,
} from "@/lib/pix";

export interface PixOrderDto {
  id: string;
  txid: string;
  planKey: "pro" | "enterprise";
  planName: string;
  cycle: "month" | "year";
  amountBrl: number;
  pixKey: string;
  pixKeyDisplay: string;
  brcode: string;
  status: string;
  payerNote: string | null;
  createdAt: string;
  reportedAt: string | null;
  approvedAt: string | null;
}

export const createPixOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        planKey: z.enum(["pro", "enterprise"]),
        cycle: z.enum(["month", "year"]),
        environment: z.enum(["live", "sandbox"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PixOrderDto> => {
    const plan = getPlanByKey(data.planKey);
    const amountBrl = data.cycle === "year" ? plan.yearlyPriceBrl : plan.monthlyPriceBrl;
    if (!plan.productId || !plan.priceIds || amountBrl <= 0) {
      throw new Error("Plano inválido para pagamento via Pix.");
    }

    const txid = generatePixTxid(data.planKey, data.cycle);
    const description = `${plan.name} ${data.cycle === "year" ? "ANUAL" : "MENSAL"}`;
    const brcode = buildPixBrCode({
      key: BRUCE_PIX_KEY,
      amountBrl,
      txid,
      description,
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inserted, error } = await supabaseAdmin
      .from("pix_payment_orders")
      .insert({
        txid,
        user_id: context.userId,
        plan_key: data.planKey,
        cycle: data.cycle,
        amount_brl: amountBrl,
        pix_key: BRUCE_PIX_KEY,
        brcode,
        environment: "live",
        status: "pending",
      })
      .select("id, txid, plan_key, cycle, amount_brl, pix_key, brcode, status, payer_note, created_at, reported_at, approved_at")
      .single();

    if (error || !inserted) {
      throw new Error("Não foi possível gerar o QR Code Pix agora.");
    }

    return {
      id: inserted.id,
      txid: inserted.txid,
      planKey: inserted.plan_key === "enterprise" ? "enterprise" : "pro",
      planName: plan.name,
      cycle: inserted.cycle === "year" ? "year" : "month",
      amountBrl: Number(inserted.amount_brl),
      pixKey: inserted.pix_key,
      pixKeyDisplay: BRUCE_PIX_KEY_DISPLAY,
      brcode: inserted.brcode,
      status: inserted.status,
      payerNote: inserted.payer_note,
      createdAt: inserted.created_at,
      reportedAt: inserted.reported_at,
      approvedAt: inserted.approved_at,
    };
  });

export const reportPixOrderPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        payerNote: z.string().trim().max(180).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nowIso = new Date().toISOString();
    const { data: updated, error } = await supabaseAdmin
      .from("pix_payment_orders")
      .update({
        status: "reported_paid",
        payer_note: data.payerNote && data.payerNote.length > 0 ? data.payerNote : null,
        reported_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .in("status", ["pending", "reported_paid"])
      .select("id, status, reported_at")
      .maybeSingle();

    if (error || !updated) {
      throw new Error("Pedido Pix não encontrado ou já finalizado.");
    }
    return { ok: true, status: updated.status, reportedAt: updated.reported_at };
  });

export const getMyPixOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ environment: z.enum(["live", "sandbox"]).optional() }).optional().parse(input),
  )
  .handler(async ({ context }): Promise<PixOrderDto[]> => {
    const { data: rows, error } = await context.supabase
      .from("pix_payment_orders")
      .select("id, txid, plan_key, cycle, amount_brl, pix_key, brcode, status, payer_note, created_at, reported_at, approved_at")
      .eq("user_id", context.userId)
      .eq("environment", "live")
      .order("created_at", { ascending: false })
      .limit(5);

    if (error || !rows) return [];
    return rows.map((row) => {
      const planKey = row.plan_key === "enterprise" ? "enterprise" : "pro";
      return {
        id: row.id,
        txid: row.txid,
        planKey,
        planName: getPlanByKey(planKey).name,
        cycle: row.cycle === "year" ? "year" : "month",
        amountBrl: Number(row.amount_brl),
        pixKey: row.pix_key,
        pixKeyDisplay: BRUCE_PIX_KEY_DISPLAY,
        brcode: row.brcode,
        status: row.status,
        payerNote: row.payer_note,
        createdAt: row.created_at,
        reportedAt: row.reported_at,
        approvedAt: row.approved_at,
      };
    });
  });

export const reviewPixOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        decision: z.enum(["approve", "reject"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const [owner, admin] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    requireSiteAdmin(owner, admin);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error: fetchError } = await supabaseAdmin
      .from("pix_payment_orders")
      .select("id, txid, user_id, plan_key, cycle, environment, status")
      .eq("id", data.orderId)
      .maybeSingle();

    if (fetchError || !order) {
      throw new Error("Pedido Pix não encontrado.");
    }
    if (order.status === "approved") {
      return { ok: true, status: "approved", currentPeriodEnd: null };
    }

    const now = new Date();
    const nowIso = now.toISOString();

    if (data.decision === "reject") {
      const { error: rejectErr } = await supabaseAdmin
        .from("pix_payment_orders")
        .update({ status: "rejected", approved_by: context.userId, updated_at: nowIso })
        .eq("id", order.id);
      if (rejectErr) throw new Error("Não foi possível recusar o pedido Pix.");
      return { ok: true, status: "rejected", currentPeriodEnd: null };
    }

    const planKey = order.plan_key === "enterprise" ? "enterprise" : "pro";
    const cycle = order.cycle === "year" ? "year" : "month";
    const plan = getPlanByKey(planKey);
    if (!plan.productId || !plan.priceIds) {
      throw new Error("Configuração do plano indisponível.");
    }
    const periodEndIso = computePixPeriodEnd(now, cycle);
    const priceId = cycle === "year" ? plan.priceIds.year : plan.priceIds.month;

    const { error: subError } = await supabaseAdmin.from("subscriptions").upsert(
      {
        user_id: order.user_id,
        paddle_customer_id: `pix_${order.user_id}`,
        paddle_subscription_id: `pix_${order.txid}`,
        product_id: plan.productId,
        price_id: priceId,
        status: "active",
        environment: order.environment,
        current_period_start: nowIso,
        current_period_end: periodEndIso,
        cancel_at_period_end: false,
        updated_at: nowIso,
      },
      { onConflict: "paddle_subscription_id" },
    );
    if (subError) {
      throw new Error("Não foi possível liberar a assinatura para este pagamento Pix.");
    }

    const { error: approveErr } = await supabaseAdmin
      .from("pix_payment_orders")
      .update({
        status: "approved",
        approved_at: nowIso,
        approved_by: context.userId,
        updated_at: nowIso,
      })
      .eq("id", order.id);
    if (approveErr) {
      throw new Error("Assinatura liberada, mas falhou ao atualizar o status do pedido Pix.");
    }

    return { ok: true, status: "approved", currentPeriodEnd: periodEndIso };
  });