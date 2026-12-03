import type { BillingCycle, BrucePlanKey } from "@/lib/bw/plans";

export const BRUCE_PIX_KEY = "+5521979288752";
export const BRUCE_PIX_KEY_DISPLAY = "(21) 97928-8752";
export const BRUCE_PIX_MERCHANT_NAME = "BRUCE";
export const BRUCE_PIX_MERCHANT_CITY = "RIO DE JANEIRO";

function emvField(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

function sanitizeAscii(text: string, maxLen: number): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .\-+/]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= (payload.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export interface BuildPixBrCodeInput {
  key?: string;
  merchantName?: string;
  merchantCity?: string;
  amountBrl: number;
  txid: string;
  description?: string;
}

export function buildPixBrCode({
  key = BRUCE_PIX_KEY,
  merchantName = BRUCE_PIX_MERCHANT_NAME,
  merchantCity = BRUCE_PIX_MERCHANT_CITY,
  amountBrl,
  txid,
  description,
}: BuildPixBrCodeInput): string {
  if (!Number.isFinite(amountBrl) || amountBrl <= 0) {
    throw new Error("Valor do Pix deve ser maior que zero.");
  }
  const cleanKey = key.trim();
  if (!cleanKey) {
    throw new Error("Chave Pix inválida.");
  }
  const cleanTxid = txid.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 25) || "BRUCEPIX";
  const cleanName = sanitizeAscii(merchantName, 25) || "BRUCE";
  const cleanCity = sanitizeAscii(merchantCity, 15) || "RIO DE JANEIRO";
  const cleanDesc = description ? sanitizeAscii(description, 25) : "";

  let merchantAccount = emvField("00", "br.gov.bcb.pix") + emvField("01", cleanKey);
  if (cleanDesc) {
    merchantAccount += emvField("02", cleanDesc);
  }

  const additionalData = emvField("05", cleanTxid);
  const basePayload =
    emvField("00", "01") +
    emvField("26", merchantAccount) +
    emvField("52", "0000") +
    emvField("53", "986") +
    emvField("54", amountBrl.toFixed(2)) +
    emvField("58", "BR") +
    emvField("59", cleanName) +
    emvField("60", cleanCity) +
    emvField("62", additionalData) +
    "6304";

  return basePayload + crc16Ccitt(basePayload);
}

export function verifyPixBrCodeCrc(brcode: string): boolean {
  if (brcode.length < 12) return false;
  const prefix = brcode.slice(0, -4);
  const expected = brcode.slice(-4).toUpperCase();
  if (!prefix.endsWith("6304")) return false;
  return crc16Ccitt(prefix) === expected;
}

export function generatePixTxid(planKey: Exclude<BrucePlanKey, "free">, cycle: BillingCycle): string {
  const planTag = planKey === "enterprise" ? "ENT" : "PRO";
  const cycleTag = cycle === "year" ? "A" : "M";
  const timePart = Date.now().toString(36).toUpperCase().slice(-7);
  const randPart = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, "0");
  return `BRUCE${planTag}${cycleTag}${timePart}${randPart}`.slice(0, 25);
}

export function computePixPeriodEnd(start: Date, cycle: BillingCycle): string {
  const next = new Date(start.getTime());
  if (cycle === "year") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next.toISOString();
}

export function formatBrlCurrency(amount: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(amount);
}