import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canAccessModule, type EnterpriseModule } from "./types";
import { makeSiteAdminMembership, requireEnterpriseSiteAdmin } from "./access";

async function assertModuleAccess(
  supabase: any,
  userId: string,
  companyId: string,
  mod: EnterpriseModule,
) {
  const siteRole = await requireEnterpriseSiteAdmin(supabase, userId);
  const { data: company, error } = await supabase
    .from("enterprise_companies")
    .select("id")
    .eq("id", companyId)
    .maybeSingle();
  if (error || !company) throw new Error("Empresa não encontrada ou acesso negado.");
  const access = makeSiteAdminMembership(companyId, siteRole);
  if (!canAccessModule(access, mod)) throw new Error(`Sem permissão para o módulo ${mod}.`);
}

async function logAudit(
  supabase: any,
  companyId: string,
  userId: string,
  email: string,
  action: string,
  module: EnterpriseModule,
  entityType: string,
  entityId: string,
  details: Record<string, unknown> = {},
) {
  await supabase.from("enterprise_audit_logs").insert({
    company_id: companyId,
    actor_user_id: userId,
    actor_email: email,
    action,
    module,
    entity_type: entityType,
    entity_id: entityId,
    source: "crm",
    details,
  });
}

// --- COMMERCIAL ---
export const listCommercialItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "comercial");
    const { data: rows, error } = await context.supabase
      .from("enterprise_commercial_items")
      .select("*")
      .eq("company_id", data.companyId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error("Erro ao listar registros comerciais.");
    return rows ?? [];
  });

export const saveCommercialItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        id: z.string().uuid().optional(),
        kind: z.enum(["client", "lead", "deal", "proposal", "contract", "goal"]),
        title: z.string().trim().min(1, "Informe o título.").max(140),
        account_name: z.string().trim().max(100).default(""),
        contact_name: z.string().trim().max(100).default(""),
        contact_email: z.string().trim().max(120).default(""),
        contact_phone: z.string().trim().max(40).default(""),
        stage: z.enum(["novo", "qualificacao", "proposta", "negociacao", "ganho", "perdido"]).default("novo"),
        status: z.string().trim().max(30).default("ativo"),
        value_cents: z.number().int().min(0).default(0),
        probability_pct: z.number().int().min(0).max(100).default(50),
        owner_name: z.string().trim().max(80).default(""),
        due_date: z.string().nullable().default(null),
        notes: z.string().trim().max(2000).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "comercial");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const payload = {
      kind: data.kind,
      title: data.title,
      account_name: data.account_name,
      contact_name: data.contact_name,
      contact_email: data.contact_email,
      contact_phone: data.contact_phone,
      stage: data.stage,
      status: data.status,
      value_cents: data.value_cents,
      probability_pct: data.probability_pct,
      owner_name: data.owner_name,
      due_date: data.due_date || null,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await context.supabase
        .from("enterprise_commercial_items")
        .update(patchOrSelf(payload))
        .eq("id", data.id)
        .eq("company_id", data.companyId);
      if (error) throw new Error("Não foi possível atualizar o registro comercial.");
      await logAudit(context.supabase, data.companyId, context.userId, email, "update_commercial", "comercial", data.kind, data.id, { title: data.title });
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase
      .from("enterprise_commercial_items")
      .insert({ ...payload, company_id: data.companyId, created_by: context.userId })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não foi possível criar o registro comercial.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "create_commercial", "comercial", data.kind, created.id, { title: data.title });
    return { id: created.id };
  });

export const deleteCommercialItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "comercial");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const { error } = await context.supabase
      .from("enterprise_commercial_items")
      .delete()
      .eq("id", data.id)
      .eq("company_id", data.companyId);
    if (error) throw new Error("Não foi possível excluir o registro.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "delete_commercial", "comercial", "commercial", data.id);
    return { ok: true };
  });

// --- OPERATIONS (GESTÃO EMPRESARIAL) ---
export const listOperationsItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "empresarial");
    const { data: rows, error } = await context.supabase
      .from("enterprise_operations_items")
      .select("*")
      .eq("company_id", data.companyId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error("Erro ao listar registros empresariais.");
    return rows ?? [];
  });

export const saveOperationsItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        id: z.string().uuid().optional(),
        kind: z.enum(["marketing", "support", "post_sale", "product", "inventory", "supplier", "purchase"]),
        title: z.string().trim().min(1, "Informe o título.").max(140),
        category: z.string().trim().max(60).default(""),
        partner_name: z.string().trim().max(100).default(""),
        status: z.string().trim().max(30).default("ativo"),
        quantity: z.number().int().min(0).default(0),
        min_quantity: z.number().int().min(0).default(0),
        unit_price_cents: z.number().int().min(0).default(0),
        total_cents: z.number().int().min(0).default(0),
        due_date: z.string().nullable().default(null),
        notes: z.string().trim().max(2000).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "empresarial");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const total = data.total_cents > 0 ? data.total_cents : data.quantity * data.unit_price_cents;
    const payload = {
      kind: data.kind,
      title: data.title,
      category: data.category,
      partner_name: data.partner_name,
      status: data.status,
      quantity: data.quantity,
      min_quantity: data.min_quantity,
      unit_price_cents: data.unit_price_cents,
      total_cents: total,
      due_date: data.due_date || null,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await context.supabase
        .from("enterprise_operations_items")
        .update(payload)
        .eq("id", data.id)
        .eq("company_id", data.companyId);
      if (error) throw new Error("Não foi possível atualizar o registro empresarial.");
      await logAudit(context.supabase, data.companyId, context.userId, email, "update_operations", "empresarial", data.kind, data.id, { title: data.title });
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase
      .from("enterprise_operations_items")
      .insert({ ...payload, company_id: data.companyId, created_by: context.userId })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não foi possível criar o registro empresarial.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "create_operations", "empresarial", data.kind, created.id, { title: data.title });
    return { id: created.id };
  });

