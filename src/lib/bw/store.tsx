import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription, type SubscriptionRow } from "@/hooks/useSubscription";
import { executeEnterpriseAiTool } from "@/lib/enterprise/enterprise.functions";
import type { BrucePlanDef, BrucePlanKey } from "./plans";
import {
  CTX,
  FALLBACK,
  FILE_TYPES,
  LANGTAG,
  type BwAlarm,
  type BwConfigTab,
  type BwConv,
  type BwCrono,
  type BwCtxKey,
  type BwFileRef,
  type BwFileType,
  type BwImageData,
  type BwMemType,
  type BwMeta,
  type BwMsg,
  type BwNote,
  type BwPage,
  type BwReg,
  type BwRot,
  type BwRoutineTab,
  type BwSection,
  type BwSuggestion,
} from "./types";
import {
  brl,
  buildContext,
  buildSystemRules,
  computeSuggestions,
  credCost,
  credState,
  defMeta,
  evaluateMathExpr,
  fixMeta,
  nrm,
  parseBackupImport,
  plural,
  searchAll,
  seedPages,
  today,
  uid,
} from "./utils";
import {
  fetchCloudWorkspace,
  loadLocalSnapshot,
  saveLocalSnapshot,
  syncWorkspaceToCloud,
} from "./cloudSync";
import { downloadGeneratedFile } from "./files";
import {
  WAKE_RE,
  canDeviceSpeak,
  getSpeechRecognitionCtor,
  playAlarmBeep,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from "./voice";

export type ModalState =
  | null
  | { kind: "approval"; summary: string }
  | { kind: "crono" }
  | { kind: "convs" }
  | { kind: "plus" }
  | { kind: "create" }
  | { kind: "emenu" }
  | { kind: "newcat" }
  | { kind: "newpage" }
  | { kind: "managecats" }
  | { kind: "catedit"; cat: string }
  | { kind: "catdel"; cat: string }
  | { kind: "pgmenu"; pageId: string }
  | { kind: "pgdel"; pageId: string }
  | { kind: "rotform"; type: "habito" | "objetivo" | "atividade"; id?: string }
  | { kind: "notemenu"; noteId: string }
  | { kind: "memedit"; memId: string }
  | { kind: "clearconvs" }
  | { kind: "alarm"; alarm: BwAlarm };

interface BwContextValue {
  hydrated: boolean;
  authChecked: boolean;
  user: User | null;
  syncState: "local" | "saving" | "saved";
  signOut: () => Promise<void>;
  subscription: SubscriptionRow | null;
  planKey: BrucePlanKey;
  plan: BrucePlanDef;
  isSubscriptionActive: boolean;
  isSubscriptionPastDue: boolean;
  isOwner: boolean;
  isSiteAdmin: boolean;
  refetchSubscription: () => Promise<void>;
  upgradeOpen: boolean;
  upgradeLimitReached: boolean;
  openUpgrade: (limitReached?: boolean) => void;
  closeUpgrade: () => void;
  sec: BwSection;
  cat: string | null;
  pageId: string | null;
  mode: "read" | "edit";
  rtab: BwRoutineTab;
  noteId: string | null;
  nmode: "read" | "edit";
  cfg: BwConfigTab;
  ctx: BwCtxKey;
  ftipo: "despesa" | "receita";
  pages: BwPage[];
  rots: BwRot[];
  notes: BwNote[];
  regs: BwReg[];
  convs: BwConv[];
  cvId: string | null;
  meta: BwMeta;
  suggestions: BwSuggestion[];
  busy: boolean;
  speaking: boolean;
  micOn: boolean;
  directMic: boolean;
  vstat: string;
  micSupported: boolean;
  attachments: BwFileRef[];
  setAttachments: React.Dispatch<React.SetStateAction<BwFileRef[]>>;
  modal: ModalState;
  setModal: React.Dispatch<React.SetStateAction<ModalState>>;
  toastMsg: string | null;
  toast: (msg: string) => void;
  crono: BwCrono;
  cronoAction: (a: "toggle" | "lap" | "reset") => void;
  go: (s: BwSection, keep?: boolean) => void;
  setCat: (c: string | null) => void;
  setPageId: (id: string | null) => void;
  setMode: (m: "read" | "edit") => void;
  setRtab: (t: BwRoutineTab) => void;
  setNoteId: (id: string | null) => void;
  setNmode: (m: "read" | "edit") => void;
  setCfg: (c: BwConfigTab) => void;
  setCtx: (c: BwCtxKey) => void;
  setFtipo: (t: "despesa" | "receita") => void;
  createPage: (
    cat: string,
    title?: string,
    body?: string,
    parent?: string,
    ar?: "estudos" | "financas",
  ) => BwPage;
  updatePage: (id: string, patch: Partial<BwPage>) => void;
  deletePage: (id: string) => void;
  openPage: (id: string, edit?: boolean) => void;
  addCat: (name: string, tipo?: "despesa" | "receita") => boolean;
  renameCat: (index: number, val: string) => boolean;
  deleteCat: (name: string) => void;
  addRot: (o: {
    type: "habito" | "objetivo" | "atividade";
    title: string;
    date?: string;
    notes?: string;
  }) => BwRot;
  updateRot: (id: string, patch: Partial<BwRot>) => void;
  deleteRot: (id: string) => void;
  toggleHabitToday: (id: string) => void;
  toggleRotDone: (id: string) => void;
  createNote: (title?: string, body?: string) => BwNote;
  updateNote: (id: string, patch: Partial<BwNote>) => void;
  deleteNote: (id: string) => void;
  updateMeta: (updater: (m: BwMeta) => BwMeta) => void;
  newConv: () => BwConv;
  selectConv: (id: string) => void;
  clearConvs: () => void;
  clearUsage: () => void;
  exportBackup: () => void;
  importBackupJson: (raw: string) => number;
  ask: (text: string, opt?: { voice?: boolean; files?: BwFileRef[] }) => Promise<void>;
  stopAsk: () => void;
  toggleMic: (direct?: boolean) => void;
  orbTap: () => void;
  resolveApproval: (ok: boolean) => void;
  stopAlarmRing: () => void;
  triggerSuggestion: (s: BwSuggestion) => void;
  askDocPrompt: string;
  setAskDocPrompt: React.Dispatch<React.SetStateAction<string>>;
}

const BwContext = createContext<BwContextValue | null>(null);

export function useBw(): BwContextValue {
  const v = useContext(BwContext);
  if (!v) throw new Error("useBw must be used inside BwProvider");
  return v;
}

function mergeByUpdated<T extends { id: string; updated?: number; example?: boolean }>(
  local: T[],
  remote: T[],
): { merged: T[]; pushUp: T[] } {
  const map = new Map(local.map((item) => [item.id, item]));
  const merged: T[] = [];
  const pushUp: T[] = [];
  for (const r of remote) {
    const l = map.get(r.id);
    if (!l || (r.updated ?? 0) >= (l.updated ?? 0)) {
      merged.push(r);
    } else {
      merged.push(l);
      pushUp.push(l);
    }
    map.delete(r.id);
  }
  for (const l of map.values()) {
    if (!l.example) {
      merged.push(l);
      pushUp.push(l);
    }
  }
  return { merged, pushUp };
}

export function BwProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<"local" | "saving" | "saved">("local");

  const [sec, setSec] = useState<BwSection>("bruce");
  const [cat, setCat] = useState<string | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);
  const [mode, setMode] = useState<"read" | "edit">("read");
  const [rtab, setRtab] = useState<BwRoutineTab>("notas");
  const [noteId, setNoteId] = useState<string | null>(null);
  const [nmode, setNmode] = useState<"read" | "edit">("edit");
  const [cfg, setCfg] = useState<BwConfigTab>("perfil");
  const [ctx, setCtxState] = useState<BwCtxKey>("geral");
  const [ftipo, setFtipo] = useState<"despesa" | "receita">("despesa");

  const [pages, setPages] = useState<BwPage[]>([]);
  const [rots, setRots] = useState<BwRot[]>([]);
  const [notes, setNotes] = useState<BwNote[]>([]);
  const [regs, setRegs] = useState<BwReg[]>([]);
  const [convs, setConvs] = useState<BwConv[]>([]);
  const [cvId, setCvId] = useState<string | null>(null);
  const [meta, setMeta] = useState<BwMeta>(() => defMeta());

  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [directMic, setDirectMic] = useState(false);
  const [vstat, setVstat] = useState("Microfone desligado");
  const [micSupported, setMicSupported] = useState(false);
  const [attachments, setAttachments] = useState<BwFileRef[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [crono, setCrono] = useState<BwCrono>({ start: 0, acc: 0, laps: [] });
  const [askDocPrompt, setAskDocPrompt] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeLimitReached, setUpgradeLimitReached] = useState(false);
  const {
    subscription,
    planKey,
    plan,
    isActive: isSubscriptionActive,
    isPastDue: isSubscriptionPastDue,
    isOwner,
    isSiteAdmin,
    refetch: refetchSubscription,
  } = useSubscription(user?.id);
  const planLimitRef = useRef(plan.monthlyCredits);
  planLimitRef.current = plan.monthlyCredits;
  const isOwnerRef = useRef(isOwner);
  isOwnerRef.current = isOwner;

  const openUpgrade = useCallback((limitReached = false) => {
    setUpgradeLimitReached(limitReached);
    setUpgradeOpen(true);
  }, []);

  const closeUpgrade = useCallback(() => {
    setUpgradeOpen(false);
  }, []);

  // Live refs for async callbacks (AI tools, cloud sync, speech)
  const stateRef = useRef({ pages, rots, notes, regs, convs, cvId, meta, sec, cat, pageId, ctx, user });
  stateRef.current = { pages, rots, notes, regs, convs, cvId, meta, sec, cat, pageId, ctx, user };

  const dirtyRef = useRef({
    meta: false,
    pages: new Set<string>(),
    delPages: new Set<string>(),
    rots: new Set<string>(),
    delRots: new Set<string>(),
    notes: new Set<string>(),
    delNotes: new Set<string>(),
    regs: new Set<string>(),
    delRegs: new Set<string>(),
    convs: new Set<string>(),
    delConvs: new Set<string>(),
  });
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const approvalRef = useRef<((ok: boolean) => void) | null>(null);
  const alarmIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const armedRef = useRef(false);
  const directRef = useRef(false);
  const awaitingRef = useRef(false);
  const speakingRef = useRef(false);
  const lastSpeakRef = useRef(0);
  const convImagesRef = useRef<Record<string, BwImageData[]>>({});
  const activeUidRef = useRef<string | null>(null);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const scheduleFlush = useCallback(() => {
    if (!stateRef.current.user) return;
    setSyncState("saving");
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(async () => {
      const cur = stateRef.current;
      if (!cur.user) {
        setSyncState("local");
        return;
      }
      saveLocalSnapshot(
        {
          pages: cur.pages,
          regs: cur.regs,
          rots: cur.rots,
          notes: cur.notes,
          convs: cur.convs,
          meta: cur.meta,
          cv: cur.cvId,
        },
        cur.user.id,
      );
      const d = dirtyRef.current;
      const payload = {
        ...(d.meta ? { meta: cur.meta } : {}),
        upsertPages: cur.pages.filter((p) => d.pages.has(p.id)),
        deletePageIds: Array.from(d.delPages),
        upsertRots: cur.rots.filter((r) => d.rots.has(r.id)),
        deleteRotIds: Array.from(d.delRots),
        upsertNotes: cur.notes.filter((n) => d.notes.has(n.id)),
        deleteNoteIds: Array.from(d.delNotes),
        upsertRegs: cur.regs.filter((r) => d.regs.has(r.id)),
        deleteRegIds: Array.from(d.delRegs),
        upsertConvs: cur.convs.filter((c) => d.convs.has(c.id)),
        deleteConvIds: Array.from(d.delConvs),
      };
      d.meta = false;
      d.pages.clear();
      d.delPages.clear();
      d.rots.clear();
      d.delRots.clear();
      d.notes.clear();
      d.delNotes.clear();
      d.regs.clear();
      d.delRegs.clear();
      d.convs.clear();
      d.delConvs.clear();
      try {
        await syncWorkspaceToCloud(cur.user.id, payload);
        setSyncState("saved");
      } catch {
        setSyncState("local");
      }
    }, 700);
  }, []);

  // Mark client hydrated on mount
  useEffect(() => {
    setMicSupported(Boolean(getSpeechRecognitionCtor()));
    setHydrated(true);
  }, []);

  // Apply font size preference
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.style.fontSize =
      { p: "14px", m: "15px", g: "17px" }[meta.fs] ?? "15px";
  }, [hydrated, meta.fs]);

  // Auth + Cloud bidirectional sync
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    const resetWorkspaceState = () => {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      stopSpeaking();
      setPages([]);
      setRots([]);
      setNotes([]);
      setRegs([]);
      setConvs([]);
      setCvId(null);
      setMeta(defMeta());
      setModal(null);
      setAttachments([]);
      setSec("bruce");
      setCat(null);
      setPageId(null);
      setNoteId(null);
      setBusy(false);
      convImagesRef.current = {};
    };

    const loadForUser = async (u: User | null) => {
      setUser(u);
      if (!u) {
        activeUidRef.current = null;
        resetWorkspaceState();
        setSyncState("local");
        setAuthChecked(true);
        return;
      }
      if (activeUidRef.current === u.id) {
        setAuthChecked(true);
        return;
      }
      activeUidRef.current = u.id;

      // Hydrate user-scoped local snapshot first for instant UI
      const saved = loadLocalSnapshot(u.id);
      let basePages = seedPages();
      let baseMeta = defMeta();
      let baseRots: BwRot[] = [];
      let baseNotes: BwNote[] = [];
      let baseRegs: BwReg[] = [];
      let baseConvs: BwConv[] = [];
      let baseCv: string | null = null;

      if (saved && Array.isArray(saved.pages) && saved.pages.length) {
        basePages = saved.pages;
        baseMeta = fixMeta(saved.meta);
        baseRots = Array.isArray(saved.rots) ? saved.rots : [];
        baseNotes = Array.isArray(saved.notes) ? saved.notes : [];
        baseRegs = Array.isArray(saved.regs) ? saved.regs : [];
        baseConvs = Array.isArray(saved.convs) ? saved.convs : [];
        baseCv = saved.cv ?? null;
      } else if (saved?.meta) {
        baseMeta = fixMeta(saved.meta);
      }

      const catsSet = new Set(baseMeta.cats);
      for (const p of basePages) {
        if (p.area === "estudos" && p.cat && !catsSet.has(p.cat)) {
          baseMeta.cats.push(p.cat);
          catsSet.add(p.cat);
        }
      }
      if (baseMeta.allow.uso !== false) {
        baseMeta.usage.n = (baseMeta.usage.n || 0) + 1;
      }
      if (!baseCv || !baseConvs.some((c) => c.id === baseCv)) {
        baseCv = baseConvs.length
          ? baseConvs.slice().sort((a, b) => b.updated - a.updated)[0]!.id
          : null;
      }

      try {
        const savedSec = window.localStorage.getItem("bw-sec") as BwSection | null;
        if (savedSec && ["bruce", "estudos", "rotina", "config", "financas"].includes(savedSec)) {
          setSec(savedSec);
        }
        const savedCtx = window.localStorage.getItem("bw-ctx") as BwCtxKey | null;
        if (savedCtx && CTX.some((c) => c.k === savedCtx)) {
          setCtxState(savedCtx);
        }
        const rawCrono = window.localStorage.getItem("bw-crono");
        if (rawCrono) {
          const parsed = JSON.parse(rawCrono) as Partial<BwCrono>;
          if (typeof parsed.acc === "number") {
            setCrono({
              start: Number(parsed.start) || 0,
              acc: parsed.acc,
              laps: Array.isArray(parsed.laps) ? parsed.laps.map(Number).slice(0, 99) : [],
            });
          }
        }
      } catch {
        // ignore storage read errors
      }

      setPages(basePages);
      setMeta(baseMeta);
      setRots(baseRots);
      setNotes(baseNotes);
      setRegs(baseRegs);
      setConvs(baseConvs);
      setCvId(baseCv);
      setAuthChecked(true);

      setSyncState("saving");
      try {
        const remote = await fetchCloudWorkspace(u.id);
        if (cancelled) return;
        if (!remote.hasRemote) {
          const nextMeta = { ...baseMeta, seeded: true };
          setMeta(nextMeta);
          await syncWorkspaceToCloud(u.id, {
            meta: nextMeta,
            upsertPages: basePages,
            upsertRots: baseRots,
            upsertNotes: baseNotes,
            upsertRegs: baseRegs,
            upsertConvs: baseConvs,
          });
          saveLocalSnapshot(
            {
              pages: basePages,
              rots: baseRots,
              notes: baseNotes,
              regs: baseRegs,
              convs: baseConvs,
              meta: nextMeta,
              cv: baseCv,
            },
            u.id,
          );
          setSyncState("saved");
          return;
        }
        const pM = mergeByUpdated(basePages, remote.pages);
        const rM = mergeByUpdated(baseRots, remote.rots);
        const nM = mergeByUpdated(baseNotes, remote.notes);
        const gM = mergeByUpdated(baseRegs, remote.regs);
        const cM = mergeByUpdated(baseConvs, remote.convs);
        const nextMeta = remote.meta
          ? fixMeta({ ...baseMeta, ...remote.meta, seeded: true })
          : { ...baseMeta, seeded: true };
        const nextPages = pM.merged.length ? pM.merged : basePages;
        const nextCv =
          cM.merged.length && (!baseCv || !cM.merged.some((x) => x.id === baseCv))
            ? cM.merged.slice().sort((a, b) => b.updated - a.updated)[0]!.id
            : baseCv;
        setPages(nextPages);
        setRots(rM.merged);
        setNotes(nM.merged);
        setRegs(gM.merged);
        setConvs(cM.merged);
        setMeta(nextMeta);
        setCvId(nextCv);
        if (
          pM.pushUp.length ||
          rM.pushUp.length ||
          nM.pushUp.length ||
          gM.pushUp.length ||
          cM.pushUp.length
        ) {
          await syncWorkspaceToCloud(u.id, {
            meta: nextMeta,
            upsertPages: pM.pushUp,
            upsertRots: rM.pushUp,
            upsertNotes: nM.pushUp,
            upsertRegs: gM.pushUp,
            upsertConvs: cM.pushUp,
          });
        }
        saveLocalSnapshot(
          {
            pages: nextPages,
            rots: rM.merged,
            notes: nM.merged,
            regs: gM.merged,
            convs: cM.merged,
            meta: nextMeta,
            cv: nextCv,
          },
          u.id,
        );
        setSyncState("saved");

        if (nextMeta.remind) {
          const due = rM.merged.filter((r) => r.type === "atividade" && !r.done && r.date === today()).length;
          if (due > 0) {
            setTimeout(() => {
              toast(`Hoje: ${plural(due, "atividade planejada", "atividades planejadas")}`);
            }, 1200);
          }
        }
      } catch {
        setSyncState("local");
      }
    };

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!cancelled) void loadForUser(data.session?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setAuthChecked(true);
      });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) void loadForUser(session?.user ?? null);
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [hydrated, toast]);

  // Alarm checker every 15s
  const stopAlarmRing = useCallback(() => {
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
  }, []);

  const signOut = useCallback(async () => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    stopAlarmRing();
    stopSpeaking();
    activeUidRef.current = null;
    await supabase.auth.signOut();
    setUser(null);
    setPages([]);
    setRots([]);
    setNotes([]);
    setRegs([]);
    setConvs([]);
    setCvId(null);
    setMeta(defMeta());
    setModal(null);
    setAttachments([]);
    setSec("bruce");
    setCat(null);
    setPageId(null);
    setNoteId(null);
    setSyncState("local");
    toast("Você saiu da conta");
  }, [stopAlarmRing, toast]);

  useEffect(() => {
    if (!hydrated || !user) return;
    const id = setInterval(() => {
      const now = new Date();
      const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const key = `${today()} ${hm}`;
      const alarms = stateRef.current.meta.alarms || [];
      const hit = alarms.find((a) => a.on !== false && a.time === hm && a.last !== key);
      if (!hit || alarmIntervalRef.current) return;
      setMeta((prev) => {
        const next = {
          ...prev,
          alarms: prev.alarms.map((a) => (a.id === hit.id ? { ...a, last: key } : a)),
        };
        dirtyRef.current.meta = true;
        return next;
      });
      scheduleFlush();
      let count = 0;
      playAlarmBeep();
      alarmIntervalRef.current = setInterval(() => {
        playAlarmBeep();
        if (++count >= 10) stopAlarmRing();
      }, 1500);
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("Protocolo Bruce Wayne", {
            icon: "/app-icon.png",
            body: `${hit.label || "Alarme"} · ${hit.time}`,
          });
        }
      } catch {
        // ignore
      }
      setModal({ kind: "alarm", alarm: hit });
    }, 15000);
    return () => clearInterval(id);
  }, [hydrated, scheduleFlush, stopAlarmRing]);

  // Keyboard shortcut Ctrl/Cmd+K -> Estudos search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSec("estudos");
        setCat(null);
        setPageId(null);
        setTimeout(() => {
          document.getElementById("gq")?.focus();
        }, 30);
      } else if (e.key === "Escape" && modal) {
        if (modal.kind === "approval" && approvalRef.current) {
          const fn = approvalRef.current;
          approvalRef.current = null;
          fn(false);
        }
        stopAlarmRing();
        setModal(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, stopAlarmRing]);

  const updateMeta = useCallback(
    (updater: (m: BwMeta) => BwMeta) => {
      setMeta((prev) => {
        const next = updater(prev);
        dirtyRef.current.meta = true;
        return next;
      });
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const go = useCallback(
    (nextSec: BwSection, keep = false) => {
      setSec(nextSec);
      if ((nextSec === "estudos" || nextSec === "financas") && !keep) {
        setCat(null);
        setPageId(null);
      }
      if (nextSec === "rotina" && !keep) {
        setNoteId(null);
      }
      try {
        window.localStorage.setItem("bw-sec", nextSec);
      } catch {
        // ignore
      }
      if (stateRef.current.meta.allow.uso !== false) {
        const now = new Date();
        updateMeta((m) => {
          const sEntry = m.usage.s[nextSec] ?? { n: 0, ms: 0 };
          const nextH = m.usage.h.slice();
          nextH[now.getHours()] = (nextH[now.getHours()] || 0) + 1;
          const nextD = m.usage.d.slice();
          nextD[now.getDay()] = (nextD[now.getDay()] || 0) + 1;
          return {
            ...m,
            usage: {
              ...m.usage,
              h: nextH,
              d: nextD,
              s: { ...m.usage.s, [nextSec]: { ...sEntry, n: sEntry.n + 1 } },
              last: Date.now(),
            },
          };
        });
      }
    },
    [updateMeta],
  );

  const setCtx = useCallback((c: BwCtxKey) => {
    setCtxState(c);
    try {
      window.localStorage.setItem("bw-ctx", c);
    } catch {
      // ignore
    }
  }, []);

  const createPage = useCallback(
    (
      catName: string,
      title = "",
      body = "",
      parent = "",
      ar: "estudos" | "financas" = "estudos",
    ): BwPage => {
      const now = Date.now();
      const p: BwPage = {
        id: uid("p"),
        area: ar,
        cat: catName || FALLBACK,
        parent,
        title,
        body,
        cards: [],
        example: false,
        created: now,
        updated: now,
      };
      stateRef.current.pages = [...stateRef.current.pages, p];
      setPages((prev) => [...prev, p]);
      dirtyRef.current.pages.add(p.id);
      if (ar === "estudos" && !stateRef.current.meta.cats.includes(p.cat)) {
        updateMeta((m) => ({ ...m, cats: [...m.cats, p.cat] }));
      } else if (ar === "financas" && !stateRef.current.meta.fpastas.includes(p.cat)) {
        updateMeta((m) => ({ ...m, fpastas: [...m.fpastas, p.cat] }));
      } else {
        scheduleFlush();
      }
      return p;
    },
    [scheduleFlush, updateMeta],
  );

  const updatePage = useCallback(
    (id: string, patch: Partial<BwPage>) => {
      setPages((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...patch, example: false, updated: Date.now() } : p)),
      );
      dirtyRef.current.pages.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const deletePage = useCallback(
    (id: string) => {
      const target = stateRef.current.pages.find((p) => p.id === id);
      if (!target) return;
      setPages((prev) =>
        prev
          .filter((p) => p.id !== id)
          .map((k) => {
            if (k.parent === id) {
              dirtyRef.current.pages.add(k.id);
              return { ...k, parent: target.parent || "", updated: Date.now() };
            }
            return k;
          }),
      );
      dirtyRef.current.delPages.add(id);
      dirtyRef.current.pages.delete(id);
      setPageId(target.parent || null);
      setMode("read");
      scheduleFlush();
      toast("Página excluída");
    },
    [scheduleFlush, toast],
  );

  const openPage = useCallback((id: string, edit = false) => {
    const p = stateRef.current.pages.find((x) => x.id === id);
    if (!p) return;
    setSec(p.area);
    setCat(p.cat);
    setPageId(id);
    setMode(edit || !p.body.trim() ? "edit" : "read");
  }, []);

  const addCat = useCallback(
    (name: string, tipo: "despesa" | "receita" = "despesa"): boolean => {
      const nv = name.trim().slice(0, 40);
      if (!nv) return false;
      const isFin = stateRef.current.sec === "financas";
      const list = isFin ? stateRef.current.meta.fpastas : stateRef.current.meta.cats;
      if (list.some((c) => c.toLowerCase() === nv.toLowerCase())) {
        toast(`Essa ${isFin ? "pasta" : "categoria"} já existe.`);
        return false;
      }
      updateMeta((m) =>
        isFin
          ? { ...m, fpastas: [...m.fpastas, nv], ftipos: { ...m.ftipos, [nv]: tipo } }
          : { ...m, cats: [...m.cats, nv] },
      );
      return true;
    },
    [toast, updateMeta],
  );

  const renameCat = useCallback(
    (index: number, val: string): boolean => {
      const nv = val.trim().slice(0, 40);
      const list = stateRef.current.meta.cats;
      const old = list[index];
      if (!nv || !old || nv === old) return false;
      if (list.some((c, k) => k !== index && c.toLowerCase() === nv.toLowerCase())) {
        toast("Já existe uma categoria com esse nome.");
        return false;
      }
      updateMeta((m) => ({
        ...m,
        cats: m.cats.map((c, i) => (i === index ? nv : c)),
      }));
      setPages((prev) =>
        prev.map((p) => {
          if (p.area === "estudos" && p.cat === old) {
            dirtyRef.current.pages.add(p.id);
            return { ...p, cat: nv, updated: Date.now() };
          }
          return p;
        }),
      );
      if (stateRef.current.cat === old) setCat(nv);
      scheduleFlush();
      return true;
    },
    [scheduleFlush, toast, updateMeta],
  );

  const deleteCat = useCallback(
    (name: string) => {
      const affected = stateRef.current.pages.filter((p) => p.area === "estudos" && p.cat === name);
      updateMeta((m) => {
        const next = m.cats.filter((c) => c !== name);
        if (affected.length && !next.includes(FALLBACK)) next.push(FALLBACK);
        return { ...m, cats: next };
      });
      if (affected.length) {
        setPages((prev) =>
          prev.map((p) => {
            if (p.area === "estudos" && p.cat === name) {
              dirtyRef.current.pages.add(p.id);
              return { ...p, cat: FALLBACK, updated: Date.now() };
            }
            return p;
          }),
        );
      }
      if (stateRef.current.cat === name) {
        setCat(null);
        setPageId(null);
      }
      scheduleFlush();
    },
    [scheduleFlush, updateMeta],
  );

  const addRot = useCallback(
    (o: {
      type: "habito" | "objetivo" | "atividade";
      title: string;
      date?: string;
      notes?: string;
    }): BwRot => {
      const r: BwRot = {
        id: uid("t"),
        type: o.type,
        title: o.title.trim().slice(0, 140),
        notes: (o.notes ?? "").trim().slice(0, 1000),
        date: /^\d{4}-\d{2}-\d{2}$/.test(o.date ?? "") ? o.date! : "",
        done: false,
        days: [],
        updated: Date.now(),
      };
      setRots((prev) => [...prev, r]);
      dirtyRef.current.rots.add(r.id);
      scheduleFlush();
      return r;
    },
    [scheduleFlush],
  );

  const updateRot = useCallback(
    (id: string, patch: Partial<BwRot>) => {
      setRots((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch, updated: Date.now() } : r)));
      dirtyRef.current.rots.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const deleteRot = useCallback(
    (id: string) => {
      setRots((prev) => prev.filter((r) => r.id !== id));
      dirtyRef.current.delRots.add(id);
      dirtyRef.current.rots.delete(id);
      scheduleFlush();
      toast("Excluído");
    },
    [scheduleFlush, toast],
  );

  const toggleHabitToday = useCallback(
    (id: string) => {
      const d = today();
      setRots((prev) =>
        prev.map((h) => {
          if (h.id !== id) return h;
          const has = h.days.includes(d);
          const days = has ? h.days.filter((x) => x !== d) : [...h.days, d].slice(-120);
          return { ...h, days, updated: Date.now() };
        }),
      );
      dirtyRef.current.rots.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const toggleRotDone = useCallback(
    (id: string) => {
      setRots((prev) =>
        prev.map((r) => (r.id === id ? { ...r, done: !r.done, updated: Date.now() } : r)),
      );
      dirtyRef.current.rots.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const createNote = useCallback(
    (title = "", body = ""): BwNote => {
      const now = Date.now();
      const n: BwNote = { id: uid("n"), isNote: true, title, body, created: now, updated: now };
      stateRef.current.notes = [...stateRef.current.notes, n];
      setNotes((prev) => [...prev, n]);
      dirtyRef.current.notes.add(n.id);
      scheduleFlush();
      return n;
    },
    [scheduleFlush],
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<BwNote>) => {
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch, updated: Date.now() } : n)));
      dirtyRef.current.notes.add(id);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const deleteNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      dirtyRef.current.delNotes.add(id);
      dirtyRef.current.notes.delete(id);
      setNoteId(null);
      scheduleFlush();
      toast("Bloco excluído");
    },
    [scheduleFlush, toast],
  );

  const newConv = useCallback((): BwConv => {
    const c: BwConv = { id: uid("cv-"), title: "Nova conversa", msgs: [], updated: Date.now() };
    stateRef.current.convs = [...stateRef.current.convs, c];
    stateRef.current.cvId = c.id;
    setConvs((prev) => [...prev, c]);
    setCvId(c.id);
    dirtyRef.current.convs.add(c.id);
    scheduleFlush();
    return c;
  }, [scheduleFlush]);

  const selectConv = useCallback((id: string) => {
    if (!busy) setCvId(id);
  }, [busy]);

  const clearConvs = useCallback(() => {
    for (const c of stateRef.current.convs) dirtyRef.current.delConvs.add(c.id);
    dirtyRef.current.convs.clear();
    setConvs([]);
    setCvId(null);
    scheduleFlush();
    toast("Conversas apagadas");
  }, [scheduleFlush, toast]);

  const clearUsage = useCallback(() => {
    updateMeta((m) => ({ ...m, usage: defMeta().usage }));
    toast("Sinais de uso apagados");
  }, [toast, updateMeta]);

  const exportBackup = useCallback(() => {
    const cur = stateRef.current;
    const json = JSON.stringify(
      {
        exportadoEm: new Date().toISOString(),
        meta: cur.meta,
        paginas: cur.pages.map((p) => ({
          id: p.id,
          area: p.area,
          categoria: p.cat,
          pai: p.parent,
          titulo: p.title,
          conteudo: p.body,
        })),
        rotina: cur.rots,
        notes: cur.notes,
        registros: cur.regs,
        conversas: cur.convs.map((c) => ({
          id: c.id,
          titulo: c.title,
          mensagens: c.msgs.map((m) => ({ role: m.role, content: m.content })),
        })),
      },
      null,
      2,
    );
    void downloadGeneratedFile("json", `bruce-backup-${today()}`, json);
    toast("Backup JSON exportado");
  }, [toast]);

  const importBackupJson = useCallback(
    (raw: string): number => {
      const imp = parseBackupImport(raw);
      const cur = stateRef.current;
      const pM = mergeByUpdated(cur.pages, imp.pages);
      const rM = mergeByUpdated(cur.rots, imp.rots);
      const nM = mergeByUpdated(cur.notes, imp.notes);
      const gM = mergeByUpdated(cur.regs, imp.regs);
      const cM = mergeByUpdated(cur.convs, imp.convs);
      setPages(pM.merged);
      setRots(rM.merged);
      setNotes(nM.merged);
      setRegs(gM.merged);
      setConvs(cM.merged);
      for (const p of imp.pages) dirtyRef.current.pages.add(p.id);
      for (const r of imp.rots) dirtyRef.current.rots.add(r.id);
      for (const n of imp.notes) dirtyRef.current.notes.add(n.id);
      for (const g of imp.regs) dirtyRef.current.regs.add(g.id);
      for (const c of imp.convs) dirtyRef.current.convs.add(c.id);
      if (imp.meta) {
        const mergedCats = Array.from(new Set([...cur.meta.cats, ...imp.meta.cats]));
        updateMeta(() => ({ ...imp.meta!, cats: mergedCats }));
      } else {
        scheduleFlush();
      }
      const total = imp.pages.length + imp.rots.length + imp.notes.length + imp.convs.length;
      toast(`Importados ${total} itens com sucesso`);
      return total;
    },
    [scheduleFlush, toast, updateMeta],
  );

  const cronoAction = useCallback((a: "toggle" | "lap" | "reset") => {
    setCrono((prev) => {
      let next: BwCrono;
      if (a === "toggle") {
        if (prev.start) {
          next = { ...prev, acc: prev.acc + Math.max(0, Date.now() - prev.start), start: 0 };
        } else {
          next = { ...prev, start: Date.now() };
        }
      } else if (a === "lap") {
        const ms = prev.acc + (prev.start ? Math.max(0, Date.now() - prev.start) : 0);
        next = prev.start && prev.laps.length < 99 ? { ...prev, laps: [...prev.laps, ms] } : prev;
      } else {
        next = { start: 0, acc: 0, laps: [] };
      }
      try {
        window.localStorage.setItem("bw-crono", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const askApproval = useCallback((summary: string): Promise<boolean> => {
    if (!stateRef.current.meta.approval) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      if (approvalRef.current) approvalRef.current(false);
      approvalRef.current = resolve;
      setModal({ kind: "approval", summary });
    });
  }, []);

  const resolveApproval = useCallback((ok: boolean) => {
    const fn = approvalRef.current;
    approvalRef.current = null;
    setModal(null);
    fn?.(ok);
  }, []);

  const executeBruceTool = useCallback(
    async (
      name: string,
      input: Record<string, unknown>,
      recordAction: (label: string) => void,
    ): Promise<string> => {
      const cur = stateRef.current;
      const needAllow = (k: keyof BwMeta["allow"]) => {
        if (!cur.meta.allow[k]) {
          throw new Error("A pessoa não autorizou o acesso a esta área em Configurações.");
        }
      };
      const denied = "A pessoa recusou esta ação.";

      if (name === "abrir_area") {
        const raw = String(input["area"] ?? "bruce");
        const target: BwSection =
          raw === "configuracoes"
            ? "config"
            : raw === "estudos" || raw === "rotina" || raw === "financas"
              ? raw
              : "bruce";
        go(target);
        recordAction(`Abriu ${target}`);
        return "Área aberta.";
      }
      if (name === "buscar") {
        needAllow("estudos");
        const res = searchAll(
          String(input["consulta"] ?? ""),
          cur.pages,
          cur.meta.cats,
          cur.rots,
          cur.notes,
        ).slice(0, 8);
        return res.length
          ? res.map((x) => `${x.k} | ${x.title} | ${x.snip.slice(0, 160)}`).join("\n")
          : "Nenhum resultado.";
      }
      if (name === "ler_pagina") {
        needAllow("estudos");
        const k = nrm(input["titulo"]).trim();
        const p =
          cur.pages.find((x) => nrm(x.title).trim() === k) ??
          cur.pages.find((x) => nrm(x.title).includes(k));
        return p ? `[${p.cat}] ${p.title}\n${p.body.slice(0, 9000)}` : "Página não encontrada.";
      }
      if (name === "criar_pagina") {
        needAllow("estudos");
        const c = String(input["categoria"] || FALLBACK).trim().slice(0, 40) || FALLBACK;
        const tt = String(input["titulo"] || "Sem título").slice(0, 120);
        const mae = input["pagina_mae"]
          ? cur.pages.find((x) => nrm(x.title).trim() === nrm(input["pagina_mae"]).trim())
          : null;
        const ok = await askApproval(
          `Criar a página "${tt}" em ${mae ? `"${mae.title}" (subpágina)` : `Estudos / ${c}`}.`,
        );
        if (!ok) return denied;
        const p = createPage(mae ? mae.cat : c, tt, String(input["conteudo"] ?? "").slice(0, 20000), mae?.id ?? "");
        recordAction(`Página criada: ${p.title}`);
        return `Página criada: ${p.title}`;
      }
      if (name === "escrever_em_pasta") {
        needAllow("estudos");
        let c = String(input["pasta"] || FALLBACK).trim().slice(0, 40) || FALLBACK;
        const tt = String(input["titulo"] || "Sem título").trim().slice(0, 120);
        const txt = String(input["conteudo"] ?? "").slice(0, 20000);
        const ex = cur.meta.cats.find((x) => nrm(x) === nrm(c));
        if (ex) c = ex;
        const pg =
          input["modo"] === "acrescentar"
            ? cur.pages.find(
                (x) => x.area === "estudos" && x.cat === c && nrm(x.title).trim() === nrm(tt).trim(),
              ) ?? null
            : null;
        const ok = await askApproval(
          `${pg ? `Acrescentar texto à página "${pg.title}" em ` : `Criar a página "${tt}" em `}Estudos / ${c}.`,
        );
        if (!ok) return denied;
        if (pg) {
          updatePage(pg.id, {
            body: `${pg.body.replace(/\s+$/, "")}\n\n${txt.trim()}\n`.replace(/^\s+/, ""),
          });
          recordAction(`Texto salvo em Estudos / ${c}: ${pg.title}`);
          return `Texto salvo em Estudos / ${c}, página "${pg.title}".`;
        }
        const np = createPage(c, tt, txt);
        recordAction(`Texto salvo em Estudos / ${c}: ${np.title}`);
        return `Texto salvo em Estudos / ${c}, página "${np.title}".`;
      }
      if (name === "anexar_a_pagina") {
        needAllow("estudos");
        const k = nrm(input["titulo"]).trim();
        const p = cur.pages.find((x) => nrm(x.title).trim() === k);
        if (!p) throw new Error("Página não encontrada");
        if (!(await askApproval(`Acrescentar texto ao final da página "${p.title}".`))) return denied;
        updatePage(p.id, {
          body: `${p.body.replace(/\s+$/, "")}\n\n${String(input["conteudo"] ?? "").slice(0, 12000).trim()}\n`.replace(
            /^\s+/,
            "",
          ),
        });
        recordAction(`Texto acrescentado em ${p.title}`);
        return "Texto acrescentado.";
      }
      if (name === "criar_categoria") {
        needAllow("estudos");
        const nm = String(input["nome"] ?? "").trim().slice(0, 40);
        if (!nm) throw new Error("Nome vazio");
        if (!(await askApproval(`Criar a categoria "${nm}" em Estudos.`))) return denied;
        const ok = addCat(nm);
        if (ok) recordAction(`Categoria criada: ${nm}`);
        return ok ? "Categoria criada." : "A categoria já existe.";
      }
      if (name === "registrar_rotina") {
        needAllow("rotina");
        const tipo =
          input["tipo"] === "habito" || input["tipo"] === "objetivo" ? input["tipo"] : "atividade";
        const tt = String(input["titulo"] ?? "").trim();
        if (!tt) throw new Error("Título vazio");
        const labels = { habito: "o hábito", objetivo: "o objetivo", atividade: "a atividade" };
        if (!(await askApproval(`Criar ${labels[tipo]} "${tt}" em Minha Rotina.`))) return denied;
        addRot({
          type: tipo,
          title: tt,
          date: typeof input["data"] === "string" ? input["data"] : "",
          notes: typeof input["notas"] === "string" ? input["notas"] : "",
        });
        recordAction(`Rotina: ${tt}`);
        return "Criado.";
      }
      if (name === "criar_bloco_de_notas") {
        needAllow("rotina");
        const tt = String(input["titulo"] || "Sem título").trim().slice(0, 120);
        if (!(await askApproval(`Criar o bloco de notas "${tt}" em Minha Rotina.`))) return denied;
        createNote(tt, String(input["conteudo"] ?? "").slice(0, 20000));
        recordAction(`Bloco criado: ${tt}`);
        return "Bloco criado.";
      }
      if (name === "criar_registro") {
        needAllow("regs");
        const tt = String(input["titulo"] ?? "").trim();
        if (!tt) throw new Error("Título vazio");
        if (!(await askApproval(`Registrar treino: "${tt}".`))) return denied;
        const reg: BwReg = {
          id: uid("r"),
          sec: "treino",
          cat: String(input["categoria"] || "Outro").trim().slice(0, 40),
          title: tt.slice(0, 120),
          notes: String(input["notas"] ?? "").trim().slice(0, 1000),
          val: null,
          tipo: "",
          dur: typeof input["duracao_min"] === "number" ? Math.round(input["duracao_min"]) : null,
          date:
            typeof input["data"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input["data"])
              ? input["data"]
              : today(),
          updated: Date.now(),
        };
        setRegs((prev) => [...prev, reg]);
        dirtyRef.current.regs.add(reg.id);
        scheduleFlush();
        recordAction(`Registrado: ${tt}`);
        return "Registrado.";
      }
      if (name === "calcular") {
        return String(evaluateMathExpr(String(input["expressao"] ?? "")));
      }
      if (name === "gerar_arquivo") {
        const rawType = String(input["tipo"] ?? "txt");
        const ext: BwFileType = (FILE_TYPES as readonly string[]).includes(rawType)
          ? (rawType as BwFileType)
          : "txt";
        const nm = String(input["nome"] || "arquivo").slice(0, 60);
        const data = String(input["conteudo"] ?? "").slice(0, 200000);
        if (!data.trim()) throw new Error("Conteúdo vazio");
        if (!(await askApproval(`Gerar o arquivo "${nm}.${ext}" para download.`))) return denied;
        const finalName = await downloadGeneratedFile(ext, nm, data);
        recordAction(`Arquivo gerado: ${finalName}`);
        return `Arquivo ${finalName} baixado com sucesso.`;
      }
      if (name === "criar_alarme") {
        const tm = String(input["hora"] ?? "")
          .trim()
          .match(/^(\d{1,2})[:h](\d{2})?$/);
        if (!tm) throw new Error("Hora inválida; use HH:MM");
        const hh = Number(tm[1]);
        const mn = Number(tm[2] || 0);
        if (hh > 23 || mn > 59) throw new Error("Hora inválida");
        const hm = `${String(hh).padStart(2, "0")}:${String(mn).padStart(2, "0")}`;
        const nm = String(input["nome"] ?? "").trim().slice(0, 60);
        if (!cur.meta.autoReg && !(await askApproval(`Criar o alarme das ${hm}${nm ? ` ("${nm}")` : ""}.`))) {
          return denied;
        }
        updateMeta((m) => ({
          ...m,
          alarms: [...m.alarms, { id: uid("a"), time: hm, label: nm, on: true, last: "" }].slice(-20),
        }));
        recordAction(`Alarme ${hm}${nm ? ` · ${nm}` : ""}`);
        return "Alarme criado.";
      }
      if (name === "lembrar") {
        if (!cur.meta.autoMem) return "A memória automática está desativada pela pessoa.";
        const f = String(input["fato"] ?? "").trim().slice(0, 300);
        if (!f) throw new Error("Fato vazio");
        const rawT = String(input["tipo"] ?? "fato");
        const type: BwMemType =
          rawT === "preferencia" || rawT === "contexto" ? rawT : "fato";
        updateMeta((m) => ({
          ...m,
          mems: [...m.mems, { id: uid("m"), t: f, type, on: true }].slice(-150),
        }));
        recordAction(`Memorizou: ${f}`);
        return "Memorizado.";
      }
      if (
        name === "consultar_enterprise" ||
        name === "criar_registro_enterprise" ||
        name === "atualizar_registro_enterprise"
      ) {
        if (name !== "consultar_enterprise") {
          const tt = String(input["titulo"] ?? input["id"] ?? "registro empresarial").slice(0, 80);
          const ok = await askApproval(
            name === "criar_registro_enterprise"
              ? `Criar registro no BRUCE ENTERPRISE: "${tt}".`
              : `Atualizar registro no BRUCE ENTERPRISE (${tt}).`,
          );
          if (!ok) return denied;
        }
        const res = await executeEnterpriseAiTool({
          data: { tool: name, input },
        });
        if (res.ok) {
          recordAction(
            name === "consultar_enterprise"
              ? "BRUCE ENTERPRISE consultado"
              : name === "criar_registro_enterprise"
                ? "Registro criado no Enterprise"
                : "Registro atualizado no Enterprise",
          );
        }
        return res.output;
      }
      return "Ferramenta desconhecida.";
    },
    [addCat, addRot, askApproval, createNote, createPage, go, scheduleFlush, updateMeta, updatePage],
  );

  const stopAsk = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const suggestions = useMemo(() => computeSuggestions(pages, rots, meta), [pages, rots, meta]);

  const ask = useCallback(
    async (text: string, opt: { voice?: boolean; files?: BwFileRef[] } = {}) => {
      const trimmed = text.trim();
      if (busy || !trimmed) return;
      const cur = stateRef.current;
      const cost = credCost(cur.meta.tier, opt.voice);
      const ownerUnlimited = isOwnerRef.current;
      if (!ownerUnlimited) {
        const cs = credState(cur.meta, planLimitRef.current);
        if (cs.left < cost) {
          toast("Seus créditos chegaram ao limite.");
          openUpgrade(true);
          return;
        }
      }

      // Deduct credits and track context usage
      const mk = today().slice(0, 7);
      updateMeta((m) => {
        const nextC = { ...m.usage.c, [cur.ctx]: (m.usage.c[cur.ctx] || 0) + 1 };
        const usedNow = ownerUnlimited ? m.cred.u : m.cred.m === mk ? m.cred.u + cost : cost;
        return {
          ...m,
          cred: { m: mk, u: usedNow },
          usage: m.allow.uso !== false ? { ...m.usage, c: nextC } : m.usage,
        };
      });

      let activeConv = cur.convs.find((c) => c.id === cur.cvId);
      if (!activeConv) {
        activeConv = newConv();
      }
      const targetConvId = activeConv.id;

      const fl = opt.files ?? [];
      const um: BwMsg = {
        role: "user",
        content: trimmed,
        ...(fl.length
          ? { files: fl.map((f) => ({ name: f.name, text: f.text || "", cut: Boolean(f.cut) })) }
          : {}),
      };
      const newImages = fl.flatMap((f) => f.images ?? []);
      if (newImages.length) {
        convImagesRef.current[targetConvId] = newImages.slice(0, 4);
      }
      const am: BwMsg = { role: "assistant", content: "", pending: true, actions: [] };
      const prevMsgs = activeConv.msgs;
      const nextTitle = activeConv.title === "Nova conversa" ? trimmed.slice(0, 48) : activeConv.title;

      setConvs((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? { ...c, title: nextTitle, msgs: [...c.msgs, um, am], updated: Date.now() }
            : c,
        ),
      );
      stopSpeaking();
      setSpeaking(false);
      speakingRef.current = false;
      setBusy(true);
      if (opt.voice) setVstat("Bruce pensando…");

      const updateAssistantMsg = (updater: (m: BwMsg) => BwMsg) => {
        setConvs((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId) return c;
            const arr = c.msgs.slice();
            const lastIdx = arr.length - 1;
            if (lastIdx >= 0 && arr[lastIdx]!.role === "assistant") {
              arr[lastIdx] = updater(arr[lastIdx]!);
            }
            return { ...c, msgs: arr, updated: Date.now() };
          }),
        );
      };

      // Build conversation payload for /api/bruce
      const srcHistory = [...prevMsgs, um].filter((x) => x.content).slice(-24);
      let fileBudget = 80000;
      let hasFiles = false;
      const apiMessages: Array<{ role: "user" | "assistant"; content: string | Array<Record<string, unknown>> }> =
        srcHistory.map((m, idx) => {
          let txt = m.content;
          if (m.files?.length) {
            hasFiles = true;
            const blk = m.files
              .map((f) => {
                const slice = f.text.slice(0, Math.max(0, fileBudget));
                fileBudget -= slice.length;
                return `<arquivo nome="${f.name.replace(/["<>\n]/g, " ")}">\n${slice || "(imagem anexada)"}\n</arquivo>`;
              })
              .join("\n");
            txt = `${blk}\n\n${txt}`;
          }
          const isLastUser = idx === srcHistory.length - 1 && m.role === "user";
          const imgs = isLastUser ? convImagesRef.current[targetConvId] : undefined;
          if (imgs?.length) {
            return {
              role: m.role,
              content: [
                ...imgs.map((im) => ({
                  type: "image",
                  source: { type: "base64", media_type: im.mediaType, data: im.base64 },
                })),
                { type: "text", text: txt },
              ],
            };
          }
          return { role: m.role, content: txt };
        });
      while (apiMessages.length > 1 && apiMessages[0]!.role !== "user") apiMessages.shift();

      const openPage = cur.pages.find((p) => p.id === cur.pageId) ?? null;
      const contextText = buildContext({
        query: trimmed,
        pages: cur.pages,
        rots: cur.rots,
        notes: cur.notes,
        regs: cur.regs,
        meta: cur.meta,
        openPage,
        suggestions,
      });
      const system = buildSystemRules({
        meta: cur.meta,
        ctxKey: cur.ctx,
        voice: Boolean(opt.voice),
        hasFiles,
        hasImages: Boolean(convImagesRef.current[targetConvId]?.length),
        contextText,
      });

      const controller = new AbortController();
      abortRef.current = controller;
      let accText = "";
      let hadError = false;
      let wasStopped = false;

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const accessToken = session?.access_token;
        if (!accessToken) {
          throw new Error("Sessão expirada. Entre novamente para conversar com o Bruce.");
        }
        for (let round = 0; round < 6; round++) {
          const resp = await fetch("/api/bruce", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              tier: opt.voice ? "quick" : cur.meta.tier,
              system,
              messages: apiMessages,
              enableTools: true,
            }),
            signal: controller.signal,
          });
          if (resp.status === 401) {
            throw new Error("Sessão expirada. Entre novamente para conversar com o Bruce.");
          }
          if (resp.status === 402) {
            openUpgrade(true);
            throw new Error("Seus créditos chegaram ao limite. Faça upgrade para continuar.");
          }
          if (!resp.ok || !resp.body) {
            throw new Error("Falha ao conectar com o Bruce.");
          }
          const reader = resp.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let roundText = "";
          const toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split("\n\n");
            buffer = chunks.pop() ?? "";
            for (const chunk of chunks) {
              const line = chunk.trim();
              if (!line.startsWith("data:")) continue;
              const ev = JSON.parse(line.slice(5).trim()) as Record<string, unknown>;
              if (ev["type"] === "text" && typeof ev["text"] === "string") {
                roundText += ev["text"];
                accText += ev["text"];
                updateAssistantMsg((m) => ({ ...m, content: accText }));
              } else if (ev["type"] === "tool_use") {
                toolCalls.push({
                  id: String(ev["id"]),
                  name: String(ev["name"]),
                  input: (ev["input"] as Record<string, unknown>) ?? {},
                });
              } else if (ev["type"] === "error") {
                hadError = true;
                updateAssistantMsg((m) => ({
                  ...m,
                  err: String(ev["message"] || "Não foi possível concluir agora."),
                }));
              } else if (ev["type"] === "cancelled") {
                wasStopped = true;
                updateAssistantMsg((m) => ({ ...m, stopped: true }));
              } else if (ev["type"] === "done" && ev["stop_reason"] === "max_tokens") {
                updateAssistantMsg((m) => ({ ...m, truncated: true }));
              }
            }
          }

          if (!toolCalls.length || hadError || wasStopped) break;

          // Push assistant blocks and execute tools sequentially
          const assistantBlocks: Array<Record<string, unknown>> = [];
          if (roundText) assistantBlocks.push({ type: "text", text: roundText });
          for (const tc of toolCalls) {
            assistantBlocks.push({ type: "tool_use", id: tc.id, name: tc.name, input: tc.input });
          }
          apiMessages.push({ role: "assistant", content: assistantBlocks });

          const toolResults: Array<Record<string, unknown>> = [];
          for (const tc of toolCalls) {
            try {
              const out = await executeBruceTool(tc.name, tc.input, (label) => {
                updateAssistantMsg((m) => ({ ...m, actions: [...(m.actions ?? []), label] }));
              });
              toolResults.push({ type: "tool_result", tool_use_id: tc.id, content: out });
            } catch (toolErr) {
              toolResults.push({
                type: "tool_result",
                tool_use_id: tc.id,
                content: toolErr instanceof Error ? toolErr.message : "Erro ao executar ferramenta.",
                is_error: true,
              });
            }
          }
          apiMessages.push({ role: "user", content: toolResults });
          if (accText && !accText.endsWith("\n")) {
            accText += "\n\n";
          }
        }
      } catch (err) {
        if (controller.signal.aborted) {
          wasStopped = true;
          updateAssistantMsg((m) => ({ ...m, stopped: true }));
        } else {
          hadError = true;
          updateAssistantMsg((m) => ({
            ...m,
            err: err instanceof Error ? err.message : "Não foi possível concluir agora.",
          }));
        }
      } finally {
        abortRef.current = null;
        updateAssistantMsg((m) => ({ ...m, pending: false }));
        dirtyRef.current.convs.add(targetConvId);
        scheduleFlush();
        setBusy(false);
        setVstat(micOn ? "Ouvindo… diga “Bruce” e o comando" : "Microfone desligado");

        const shouldSpeak =
          accText &&
          !hadError &&
          !wasStopped &&
          canDeviceSpeak() &&
          (cur.meta.voiceMode === "sempre" || (cur.meta.voiceMode === "voz" && Boolean(opt.voice)));
        if (shouldSpeak) {
          speakText(accText, cur.meta, {
            onStart: () => {
              speakingRef.current = true;
              setSpeaking(true);
            },
            onEnd: () => {
              speakingRef.current = false;
              lastSpeakRef.current = Date.now();
              setSpeaking(false);
            },
          });
        }
      }
    },
    [busy, executeBruceTool, micOn, newConv, openUpgrade, scheduleFlush, suggestions, toast, updateMeta],
  );

  // Voice wake-word command handler
  const handleVoiceTranscript = useCallback(
    (raw: string) => {
      const s = raw.trim();
      if (!s || speakingRef.current || Date.now() - lastSpeakRef.current < 800) return;
      const m = s.match(WAKE_RE);
      const runCmd = (cmd: string) => {
        const n = nrm(cmd).replace(/[.,!?]+$/, "").trim();
        if (/^(?:para|pare|parar|silencio|chega)$/.test(n)) {
          stopSpeaking();
          setSpeaking(false);
          speakingRef.current = false;
          return;
        }
        const navMatch = n.match(
          /^(?:abr(?:a|e|ir)|va para|vai para|ir para|mostr(?:a|e|ar))\s+(?:o |a |meu |minha )?(estudos?|rotina|financas|workspace|configuracoes|ajustes|bruce)$/,
        );
        if (navMatch) {
          const w = navMatch[1] ?? "";
          const target: BwSection = /^financ/.test(w)
            ? "financas"
            : /^estud/.test(w)
              ? "estudos"
              : /^rotina/.test(w)
                ? "rotina"
                : /^(config|ajust)/.test(w)
                  ? "config"
                  : "bruce";
          go(target);
          toast(`Abrindo ${target}`);
          return;
        }
        void ask(cmd, { voice: true });
      };

      if (directRef.current && !m) {
        awaitingRef.current = false;
        runCmd(s);
        return;
      }
      if (m && m.index !== undefined) {
        const cmd = s.slice(m.index + m[0].length).replace(/^[\s,.:;!?\-–]+/, "").trim();
        if (cmd) {
          awaitingRef.current = false;
          runCmd(cmd);
        } else {
          awaitingRef.current = true;
          setVstat("Pois não? Estou ouvindo o comando.");
          speakText("Pois não?", stateRef.current.meta);
        }
        return;
      }
      if (awaitingRef.current) {
        awaitingRef.current = false;
        runCmd(s);
        return;
      }
      setVstat(`Ouvi: “${s.slice(0, 50)}”. Diga “Bruce” antes do comando.`);
    },
    [ask, go, toast],
  );

  const toggleMic = useCallback(
    (direct = false) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        toast("Reconhecimento de voz indisponível neste navegador.");
        return;
      }
      if (armedRef.current) {
        armedRef.current = false;
        directRef.current = false;
        setDirectMic(false);
        setMicOn(false);
        setVstat("Microfone desligado");
        try {
          recogRef.current?.stop();
        } catch {
          // ignore
        }
        return;
      }
      armedRef.current = true;
      directRef.current = direct;
      setDirectMic(direct);
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = LANGTAG[stateRef.current.meta.lang] || "pt-BR";
      rec.onstart = () => {
        setMicOn(true);
        setVstat(direct ? "Ouvindo você…" : "Ouvindo… diga “Bruce” e o comando");
      };
      rec.onresult = (ev) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const transcript = res?.[0]?.transcript ?? "";
          if (res?.isFinal) handleVoiceTranscript(transcript);
          else if (transcript) setVstat(`Ouvindo… ${transcript.slice(-50)}`);
        }
      };
      rec.onerror = () => {
        armedRef.current = false;
        setMicOn(false);
        setVstat("Microfone pausado.");
      };
      rec.onend = () => {
        if (armedRef.current) {
          try {
            rec.start();
          } catch {
            armedRef.current = false;
            setMicOn(false);
            setVstat("Microfone desligado");
          }
        } else {
          setMicOn(false);
          setVstat("Microfone desligado");
        }
      };
      recogRef.current = rec;
      try {
        rec.start();
      } catch {
        armedRef.current = false;
        toast("Não foi possível ativar o microfone.");
      }
    },
    [handleVoiceTranscript, toast],
  );

  const orbTap = useCallback(() => {
    if (speakingRef.current) {
      stopSpeaking();
      speakingRef.current = false;
      setSpeaking(false);
      return;
    }
    if (busy) {
      stopAsk();
      return;
    }
    if (!micSupported) {
      toast("O microfone não está disponível neste navegador. Escreva abaixo.");
      document.getElementById("bw-msg")?.focus();
      return;
    }
    toggleMic(true);
  }, [busy, micSupported, stopAsk, toast, toggleMic]);

  const triggerSuggestion = useCallback(
    (s: BwSuggestion) => {
      if (s.go) {
        if (s.go.rtab) setRtab(s.go.rtab);
        setNoteId(null);
        go(s.go.sec);
        return;
      }
      if (s.prompt) void ask(s.prompt);
    },
    [ask, go],
  );

  const value: BwContextValue = {
    hydrated,
    authChecked,
    user,
    syncState,
    signOut,
    subscription,
    planKey,
    plan,
    isSubscriptionActive,
    isSubscriptionPastDue,
    isOwner,
    isSiteAdmin,
    refetchSubscription,
    upgradeOpen,
    upgradeLimitReached,
    openUpgrade,
    closeUpgrade,
    sec,
    cat,
    pageId,
    mode,
    rtab,
    noteId,
    nmode,
    cfg,
    ctx,
    ftipo,
    pages,
    rots,
    notes,
    regs,
    convs,
    cvId,
    meta,
    suggestions,
    busy,
    speaking,
    micOn,
    directMic,
    vstat,
    micSupported,
    attachments,
    setAttachments,
    modal,
    setModal,
    toastMsg,
    toast,
    crono,
    cronoAction,
    go,
    setCat,
    setPageId,
    setMode,
    setRtab,
    setNoteId,
    setNmode,
    setCfg,
    setCtx,
    setFtipo,
    createPage,
    updatePage,
    deletePage,
    openPage,
    addCat,
    renameCat,
    deleteCat,
    addRot,
    updateRot,
    deleteRot,
    toggleHabitToday,
    toggleRotDone,
    createNote,
    updateNote,
    deleteNote,
    updateMeta,
    newConv,
    selectConv,
    clearConvs,
    clearUsage,
    exportBackup,
    importBackupJson,
    ask,
    stopAsk,
    toggleMic,
    orbTap,
    resolveApproval,
    stopAlarmRing,
    triggerSuggestion,
    askDocPrompt,
    setAskDocPrompt,
  };

  return <BwContext.Provider value={value}>{children}</BwContext.Provider>;
}