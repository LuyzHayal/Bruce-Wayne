import { describe, expect, it } from "vitest";
import { requireSiteAdmin } from "@/lib/admin";

describe("site administration access", () => {
  it("allows a verified owner", () => {
    expect(() => requireSiteAdmin({ data: true, error: null }, { data: false, error: null })).not.toThrow();
  });
  it("allows a verified administrator", () => {
    expect(() => requireSiteAdmin({ data: false, error: null }, { data: true, error: null })).not.toThrow();
  });
  it("denies ordinary users and unverifiable roles", () => {
    expect(() => requireSiteAdmin({ data: false, error: null }, { data: false, error: null })).toThrow();
    expect(() => requireSiteAdmin({ data: true, error: null }, { data: null, error: new Error("failed") })).toThrow();
    expect(() => requireSiteAdmin({ data: "true", error: null }, { data: null, error: null })).toThrow();
  });
});