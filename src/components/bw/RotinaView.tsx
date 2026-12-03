import { Check, ChevronRight, FileText, MoreHorizontal, Plus } from "lucide-react";
import { useBw } from "@/lib/bw/store";
import type { BwRoutineTab } from "@/lib/bw/types";
import { addDays, dayLabel, daysBetween, plural, streak, today, ymd } from "@/lib/bw/utils";
import { MarkdownView } from "./MarkdownView";

const TABS: Array<[BwRoutineTab, string]> = [
  ["notas", "Notas"],
  ["habitos", "Hábitos"],
  ["objetivos", "Objetivos"],
  ["plano", "Planejamento"],
  ["progresso", "Progresso"],
];

export function RotinaView() {
  const {
    rtab,
    setRtab,
    noteId,
    setNoteId,
    nmode,
    setNmode,
    notes,
    rots,
    pages,
    syncState,
    go,
    createNote,
    updateNote,
    toggleHabitToday,
    toggleRotDone,
    setModal,
  } = useBw();

  const curNote = notes.find((n) => n.id === noteId) ?? null;

  // Note Editor View
  if (curNote) {
    const statusLabel =
      syncState === "saving" ? "Salvando…" : syncState === "saved" ? "Salvo" : "Local";
    return (
      <div className="flex h-full flex-col">
        <div className="bw-gut flex flex-wrap items-center gap-2 border-b border-bw-line py-2.5">
          <div className="flex min-w-[140px] flex-1 items-center gap-1.5 text-[13.5px] text-bw-dim">
            <button
              type="button"
              className="rounded-md px-1 py-0.5 text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
              onClick={() => setNoteId(null)}
            >
              Rotina
            </button>
            <span>/</span>
            <span>Bloco de notas</span>
          </div>
          <span className="hidden text-[12px] text-bw-dim sm:inline" role="status">
            {statusLabel}
          </span>
          <div className="bw-seg" role="group" aria-label="Modo">
            <button type="button" aria-pressed={nmode === "read"} onClick={() => setNmode("read")}>
              Ler
            </button>
            <button type="button" aria-pressed={nmode === "edit"} onClick={() => setNmode("edit")}>
              Editar
            </button>
          </div>
          <button
            type="button"
            className="bw-btn sm"
            aria-label="Opções do bloco"
            onClick={() => setModal({ kind: "notemenu", noteId: curNote.id })}
          >
            <MoreHorizontal className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="bw-gut min-h-0 flex-1 overflow-auto">
          <div className="mx-auto max-w-[860px] pt-2.5 pb-16">
            <input
              type="text"
              value={curNote.title}
              onChange={(e) => updateNote(curNote.id, { title: e.target.value })}
              placeholder="Título do bloco"
              aria-label="Título do bloco"
              className="w-full border-0 bg-transparent pt-2.5 pb-1 font-[family-name:var(--font-heading)] text-[28px] font-semibold tracking-[-0.02em] outline-none sm:text-[34px]"
            />
            {nmode === "edit" ? (
              <textarea
                value={curNote.body}
                onChange={(e) => updateNote(curNote.id, { body: e.target.value })}
                placeholder="Escreva livremente. Use ## para títulos, - para listas, - [ ] para tarefas e [[Nome da página]] para ligar páginas."
                className="block min-h-[55vh] w-full resize-none border-0 bg-transparent py-2 text-[16px] leading-[1.8] outline-none"
              />
            ) : curNote.body.trim() ? (
              <MarkdownView
                source={curNote.body}
                onToggleTaskLine={(lineIndex) => {
                  const lines = curNote.body.replace(/\r/g, "").split("\n");
                  const target = lines[lineIndex];
                  if (target === undefined) return;
                  lines[lineIndex] = target.replace(/\[( |x|X)\]/, (_m, c: string) =>
                    c === " " ? "[x]" : "[ ]",
                  );
                  updateNote(curNote.id, { body: lines.join("\n") });
                }}
              />
            ) : (
              <p className="text-bw-dim">
                Bloco vazio. Toque em <b>Editar</b> para escrever.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  const t = today();
  const habits = rots.filter((r) => r.type === "habito");
  const goals = rots
    .filter((r) => r.type === "objetivo")
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.date || "9").localeCompare(b.date || "9"));
  const activities = rots
    .filter((r) => r.type === "atividade")
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.date || "9").localeCompare(b.date || "9"));
  const sortedNotes = notes.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0));

  // Progress calculations
  const totHabDays = habits.length * 7;
  let doneHabDays = 0;
  for (const h of habits) {
    for (let i = 0; i < 7; i++) {
      if (h.days.includes(addDays(t, -i))) doneHabDays++;
    }
  }
  const habPct = totHabDays ? Math.round((doneHabDays / totHabDays) * 100) : 0;
  const goalsDone = goals.filter((g) => g.done).length;
  const actDone = activities.filter((a) => a.done).length;
  const weekPages = pages.filter(
    (p) => !p.example && daysBetween(ymd(new Date(p.updated || 0)), t) < 7,
  ).length;

  return (
    <div className="bw-view bw-gut">
      <div className="bw-wrap">
        <div className="mb-2.5 flex items-center gap-1.5 text-[13.5px] text-bw-dim">
          <button
            type="button"
            className="rounded-md px-1 py-0.5 text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
            onClick={() => go("bruce")}
          >
            My Workspace
          </button>
          <span>/</span>
          <span>Minha Rotina</span>
        </div>
        <h1 className="bw-h1">Minha Rotina</h1>
        <p className="bw-sub">Bloco de notas, hábitos, objetivos e planejamento.</p>

        <div className="bw-noscroll max-w-full overflow-x-auto">
          <div className="bw-seg" role="group" aria-label="Seção da rotina">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={rtab === key}
                onClick={() => setRtab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          {rtab === "notas" && (
            <>
              <div className="mb-3.5">
                <button
                  type="button"
                  className="bw-btn pri"
                  onClick={() => {
                    const nn = createNote();
                    setNoteId(nn.id);
                    setNmode("edit");
                  }}
                >
                  <Plus className="h-[18px] w-[18px]" />
                  <span>Novo bloco</span>
                </button>
              </div>
              {!sortedNotes.length ? (
                <div className="bw-empty">
                  Nenhum bloco de notas ainda. Crie um para escrever com título e texto livre, igual
                  ao editor de Estudos.
                </div>
              ) : (
                sortedNotes.map((n) => {
                  const pv = (n.body || "")
                    .replace(/[#>*\-[\]`]/g, " ")
                    .replace(/\s+/g, " ")
                    .trim()
                    .slice(0, 80);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      className="bw-row"
                      onClick={() => {
                        setNoteId(n.id);
                        setNmode(n.body.trim() ? "read" : "edit");
                      }}
                    >
                      <FileText className="h-[18px] w-[18px] flex-none text-bw-muted" />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate font-medium">{n.title || "Sem título"}</b>
                        <small className="text-[13px] text-bw-dim">{pv || "Bloco vazio"}</small>
                      </span>
                      <ChevronRight className="h-[18px] w-[18px] flex-none text-bw-dim" />
                    </button>
                  );
                })
              )}
            </>
          )}

          {rtab === "habitos" && (
            <>
              <div className="mb-3.5">
                <button
                  type="button"
                  className="bw-btn pri"
                  onClick={() => setModal({ kind: "rotform", type: "habito" })}
                >
                  <Plus className="h-[18px] w-[18px]" />
                  <span>Novo hábito</span>
                </button>
              </div>
              {!habits.length ? (
                <div className="bw-empty">Nenhum hábito ainda. Crie um e marque todos os dias.</div>
              ) : (
                habits.map((h) => {
                  const on = h.days.includes(t);
                  const st = streak(h);
                  return (
                    <div key={h.id} className="bw-item">
                      <button
                        type="button"
                        className="bw-chk"
                        aria-pressed={on}
                        aria-label={`Marcar hoje: ${h.title}`}
                        onClick={() => toggleHabitToday(h.id)}
                      >
                        {on && <Check className="h-4 w-4 stroke-[2.6]" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <b className="block font-medium break-words">{h.title}</b>
                        <small className="block text-[13px] text-bw-dim">
                          {st ? plural(st, "dia seguido", "dias seguidos") : "Sem sequência"}
                          {h.notes ? ` · ${h.notes}` : ""}
                        </small>
                        <div className="mt-1.5 flex gap-1" aria-hidden="true">
                          {[6, 5, 4, 3, 2, 1, 0].map((d) => (
                            <i
                              key={d}
                              className={`block h-[9px] w-[9px] rounded-[3px] ${
                                h.days.includes(addDays(t, -d)) ? "bg-bw-ink" : "bg-bw-line2"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="bw-btn ghost sm"
                        onClick={() => setModal({ kind: "rotform", type: "habito", id: h.id })}
                      >
                        Editar
                      </button>
                    </div>
                  );
                })
              )}
            </>
          )}

          {rtab === "objetivos" && (
            <>
              <div className="mb-3.5">
                <button
                  type="button"
                  className="bw-btn pri"
                  onClick={() => setModal({ kind: "rotform", type: "objetivo" })}
                >
                  <Plus className="h-[18px] w-[18px]" />
                  <span>Novo objetivo</span>
                </button>
              </div>
              {!goals.length ? (
                <div className="bw-empty">Nenhum objetivo. Defina o que você quer alcançar.</div>
              ) : (
                goals.map((g) => (
                  <div key={g.id} className="bw-item">
                    <button
                      type="button"
                      className="bw-chk"
                      aria-pressed={g.done}
                      aria-label={`Concluir: ${g.title}`}
                      onClick={() => toggleRotDone(g.id)}
                    >
                      {g.done && <Check className="h-4 w-4 stroke-[2.6]" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <b
                        className={`block font-medium break-words ${
                          g.done ? "text-bw-dim line-through" : ""
                        }`}
                      >
                        {g.title}
                      </b>
                      <small className="block text-[13px] text-bw-dim">
                        {g.date ? `Até ${dayLabel(g.date)}` : "Sem prazo"}
                        {g.notes ? ` · ${g.notes}` : ""}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="bw-btn ghost sm"
                      onClick={() => setModal({ kind: "rotform", type: "objetivo", id: g.id })}
                    >
                      Editar
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {rtab === "plano" && (
            <>
              <div className="mb-3.5">
                <button
                  type="button"
                  className="bw-btn pri"
                  onClick={() => setModal({ kind: "rotform", type: "atividade" })}
                >
                  <Plus className="h-[18px] w-[18px]" />
                  <span>Nova atividade</span>
                </button>
              </div>
              {!activities.length ? (
                <div className="bw-empty">
                  Nenhuma atividade planejada. Organize seus estudos e compromissos por data.
                </div>
              ) : (
                activities.map((a, idx) => {
                  const key = a.done ? "done" : a.date || "";
                  const prev = activities[idx - 1];
                  const prevKey = prev ? (prev.done ? "done" : prev.date || "") : null;
                  return (
                    <div key={a.id}>
                      {key !== prevKey && (
                        <div className="mt-4 mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-bw-dim">
                          {a.done ? "Concluídas" : dayLabel(a.date)}
                        </div>
                      )}
                      <div className="bw-item">
                        <button
                          type="button"
                          className="bw-chk"
                          aria-pressed={a.done}
                          aria-label={`Concluir: ${a.title}`}
                          onClick={() => toggleRotDone(a.id)}
                        >
                          {a.done && <Check className="h-4 w-4 stroke-[2.6]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <b
                            className={`block font-medium break-words ${
                              a.done ? "text-bw-dim line-through" : ""
                            }`}
                          >
                            {a.title}
                          </b>
                          {a.notes && <small className="block text-[13px] text-bw-dim">{a.notes}</small>}
                        </div>
                        <button
                          type="button"
                          className="bw-btn ghost sm"
                          onClick={() => setModal({ kind: "rotform", type: "atividade", id: a.id })}
                        >
                          Editar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {rtab === "progresso" && (
            <>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
                <div className="rounded-xl border border-bw-line bg-bw-panel p-3.5">
                  <b className="block font-[family-name:var(--font-heading)] text-[26px] font-semibold">
                    {habPct}%
                  </b>
                  <span className="text-[13px] text-bw-dim">Hábitos nos últimos 7 dias</span>
                  <div className="mt-2 h-1.5 overflow-hidden rounded bg-bw-soft">
                    <i className="block h-full bg-bw-ink" style={{ width: `${habPct}%` }} />
                  </div>
                </div>
                <div className="rounded-xl border border-bw-line bg-bw-panel p-3.5">
                  <b className="block font-[family-name:var(--font-heading)] text-[26px] font-semibold">
                    {goalsDone}/{goals.length}
                  </b>
                  <span className="text-[13px] text-bw-dim">Objetivos concluídos</span>
                </div>
                <div className="rounded-xl border border-bw-line bg-bw-panel p-3.5">
                  <b className="block font-[family-name:var(--font-heading)] text-[26px] font-semibold">
                    {actDone}/{activities.length}
                  </b>
                  <span className="text-[13px] text-bw-dim">Atividades concluídas</span>
                </div>
                <div className="rounded-xl border border-bw-line bg-bw-panel p-3.5">
                  <b className="block font-[family-name:var(--font-heading)] text-[26px] font-semibold">
                    {weekPages}
                  </b>
                  <span className="text-[13px] text-bw-dim">Páginas de estudo na semana</span>
                </div>
              </div>
              <p className="mt-4 text-bw-dim">
                Peça ao Bruce uma análise da sua semana: ele lê esses dados quando você permite em
                Configurações.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}