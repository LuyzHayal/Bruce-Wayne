import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { detectInstallPlatform } from "@/hooks/usePwaInstall";

describe("PWA install support", () => {
  it("detects desktop, Android, and iOS/iPadOS user agents", () => {
    expect(detectInstallPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0")).toBe("desktop");
    expect(detectInstallPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0")).toBe("android");
    expect(detectInstallPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe("ios");
    expect(detectInstallPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("ios");
  });

  it("ships a valid standalone web app manifest with 192 and 512 icons", () => {
    const raw = readFileSync(resolve(process.cwd(), "public/manifest.webmanifest"), "utf8");
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      display: string;
      start_url: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    expect(manifest.name).toBe("Protocolo Bruce Wayne");
    expect(manifest.short_name).toBe("BRUCE");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.some((i) => i.sizes === "192x192")).toBe(true);
    expect(manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
  });
});