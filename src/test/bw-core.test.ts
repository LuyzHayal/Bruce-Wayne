import { describe, expect, it } from "vitest";
import {
  credCost,
  credState,
  defMeta,
  evaluateMathExpr,
  parseBackupImport,
  parseMoney,
  searchAll,
  seedPages,
  streak,
} from "@/lib/bw/utils";
import { renderMarkdown } from "@/lib/bw/markdown";
import {
  BRUCE_PLANS,
  computeCreditsOverview,
  getPlanByKey,
  isSubscriptionEntitled,
  resolvePlanFromSubscription,
} from "@/lib/bw/plans";

describe("Protocolo Bruce Wayne core rules", () => {
  it("evaluates mathematical expressions safely with precedence and powers", () => {
    expect(evaluateMathExpr("2 + 3 * 4")).toBe(14);
    expect(evaluateMathExpr("(10 + 5) / 3")).toBe(5);
    expect(evaluateMathExpr("2^10")).toBe(1024);
    expect(evaluateMathExpr("15,5 * 2")).toBe(31);
    expect(() => evaluateMathExpr("10 / 0")).toThrow();
    expect(() => evaluateMathExpr("alert(1)")).toThrow();
  });

  it("parses Brazilian and decimal currency inputs", () => {
    expect(parseMoney("R$ 1.250,50")).toBe(1250.5);
    expect(parseMoney("45,90")).toBe(45.9);
    expect(parseMoney(-100)).toBe(100);
  });

  it("computes consecutive habit streaks", () => {
    expect(streak({ days: ["2026-11-28", "2026-11-29", "2026-11-30"] }, "2026-11-30")).toBe(3);
    expect(streak({ days: ["2026-11-28", "2026-11-29"] }, "2026-11-30")).toBe(2);
    expect(streak({ days: ["2026-11-20"] }, "2026-11-30")).toBe(0);
  });

  it("calculates credit tiers and monthly limits", () => {
    expect(credCost("quick", false)).toBe(1);
    expect(credCost("default", false)).toBe(2);
    expect(credCost("complex", false)).toBe(5);
    expect(credCost("complex", true)).toBe(1);

    const meta = defMeta();
    expect(credState(meta, false)).toEqual({ used: 0, limit: 100, left: 100 });
    expect(credState(meta, true)).toEqual({ used: 0, limit: 2000, left: 2000 });
    expect(credState(meta, 10000)).toEqual({ used: 0, limit: 10000, left: 10000 });
  });

  it("enforces BRUCE subscription tiers, pricing, and grace periods", () => {
    const pro = getPlanByKey("pro");
    const enterprise = getPlanByKey("enterprise");
    expect(BRUCE_PLANS.map((p) => p.key)).toEqual(["free", "pro", "enterprise"]);
    expect(pro.monthlyPriceBrl).toBe(49);
    expect(pro.yearlyPriceBrl).toBe(490);
    expect(pro.monthlyCredits).toBe(2000);
    expect(enterprise.monthlyPriceBrl).toBe(149);
    expect(enterprise.yearlyPriceBrl).toBe(1490);
    expect(enterprise.monthlyCredits).toBe(10000);

    const now = Date.parse("2026-11-30T12:00:00Z");
    const activePro = {
      status: "active",
      product_id: "bruce_pro",
      price_id: "bruce_pro_monthly",
      current_period_end: "2026-12-30T12:00:00Z",
    };
    expect(isSubscriptionEntitled(activePro, now)).toBe(true);
    expect(resolvePlanFromSubscription(activePro, now)).toBe("pro");

    // Canceled subscription retains access until current_period_end
    const canceledGrace = {
      status: "canceled",
      product_id: "bruce_enterprise",
      price_id: "bruce_enterprise_yearly",
      current_period_end: "2026-12-10T00:00:00Z",
    };
    expect(resolvePlanFromSubscription(canceledGrace, now)).toBe("enterprise");

    // Expired canceled subscription falls back to free
    const expired = {
      ...canceledGrace,
      current_period_end: "2026-11-01T00:00:00Z",
    };
    expect(isSubscriptionEntitled(expired, now)).toBe(false);
    expect(resolvePlanFromSubscription(expired, now)).toBe("free");
  });

  it("grants unlimited credits to owner accounts and flags exhausted standard accounts", () => {
    const ownerCredits = computeCreditsOverview(500, 100, true);
    expect(ownerCredits.unlimited).toBe(true);
    expect(ownerCredits.exhausted).toBe(false);

    const activeFree = computeCreditsOverview(40, 100, false);
    expect(activeFree.unlimited).toBe(false);
    expect(activeFree.left).toBe(60);
    expect(activeFree.exhausted).toBe(false);
    expect(activeFree.percentUsed).toBe(40);

    const exhaustedFree = computeCreditsOverview(100, 100, false);
    expect(exhaustedFree.unlimited).toBe(false);
    expect(exhaustedFree.left).toBe(0);
    expect(exhaustedFree.exhausted).toBe(true);
    expect(exhaustedFree.percentUsed).toBe(100);

    // Upgrading from exhausted FREE (100/100) to active PRO immediately unlocks 1,900 remaining credits
    const upgradedPro = computeCreditsOverview(100, getPlanByKey("pro").monthlyCredits, false);
    expect(upgradedPro.limit).toBe(2000);
    expect(upgradedPro.left).toBe(1900);
    expect(upgradedPro.exhausted).toBe(false);
  });

  it("renders Markdown with wiki links, code blocks, and tasks", () => {
    const pages = seedPages();
    const html = renderMarkdown("## Plano\n- [ ] Revisar [[Método Cornell]]\n```js\nconst x = 1;\n```", pages);
    expect(html).toContain("<h2>Plano</h2>");
    expect(html).toContain('class="wl"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("bw-copy-code");
  });

  it("searches across pages, categories, routine, and notes", () => {
    const pages = seedPages();
    const results = searchAll("cornell", pages, ["Programação", "Métodos de estudo"], [], []);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.title).toBe("Método Cornell");
  });

  it("imports Protocolo Bruce Wayne JSON backup format", () => {
    const backup = JSON.stringify({
      meta: { name: "Peterson", cats: ["Física", "IA"] },
      paginas: [{ id: "p1", categoria: "IA", titulo: "Agentes", conteudo: "Notas" }],
      rotina: [{ id: "r1", type: "habito", title: "Treinar", days: ["2026-11-30"] }],
      conversas: [{ titulo: "Teste", mensagens: [{ role: "user", content: "Oi" }] }],
    });
    const parsed = parseBackupImport(backup);
    expect(parsed.pages).toHaveLength(1);
    expect(parsed.pages[0]?.title).toBe("Agentes");
    expect(parsed.rots).toHaveLength(1);
    expect(parsed.convs).toHaveLength(1);
    expect(parsed.meta?.name).toBe("Peterson");
  });
});