import { describe, expect, it } from "vitest";
import {
  canAccessModule,
  computeAdminMetrics,
  computeCommercialMetrics,
  computeFinanceMetrics,
  computeOperationsMetrics,
  hasCrmAccess,
  normalizePermissions,
  parseBrlToCents,
} from "@/lib/enterprise/types";

describe("BRUCE ENTERPRISE RBAC and module permissions", () => {
  it("grants full CRM and all-module access to an active owner", () => {
    const owner = {
      role: "owner" as const,
      crmAccessEnabled: false,
      isActive: true,
      revokedAt: null,
      permissions: normalizePermissions({}, "owner"),
    };
    expect(hasCrmAccess(owner)).toBe(true);
    expect(canAccessModule(owner, "comercial")).toBe(true);
    expect(canAccessModule(owner, "financeiro")).toBe(true);
    expect(canAccessModule(owner, "auditoria")).toBe(true);
  });

  it("restricts admins strictly to owner-granted modules and blocks ungranted ones", () => {
    const admin = {
      role: "admin" as const,
      crmAccessEnabled: true,
      isActive: true,
      revokedAt: null,
      permissions: normalizePermissions({ comercial: true, financeiro: false }, "admin"),
    };
    expect(hasCrmAccess(admin)).toBe(true);
    expect(canAccessModule(admin, "comercial")).toBe(true);
    expect(canAccessModule(admin, "financeiro")).toBe(false);
    expect(canAccessModule(admin, "auditoria")).toBe(false);
  });

  it("blocks managers when crmAccessEnabled is false and blocks employees and common users always", () => {
    expect(
      hasCrmAccess({
        role: "manager",
        crmAccessEnabled: false,
        isActive: true,
        permissions: { comercial: true },
      }),
    ).toBe(false);
    expect(
      hasCrmAccess({
        role: "employee",
        crmAccessEnabled: true,
        isActive: true,
        permissions: { comercial: true },
      }),
    ).toBe(false);
    expect(
      hasCrmAccess({
        role: "user",
        crmAccessEnabled: true,
        isActive: true,
        permissions: { comercial: true },
      }),
    ).toBe(false);
  });

  it("enforces immediate revocation when isActive is false or revokedAt is set", () => {
    const revoked = {
      role: "admin" as const,
      crmAccessEnabled: true,
      isActive: false,
      revokedAt: "2026-12-01T00:00:00Z",
      permissions: normalizePermissions({ comercial: true }, "admin"),
    };
    expect(hasCrmAccess(revoked)).toBe(false);
    expect(canAccessModule(revoked, "comercial")).toBe(false);
  });
});

describe("BRUCE ENTERPRISE metrics and currency helpers", () => {
  it("parses Brazilian currency strings into integer cents safely", () => {
    expect(parseBrlToCents("R$ 15.250,50")).toBe(1525050);
    expect(parseBrlToCents("100")).toBe(10000);
    expect(parseBrlToCents("-50")).toBe(0);
    expect(parseBrlToCents("abc")).toBe(0);
  });

  it("computes commercial funnel conversion, open pipeline and weighted forecast", () => {
    const m = computeCommercialMetrics([
      { kind: "client", stage: "ganho", status: "ativo", value_cents: 0, probability_pct: 100 },
      { kind: "deal", stage: "proposta", status: "ativo", value_cents: 1000000, probability_pct: 50 },
      { kind: "deal", stage: "ganho", status: "ativo", value_cents: 2000000, probability_pct: 100 },
      { kind: "deal", stage: "perdido", status: "inativo", value_cents: 500000, probability_pct: 0 },
    ]);
    expect(m.clients).toBe(1);
    expect(m.openDeals).toBe(1);
    expect(m.pipelineCents).toBe(1000000);
    expect(m.weightedForecastCents).toBe(500000);
    expect(m.wonCents).toBe(2000000);
    expect(m.conversionRate).toBe(50);
  });

  it("computes finance cashflow and operations/admin summaries", () => {
    const fin = computeFinanceMetrics([
      { kind: "invoice", status: "pago", amount_cents: 500000 },
      { kind: "expense", status: "pago", amount_cents: 180000 },
      { kind: "charge", status: "atrasado", amount_cents: 70000 },
    ]);
    expect(fin.billedCents).toBe(500000);
    expect(fin.netCashflowCents).toBe(320000);
    expect(fin.overdueChargesCents).toBe(70000);

    const ops = computeOperationsMetrics([
      { kind: "inventory", status: "ativo", quantity: 3, min_quantity: 5, total_cents: 0 },
      { kind: "support", status: "ativo", quantity: 1, min_quantity: 0, total_cents: 0 },
    ]);
    expect(ops.lowStockItems).toBe(1);
    expect(ops.openTickets).toBe(1);

    const adm = computeAdminMetrics([
      { kind: "task", status: "concluido", progress_pct: 100 },
      { kind: "task", status: "ativo", progress_pct: 40 },
    ]);
    expect(adm.productivityPct).toBe(50);
    expect(adm.openTasks).toBe(1);
  });
});