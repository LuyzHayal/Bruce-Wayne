import { describe, expect, it } from "vitest";
import { BRUCE_PLANS, isPixSubscriptionId, pickBestSubscription, resolvePlanFromSubscription } from "@/lib/bw/plans";
import {
  BRUCE_PIX_KEY,
  buildPixBrCode,
  computePixPeriodEnd,
  crc16Ccitt,
  generatePixTxid,
  verifyPixBrCodeCrc,
} from "@/lib/pix";

describe("Pix BR Code generator for (21) 97928-8752", () => {
  it("computes standard CRC16-CCITT (0x1021, init 0xFFFF)", () => {
    expect(crc16Ccitt("123456789")).toBe("29B1");
  });

  it("uses the configured owner Pix phone key +5521979288752", () => {
    expect(BRUCE_PIX_KEY).toBe("+5521979288752");
  });

  it("generates valid EMVCo BR Codes with exact amounts for every paid BRUCE plan", () => {
    const paidPlans = BRUCE_PLANS.filter((p) => p.key !== "free");
    expect(paidPlans.map((p) => p.key)).toEqual(["pro", "enterprise"]);

    const expectedCases = [
      { amount: 49, tag: "540549.00", txid: "BRUCEPROM12345" },
      { amount: 490, tag: "5406490.00", txid: "BRUCEPROA12345" },
      { amount: 149, tag: "5406149.00", txid: "BRUCEENTM12345" },
      { amount: 1490, tag: "54071490.00", txid: "BRUCEENTA12345" },
    ];

    for (const c of expectedCases) {
      const code = buildPixBrCode({ amountBrl: c.amount, txid: c.txid });
      expect(code.startsWith("000201")).toBe(true);
      expect(code).toContain("br.gov.bcb.pix");
      expect(code).toContain("+5521979288752");
      expect(code).toContain("5303986");
      expect(code).toContain(c.tag);
      expect(code).toContain("5802BR");
      expect(code).toContain(c.txid);
      expect(verifyPixBrCodeCrc(code)).toBe(true);
    }
  });

  it("rejects non-positive amounts and detects corrupted CRC", () => {
    expect(() => buildPixBrCode({ amountBrl: 0, txid: "TEST1" })).toThrow();
    expect(() => buildPixBrCode({ amountBrl: -10, txid: "TEST1" })).toThrow();
    const valid = buildPixBrCode({ amountBrl: 100, txid: "TESTCRC" });
    const corrupted = valid.slice(0, -1) + (valid.endsWith("0") ? "1" : "0");
    expect(verifyPixBrCodeCrc(corrupted)).toBe(false);
  });

  it("generates Bacen-compliant alphanumeric txids and accurate renewal dates", () => {
    const txid = generatePixTxid("pro", "month");
    expect(txid).toMatch(/^[A-Z0-9]{1,25}$/);
    expect(txid.startsWith("BRUCEPROM")).toBe(true);

    const start = new Date("2026-12-01T12:00:00.000Z");
    expect(computePixPeriodEnd(start, "month")).toBe("2027-01-01T12:00:00.000Z");
    expect(computePixPeriodEnd(start, "year")).toBe("2027-12-01T12:00:00.000Z");
  });

  it("recognizes live Pix subscriptions even when card checkout runs in sandbox", () => {
    const future = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const livePixSub = {
      status: "active",
      product_id: "bruce_pro",
      price_id: "bruce_pro_monthly",
      current_period_end: future,
      environment: "live",
      paddle_subscription_id: "pix_BRUCEPROM2026ABC",
    };
    const sandboxSub = {
      status: "canceled",
      product_id: "bruce_pro",
      price_id: "bruce_pro_monthly",
      current_period_end: "2025-01-01T00:00:00.000Z",
      environment: "sandbox",
      paddle_subscription_id: "sub_sandbox_old",
    };

    expect(isPixSubscriptionId(livePixSub.paddle_subscription_id)).toBe(true);
    expect(isPixSubscriptionId(sandboxSub.paddle_subscription_id)).toBe(false);
    const chosen = pickBestSubscription([sandboxSub, livePixSub], "sandbox");
    expect(chosen?.paddle_subscription_id).toBe("pix_BRUCEPROM2026ABC");
    expect(resolvePlanFromSubscription(chosen)).toBe("pro");
  });
});