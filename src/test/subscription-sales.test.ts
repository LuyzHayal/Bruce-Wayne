import { describe, expect, it } from "vitest";
import { nextPayment, requireSalesOwner, salesPlan } from "@/lib/subscription-sales";

describe("owner subscription sales access", () => {
  it("allows only server-verified owners and administrators", () => {
    expect(() => requireSalesOwner({ data: true, error: null })).not.toThrow();
    expect(() => requireSalesOwner({ data: false, error: null }, { data: true, error: null })).not.toThrow();
    expect(() => requireSalesOwner({ data: false, error: null })).toThrow();
    expect(() => requireSalesOwner({ data: false, error: null }, { data: false, error: null })).toThrow();
    expect(() => requireSalesOwner({ data: null, error: null })).toThrow();
    expect(() => requireSalesOwner({ data: true, error: new Error("RPC failed") })).toThrow();
  });
  it("shows the purchased PRO plan independently of access expiry", () => {
    expect(salesPlan("bruce_pro", "bruce_pro_monthly")).toBe("BRUCE PRO");
    expect(salesPlan("bruce_enterprise", "bruce_enterprise_yearly")).toBe("BRUCE ENTERPRISE");
  });
  it("shows the next renewal only for subscriptions with renewal enabled", () => {
    const sub = { status: "active", current_period_end: "2027-01-01T00:00:00Z", cancel_at_period_end: false };
    expect(nextPayment(sub)).toBe("2027-01-01T00:00:00Z");
    expect(nextPayment({ ...sub, cancel_at_period_end: true })).toBeNull();
    expect(nextPayment({ ...sub, status: "canceled" })).toBeNull();
    expect(nextPayment({ ...sub, status: "paused" })).toBeNull();
  });
});