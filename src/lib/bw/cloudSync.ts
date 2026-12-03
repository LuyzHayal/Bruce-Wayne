import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { BwConv, BwMeta, BwMsg, BwNote, BwPage, BwReg, BwRot } from "./types";
import { fixMeta, normPage } from "./utils";

const LS_KEY = "bw-v4";

export interface LocalSnapshot {
  pages: BwPage[];
  regs: BwReg[];
  rots: BwRot[];
  notes: BwNote[];
  convs: BwConv[];
  meta: BwMeta;
  cv: string | null;
}

function userStorageKey(userId: string): string {
  return `${LS_KEY}:${userId}`;
}

export function loadLocalSnapshot(userId: string): Partial<LocalSnapshot> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(userStorageKey(userId));
    return raw ? (JSON.parse(raw) as Partial<LocalSnapshot>) : null;
  } catch {
    return null;
  }
}

export function saveLocalSnapshot(snap: LocalSnapshot, userId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(userStorageKey(userId), JSON.stringify(snap));
  } catch {
    // quota exceeded or private mode
  }
}

function trimConvMsgs(msgs: BwMsg[]): NonNullable<Json> {
  let left = 40000;
  const slice = msgs.filter((m) => m.content).slice(-60);
  const out: Array<Record<string, unknown>> = [];
  for (let i = slice.length - 1; i >= 0; i--) {
    const m = slice[i]!;
    const item: Record<string, unknown> = {
      role: m.role,
      content: String(m.content).slice(0, 5000),
    };
    if (m.files && m.files.length) {
      item["files"] = m.files.map((f) => {
        const t = String(f.text || "").slice(0, Math.min(12000, Math.max(0, left)));
        left -= t.length;
        return { name: f.name, text: t, cut: Boolean(f.cut || t.length < String(f.text || "").length) };
      });
    }
    out.unshift(item);
  }
  return out as unknown as NonNullable<Json>;
}

export async function fetchCloudWorkspace(userId: string): Promise<{
  hasRemote: boolean;
  meta: BwMeta | null;
  pages: BwPage[];
  rots: BwRot[];
  notes: BwNote[];
  regs: BwReg[];
  convs: BwConv[];
}> {
  const [cfgRes, pagesRes, rotsRes, notesRes, regsRes, convsRes] = await Promise.all([
    supabase.from("bw_user_config").select("meta").eq("user_id", userId).maybeSingle(),
    supabase.from("bw_pages").select("*").eq("user_id", userId),
    supabase.from("bw_routines").select("*").eq("user_id", userId),
    supabase.from("bw_notes").select("*").eq("user_id", userId),
    supabase.from("bw_records").select("*").eq("user_id", userId),
    supabase.from("bw_conversations").select("*").eq("user_id", userId),
  ]);

  const meta = cfgRes.data?.meta ? fixMeta(cfgRes.data.meta as unknown as Partial<BwMeta>) : null;
  const pages: BwPage[] = (pagesRes.data ?? []).map((r) =>
    normPage({
      id: r.id,
      area: r.area === "financas" ? "financas" : "estudos",
      cat: r.cat,
      parent: r.parent_id,
      title: r.title,
      body: r.body,
      cards: Array.isArray(r.cards) ? (r.cards as unknown[]) : [],
      example: r.example,
      created: Number(r.created_ms) || 0,
      updated: Number(r.updated_ms) || 0,
    }),
  );
  const rots: BwRot[] = (rotsRes.data ?? []).map((r) => ({
    id: r.id,
    type: r.type === "habito" || r.type === "objetivo" ? r.type : "atividade",
    title: r.title,
    notes: r.notes,
    date: r.date,
    done: r.done,
    days: Array.isArray(r.days) ? (r.days as string[]) : [],
    updated: Number(r.updated_ms) || 0,
  }));
  const notes: BwNote[] = (notesRes.data ?? []).map((r) => ({
    id: r.id,
    isNote: true,
    title: r.title,
    body: r.body,
    created: Number(r.created_ms) || 0,
    updated: Number(r.updated_ms) || 0,
  }));
  const regs: BwReg[] = (regsRes.data ?? []).map((r) => ({
    id: r.id,
    sec: r.sec === "financas" ? "financas" : "treino",
    cat: r.cat,
    title: r.title,
    notes: r.notes,
    val: r.val != null ? Number(r.val) : null,
    tipo: r.tipo,
    dur: r.dur,
    date: r.date,
    updated: Number(r.updated_ms) || 0,
  }));
  const convs: BwConv[] = (convsRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    msgs: Array.isArray(r.msgs) ? (r.msgs as unknown as BwMsg[]) : [],
    updated: Number(r.updated_ms) || 0,
  }));

  const hasRemote = Boolean(meta || pages.length || rots.length || notes.length || regs.length || convs.length);
  return { hasRemote, meta, pages, rots, notes, regs, convs };
}

