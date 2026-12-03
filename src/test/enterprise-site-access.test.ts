import { describe, expect, it } from "vitest";
import { isSiteAdminRole, makeSiteAdminMembership } from "@/lib/enterprise/access";
import { canAccessModule, hasCrmAccess } from "@/lib/enterprise/types";
import { canSeeOwnerArea } from "@/lib/bw/plans";

describe("CRM site-level access", () => {
  it("allows only site owners and administrators to access the CRM", () => {
    expect(isSiteAdminRole("owner")).toBe(true);
    expect(isSiteAdminRole("admin")).toBe(true);
    expect(isSiteAdminRole("manager")).toBe(false);
    expect(isSiteAdminRole("employee")).toBe(false);
    expect(isSiteAdminRole("user")).toBe(false);
    expect(isSiteAdminRole(null)).toBe(false);
  });

  it("gives an authorized site owner every CRM module", () => {
    const access = makeSiteAdminMembership("company-1", "owner");
    expect(hasCrmAccess(access)).toBe(true);
    expect(canAccessModule(access, "comercial")).toBe(true);
    expect(canAccessModule(access, "financeiro")).toBe(true);
    expect(canAccessModule(access, "auditoria")).toBe(true);
  });

  it("shows the owner area entry only to owners and admins while hiding it from members", () => {
    expect(canSeeOwnerArea(true)).toBe(true);
    expect(canSeeOwnerArea(false)).toBe(false);
  });
});
