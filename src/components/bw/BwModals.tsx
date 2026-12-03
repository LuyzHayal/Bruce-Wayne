import { useEffect, useRef, useState } from "react";
import { FileText, Folder, Plus } from "lucide-react";
import { useBw } from "@/lib/bw/store";
import { FALLBACK, type BwMemType } from "@/lib/bw/types";
import { plural, today } from "@/lib/bw/utils";
import { downloadGeneratedFile, readAttachmentFile } from "@/lib/bw/files";

function formatCronoFull(ms: number): string {
  const t = Math.floor(ms / 100);
  const s = Math.floor(t / 10);
  const h = Math.floor(s / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${h ? `${pad(h)}:` : ""}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)},${t % 10}`;
}

export function BwModals() {
  const {
    modal,
    setModal,
    resolveApproval,
    crono,
    cronoAction,
    convs,
    cvId,
    selectConv,
    setAttachments,
    toast,
    setAskDocPrompt,
    cat,
    meta,
    pages,
    rots,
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
    deleteNote,
    updateMeta,
    clearConvs,
    exportBackup,
    stopAlarmRing,
  } = useBw();

  const [tick, setTick] = useState(0);
  const [catInput, setCatInput] = useState("");
  const [rotTitle, setRotTitle] = useState("");
  const [rotDate, setRotDate] = useState("");
  const [rotNotes, setRotNotes] = useState("");
  const [memText, setMemText] = useState("");
  const [memType, setMemType] = useState<BwMemType>("fato");
  const [confirmArmed, setConfirmArmed] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!modal || modal.kind !== "crono" || !crono.start) return;
    const id = setInterval(() => setTick((x) => x + 1), 100);
    return () => clearInterval(id);
  }, [modal, crono.start]);

  useEffect(() => {
    setConfirmArmed(null);
    if (!modal) return;
    if (modal.kind === "newcat") setCatInput("");
    if (modal.kind === "catedit") setCatInput(modal.cat);
    if (modal.kind === "rotform") {
      const existing = modal.id ? rots.find((r) => r.id === modal.id) : null;
      setRotTitle(existing?.title ?? "");
      setRotDate(existing?.date ?? "");
      setRotNotes(existing?.notes ?? "");
    }
    if (modal.kind === "memedit") {
      const existing = meta.mems.find((m) => m.id === modal.memId);
      setMemText(existing?.t ?? "");
      setMemType(existing?.type ?? "fato");
    }
  }, [modal, rots, meta.mems]);

  if (!modal) return null;

  const close = () => {
    if (modal.kind === "approval") {
      resolveApproval(false);
      return;
    }
    stopAlarmRing();
    setModal(null);
  };

  const activeConv = convs.find((c) => c.id === cvId);
  const lastAssistantMsg = activeConv?.msgs
    .slice()
    .reverse()
    .find((m) => m.role === "assistant" && m.content && !m.pending);

  const titles: Record<NonNullable<typeof modal>["kind"], string> = {
    approval: "O Bruce quer fazer isto",
    crono: "Cronômetro",
    convs: "Conversas",
    plus: "Adicionar",
    create: "Criar",
    emenu: "Opções",
    newcat: "Nova categoria",
    newpage: "Nova página",
    managecats: "Categorias",
    catedit: "Renomear categoria",
    catdel: "Excluir categoria",
    pgmenu: "Organizar página",
    pgdel: "Excluir página",
    rotform:
      modal.kind === "rotform"
        ? `${modal.id ? "Editar" : "Novo"} ${{ habito: "hábito", objetivo: "objetivo", atividade: "atividade" }[modal.type]}`
        : "Rotina",
    notemenu: "Bloco de notas",
    memedit: "Editar memória",
    clearconvs: "Apagar conversas",
    alarm: modal.kind === "alarm" ? `Alarme ${modal.alarm.time}` : "Alarme",
  };

  const cronoMs = (() => {
    void tick;
    return crono.acc + (crono.start ? Math.max(0, Date.now() - crono.start) : 0);
  })();

  return (
    <div
      className="bw-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="bw-sheet" role="dialog" aria-modal="true" aria-labelledby="bw-mt">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="bw-mt" className="m-0 font-[family-name:var(--font-heading)] text-[18px] font-semibold">
            {titles[modal.kind]}
          </h2>
          <button type="button" className="bw-btn ghost sm" onClick={close}>
            Fechar
          </button>
        </div>

        {modal.kind === "approval" && (
          <div>
            <p className="mt-0 mb-3.5">{modal.summary}</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={() => resolveApproval(false)}>
                Recusar
              </button>
              <button type="button" className="bw-btn pri" onClick={() => resolveApproval(true)}>
                Aprovar
              </button>
            </div>
          </div>
        )}

        {modal.kind === "crono" && (
          <div>
            <div
              role="timer"
              className="py-5 text-center font-[family-name:var(--font-mono)] text-[48px] font-medium leading-tight tabular-nums"
            >
              {formatCronoFull(cronoMs)}
            </div>
            <div className="flex justify-center gap-2">
              <button type="button" className="bw-btn pri" onClick={() => cronoAction("toggle")}>
                {crono.start ? "Pausar" : cronoMs ? "Continuar" : "Iniciar"}
              </button>
              <button
                type="button"
                className="bw-btn"
                disabled={!crono.start}
                onClick={() => cronoAction("lap")}
              >
                Volta
              </button>
              <button
                type="button"
                className="bw-btn"
                disabled={!cronoMs}
                onClick={() => cronoAction("reset")}
              >
                Zerar
              </button>
            </div>
            {crono.laps.length > 0 && (
              <div className="mt-4">
                {crono.laps
                  .map((t, i) => ({
                    num: i + 1,
                    diff: t - (i > 0 ? crono.laps[i - 1]! : 0),
                    total: t,
                  }))
                  .reverse()
                  .map((lap) => (
                    <div key={lap.num} className="bw-kv">
                      <span>Volta {lap.num}</span>
                      <span>
                        +{formatCronoFull(lap.diff)} · {formatCronoFull(lap.total)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {modal.kind === "convs" && (
          <div>
            {convs.length ? (
              convs
                .slice()
                .sort((a, b) => b.updated - a.updated)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
                    onClick={() => {
                      selectConv(c.id);
                      setModal(null);
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.title || "Conversa"}</span>
                      <small className="block text-bw-dim">
                        {plural(c.msgs.length, "mensagem", "mensagens")}
                      </small>
                    </span>
                  </button>
                ))
            ) : (
              <p className="text-bw-dim">Nenhuma conversa ainda.</p>
            )}
          </div>
        )}

        {modal.kind === "plus" && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                setModal(null);
                for (const f of files) {
                  try {
                    const parsed = await readAttachmentFile(f);
                    setAttachments((prev) => [...prev, parsed].slice(0, 10));
                  } catch (err) {
                    toast(`${f.name}: ${err instanceof Error ? err.message : "erro ao ler."}`);
                  }
                }
              }}
            />
            <button
              type="button"
              className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.accept = "image/*";
                  fileInputRef.current.click();
                }
              }}
            >
              <Plus className="h-[18px] w-[18px]" />
              <span>
                Adicionar fotos
                <small className="block text-bw-dim">Da galeria ou da câmera</small>
              </span>
            </button>
            <button
              type="button"
              className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.accept = "";
                  fileInputRef.current.click();
                }
              }}
            >
              <Folder className="h-[18px] w-[18px]" />
              <span>
                Adicionar arquivos e documentos
                <small className="block text-bw-dim">DOCX, CSV, Markdown, JSON e texto</small>
              </span>
            </button>
            <p className="bw-lbl mt-4">Gerar documento</p>
            {(
              [
                ["PDF", "Criar PDF", "Descreva o que quer no documento"],
                ["documento Word", "Criar documento Word", "Arquivo .docx"],
                ["planilha Excel", "Criar planilha Excel", "Arquivo CSV / planilha"],
              ] as const
            ).map(([kind, label, sub]) => (
              <button
                key={kind}
                type="button"
                className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
                onClick={() => {
                  setAskDocPrompt(`Crie um arquivo (${kind}) sobre: `);
                  setModal(null);
                }}
              >
                <FileText className="h-[18px] w-[18px]" />
                <span>
                  {label}
                  <small className="block text-bw-dim">{sub}</small>
                </span>
              </button>
            ))}
            {lastAssistantMsg && (
              <>
                <p className="bw-lbl mt-4">Salvar última resposta</p>
                <button
                  type="button"
                  className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
                  onClick={() => {
                    setModal(null);
                    void downloadGeneratedFile("pdf", `bruce-${today()}`, lastAssistantMsg.content);
                  }}
                >
                  <FileText className="h-[18px] w-[18px]" />
                  <span>
                    Baixar em PDF
                    <small className="block text-bw-dim">Sem usar créditos</small>
                  </span>
                </button>
                <button
                  type="button"
                  className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
                  onClick={() => {
                    setModal(null);
                    void downloadGeneratedFile("docx", `bruce-${today()}`, lastAssistantMsg.content);
                  }}
                >
                  <FileText className="h-[18px] w-[18px]" />
                  <span>
                    Baixar em Word
                    <small className="block text-bw-dim">Sem usar créditos</small>
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {modal.kind === "create" && (
          <div>
            <button
              type="button"
              className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
              onClick={() => setModal({ kind: "newcat" })}
            >
              <Folder className="h-[18px] w-[18px]" />
              <span>
                Nova categoria
                <small className="block text-bw-dim">Um assunto novo</small>
              </span>
            </button>
            <button
              type="button"
              className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
              onClick={() => {
                if (cat) {
                  const p = createPage(cat);
                  setModal(null);
                  openPage(p.id, true);
                } else {
                  setModal({ kind: "newpage" });
                }
              }}
            >
              <FileText className="h-[18px] w-[18px]" />
              <span>
                Nova página
                <small className="block text-bw-dim">
                  {cat ? `Em ${cat}` : "Escolha a categoria:"}
                </small>
              </span>
            </button>
          </div>
        )}

        {modal.kind === "emenu" && (
          <div>
            <button
              type="button"
              className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
              onClick={() => setModal({ kind: "managecats" })}
            >
              <Folder className="h-[18px] w-[18px]" />
              <span>
                Gerenciar categorias
                <small className="block text-bw-dim">Renomear, adicionar e excluir</small>
              </span>
            </button>
            <button
              type="button"
              className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
              onClick={() => {
                setModal(null);
                exportBackup();
              }}
            >
              <FileText className="h-[18px] w-[18px]" />
              <span>
                Exportar backup
                <small className="block text-bw-dim">Arquivo JSON com tudo</small>
              </span>
            </button>
          </div>
        )}

        {modal.kind === "newcat" && (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (addCat(catInput)) setModal(null);
            }}
          >
            <label className="bw-field">
              Nome
              <input
                type="text"
                maxLength={40}
                autoFocus
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                placeholder="Ex.: Biologia"
                className="bw-input"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={close}>
                Cancelar
              </button>
              <button type="submit" className="bw-btn pri">
                Criar
              </button>
            </div>
          </form>
        )}

        {modal.kind === "newpage" && (
          <div>
            <p className="mt-0 text-bw-dim">Escolha a categoria:</p>
            {meta.cats.map((c) => (
              <button
                key={c}
                type="button"
                className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-3.5 py-3 text-left hover:bg-bw-soft"
                onClick={() => {
                  const p = createPage(c);
                  setModal(null);
                  openPage(p.id, true);
                }}
              >
                <Folder className="h-[18px] w-[18px]" />
                <span>{c}</span>
              </button>
            ))}
          </div>
        )}

        {modal.kind === "managecats" && (
          <div>
            <div className="mb-2">
              {meta.cats.map((c, idx) => (
                <div key={`${c}-${idx}`} className="mb-2 flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    defaultValue={c}
                    aria-label="Nome da categoria"
                    onBlur={(e) => {
                      if (!renameCat(idx, e.target.value)) e.target.value = c;
                    }}
                    className="bw-input flex-1"
                  />
                  <button
                    type="button"
                    className="bw-btn ghost sm danger"
                    onClick={() => {
                      if (confirmArmed === c) {
                        deleteCat(c);
                        setConfirmArmed(null);
                      } else {
                        setConfirmArmed(c);
                      }
                    }}
                  >
                    {confirmArmed === c ? "Confirmar" : "Excluir"}
                  </button>
                </div>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (addCat(catInput)) setCatInput("");
              }}
            >
              <input
                type="text"
                maxLength={40}
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                placeholder="Nova categoria"
                className="bw-input flex-1"
              />
              <button type="submit" className="bw-btn pri sm">
                Adicionar
              </button>
            </form>
            <p className="mt-2.5 mb-0 text-[13px] text-bw-dim">
              Ao excluir, as páginas da categoria vão para “{FALLBACK}”.
            </p>
          </div>
        )}

        {modal.kind === "catedit" && (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const idx = meta.cats.indexOf(modal.cat);
              if (idx > -1 && renameCat(idx, catInput)) setModal(null);
            }}
          >
            <label className="bw-field">
              Nome
              <input
                type="text"
                maxLength={40}
                autoFocus
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                className="bw-input"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={close}>
                Cancelar
              </button>
              <button type="submit" className="bw-btn pri">
                Salvar
              </button>
            </div>
          </form>
        )}

        {modal.kind === "catdel" && (
          <div>
            <p className="mt-0">
              Excluir a categoria <b>{modal.cat}</b>? As páginas dela serão movidas para “{FALLBACK}”.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={close}>
                Cancelar
              </button>
              <button
                type="button"
                className="bw-btn danger"
                onClick={() => {
                  deleteCat(modal.cat);
                  setModal(null);
                  toast("Categoria excluída");
                }}
              >
                Excluir
              </button>
            </div>
          </div>
        )}

        {modal.kind === "pgmenu" && (() => {
          const p = pages.find((x) => x.id === modal.pageId);
          if (!p) return null;
          const parentChoices = pages.filter((x) => x.cat === p.cat && x.id !== p.id);
          return (
            <div className="grid gap-3">
              <label className="bw-field">
                Categoria
                <select
                  className="bw-input"
                  value={p.cat}
                  onChange={(e) => updatePage(p.id, { cat: e.target.value, parent: "" })}
                >
                  {meta.cats.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="bw-field">
                Subpágina de
                <select
                  className="bw-input"
                  value={p.parent}
                  onChange={(e) => updatePage(p.id, { parent: e.target.value })}
                >
                  <option value="">Nenhuma (página principal)</option>
                  {parentChoices.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title || "Sem título"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  className="bw-btn danger"
                  onClick={() => setModal({ kind: "pgdel", pageId: p.id })}
                >
                  Excluir página
                </button>
                <button type="button" className="bw-btn pri" onClick={close}>
                  Pronto
                </button>
              </div>
            </div>
          );
        })()}

        {modal.kind === "pgdel" && (
          <div>
            <p className="mt-0">Excluir esta página? Esta ação não pode ser desfeita.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={close}>
                Cancelar
              </button>
              <button
                type="button"
                className="bw-btn danger"
                onClick={() => {
                  deletePage(modal.pageId);
                  setModal(null);
                }}
              >
                Excluir
              </button>
            </div>
          </div>
        )}

        {modal.kind === "rotform" && (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const tt = rotTitle.trim();
              if (!tt) {
                toast("Dê um título.");
                return;
              }
              if (modal.id) {
                updateRot(modal.id, { title: tt, date: rotDate, notes: rotNotes.trim() });
              } else {
                addRot({ type: modal.type, title: tt, date: rotDate, notes: rotNotes });
              }
              setModal(null);
              toast("Salvo");
            }}
          >
            <label className="bw-field">
              Título
              <input
                type="text"
                maxLength={140}
                autoFocus
                value={rotTitle}
                onChange={(e) => setRotTitle(e.target.value)}
                className="bw-input"
              />
            </label>
            {modal.type !== "habito" && (
              <label className="bw-field">
                {modal.type === "objetivo" ? "Prazo" : "Data"}
                <input
                  type="date"
                  value={rotDate}
                  onChange={(e) => setRotDate(e.target.value)}
                  className="bw-input"
                />
              </label>
            )}
            <label className="bw-field">
              Notas
              <textarea
                rows={3}
                value={rotNotes}
                onChange={(e) => setRotNotes(e.target.value)}
                placeholder="Opcional"
                className="bw-input"
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              {modal.id ? (() => {
                const editId = modal.id;
                return (
                <button
                  type="button"
                  className="bw-btn danger"
                  onClick={() => {
                    if (confirmArmed === editId) {
                      deleteRot(editId);
                      setModal(null);
                    } else {
                      setConfirmArmed(editId);
                    }
                  }}
                >
                  {confirmArmed === editId ? "Confirmar exclusão" : "Excluir"}
                </button>
                );
              })() : (
                <span />
              )}
              <div className="flex gap-2">
                <button type="button" className="bw-btn" onClick={close}>
                  Cancelar
                </button>
                <button type="submit" className="bw-btn pri">
                  Salvar
                </button>
              </div>
            </div>
          </form>
        )}

        {modal.kind === "notemenu" && (
          <div>
            <p className="mt-0">O que fazer com este bloco de notas?</p>
            <div className="flex justify-between gap-2">
              <button
                type="button"
                className="bw-btn danger"
                onClick={() => {
                  deleteNote(modal.noteId);
                  setModal(null);
                }}
              >
                Excluir bloco
              </button>
              <button type="button" className="bw-btn pri" onClick={close}>
                Pronto
              </button>
            </div>
          </div>
        )}

        {modal.kind === "memedit" && (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const t = memText.trim().slice(0, 300);
              if (!t) return;
              updateMeta((m) => ({
                ...m,
                mems: m.mems.map((x) => (x.id === modal.memId ? { ...x, t, type: memType } : x)),
              }));
              setModal(null);
            }}
          >
            <label className="bw-field">
              Texto
              <textarea
                rows={3}
                maxLength={300}
                value={memText}
                onChange={(e) => setMemText(e.target.value)}
                className="bw-input"
              />
            </label>
            <label className="bw-field">
              Tipo
              <select
                className="bw-input"
                value={memType}
                onChange={(e) => setMemType(e.target.value as BwMemType)}
              >
                <option value="preferencia">Preferência</option>
                <option value="fato">Fato</option>
                <option value="contexto">Contexto de trabalho</option>
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={close}>
                Cancelar
              </button>
              <button type="submit" className="bw-btn pri">
                Salvar
              </button>
            </div>
          </form>
        )}

        {modal.kind === "clearconvs" && (
          <div>
            <p className="mt-0">
              Apagar todas as conversas com o Bruce? Suas memórias e páginas não são afetadas.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="bw-btn" onClick={close}>
                Cancelar
              </button>
              <button
                type="button"
                className="bw-btn danger"
                onClick={() => {
                  clearConvs();
                  setModal(null);
                }}
              >
                Apagar
              </button>
            </div>
          </div>
        )}

        {modal.kind === "alarm" && (
          <div>
            <p className="mt-0 mb-3.5 text-[18px]">{modal.alarm.label || "Hora de agir."}</p>
            <div className="flex justify-end">
              <button type="button" className="bw-btn pri" onClick={close}>
                Parar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}