export const deleteOperationsItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "empresarial");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const { error } = await context.supabase
      .from("enterprise_operations_items")
      .delete()
      .eq("id", data.id)
      .eq("company_id", data.companyId);
    if (error) throw new Error("Não foi possível excluir o registro.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "delete_operations", "empresarial", "operations", data.id);
    return { ok: true };
  });

// --- FINANCE ---
export const listFinanceEntries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "financeiro");
    const { data: rows, error } = await context.supabase
      .from("enterprise_finance_entries")
      .select("*")
      .eq("company_id", data.companyId)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Erro ao listar lançamentos financeiros.");
    return rows ?? [];
  });

export const saveFinanceEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        id: z.string().uuid().optional(),
        kind: z.enum(["invoice", "revenue", "expense", "charge"]),
        title: z.string().trim().min(1, "Informe a descrição.").max(140),
        category: z.string().trim().max(60).default(""),
        counterparty: z.string().trim().max(100).default(""),
        amount_cents: z.number().int().min(0),
        status: z.enum(["pendente", "pago", "atrasado", "cancelado"]).default("pendente"),
        due_date: z.string().nullable().default(null),
        paid_at: z.string().nullable().default(null),
        notes: z.string().trim().max(2000).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "financeiro");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const payload = {
      kind: data.kind,
      title: data.title,
      category: data.category,
      counterparty: data.counterparty,
      amount_cents: data.amount_cents,
      status: data.status,
      due_date: data.due_date || null,
      paid_at: data.status === "pago" ? data.paid_at || new Date().toISOString().slice(0, 10) : null,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await context.supabase
        .from("enterprise_finance_entries")
        .update(payload)
        .eq("id", data.id)
        .eq("company_id", data.companyId);
      if (error) throw new Error("Não foi possível atualizar o lançamento.");
      await logAudit(context.supabase, data.companyId, context.userId, email, "update_finance", "financeiro", data.kind, data.id, { title: data.title, status: data.status });
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase
      .from("enterprise_finance_entries")
      .insert({ ...payload, company_id: data.companyId, created_by: context.userId })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não foi possível criar o lançamento.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "create_finance", "financeiro", data.kind, created.id, { title: data.title, amount_cents: data.amount_cents });
    return { id: created.id };
  });

export const deleteFinanceEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "financeiro");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const { error } = await context.supabase
      .from("enterprise_finance_entries")
      .delete()
      .eq("id", data.id)
      .eq("company_id", data.companyId);
    if (error) throw new Error("Não foi possível excluir o lançamento.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "delete_finance", "financeiro", "finance", data.id);
    return { ok: true };
  });

// --- ADMINISTRATIVE ---
export const listAdminItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "administrativo");
    const { data: rows, error } = await context.supabase
      .from("enterprise_admin_items")
      .select("*")
      .eq("company_id", data.companyId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error("Erro ao listar registros administrativos.");
    return rows ?? [];
  });

export const saveAdminItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        id: z.string().uuid().optional(),
        kind: z.enum(["department", "employee", "project", "task", "automation"]),
        title: z.string().trim().min(1, "Informe o título.").max(140),
        department: z.string().trim().max(60).default(""),
        assignee_name: z.string().trim().max(100).default(""),
        assignee_email: z.string().trim().max(120).default(""),
        status: z.string().trim().max(30).default("ativo"),
        priority: z.enum(["baixa", "media", "alta", "critica"]).default("media"),
        progress_pct: z.number().int().min(0).max(100).default(0),
        due_date: z.string().nullable().default(null),
        notes: z.string().trim().max(2000).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "administrativo");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const payload = {
      kind: data.kind,
      title: data.title,
      department: data.department,
      assignee_name: data.assignee_name,
      assignee_email: data.assignee_email,
      status: data.status,
      priority: data.priority,
      progress_pct: data.progress_pct,
      due_date: data.due_date || null,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await context.supabase
        .from("enterprise_admin_items")
        .update(payload)
        .eq("id", data.id)
        .eq("company_id", data.companyId);
      if (error) throw new Error("Não foi possível atualizar o registro administrativo.");
      await logAudit(context.supabase, data.companyId, context.userId, email, "update_admin", "administrativo", data.kind, data.id, { title: data.title });
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase
      .from("enterprise_admin_items")
      .insert({ ...payload, company_id: data.companyId, created_by: context.userId })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não foi possível criar o registro administrativo.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "create_admin", "administrativo", data.kind, created.id, { title: data.title });
    return { id: created.id };
  });

export const deleteAdminItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, context.userId, data.companyId, "administrativo");
    const email = typeof context.claims?.email === "string" ? context.claims.email : "";
    const { error } = await context.supabase
      .from("enterprise_admin_items")
      .delete()
      .eq("id", data.id)
      .eq("company_id", data.companyId);
    if (error) throw new Error("Não foi possível excluir o registro.");
    await logAudit(context.supabase, data.companyId, context.userId, email, "delete_admin", "administrativo", "admin", data.id);
    return { ok: true };
  });

function patchOrSelf<T>(v: T): T {
  return v;
}