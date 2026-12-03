export type EnterpriseRole = "owner" | "admin" | "manager" | "employee" | "user";

export type EnterpriseModule =
  | "comercial"
  | "empresarial"
  | "financeiro"
  | "administrativo"
  | "inteligencia"
  | "auditoria";

export type ModulePermissions = Record<EnterpriseModule, boolean>;

export const ALL_ENTERPRISE_MODULES: EnterpriseModule[] = [
  "comercial",
  "empresarial",
  "financeiro",
  "administrativo",
  "inteligencia",
  "auditoria",
];

export const ROLE_LABELS: Record<EnterpriseRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  manager: "Gerente",
  employee: "Funcionário",
  user: "Usuário comum",
};

export const MODULE_LABELS: Record<EnterpriseModule, { label: string; short: string; description: string }> = {
  comercial: {
    label: "Gestão Comercial",
    short: "Comercial",
    description: "CRM de clientes, leads, funil de vendas, negociações, propostas, contratos e metas.",
  },
  empresarial: {
    label: "Gestão Empresarial",
    short: "Empresarial",
    description: "Marketing, atendimento, pós-venda, produtos, estoque, fornecedores e compras.",
  },
  financeiro: {
    label: "Gestão Financeira",
    short: "Financeiro",
    description: "Faturamento, receitas e despesas, fluxo de caixa, cobranças e relatórios financeiros.",
  },
  administrativo: {
    label: "Gestão Administrativa",
    short: "Administrativo",
    description: "Funcionários, departamentos, cargos e permissões, projetos, tarefas, produtividade e auditoria.",
  },
  inteligencia: {
    label: "Inteligência Empresarial",
    short: "Inteligência",
    description: "Relatórios automáticos, indicadores, oportunidades, recomendações estratégicas e previsões com o BRUCE.",
  },
  auditoria: {
    label: "Auditoria e Acessos",
    short: "Auditoria",
    description: "Registro de operações, histórico de acessos e auditoria de alterações.",
  },
};

export type CommercialKind = "client" | "lead" | "deal" | "proposal" | "contract" | "goal";
export type CommercialStage = "novo" | "qualificacao" | "proposta" | "negociacao" | "ganho" | "perdido";
export type OperationsKind = "marketing" | "support" | "post_sale" | "product" | "inventory" | "supplier" | "purchase";
export type FinanceKind = "invoice" | "revenue" | "expense" | "charge";
export type FinanceStatus = "pendente" | "pago" | "atrasado" | "cancelado";
export type AdminKind = "department" | "employee" | "project" | "task" | "automation";

export interface EnterpriseCompanyDTO {
  id: string;
  name: string;
  slug: string;
  segment: string;
  document: string;
  ownerUserId: string;
  role: EnterpriseRole;
  crmAccessEnabled: boolean;
  department: string;
  jobTitle: string;
  permissions: ModulePermissions;
}

export interface PendingInviteDTO {
  id: string;
  companyId: string;
  companyName: string;
  email: string;
  role: EnterpriseRole;
  department: string;
  expiresAt: string;
}

export interface EnterpriseSessionDTO {
  authorized: boolean;
  siteAdmin: boolean;
  siteRole: "owner" | "admin" | null;
  userId: string;
  userEmail: string;
  canCreateCompany: boolean;
  companies: EnterpriseCompanyDTO[];
  pendingInvites: PendingInviteDTO[];
}

export interface MembershipLike {
  role: EnterpriseRole;
  crmAccessEnabled: boolean;
  isActive: boolean;
  revokedAt?: string | null;
  permissions: Partial<Record<EnterpriseModule, boolean>> | null | undefined;
}

export function defaultModulePermissions(all = false): ModulePermissions {
  return {
    comercial: all,
    empresarial: all,
    financeiro: all,
    administrativo: all,
    inteligencia: all,
    auditoria: all,
  };
}

export function normalizePermissions(
  raw: unknown,
  role: EnterpriseRole,
): ModulePermissions {
  if (role === "owner") return defaultModulePermissions(true);
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    comercial: obj["comercial"] === true,
    empresarial: obj["empresarial"] === true,
    financeiro: obj["financeiro"] === true,
    administrativo: obj["administrativo"] === true,
    inteligencia: obj["inteligencia"] === true,
    auditoria: obj["auditoria"] === true,
  };
}

export function hasCrmAccess(m: MembershipLike | null | undefined): boolean {
  if (!m || !m.isActive || m.revokedAt) return false;
  if (m.role === "owner") return true;
  if (m.role === "admin" || m.role === "manager") return m.crmAccessEnabled === true;
  return false;
}

export function canAccessModule(
  m: MembershipLike | null | undefined,
  mod: EnterpriseModule,
): boolean {
  if (!hasCrmAccess(m) || !m) return false;
  if (m.role === "owner") return true;
  return m.permissions?.[mod] === true;
}

export function formatCurrencyCents(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format((cents || 0) / 100);
}

