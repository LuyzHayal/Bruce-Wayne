import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json, TablesUpdate } from "@/integrations/supabase/types";
import {
  getSiteAdminRole,
  isSiteAdminRole,
  listSiteAdminCompanies,
  makeSiteAdminMembership,
  requireEnterpriseSiteAdmin,
} from "./access";
import {
  canAccessModule,
  computeAdminMetrics,
  computeCommercialMetrics,
  computeFinanceMetrics,
  computeOperationsMetrics,
  formatCurrencyCents,
  hasCrmAccess,
  type EnterpriseModule,
  type EnterpriseRole,
  type EnterpriseSessionDTO,
  type PendingInviteDTO,
} from "./types";

const ModulePermsSchema = z.object({
  comercial: z.boolean(),
  empresarial: z.boolean(),
  financeiro: z.boolean(),
  administrativo: z.boolean(),
  inteligencia: z.boolean(),
  auditoria: z.boolean(),
});

function slugifyCompany(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "empresa"}-${suffix}`;
}

async function resolveMembership(supabase: any, userId: string, companyId: string) {
  const siteRole = await requireEnterpriseSiteAdmin(supabase, userId);
  const [companyRes, membershipRes] = await Promise.all([
    supabase.from("enterprise_companies").select("id").eq("id", companyId).maybeSingle(),
    supabase
      .from("enterprise_memberships")
      .select("id")
      .eq("company_id", companyId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (companyRes.error || membershipRes.error) throw new Error("Não foi possível validar o acesso ao CRM.");
  if (!companyRes.data) return null;
  return makeSiteAdminMembership(companyId, siteRole, membershipRes.data?.id as string | undefined);
}

export const getEnterpriseSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ recordAccess: z.boolean().optional() }).optional().parse(data),
  )
  .handler(async ({ data, context }): Promise<EnterpriseSessionDTO> => {
    const { supabase, userId, claims } = context;
    const userEmail = typeof claims?.email === "string" ? claims.email : "";
    const siteRole = await getSiteAdminRole(supabase, userId);

    if (!siteRole) {
      return {
        authorized: false,
        siteAdmin: false,
        siteRole: null,
        userId,
        userEmail,
        canCreateCompany: false,
        companies: [],
        pendingInvites: [],
      };
    }

    const [companies, invitesRes] = await Promise.all([
      listSiteAdminCompanies(supabase, userId, siteRole),
      userEmail
        ? supabase
            .from("enterprise_invites")
            .select("id, company_id, email, role, department, expires_at, enterprise_companies(name)")
            .eq("status", "pending")
            .eq("email", userEmail.toLowerCase())
            .gt("expires_at", new Date().toISOString())
        : Promise.resolve({ data: [] }),
    ]);

    const pendingInvites: PendingInviteDTO[] = (invitesRes.data ?? []).map((inv: any) => {
      const comp = inv.enterprise_companies as unknown as { name?: string } | null;
      return {
        id: inv.id,
        companyId: inv.company_id,
        companyName: comp?.name ?? "Empresa BRUCE Enterprise",
        email: inv.email,
        role: inv.role as EnterpriseRole,
        department: inv.department,
        expiresAt: inv.expires_at,
      };
    });

    if (data?.recordAccess && companies[0]) {
      await supabase.from("enterprise_audit_logs").insert({
        company_id: companies[0].id,
        actor_user_id: userId,
        actor_email: userEmail,
        action: "access_crm",
        module: "auditoria",
        entity_type: "session",
        entity_id: companies[0].id,
        source: "auth",
        details: { role: siteRole, source: "site_admin" },
      });
    }

    return {
      authorized: companies.length > 0,
      siteAdmin: true,
      siteRole,
      userId,
      userEmail,
      canCreateCompany: true,
      companies,
      pendingInvites,
    };
  });

export const createEnterpriseCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        name: z.string().trim().min(2, "Informe o nome da empresa.").max(80),
        segment: z.string().trim().max(80).default(""),
        document: z.string().trim().max(32).default(""),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const userEmail = typeof claims?.email === "string" ? claims.email : "";
    await requireEnterpriseSiteAdmin(supabase, userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: company, error: compErr } = await supabaseAdmin
      .from("enterprise_companies")
      .insert({
        name: data.name,
        slug: slugifyCompany(data.name),
        segment: data.segment,
        document: data.document,
        owner_user_id: userId,
      })
      .select("id, name, slug")
      .single();
    if (compErr || !company) {
      throw new Error("Não foi possível criar a empresa agora.");
    }

    const { error: memErr } = await supabaseAdmin.from("enterprise_memberships").insert({
      company_id: company.id,
      user_id: userId,
      user_email: userEmail,
      display_name: "Proprietário",
      role: "owner",
      crm_access_enabled: true,
      department: "Diretoria",
      job_title: "Proprietário",
      module_permissions: {
        comercial: true,
        empresarial: true,
        financeiro: true,
        administrativo: true,
        inteligencia: true,
        auditoria: true,
      },
      is_active: true,
    });
    if (memErr) throw new Error("Empresa criada, mas falhou ao registrar o proprietário.");

    await supabaseAdmin.from("enterprise_audit_logs").insert({
      company_id: company.id,
      actor_user_id: userId,
      actor_email: userEmail,
      action: "create_company",
      module: "administrativo",
      entity_type: "company",
      entity_id: company.id,
      source: "crm",
      details: { name: company.name },
    });

    return { id: company.id, name: company.name };
  });

export const acceptEnterpriseInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ inviteId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    await requireEnterpriseSiteAdmin(supabase, userId);
    const userEmail = typeof claims?.email === "string" ? claims.email.toLowerCase() : "";
    if (!userEmail) throw new Error("Conta sem e-mail verificado.");

    // RLS guarantees the caller can only read their own pending non-expired invite
    const { data: invite, error } = await supabase
      .from("enterprise_invites")
      .select("*")
      .eq("id", data.inviteId)
      .eq("status", "pending")
      .maybeSingle();

    if (error || !invite || invite.email.toLowerCase() !== userEmail) {
      throw new Error("Convite inválido, expirado ou não pertence à sua conta.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: upErr } = await supabaseAdmin.from("enterprise_memberships").upsert(
      {
        company_id: invite.company_id,
        user_id: userId,
        user_email: userEmail,
        display_name: userEmail.split("@")[0] ?? "Membro",
        role: invite.role,
        crm_access_enabled: invite.crm_access_enabled,
        department: invite.department,
        job_title: invite.job_title,
        module_permissions: invite.module_permissions,
        is_active: true,
        revoked_at: null,
        revoked_by: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "company_id,user_id" },
    );
    if (upErr) throw new Error("Não foi possível ativar seu acesso.");

    await supabaseAdmin
      .from("enterprise_invites")
      .update({
        status: "accepted",
        accepted_by: userId,
        accepted_at: new Date().toISOString(),
      })
      .eq("id", invite.id);

    await supabaseAdmin.from("enterprise_audit_logs").insert({
      company_id: invite.company_id,
      actor_user_id: userId,
      actor_email: userEmail,
      action: "accept_invite",
      module: "administrativo",
      entity_type: "invite",
      entity_id: invite.id,
      source: "auth",
      details: { role: invite.role, department: invite.department },
    });

    return { companyId: invite.company_id };
  });

export const getEnterpriseDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ companyId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const membership = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!hasCrmAccess(membership)) throw new Error("Acesso negado ao BRUCE ENTERPRISE.");

    const canCom = canAccessModule(membership, "comercial") || canAccessModule(membership, "inteligencia");
    const canEmp = canAccessModule(membership, "empresarial") || canAccessModule(membership, "inteligencia");
    const canFin = canAccessModule(membership, "financeiro") || canAccessModule(membership, "inteligencia");
    const canAdm = canAccessModule(membership, "administrativo") || canAccessModule(membership, "inteligencia");
    const canAud = canAccessModule(membership, "auditoria");

    const [comRes, empRes, finRes, admRes, audRes] = await Promise.all([
      canCom
        ? context.supabase
            .from("enterprise_commercial_items")
            .select("kind, stage, status, value_cents, probability_pct")
            .eq("company_id", data.companyId)
        : Promise.resolve({ data: null }),
      canEmp
        ? context.supabase
            .from("enterprise_operations_items")
            .select("kind, status, quantity, min_quantity, total_cents")
            .eq("company_id", data.companyId)
        : Promise.resolve({ data: null }),
      canFin
        ? context.supabase
            .from("enterprise_finance_entries")
            .select("kind, status, amount_cents")
            .eq("company_id", data.companyId)
        : Promise.resolve({ data: null }),
      canAdm
        ? context.supabase
            .from("enterprise_admin_items")
            .select("kind, status, progress_pct")
            .eq("company_id", data.companyId)
        : Promise.resolve({ data: null }),
      canAud
        ? context.supabase
            .from("enterprise_audit_logs")
            .select("id, actor_email, action, module, entity_type, source, created_at")
            .eq("company_id", data.companyId)
            .order("created_at", { ascending: false })
            .limit(8)
        : Promise.resolve({ data: null }),
    ]);

    return {
      commercial: comRes.data ? computeCommercialMetrics(comRes.data) : null,
      operations: empRes.data ? computeOperationsMetrics(empRes.data) : null,
      finance: finRes.data ? computeFinanceMetrics(finRes.data) : null,
      admin: admRes.data ? computeAdminMetrics(admRes.data) : null,
      recentAudit: audRes.data ?? [],
    };
  });

export const listCompanyMembersAndInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ companyId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const membership = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!membership || !isSiteAdminRole(membership.role)) {
      throw new Error("Apenas o proprietário pode gerenciar acessos e permissões.");
    }

    const [membersRes, invitesRes] = await Promise.all([
      context.supabase
        .from("enterprise_memberships")
        .select("*")
        .eq("company_id", data.companyId)
        .order("created_at", { ascending: true }),
      context.supabase
        .from("enterprise_invites")
        .select("*")
        .eq("company_id", data.companyId)
        .order("created_at", { ascending: false }),
    ]);

    return {
      members: membersRes.data ?? [],
      invites: invitesRes.data ?? [],
    };
  });

export const createCompanyInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        email: z.string().trim().email("E-mail inválido."),
        role: z.enum(["admin", "manager", "employee"]),
        crmAccessEnabled: z.boolean(),
        department: z.string().trim().max(60).default(""),
        jobTitle: z.string().trim().max(60).default(""),
        permissions: ModulePermsSchema,
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const membership = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!membership || !isSiteAdminRole(membership.role)) {
      throw new Error("Apenas o proprietário pode criar convites.");
    }
    const userEmail = typeof context.claims?.email === "string" ? context.claims.email : "";
    const effectiveCrm = data.role === "employee" ? false : data.crmAccessEnabled;

    const { data: created, error } = await context.supabase
      .from("enterprise_invites")
      .insert({
        company_id: data.companyId,
        email: data.email.toLowerCase(),
        role: data.role,
        crm_access_enabled: effectiveCrm,
        department: data.department,
        job_title: data.jobTitle,
        module_permissions: data.permissions as unknown as NonNullable<Json>,
        invited_by: context.userId,
      })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não foi possível enviar o convite.");

    await context.supabase.from("enterprise_audit_logs").insert({
      company_id: data.companyId,
      actor_user_id: context.userId,
      actor_email: userEmail,
      action: "create_invite",
      module: "administrativo",
      entity_type: "invite",
      entity_id: created.id,
      source: "crm",
      details: { email: data.email.toLowerCase(), role: data.role, crmAccessEnabled: effectiveCrm },
    });

    return { id: created.id };
  });

export const updateMemberPermissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        membershipId: z.string().uuid(),
        role: z.enum(["admin", "manager", "employee"]),
        crmAccessEnabled: z.boolean(),
        department: z.string().trim().max(60),
        jobTitle: z.string().trim().max(60),
        permissions: ModulePermsSchema,
        isActive: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const caller = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!caller || !isSiteAdminRole(caller.role)) {
      throw new Error("Apenas o proprietário pode alterar permissões.");
    }
    if (caller.id === data.membershipId) {
      throw new Error("Não é possível rebaixar o próprio proprietário.");
    }
    const userEmail = typeof context.claims?.email === "string" ? context.claims.email : "";
    const effectiveCrm = data.role === "employee" ? false : data.crmAccessEnabled;

    const { error } = await context.supabase
      .from("enterprise_memberships")
      .update({
        role: data.role,
        crm_access_enabled: effectiveCrm,
        department: data.department,
        job_title: data.jobTitle,
        module_permissions: data.permissions as unknown as NonNullable<Json>,
        is_active: data.isActive,
        revoked_at: data.isActive ? null : new Date().toISOString(),
        revoked_by: data.isActive ? null : context.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.membershipId)
      .eq("company_id", data.companyId);
    if (error) throw new Error("Falha ao atualizar permissões do membro.");

    await context.supabase.from("enterprise_audit_logs").insert({
      company_id: data.companyId,
      actor_user_id: context.userId,
      actor_email: userEmail,
      action: data.isActive ? "update_permissions" : "revoke_access",
      module: "administrativo",
      entity_type: "membership",
      entity_id: data.membershipId,
      source: "crm",
      details: { role: data.role, crmAccessEnabled: effectiveCrm, isActive: data.isActive },
    });

    return { ok: true };
  });

export const cancelCompanyInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ companyId: z.string().uuid(), inviteId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const caller = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!caller || !isSiteAdminRole(caller.role)) throw new Error("Apenas o proprietário pode revogar convites.");
    const userEmail = typeof context.claims?.email === "string" ? context.claims.email : "";

    const { error } = await context.supabase
      .from("enterprise_invites")
      .update({ status: "revoked" })
      .eq("id", data.inviteId)
      .eq("company_id", data.companyId);
    if (error) throw new Error("Falha ao cancelar convite.");

    await context.supabase.from("enterprise_audit_logs").insert({
      company_id: data.companyId,
      actor_user_id: context.userId,
      actor_email: userEmail,
      action: "revoke_invite",
      module: "administrativo",
      entity_type: "invite",
      entity_id: data.inviteId,
      source: "crm",
      details: {},
    });
    return { ok: true };
  });

export const updateCompanySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        name: z.string().trim().min(2).max(80),
        segment: z.string().trim().max(80),
        document: z.string().trim().max(32),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const caller = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!caller || !isSiteAdminRole(caller.role)) {
      throw new Error("Apenas o proprietário pode editar as configurações da empresa.");
    }
    const userEmail = typeof context.claims?.email === "string" ? context.claims.email : "";
    const { error } = await context.supabase
      .from("enterprise_companies")
      .update({
        name: data.name,
        segment: data.segment,
        document: data.document,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.companyId);
    if (error) throw new Error("Falha ao salvar configurações da empresa.");

    await context.supabase.from("enterprise_audit_logs").insert({
      company_id: data.companyId,
      actor_user_id: context.userId,
      actor_email: userEmail,
      action: "update_company_settings",
      module: "administrativo",
      entity_type: "company",
      entity_id: data.companyId,
      source: "crm",
      details: { name: data.name, segment: data.segment },
    });
    return { ok: true };
  });

export const listAuditLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ companyId: z.string().uuid(), limit: z.number().int().min(1).max(100).default(50) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const caller = await resolveMembership(context.supabase, context.userId, data.companyId);
    if (!canAccessModule(caller, "auditoria")) {
      throw new Error("Sem permissão para visualizar registros de auditoria.");
    }
    const { data: rows, error } = await context.supabase
      .from("enterprise_audit_logs")
      .select("*")
      .eq("company_id", data.companyId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error("Não foi possível carregar a auditoria.");
    return rows ?? [];
  });

// Unified BRUCE AI Core bridge: strictly enforces RBAC + module permissions and audits every AI operation
export const executeEnterpriseAiTool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        tool: z.enum([
          "consultar_enterprise",
          "criar_registro_enterprise",
          "atualizar_registro_enterprise",
        ]),
        input: z.record(z.string(), z.unknown()),
        companyId: z.string().uuid().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const userEmail = typeof claims?.email === "string" ? claims.email : "";

    const siteRole = await requireEnterpriseSiteAdmin(supabase, userId);
    const companies = await listSiteAdminCompanies(supabase, userId, siteRole);
    const activeList = companies.map((company) => ({
      companyId: company.id,
      companyName: company.name,
      role: company.role,
      crmAccessEnabled: true,
      isActive: true,
      revokedAt: null,
      permissions: company.permissions,
    }));

    const active = data.companyId
      ? activeList.find((m) => m.companyId === data.companyId) ?? null
      : activeList[0] ?? null;

    if (!active) {
      return { ok: false, output: "Você não possui autorização ativa no BRUCE ENTERPRISE para consultar ou alterar dados empresariais." };
    }

    const requireMod = (mod: EnterpriseModule): string | null => {
      if (canAccessModule(active, mod)) return null;
      return `Acesso negado ao módulo "${mod}" do BRUCE ENTERPRISE para o seu perfil (${active.role}).`;
    };

    if (data.tool === "consultar_enterprise") {
      const area = String(data.input["modulo"] ?? "resumo");
      const queryText = String(data.input["consulta"] ?? "").trim().toLowerCase();
      const parts: string[] = [`Empresa: ${active.companyName} (perfil: ${active.role})`];

      const want = (m: EnterpriseModule) => area === "resumo" || area === m;

      if (want("comercial") && (canAccessModule(active, "comercial") || canAccessModule(active, "inteligencia"))) {
        const { data: rows } = await supabase
          .from("enterprise_commercial_items")
          .select("id, kind, title, account_name, stage, status, value_cents, probability_pct, due_date")
          .eq("company_id", active.companyId)
          .order("updated_at", { ascending: false })
          .limit(30);
        const list = rows ?? [];
        const kpi = computeCommercialMetrics(list);
        const filtered = queryText
          ? list.filter((r) => `${r.title} ${r.account_name} ${r.stage}`.toLowerCase().includes(queryText))
          : list.slice(0, 8);
        parts.push(
          `[COMERCIAL] Clientes: ${kpi.clients} | Leads: ${kpi.leads} | Negócios abertos: ${kpi.openDeals} (Pipeline: ${formatCurrencyCents(kpi.pipelineCents)}, Previsão ponderada: ${formatCurrencyCents(kpi.weightedForecastCents)}) | Ganhos: ${kpi.wonDeals} (${formatCurrencyCents(kpi.wonCents)}) | Conversão: ${kpi.conversionRate}% | Propostas: ${kpi.proposalsOpen} | Contratos ativos: ${kpi.contractsActive}`,
        );
        if (filtered.length) {
          parts.push(
            filtered
              .map((r) => `  - [${r.kind}] ${r.title}${r.account_name ? ` (${r.account_name})` : ""} · estágio: ${r.stage} · ${formatCurrencyCents(r.value_cents)} · id:${r.id}`)
              .join("\n"),
          );
        }
      } else if (area === "comercial") {
        return { ok: false, output: requireMod("comercial") ?? "Acesso negado." };
      }

      if (want("empresarial") && (canAccessModule(active, "empresarial") || canAccessModule(active, "inteligencia"))) {
        const { data: rows } = await supabase
          .from("enterprise_operations_items")
          .select("id, kind, title, status, quantity, min_quantity, total_cents, partner_name")
          .eq("company_id", active.companyId)
          .order("updated_at", { ascending: false })
          .limit(30);
        const list = rows ?? [];
        const kpi = computeOperationsMetrics(list);
        parts.push(
          `[EMPRESARIAL] Campanhas ativas: ${kpi.activeCampaigns} | Chamados/pós-venda abertos: ${kpi.openTickets} | Produtos: ${kpi.productsCount} | Itens em estoque crítico: ${kpi.lowStockItems} | Fornecedores: ${kpi.suppliersCount} | Compras: ${formatCurrencyCents(kpi.purchasesTotalCents)}`,
        );
        if (area === "empresarial" && list.length) {
          parts.push(
            list
              .slice(0, 8)
              .map((r) => `  - [${r.kind}] ${r.title} · status: ${r.status} · qtd: ${r.quantity} · id:${r.id}`)
              .join("\n"),
          );
        }
      } else if (area === "empresarial") {
        return { ok: false, output: requireMod("empresarial") ?? "Acesso negado." };
      }

      if (want("financeiro") && (canAccessModule(active, "financeiro") || canAccessModule(active, "inteligencia"))) {
        const { data: rows } = await supabase
          .from("enterprise_finance_entries")
          .select("id, kind, title, counterparty, amount_cents, status, due_date")
          .eq("company_id", active.companyId)
          .order("created_at", { ascending: false })
          .limit(30);
        const list = rows ?? [];
        const kpi = computeFinanceMetrics(list);
        parts.push(
          `[FINANCEIRO] Faturamento: ${formatCurrencyCents(kpi.billedCents)} | Receitas pagas: ${formatCurrencyCents(kpi.revenuePaidCents)} | Despesas pagas: ${formatCurrencyCents(kpi.expensePaidCents)} | Fluxo líquido: ${formatCurrencyCents(kpi.netCashflowCents)} | A receber: ${formatCurrencyCents(kpi.pendingReceivableCents)} | Em atraso: ${formatCurrencyCents(kpi.overdueChargesCents)} | A pagar: ${formatCurrencyCents(kpi.pendingPayableCents)}`,
        );
        if (area === "financeiro" && list.length) {
          parts.push(
            list
              .slice(0, 8)
              .map((r) => `  - [${r.kind}] ${r.title} · ${formatCurrencyCents(r.amount_cents)} · ${r.status} · id:${r.id}`)
              .join("\n"),
          );
        }
      } else if (area === "financeiro") {
        return { ok: false, output: requireMod("financeiro") ?? "Acesso negado." };
      }

      if (want("administrativo") && (canAccessModule(active, "administrativo") || canAccessModule(active, "inteligencia"))) {
        const { data: rows } = await supabase
          .from("enterprise_admin_items")
          .select("id, kind, title, department, assignee_name, status, priority, progress_pct, due_date")
          .eq("company_id", active.companyId)
          .order("updated_at", { ascending: false })
          .limit(30);
        const list = rows ?? [];
        const kpi = computeAdminMetrics(list);
        parts.push(
          `[ADMINISTRATIVO] Funcionários: ${kpi.employees} | Departamentos: ${kpi.departments} | Projetos ativos: ${kpi.activeProjects} | Tarefas abertas: ${kpi.openTasks} | Concluídas: ${kpi.doneTasks} | Produtividade: ${kpi.productivityPct}% | Automações ativas: ${kpi.activeAutomations}`,
        );
        if (area === "administrativo" && list.length) {
          parts.push(
            list
              .slice(0, 8)
              .map((r) => `  - [${r.kind}] ${r.title} (${r.department || "Geral"}) · ${r.status} · ${r.progress_pct}% · id:${r.id}`)
              .join("\n"),
          );
        }
      } else if (area === "administrativo") {
        return { ok: false, output: requireMod("administrativo") ?? "Acesso negado." };
      }

      await supabase.from("enterprise_audit_logs").insert({
        company_id: active.companyId,
        actor_user_id: userId,
        actor_email: userEmail,
        action: "ai_query_enterprise",
        module: area === "resumo" ? "inteligencia" : area,
        entity_type: "query",
        entity_id: area,
        source: "bruce_ai",
        details: { query: queryText.slice(0, 120) },
      });

      return { ok: true, output: parts.join("\n") };
    }

    if (data.tool === "criar_registro_enterprise") {
      const modulo = String(data.input["modulo"] ?? "");
      const tipo = String(data.input["tipo"] ?? "");
      const titulo = String(data.input["titulo"] ?? "").trim().slice(0, 140);
      if (!titulo) return { ok: false, output: "Título obrigatório." };

      if (modulo === "comercial") {
        const denied = requireMod("comercial");
        if (denied) return { ok: false, output: denied };
        const validKinds = ["client", "lead", "deal", "proposal", "contract", "goal"];
        const kind = validKinds.includes(tipo) ? tipo : "lead";
        const valueCents = Math.max(0, Math.round(Number(data.input["valor_reais"] ?? 0) * 100));
        const { data: created, error } = await supabase
          .from("enterprise_commercial_items")
          .insert({
            company_id: active.companyId,
            kind,
            title: titulo,
            account_name: String(data.input["empresa_cliente"] ?? "").slice(0, 80),
            stage: String(data.input["estagio"] ?? "novo").slice(0, 30),
            value_cents: valueCents,
            notes: String(data.input["notas"] ?? "").slice(0, 800),
            created_by: userId,
          })
          .select("id")
          .single();
        if (error || !created) return { ok: false, output: "Falha ao criar registro comercial." };
        await supabase.from("enterprise_audit_logs").insert({
          company_id: active.companyId,
          actor_user_id: userId,
          actor_email: userEmail,
          action: "ai_create_commercial",
          module: "comercial",
          entity_type: kind,
          entity_id: created.id,
          source: "bruce_ai",
          details: { titulo, valueCents },
        });
        return { ok: true, output: `Registro comercial (${kind}) criado: "${titulo}" (id: ${created.id}).` };
      }

      if (modulo === "financeiro") {
        const denied = requireMod("financeiro");
        if (denied) return { ok: false, output: denied };
        const validKinds = ["invoice", "revenue", "expense", "charge"];
        const kind = validKinds.includes(tipo) ? tipo : "revenue";
        const amountCents = Math.max(0, Math.round(Number(data.input["valor_reais"] ?? 0) * 100));
        const rawStatus = String(data.input["status"] ?? "pendente");
        const status = ["pendente", "pago", "atrasado", "cancelado"].includes(rawStatus) ? rawStatus : "pendente";
        const { data: created, error } = await supabase
          .from("enterprise_finance_entries")
          .insert({
            company_id: active.companyId,
            kind,
            title: titulo,
            counterparty: String(data.input["empresa_cliente"] ?? "").slice(0, 80),
            amount_cents: amountCents,
            status,
            notes: String(data.input["notas"] ?? "").slice(0, 800),
            created_by: userId,
          })
          .select("id")
          .single();
        if (error || !created) return { ok: false, output: "Falha ao criar lançamento financeiro." };
        await supabase.from("enterprise_audit_logs").insert({
          company_id: active.companyId,
          actor_user_id: userId,
          actor_email: userEmail,
          action: "ai_create_finance",
          module: "financeiro",
          entity_type: kind,
          entity_id: created.id,
          source: "bruce_ai",
          details: { titulo, amountCents, status },
        });
        return { ok: true, output: `Lançamento financeiro (${kind}) criado: "${titulo}" · ${formatCurrencyCents(amountCents)}.` };
      }

      if (modulo === "administrativo") {
        const denied = requireMod("administrativo");
        if (denied) return { ok: false, output: denied };
        const validKinds = ["department", "employee", "project", "task", "automation"];
        const kind = validKinds.includes(tipo) ? tipo : "task";
        const { data: created, error } = await supabase
          .from("enterprise_admin_items")
          .insert({
            company_id: active.companyId,
            kind,
            title: titulo,
            department: String(data.input["departamento"] ?? "").slice(0, 60),
            assignee_name: String(data.input["responsavel"] ?? "").slice(0, 80),
            status: String(data.input["status"] ?? "ativo").slice(0, 30),
            notes: String(data.input["notas"] ?? "").slice(0, 800),
            created_by: userId,
          })
          .select("id")
          .single();
        if (error || !created) return { ok: false, output: "Falha ao criar registro administrativo." };
        await supabase.from("enterprise_audit_logs").insert({
          company_id: active.companyId,
          actor_user_id: userId,
          actor_email: userEmail,
          action: "ai_create_admin",
          module: "administrativo",
          entity_type: kind,
          entity_id: created.id,
          source: "bruce_ai",
          details: { titulo },
        });
        return { ok: true, output: `Registro administrativo (${kind}) criado: "${titulo}" (id: ${created.id}).` };
      }

      if (modulo === "empresarial") {
        const denied = requireMod("empresarial");
        if (denied) return { ok: false, output: denied };
        const validKinds = ["marketing", "support", "post_sale", "product", "inventory", "supplier", "purchase"];
        const kind = validKinds.includes(tipo) ? tipo : "support";
        const { data: created, error } = await supabase
          .from("enterprise_operations_items")
          .insert({
            company_id: active.companyId,
            kind,
            title: titulo,
            partner_name: String(data.input["empresa_cliente"] ?? "").slice(0, 80),
            status: String(data.input["status"] ?? "ativo").slice(0, 30),
            notes: String(data.input["notas"] ?? "").slice(0, 800),
            created_by: userId,
          })
          .select("id")
          .single();
        if (error || !created) return { ok: false, output: "Falha ao criar registro empresarial." };
        await supabase.from("enterprise_audit_logs").insert({
          company_id: active.companyId,
          actor_user_id: userId,
          actor_email: userEmail,
          action: "ai_create_operations",
          module: "empresarial",
          entity_type: kind,
          entity_id: created.id,
          source: "bruce_ai",
          details: { titulo },
        });
        return { ok: true, output: `Registro empresarial (${kind}) criado: "${titulo}".` };
      }

      return { ok: false, output: "Módulo inválido para criação." };
    }

    // atualizar_registro_enterprise
    const modulo = String(data.input["modulo"] ?? "");
    const id = String(data.input["id"] ?? "").trim();
    if (!id) return { ok: false, output: "Informe o ID do registro a atualizar." };

    if (modulo === "comercial") {
      const denied = requireMod("comercial");
      if (denied) return { ok: false, output: denied };
      const patch: TablesUpdate<"enterprise_commercial_items"> = { updated_at: new Date().toISOString() };
      if (typeof data.input["estagio"] === "string") patch.stage = data.input["estagio"];
      if (typeof data.input["status"] === "string") patch.status = data.input["status"];
      if (typeof data.input["valor_reais"] === "number") {
        patch.value_cents = Math.max(0, Math.round(data.input["valor_reais"] * 100));
      }
      const { error } = await supabase
        .from("enterprise_commercial_items")
        .update(patch)
        .eq("id", id)
        .eq("company_id", active.companyId);
      if (error) return { ok: false, output: "Não foi possível atualizar o registro comercial." };
      await supabase.from("enterprise_audit_logs").insert({
        company_id: active.companyId,
        actor_user_id: userId,
        actor_email: userEmail,
        action: "ai_update_commercial",
        module: "comercial",
        entity_type: "commercial",
        entity_id: id,
        source: "bruce_ai",
        details: patch as unknown as NonNullable<Json>,
      });
      return { ok: true, output: "Registro comercial atualizado com sucesso." };
    }

    if (modulo === "administrativo") {
      const denied = requireMod("administrativo");
      if (denied) return { ok: false, output: denied };
      const patch: TablesUpdate<"enterprise_admin_items"> = { updated_at: new Date().toISOString() };
      if (typeof data.input["status"] === "string") patch.status = data.input["status"];
      if (typeof data.input["progresso"] === "number") {
        patch.progress_pct = Math.min(100, Math.max(0, Math.round(data.input["progresso"])));
      }
      const { error } = await supabase
        .from("enterprise_admin_items")
        .update(patch)
        .eq("id", id)
        .eq("company_id", active.companyId);
      if (error) return { ok: false, output: "Não foi possível atualizar o registro administrativo." };
      await supabase.from("enterprise_audit_logs").insert({
        company_id: active.companyId,
        actor_user_id: userId,
        actor_email: userEmail,
        action: "ai_update_admin",
        module: "administrativo",
        entity_type: "admin",
        entity_id: id,
        source: "bruce_ai",
        details: patch as unknown as NonNullable<Json>,
      });
      return { ok: true, output: "Registro administrativo atualizado com sucesso." };
    }

    if (modulo === "financeiro") {
      const denied = requireMod("financeiro");
      if (denied) return { ok: false, output: denied };
      const rawStatus = String(data.input["status"] ?? "");
      if (!["pendente", "pago", "atrasado", "cancelado"].includes(rawStatus)) {
        return { ok: false, output: "Status financeiro inválido." };
      }
      const { error } = await supabase
        .from("enterprise_finance_entries")
        .update({ status: rawStatus, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("company_id", active.companyId);
      if (error) return { ok: false, output: "Não foi possível atualizar o lançamento financeiro." };
      await supabase.from("enterprise_audit_logs").insert({
        company_id: active.companyId,
        actor_user_id: userId,
        actor_email: userEmail,
        action: "ai_update_finance",
        module: "financeiro",
        entity_type: "finance",
        entity_id: id,
        source: "bruce_ai",
        details: { status: rawStatus },
      });
      return { ok: true, output: "Lançamento financeiro atualizado com sucesso." };
    }

    return { ok: false, output: "Módulo inválido para atualização." };
  });