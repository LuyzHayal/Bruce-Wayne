import {
  defaultModulePermissions,
  type EnterpriseCompanyDTO,
  type EnterpriseModule,
  type EnterpriseRole,
} from "./types";

export type SiteAdminRole = "owner" | "admin";

export function isSiteAdminRole(role: unknown): role is SiteAdminRole {
  return role === "owner" || role === "admin";
}

export async function getSiteAdminRole(supabase: any, userId: string): Promise<SiteAdminRole | null> {
  const [owner, admin] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "owner" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
  ]);
  if (owner.error || admin.error) throw new Error("Não foi possível validar seu acesso administrativo.");
  if (owner.data === true) return "owner";
  if (admin.data === true) return "admin";
  return null;
}

export async function requireEnterpriseSiteAdmin(supabase: any, userId: string): Promise<SiteAdminRole> {
  const role = await getSiteAdminRole(supabase, userId);
  if (!role) throw new Error("Acesso restrito a proprietários e administradores do site.");
  return role;
}

export function siteAdminPermissions(): Record<EnterpriseModule, boolean> {
  return defaultModulePermissions(true);
}

export function makeSiteAdminMembership(companyId: string, role: SiteAdminRole, membershipId?: string) {
  return {
    id: membershipId ?? `site-admin:${companyId}`,
    companyId,
    role: role as EnterpriseRole,
    crmAccessEnabled: true,
    isActive: true,
    revokedAt: null,
    permissions: siteAdminPermissions(),
  };
}

/** Site administrators can operate every company, while ordinary members cannot enter the CRM. */
export async function listSiteAdminCompanies(
  supabase: any,
  userId: string,
  role: SiteAdminRole,
): Promise<EnterpriseCompanyDTO[]> {
  const [companiesRes, membershipsRes] = await Promise.all([
    supabase.from("enterprise_companies").select("id, name, slug, segment, document, owner_user_id").order("name"),
    supabase
      .from("enterprise_memberships")
      .select("company_id, department, job_title")
      .eq("user_id", userId),
  ]);
  if (companiesRes.error || membershipsRes.error) throw new Error("Não foi possível carregar as empresas do CRM.");
  const membershipByCompany = new Map<string, { department?: string; job_title?: string }>(
    (membershipsRes.data ?? []).map((row: any) => [String(row.company_id), row]),
  );
  return (companiesRes.data ?? []).map((company: any) => {
    const membership = membershipByCompany.get(String(company.id));
    return {
      id: String(company.id),
      name: String(company.name),
      slug: String(company.slug),
      segment: String(company.segment ?? ""),
      document: String(company.document ?? ""),
      ownerUserId: String(company.owner_user_id),
      role,
      crmAccessEnabled: true,
      department: String(membership?.department ?? "Administração do site"),
      jobTitle: String(membership?.job_title ?? (role === "owner" ? "Proprietário do site" : "Administrador do site")),
      permissions: siteAdminPermissions(),
    };
  });
}