export function parseBrlToCents(raw: string): number {
  const cleaned = raw
    .replace(/[^\d,.-]/g, "")
    .replace(/\.(?=\d{3}(?:\D|$))/g, "")
    .replace(",", ".");
  const n = Number.parseFloat(cleaned);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

export interface CommercialMetricRow {
  kind: string;
  stage: string;
  status: string;
  value_cents: number;
  probability_pct: number;
}

export function computeCommercialMetrics(rows: CommercialMetricRow[]) {
  const clients = rows.filter((r) => r.kind === "client").length;
  const leads = rows.filter((r) => r.kind === "lead").length;
  const deals = rows.filter((r) => r.kind === "deal" || r.kind === "lead");
  const openPipeline = deals.filter((r) => r.stage !== "ganho" && r.stage !== "perdido");
  const won = deals.filter((r) => r.stage === "ganho");
  const lost = deals.filter((r) => r.stage === "perdido");
  const closedCount = won.length + lost.length;
  const conversionRate = closedCount > 0 ? Math.round((won.length / closedCount) * 100) : 0;
  const pipelineCents = openPipeline.reduce((acc, r) => acc + (r.value_cents || 0), 0);
  const weightedForecastCents = openPipeline.reduce(
    (acc, r) => acc + Math.round((r.value_cents || 0) * (Math.min(100, Math.max(0, r.probability_pct || 0)) / 100)),
    0,
  );
  const wonCents = won.reduce((acc, r) => acc + (r.value_cents || 0), 0);
  const contractsActive = rows.filter((r) => r.kind === "contract" && r.status !== "cancelado").length;
  const proposalsOpen = rows.filter((r) => r.kind === "proposal" && r.status !== "cancelado").length;
  return {
    clients,
    leads,
    openDeals: openPipeline.length,
    wonDeals: won.length,
    conversionRate,
    pipelineCents,
    weightedForecastCents,
    wonCents,
    contractsActive,
    proposalsOpen,
  };
}

export interface FinanceMetricRow {
  kind: string;
  status: string;
  amount_cents: number;
}

export function computeFinanceMetrics(rows: FinanceMetricRow[]) {
  let billedCents = 0;
  let revenuePaidCents = 0;
  let expensePaidCents = 0;
  let pendingReceivableCents = 0;
  let overdueChargesCents = 0;
  let pendingPayableCents = 0;

  for (const r of rows) {
    const amt = r.amount_cents || 0;
    if (r.status === "cancelado") continue;
    if (r.kind === "invoice") {
      billedCents += amt;
      if (r.status === "pago") revenuePaidCents += amt;
      else pendingReceivableCents += amt;
    } else if (r.kind === "revenue") {
      if (r.status === "pago") revenuePaidCents += amt;
      else pendingReceivableCents += amt;
    } else if (r.kind === "charge") {
      if (r.status === "pago") revenuePaidCents += amt;
      else if (r.status === "atrasado") overdueChargesCents += amt;
      else pendingReceivableCents += amt;
    } else if (r.kind === "expense") {
      if (r.status === "pago") expensePaidCents += amt;
      else pendingPayableCents += amt;
    }
  }

  return {
    billedCents,
    revenuePaidCents,
    expensePaidCents,
    netCashflowCents: revenuePaidCents - expensePaidCents,
    pendingReceivableCents,
    overdueChargesCents,
    pendingPayableCents,
  };
}

export interface OperationsMetricRow {
  kind: string;
  status: string;
  quantity: number;
  min_quantity: number;
  total_cents: number;
}

export function computeOperationsMetrics(rows: OperationsMetricRow[]) {
  const activeCampaigns = rows.filter((r) => r.kind === "marketing" && r.status === "ativo").length;
  const openTickets = rows.filter((r) => (r.kind === "support" || r.kind === "post_sale") && r.status !== "concluido").length;
  const productsCount = rows.filter((r) => r.kind === "product").length;
  const lowStockItems = rows.filter((r) => r.kind === "inventory" && r.quantity <= r.min_quantity).length;
  const suppliersCount = rows.filter((r) => r.kind === "supplier").length;
  const purchasesTotalCents = rows
    .filter((r) => r.kind === "purchase" && r.status !== "cancelado")
    .reduce((acc, r) => acc + (r.total_cents || 0), 0);

  return {
    activeCampaigns,
    openTickets,
    productsCount,
    lowStockItems,
    suppliersCount,
    purchasesTotalCents,
  };
}

export interface AdminMetricRow {
  kind: string;
  status: string;
  progress_pct: number;
}

export function computeAdminMetrics(rows: AdminMetricRow[]) {
  const employees = rows.filter((r) => r.kind === "employee" && r.status !== "inativo").length;
  const departments = rows.filter((r) => r.kind === "department").length;
  const activeProjects = rows.filter((r) => r.kind === "project" && r.status !== "concluido").length;
  const tasks = rows.filter((r) => r.kind === "task");
  const doneTasks = tasks.filter((r) => r.status === "concluido").length;
  const productivityPct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
  const activeAutomations = rows.filter((r) => r.kind === "automation" && r.status === "ativo").length;

  return {
    employees,
    departments,
    activeProjects,
    openTasks: tasks.length - doneTasks,
    doneTasks,
    productivityPct,
    activeAutomations,
  };
}