import { LANGTAG, VPRESETS, type BwLang, type BwMeta, type BwVoicePreset } from "./types";

const MALE_RE =
  /antonio|antônio|daniel|felipe|thiago|ricardo|jorge|david|james|george|mark|paul|guy|alex|diego|pablo|thomas|henri|stefan|yuri|ichiro|hans|luca|male|masc|neil|ravi/i;
const FEM_RE =
  /female|feminin|francisca|luciana|maria|helena|vit[oó]ria|camila|samantha|karen|victoria|zira|susan|monica|paulina|amelie|anna|elsa|alice|sara|kyoko|yuna|tingting|milena|heloisa/i;

export const WAKE_RE = /\bbr(?:u|ú)(?:c|x|s|ss|k)e?\b|\bbruce\b/i;

export function getPreset(k: string): BwVoicePreset {
  return VPRESETS.find((p) => p.k === k) ?? VPRESETS[0]!;
}

export function getDeviceVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

function voiceScore(v: SpeechSynthesisVoice, tag: string, g: string): number {
  const n = (v.name || "").toLowerCase();
  const l = (v.lang || "").replace("_", "-");
  let s = 0;
  if (l === tag) s += 10;
  else if (l.slice(0, 2) === tag.slice(0, 2)) s += 4;
  else return -1;
  if (/natural|neural|online|premium|enhanced|aprimorad|multilingual/.test(n)) s += 14;
  if (/wavenet|siri/.test(n)) s += 8;
  if (/google/.test(n)) s += 3;
  if (g === "m") {
    if (MALE_RE.test(n) && !FEM_RE.test(n)) s += 5;
    if (FEM_RE.test(n)) s -= 5;
  }
  if (g === "f") {
    if (FEM_RE.test(n)) s += 5;
    if (MALE_RE.test(n) && !FEM_RE.test(n)) s -= 5;
  }
  if (/compact|espeak|eloquence|robot/.test(n)) s -= 20;
  return s;
}

export function getLangVoices(lang: BwLang, g = ""): SpeechSynthesisVoice[] {
  const tag = LANGTAG[lang] || "pt-BR";
  return getDeviceVoices()
    .filter((v) => voiceScore(v, tag, g) >= 0)
    .sort((a, b) => voiceScore(b, tag, g) - voiceScore(a, tag, g));
}

export function cleanSpeech(text: string): string {
  return String(text)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^\s*\|?[\s:|-]{3,}\|?\s*$/gm, "")
    .replace(/^\s*(?:#{1,6}|>|[-*+•]|\d+[.)])\s+/gm, "")
    .replace(/\|/g, ", ")
    .replace(/[`*_#~]/g, "")
    .split("\n")
    .map((l) => {
      const t = l.replace(/^[\s,]+|[\s,]+$/g, "");
      return t && !/[.!?…:;,。！？]$/.test(t) ? `${t}.` : t;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function speechPrep(t: string): string {
  return String(t)
    .replace(/R\$\s*([\d.]+),(\d{2})/g, (_m, a: string, b: string) =>
      a.replace(/\./g, "") + (b === "00" ? " reais" : ` reais e ${b} centavos`),
    )
    .replace(/R\$\s*([\d.]+)/g, (_m, a: string) => `${a.replace(/\./g, "")} reais`)
    .replace(/(\d+)\s*%/g, "$1 por cento")
    .replace(/\b(\d{1,2})h(\d{2})\b/g, "$1 e $2")
    .replace(/\b(\d{1,2})h\b/g, "$1 horas")
    .replace(/\bex\.\s/gi, "por exemplo, ")
    .replace(/\betc\./gi, "etcetera.")
    .replace(/\bpág\./gi, "página")
    .replace(/\s*&\s*/g, " e ")
    .replace(/\(([^)]*)\)/g, ", $1,")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/\.{3,}/g, "…");
}

function chunkSpeech(s: string): string[] {
  const parts = s
    .replace(/([.!?…;:])\s+/g, "$1\n")
    .replace(/([。！？])/g, "$1\n")
    .split("\n");
  const out: string[] = [];
  let cur = "";
  const add = (p: string) => {
    if (cur && (cur + " " + p).length > 220) {
      out.push(cur);
      cur = p;
    } else {
      cur = cur ? `${cur} ${p}` : p;
    }
  };
  for (let p of parts) {
    p = p.trim();
    while (p.length > 220) {
      let k = p.lastIndexOf(", ", 220);
      if (k < 60) k = p.lastIndexOf(" ", 220);
      if (k < 1) k = 220;
      add(p.slice(0, k + 1).trim());
      p = p.slice(k + 1).trim();
    }
    if (p) add(p);
  }
  if (cur) out.push(cur);
  return out;
}

let voiceToken = 0;

export function canDeviceSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function stopSpeaking(): void {
  voiceToken++;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function speakText(
  text: string,
  meta: BwMeta,
  callbacks: { onStart?: () => void; onEnd?: () => void } = {},
): void {
  if (!canDeviceSpeak()) {
    callbacks.onEnd?.();
    return;
  }
  const clean = speechPrep(cleanSpeech(text)).slice(0, 6000);
  if (!clean) {
    callbacks.onEnd?.();
    return;
  }
  stopSpeaking();
  const tok = ++voiceToken;
  const chunks = chunkSpeech(clean);
  const tag = LANGTAG[meta.lang] || "pt-BR";
  const preset = getPreset(meta.vpreset);
  const voices = getDeviceVoices();
  const chosen =
    (meta.voiceName && voices.find((v) => v.name === meta.voiceName)) ||
    getLangVoices(meta.lang, preset.g)[0] ||
    null;
  const rate = Math.min(1.6, Math.max(0.6, (1 + (preset.rate - 1) * 0.35) * (meta.voiceRate || 1)));
  const pitch = Math.min(
    2,
    Math.max(0.5, (1 + (preset.pitch - 1) * 0.15) * (meta.voicePitch || 1)),
  );

  callbacks.onStart?.();
  const next = (idx: number) => {
    if (tok !== voiceToken) return;
    if (idx >= chunks.length) {
      callbacks.onEnd?.();
      return;
    }
    const u = new SpeechSynthesisUtterance(chunks[idx]);
    u.lang = chosen ? chosen.lang : tag;
    if (chosen) u.voice = chosen;
    u.rate = rate;
    u.pitch = pitch;
    u.volume = 1;
    u.onend = () => {
      if (tok !== voiceToken) return;
      setTimeout(() => next(idx + 1), 40);
    };
    u.onerror = () => {
      if (tok === voiceToken) callbacks.onEnd?.();
    };
    window.speechSynthesis.speak(u);
  };
  next(0);
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }> }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w["SpeechRecognition"] ?? w["webkitSpeechRecognition"];
  return typeof ctor === "function" ? (ctor as new () => SpeechRecognitionLike) : null;
}

export function playAlarmBeep(): void {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      try {
        osc.stop();
        void ctx.close();
      } catch {
        // ignore
      }
    }, 350);
  } catch {
    // ignore
  }
}