import { useEffect, useRef, useState } from "react";
import { ArrowRight, History, Mic, Plus, Square } from "lucide-react";
import { useBw } from "@/lib/bw/store";
import { CTX, FALLBACK } from "@/lib/bw/types";
import { computeCreditsOverview } from "@/lib/bw/plans";
import { credState } from "@/lib/bw/utils";
import { readAttachmentFile } from "@/lib/bw/files";
import { BruceOrb } from "./BruceOrb";
import { MarkdownView } from "./MarkdownView";

function formatCrono(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${h ? `${pad(h)}:` : ""}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

export function BruceView() {
  const {
    convs,
    cvId,
    ctx,
    setCtx,
    meta,
    pages,
    suggestions,
    busy,
    speaking,
    micOn,
    directMic,
    vstat,
    micSupported,
    attachments,
    setAttachments,
    setModal,
    toast,
    crono,
    newConv,
    ask,
    stopAsk,
    toggleMic,
    orbTap,
    createPage,
    triggerSuggestion,
    askDocPrompt,
    setAskDocPrompt,
    plan,
    isOwner,
    openUpgrade,
  } = useBw();

  const [draft, setDraft] = useState("");
  const [readingFiles, setReadingFiles] = useState(false);
  const [cronoNow, setCronoNow] = useState(0);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConv = convs.find((c) => c.id === cvId);
  const msgs = activeConv?.msgs ?? [];
  const activeCtx = CTX.find((c) => c.k === ctx) ?? CTX[0]!;
  const cs = credState(meta, plan.monthlyCredits);
  const credits = computeCreditsOverview(cs.used, plan.monthlyCredits, isOwner);

  useEffect(() => {
    if (askDocPrompt) {
      setDraft((prev) => `${askDocPrompt}${prev}`);
      setAskDocPrompt("");
      textareaRef.current?.focus();
    }
  }, [askDocPrompt, setAskDocPrompt]);

  useEffect(() => {
    if (!crono.start) {
      setCronoNow(crono.acc);
      return;
    }
    setCronoNow(crono.acc + Math.max(0, Date.now() - crono.start));
    const id = setInterval(() => {
      setCronoNow(crono.acc + Math.max(0, Date.now() - crono.start));
    }, 250);
    return () => clearInterval(id);
  }, [crono]);

  useEffect(() => {
    const box = threadRef.current;
    if (box && msgs.length > 0) box.scrollTop = box.scrollHeight;
  }, [msgs.length, msgs[msgs.length - 1]?.content]);

  async function handleFiles(fileList: FileList | File[]) {
    const list = Array.from(fileList);
    if (!list.length) return;
    setReadingFiles(true);
    for (const f of list) {
      if (attachments.length >= 10) {
        toast("Máximo de 10 anexos por mensagem.");
        break;
      }
      try {
        const parsed = await readAttachmentFile(f);
        setAttachments((prev) => [...prev, parsed]);
      } catch (e) {
        toast(`${f.name || "Arquivo"}: ${e instanceof Error ? e.message : "não foi possível ler."}`);
      }
    }
    setReadingFiles(false);
  }

  function handleSend() {
    if (busy) {
      stopAsk();
      return;
    }
    if (readingFiles) {
      toast("Ainda estou lendo o arquivo…");
      return;
    }
    if (!draft.trim() && !attachments.length) return;
    const text = draft.trim() || "Analise os anexos e me diga o essencial.";
    const fl = attachments;
    setDraft("");
    setAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    void ask(text, { files: fl });
  }

  const orbMode = speaking
    ? "speaking"
    : busy
      ? "thinking"
      : micOn
        ? directMic
          ? "live"
          : "listening"
        : "idle";

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }
      }}
    >
      <div className="bw-gut">
        <div className="flex items-center justify-between gap-2.5 pt-3 pb-2.5">
          <div>
            <h1 className="m-0 font-[family-name:var(--font-heading)] text-[18px] font-semibold leading-tight tracking-[0.16em]">
              MY WORKSPACE
            </h1>
            <small className="mt-0.5 block text-[12px] text-bw-dim">
              BRUCE · inteligência pessoal
            </small>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="bw-btn sm text-bw-muted"
              onClick={() => setModal({ kind: "convs" })}
              aria-label="Conversas"
            >
              <History className="h-[17px] w-[17px]" />
              <span className="hidden sm:inline">Conversas</span>
            </button>
            <button
              type="button"
              className="bw-btn sm text-bw-muted"
              onClick={() => {
                if (!busy && msgs.length) newConv();
              }}
              aria-label="Nova conversa"
            >
              <Plus className="h-[17px] w-[17px]" />
              <span className="hidden sm:inline">Nova</span>
            </button>
          </div>
        </div>

        <div
          className={`mb-2.5 flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${
            credits.exhausted
              ? "border-bw-ink bg-bw-panel"
              : "border-bw-line bg-bw-panel/70"
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
              <span className="font-medium text-bw-ink">
                {credits.unlimited
                  ? "Acesso proprietário"
                  : credits.exhausted
                    ? "Créditos esgotados"
                    : `${credits.left} de ${credits.limit} créditos`}
              </span>
              <span className="text-bw-dim">
                {credits.unlimited ? "· Créditos ilimitados na IA" : `· ${plan.name}`}
              </span>
            </div>
            {!credits.unlimited && (
              <div className="mt-1.5 h-1 w-full max-w-[220px] overflow-hidden rounded-full bg-bw-soft">
                <i
                  className="block h-full bg-bw-ink transition-[width] duration-300"
                  style={{ width: `${credits.percentUsed}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex flex-none items-center gap-1.5">
            <button
              type="button"
              className={`bw-btn sm flex-none ${credits.exhausted ? "pri" : ""}`}
              onClick={() => openUpgrade(credits.exhausted)}
            >
              {credits.exhausted ? "Faça upgrade" : "Planos"}
            </button>
          </div>
        </div>

        <div
          className="bw-noscroll flex gap-1.5 overflow-x-auto border-b border-bw-line pb-2.5"
          role="group"
          aria-label="Contexto da conversa"
        >
          {CTX.map((c) => (
            <button
              key={c.k}
              type="button"
              className="bw-chip min-h-[36px] flex-none whitespace-nowrap"
              aria-pressed={ctx === c.k}
              onClick={() => setCtx(c.k)}
            >
              {c.n}
            </button>
          ))}
          <button
            type="button"
            className="bw-chip min-h-[36px] flex-none whitespace-nowrap tabular-nums"
            onClick={() => setModal({ kind: "crono" })}
          >
            {cronoNow ? `Cronômetro · ${formatCrono(cronoNow)}` : "Cronômetro"}
          </button>
        </div>
      </div>

      {meta.orb && (
        <BruceOrb
          mode={orbMode}
          compact={msgs.length > 0 || credits.exhausted}
          micSupported={micSupported}
          onTap={orbTap}
        />
      )}

      <div
        ref={threadRef}
        className="bw-gut flex min-h-0 flex-1 flex-col gap-4 overflow-auto py-3.5"
        aria-live="polite"
      >
        {!msgs.length ? (
          <div className="mx-auto w-full max-w-[520px] py-3 text-[14.5px] text-bw-muted">
            <h2 className="mb-2 font-[family-name:var(--font-heading)] text-[22px] font-semibold text-bw-ink">
              Estou com você.
            </h2>
            <p className="mb-2">
              Escolha um contexto acima e pergunte o que quiser: desenvolvimento pessoal, finanças,
              estudos ou qualquer assunto. Uso seus dados quando ajudam e peço aprovação antes de
              alterar algo.
            </p>
            <p className="m-0">
              {meta.orb
                ? "Toque na esfera para falar comigo, ou escreva abaixo."
                : "Escreva abaixo ou ative o microfone e diga “Bruce” seguido do comando."}
            </p>
            {suggestions.length > 0 && (
              <div className="mt-4 flex flex-col items-start gap-1.5">
                <small className="text-[11px] uppercase tracking-[0.1em] text-bw-dim">
                  Para você agora
                </small>
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="bw-chip max-w-full rounded-xl text-left whitespace-normal"
                    onClick={() => triggerSuggestion(s)}
                  >
                    {s.t}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
            {msgs.map((m, idx) =>
              m.role === "user" ? (
                <div
                  key={idx}
                  className="max-w-[88%] self-end rounded-[14px_14px_4px_14px] border border-bw-line2 bg-bw-soft px-3 py-2 break-words whitespace-pre-wrap"
                >
                  {m.files && m.files.length > 0 && (
                    <div className="mb-1 flex flex-col gap-0.5 text-[12.5px] text-bw-muted">
                      {m.files.map((f, fi) => (
                        <span key={fi}>📎 {f.name}</span>
                      ))}
                    </div>
                  )}
                  {m.content}
                </div>
              ) : (
                <div key={idx} className="min-w-0 max-w-full">
                  {m.content ? (
                    <MarkdownView source={m.content} staticTasks />
                  ) : m.pending ? (
                    <div className="text-[14px] text-bw-dim">Pensando…</div>
                  ) : null}
                  {m.actions?.map((act, ai) => (
                    <div key={ai} className="mt-1 text-[12.5px] text-bw-ok">
                      ✓ {act}
                    </div>
                  ))}
                  {m.err && <div className="mt-1 text-[13.5px] text-bw-danger">{m.err}</div>}
                  {m.stopped && (
                    <div className="mt-1 text-[12.5px] text-bw-dim">Resposta interrompida.</div>
                  )}
                  {m.truncated && (
                    <div className="mt-1 text-[12.5px] text-bw-dim">
                      A resposta foi cortada. Peça para continuar.
                    </div>
                  )}
                  {!m.pending && m.content && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      <button
                        type="button"
                        className="rounded-lg px-2 py-1 text-[12.5px] text-bw-dim hover:bg-bw-soft hover:text-bw-ink"
                        onClick={() => {
                          createPage(
                            FALLBACK,
                            `Do Bruce: ${(activeConv?.title || "resposta").slice(0, 40)}`,
                            m.content,
                          );
                          toast(`Salvo em Estudos / ${FALLBACK}`);
                        }}
                      >
                        Salvar em Estudos
                      </button>
                      <button
                        type="button"
                        className="rounded-lg px-2 py-1 text-[12.5px] text-bw-dim hover:bg-bw-soft hover:text-bw-ink"
                        onClick={() => {
                          navigator.clipboard
                            .writeText(m.content)
                            .then(() => toast("Copiado"))
                            .catch(() => toast("Não foi possível copiar."));
                        }}
                      >
                        Copiar
                      </button>
                    </div>
                  )}
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <div className="bw-gut flex-none border-t border-bw-line bg-bw-bg pt-2 pb-3">
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-2">
          {credits.exhausted && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-bw-line2 bg-bw-panel px-3 py-2 text-[12.5px]">
              <span className="leading-snug">Seus créditos chegaram ao limite.</span>
              <button type="button" className="bw-btn sm pri flex-none" onClick={() => openUpgrade(true)}>
                Faça upgrade
              </button>
            </div>
          )}
          {activeCtx.quick.length > 0 && (
            <div className="bw-noscroll flex gap-1.5 overflow-x-auto pb-0.5">
              {activeCtx.quick.map(([label, prompt]) => (
                <button
                  key={label}
                  type="button"
                  className="bw-chip flex-none whitespace-nowrap"
                  onClick={() => void ask(prompt)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {(attachments.length > 0 || readingFiles) && (
            <div className="bw-noscroll flex gap-1.5 overflow-x-auto">
              {attachments.map((f, idx) => (
                <button
                  key={`${f.name}-${idx}`}
                  type="button"
                  className="bw-chip max-w-[240px] flex-none"
                  onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                  title="Remover anexo"
                >
                  <span className="truncate">{f.name}</span> ×
                </button>
              ))}
              {readingFiles && <span className="text-[13px] text-bw-dim">Lendo…</span>}
            </div>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              aria-pressed={micOn}
              aria-label="Ativar escuta por voz com a palavra Bruce"
              onClick={() => toggleMic(false)}
              className={`grid h-11 w-11 flex-none place-items-center rounded-xl border ${
                micOn
                  ? "border-bw-ink bg-bw-ink text-bw-bg"
                  : "border-bw-line2 bg-bw-panel text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
              }`}
            >
              <Mic className="h-[18px] w-[18px]" />
            </button>
            <textarea
              id="bw-msg"
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`;
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  window.matchMedia("(pointer:fine)").matches
                ) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              onPaste={(e) => {
                if (e.clipboardData.files?.length) {
                  e.preventDefault();
                  void handleFiles(e.clipboardData.files);
                }
              }}
              placeholder="Pergunte ao Bruce…"
              aria-label="Mensagem para o Bruce"
              className="bw-input max-h-[140px] min-h-[44px] flex-1 resize-none"
            />
            <button
              type="button"
              onClick={() => setModal({ kind: "plus" })}
              aria-label="Adicionar fotos, arquivos ou gerar documento"
              className="grid h-11 w-11 flex-none place-items-center rounded-xl border border-bw-line2 bg-bw-panel text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
            >
              <Plus className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={handleSend}
              aria-label={busy ? "Parar" : "Enviar"}
              className={`grid h-11 w-11 flex-none place-items-center rounded-xl border ${
                busy
                  ? "border-bw-line2 bg-bw-panel text-bw-ink"
                  : "border-bw-ink bg-bw-ink text-bw-bg"
              }`}
            >
              {busy ? <Square className="h-4 w-4" /> : <ArrowRight className="h-[18px] w-[18px]" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] text-bw-dim">
            <span className={micOn ? "text-bw-ink" : "text-bw-dim"} role="status">
              {vstat}
            </span>
            <button
              type="button"
              onClick={() => openUpgrade(credits.exhausted)}
              className="cursor-pointer border-0 bg-transparent p-0 text-[12px] text-bw-dim hover:text-bw-ink"
            >
              {pages.length} págs · {credits.unlimited ? "Proprietário · Ilimitado" : `${plan.name} · ${credits.left} créditos`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}