export async function syncWorkspaceToCloud(
  userId: string,
  payload: {
    meta?: BwMeta;
    upsertPages?: BwPage[];
    deletePageIds?: string[];
    upsertRots?: BwRot[];
    deleteRotIds?: string[];
    upsertNotes?: BwNote[];
    deleteNoteIds?: string[];
    upsertRegs?: BwReg[];
    deleteRegIds?: string[];
    upsertConvs?: BwConv[];
    deleteConvIds?: string[];
  },
): Promise<void> {
  const ops: Promise<unknown>[] = [];

  if (payload.meta) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_user_config").upsert({
          user_id: userId,
          meta: payload.meta as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        }),
      ),
    );
  }
  if (payload.upsertPages?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_pages").upsert(
          payload.upsertPages.map((p) => ({
            id: p.id,
            user_id: userId,
            area: p.area,
            cat: p.cat,
            parent_id: p.parent || "",
            title: p.title,
            body: p.body,
            cards: (p.cards ?? []) as unknown as NonNullable<Json>,
            example: Boolean(p.example),
            created_ms: p.created || Date.now(),
            updated_ms: p.updated || Date.now(),
          })),
        ),
      ),
    );
  }
  if (payload.deletePageIds?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_pages").delete().eq("user_id", userId).in("id", payload.deletePageIds),
      ),
    );
  }
  if (payload.upsertRots?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_routines").upsert(
          payload.upsertRots.map((r) => ({
            id: r.id,
            user_id: userId,
            type: r.type,
            title: r.title,
            notes: r.notes,
            date: r.date,
            done: r.done,
            days: r.days as unknown as NonNullable<Json>,
            updated_ms: r.updated || Date.now(),
          })),
        ),
      ),
    );
  }
  if (payload.deleteRotIds?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_routines").delete().eq("user_id", userId).in("id", payload.deleteRotIds),
      ),
    );
  }
  if (payload.upsertNotes?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_notes").upsert(
          payload.upsertNotes.map((n) => ({
            id: n.id,
            user_id: userId,
            title: n.title,
            body: n.body,
            created_ms: n.created || Date.now(),
            updated_ms: n.updated || Date.now(),
          })),
        ),
      ),
    );
  }
  if (payload.deleteNoteIds?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_notes").delete().eq("user_id", userId).in("id", payload.deleteNoteIds),
      ),
    );
  }
  if (payload.upsertRegs?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_records").upsert(
          payload.upsertRegs.map((r) => ({
            id: r.id,
            user_id: userId,
            sec: r.sec,
            cat: r.cat,
            title: r.title,
            notes: r.notes,
            val: r.val,
            tipo: r.tipo,
            dur: r.dur,
            date: r.date,
            updated_ms: r.updated || Date.now(),
          })),
        ),
      ),
    );
  }
  if (payload.deleteRegIds?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_records").delete().eq("user_id", userId).in("id", payload.deleteRegIds),
      ),
    );
  }
  if (payload.upsertConvs?.length) {
    ops.push(
      Promise.resolve(
        supabase.from("bw_conversations").upsert(
          payload.upsertConvs.map((c) => ({
            id: c.id,
            user_id: userId,
            title: c.title || "Nova conversa",
            msgs: trimConvMsgs(c.msgs),
            updated_ms: c.updated || Date.now(),
          })),
        ),
      ),
    );
  }
  if (payload.deleteConvIds?.length) {
    ops.push(
      Promise.resolve(
        supabase
          .from("bw_conversations")
          .delete()
          .eq("user_id", userId)
          .in("id", payload.deleteConvIds),
      ),
    );
  }

  await Promise.all(ops);
}