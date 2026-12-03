import { useMemo, useState } from "react";
import { ChevronRight, FileText, Folder, MoreHorizontal, Plus } from "lucide-react";
import { useBw } from "@/lib/bw/store";
import type { BwPage, BwSearchResult } from "@/lib/bw/types";
import { nrm, plural, searchAll } from "@/lib/bw/utils";
import { MarkdownView } from "./MarkdownView";

function handleMarkdownEnter(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  onChange: (next: string) => void,
) {
  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
  const ta = e.currentTarget;
  const s = ta.selectionStart;
  if (s !== ta.selectionEnd) return;
  const v = ta.value;
  const ls = v.lastIndexOf("\n", s - 1) + 1;
  const line = v.slice(ls, s);
  const m = line.match(/^(\s*)([-*]\s\[[ xX]\]\s|[-*]\s|\d+\.\s)(.*)$/);
  if (!m) return;
  e.preventDefault();
  if (!m[3]!.trim()) {
    const next = v.slice(0, ls) + v.slice(s);
    onChange(next);
    requestAnimationFrame(() => ta.setSelectionRange(ls, ls));
  } else {
    let mk = m[2]!;
    if (/^\d+\.\s$/.test(mk)) mk = `${Number.parseInt(mk, 10) + 1}. `;
    else if (/\[[ xX]\]/.test(mk)) mk = mk.replace(/\[[ xX]\]/, "[ ]");
    const insert = `\n${m[1]}${mk}`;
    const next = v.slice(0, s) + insert + v.slice(s);
    onChange(next);
    requestAnimationFrame(() => ta.setSelectionRange(s + insert.length, s + insert.length));
  }
}

export function EstudosView() {
  const {
    sec,
    cat,
    setCat,
    pageId,
    setPageId,
    mode,
    setMode,
    pages,
    rots,
    notes,
    meta,
    syncState,
    createPage,
    updatePage,
    openPage,
    setModal,
    go,
    setRtab,
    setNoteId,
    setNmode,
  } = useBw();

  const [query, setQuery] = useState("");
  const [selIdx, setSelIdx] = useState(0);

  const area: "estudos" | "financas" = sec === "financas" ? "financas" : "estudos";
  const cats = area === "financas" ? meta.fpastas : meta.cats;
  const currentPage = pages.find((p) => p.id === pageId) ?? null;

  const searchResults = useMemo(
    () => (query.trim() ? searchAll(query, pages, cats, rots, notes) : []),
    [query, pages, cats, rots, notes],
  );

  const openSearchResult = (r: BwSearchResult) => {
    setQuery("");
    if (r.go === "page") openPage(r.id);
    else if (r.go === "cat") {
      setCat(r.id);
      setPageId(null);
    } else if (r.go === "note") {
      go("rotina");
      setRtab("notas");
      setNoteId(r.id);
      setNmode("read");
    } else {
      go("rotina");
    }
  };

  const kidsOf = (id: string) =>
    pages.filter((p) => p.parent === id).sort((a, b) => (a.created || 0) - (b.created || 0));

  const renderPageTree = (list: BwPage[], depth: number): React.ReactNode =>
    list.map((p) => {
      const k = kidsOf(p.id);
      const indent = Math.min(depth, 4) * 22;
      return (
        <div key={p.id}>
          <button
            type="button"
            className="bw-row"
            style={{ marginLeft: indent, width: `calc(100% - ${indent}px)` }}
            onClick={() => openPage(p.id)}
          >
            <FileText className="h-[18px] w-[18px] flex-none text-bw-muted" />
            <span className="min-w-0 flex-1">
              <b className="block truncate font-medium">{p.title || "Sem título"}</b>
              {k.length > 0 && (
                <small className="text-[13px] text-bw-dim">
                  {plural(k.length, "subpágina", "subpáginas")}
                </small>
              )}
            </span>
            {p.example && <span className="bw-tag">exemplo</span>}
            <ChevronRight className="h-[18px] w-[18px] flex-none text-bw-dim" />
          </button>
          {k.length > 0 && renderPageTree(k, depth + 1)}
        </div>
      );
    });

  // 1. Page Editor View
  if (currentPage) {
    const ancestors: BwPage[] = [];
    let cur: BwPage | undefined = currentPage;
    while (cur?.parent && ancestors.length < 6) {
      const parent = pages.find((x) => x.id === cur!.parent);
      if (!parent) break;
      ancestors.unshift(parent);
      cur = parent;
    }
    const subpages = kidsOf(currentPage.id);
    const statusLabel =
      syncState === "saving" ? "Salvando…" : syncState === "saved" ? "Salvo" : "Local";

    return (
      <div className="flex h-full flex-col">
        <div className="bw-gut flex flex-wrap items-center gap-2 border-b border-bw-line py-2.5">
          <div className="flex min-w-[140px] flex-1 items-center gap-1.5 overflow-hidden text-[13.5px] whitespace-nowrap text-bw-dim">
            <button
              type="button"
              className="rounded-md px-1 py-0.5 text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
              onClick={() => {
                setCat(null);
                setPageId(null);
              }}
            >
              {area === "financas" ? "Finanças" : "Estudos"}
            </button>
            <span>/</span>
            <button
              type="button"
              className="rounded-md px-1 py-0.5 text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
              onClick={() => setPageId(null)}
            >
              {currentPage.cat}
            </button>
            {ancestors.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-1.5">
                <span>/</span>
                <button
                  type="button"
                  className="rounded-md px-1 py-0.5 text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
                  onClick={() => openPage(a.id)}
                >
                  {a.title || "Sem título"}
                </button>
              </span>
            ))}
          </div>
          <span className="hidden text-[12px] text-bw-dim sm:inline" role="status">
            {statusLabel}
          </span>
          <div className="bw-seg" role="group" aria-label="Modo">
            <button type="button" aria-pressed={mode === "read"} onClick={() => setMode("read")}>
              Ler
            </button>
            <button type="button" aria-pressed={mode === "edit"} onClick={() => setMode("edit")}>
              Editar
            </button>
          </div>
          <button
            type="button"
            className="bw-btn sm"
            aria-label="Opções da página"
            onClick={() => setModal({ kind: "pgmenu", pageId: currentPage.id })}
          >
            <MoreHorizontal className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="bw-gut min-h-0 flex-1 overflow-auto">
          <div className="mx-auto max-w-[860px] pt-2.5 pb-16">
            <input
              type="text"
              value={currentPage.title}
              onChange={(e) => updatePage(currentPage.id, { title: e.target.value })}
              placeholder="Sem título"
              aria-label="Título da página"
              className="w-full border-0 bg-transparent pt-2.5 pb-1 font-[family-name:var(--font-heading)] text-[28px] font-semibold tracking-[-0.02em] outline-none sm:text-[34px]"
            />
            {mode === "edit" ? (
              <textarea
                value={currentPage.body}
                onChange={(e) => updatePage(currentPage.id, { body: e.target.value })}
                onKeyDown={(e) =>
                  handleMarkdownEnter(e, (next) => updatePage(currentPage.id, { body: next }))
                }
                placeholder="Escreva livremente. Use ## para títulos, - para listas, - [ ] para tarefas e [[Nome da página]] para ligar páginas."
                className="block min-h-[55vh] w-full resize-none border-0 bg-transparent py-2 text-[16px] leading-[1.8] outline-none"
              />
            ) : currentPage.body.trim() ? (
              <MarkdownView
                source={currentPage.body}
                onToggleTaskLine={(lineIndex) => {
                  const lines = currentPage.body.replace(/\r/g, "").split("\n");
                  const target = lines[lineIndex];
                  if (target === undefined) return;
                  lines[lineIndex] = target.replace(/\[( |x|X)\]/, (_m, c: string) =>
                    c === " " ? "[x]" : "[ ]",
                  );
                  updatePage(currentPage.id, { body: lines.join("\n") });
                }}
              />
            ) : (
              <p className="text-bw-dim">
                Página vazia. Toque em <b>Editar</b> para escrever.
              </p>
            )}

            <div className="mt-8 border-t border-bw-line pt-4">
              <div className="bw-lbl">Subpáginas</div>
              {subpages.length ? (
                renderPageTree(subpages, 0)
              ) : (
                <p className="mb-2.5 text-bw-dim">Nenhuma subpágina.</p>
              )}
              <button
                type="button"
                className="bw-btn sm"
                onClick={() => {
                  const sp = createPage(currentPage.cat, "", "", currentPage.id, currentPage.area);
                  openPage(sp.id, true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Nova subpágina</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Category Detail View
  if (cat && cats.includes(cat)) {
    const allCatPages = pages.filter((p) => p.area === area && p.cat === cat);
    const ids = new Set(pages.map((p) => p.id));
    const rootPages = allCatPages
      .filter((p) => !p.parent || !ids.has(p.parent))
      .sort((a, b) => (a.created || 0) - (b.created || 0));

    return (
      <div className="bw-view bw-gut">
        <div className="bw-wrap">
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[13.5px] text-bw-dim">
            <button
              type="button"
              className="rounded-md px-1 py-0.5 text-bw-muted hover:bg-bw-soft hover:text-bw-ink"
              onClick={() => setCat(null)}
            >
              {area === "financas" ? "Finanças" : "Estudos"}
            </button>
            <span>/</span>
            <span>{cat}</span>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="bw-h1">{cat}</h1>
              <p className="bw-sub">{plural(allCatPages.length, "página", "páginas")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="bw-btn"
                onClick={() => setModal({ kind: "catedit", cat })}
              >
                Renomear
              </button>
              <button
                type="button"
                className="bw-btn danger"
                onClick={() => setModal({ kind: "catdel", cat })}
              >
                Excluir
              </button>
            </div>
          </div>
          <div className="mb-4 flex gap-2">
            <button
              type="button"
              className="bw-btn pri"
              onClick={() => {
                const np = createPage(cat, "", "", "", area);
                openPage(np.id, true);
              }}
            >
              <Plus className="h-[18px] w-[18px]" />
              <span>Nova página</span>
            </button>
          </div>
          {rootPages.length ? (
            renderPageTree(rootPages, 0)
          ) : (
            <div className="bw-empty">Esta categoria ainda não tem páginas.</div>
          )}
        </div>
      </div>
    );
  }

  // 3. Root Categories + Global Search
  return (
    <div className="bw-view bw-gut">
      <div className="bw-wrap">
        <h1 className="bw-h1">{area === "financas" ? "Finanças" : "Estudos"}</h1>
        <p className="bw-sub mb-0">
          {area === "financas"
            ? "Pastas com suas anotações de gastos e receitas"
            : "Seu espaço de conhecimento"}
        </p>

        <div className="my-4 flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              id="gq"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setQuery("");
                  return;
                }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  if (!searchResults.length) return;
                  setSelIdx(
                    (i) => (i + (e.key === "ArrowDown" ? 1 : -1) + searchResults.length) % searchResults.length,
                  );
                } else if (e.key === "Enter" && searchResults[selIdx]) {
                  e.preventDefault();
                  openSearchResult(searchResults[selIdx]!);
                }
              }}
              placeholder="Buscar nas suas anotações (Ctrl+K)"
              aria-label="Buscar"
              autoComplete="off"
              className="bw-input"
            />
            {query.trim() && (
              <div className="absolute right-0 left-0 top-[calc(100%+6px)] z-30 max-h-[60vh] overflow-auto rounded-xl border border-bw-line2 bg-bw-panel p-1.5 shadow-2xl">
                {searchResults.length ? (
                  searchResults.map((r, i) => {
                    const nq = nrm(query).trim();
                    const matchIdx = nrm(r.title).indexOf(nq);
                    return (
                      <button
                        key={`${r.k}-${r.id}`}
                        type="button"
                        onClick={() => openSearchResult(r)}
                        className={`flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left ${
                          i === selIdx ? "bg-bw-soft" : "hover:bg-bw-soft"
                        }`}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <span className="bw-tag">{r.k}</span>
                          <span className="truncate">
                            {matchIdx > -1 ? (
                              <>
                                {r.title.slice(0, matchIdx)}
                                <span className="underline underline-offset-2">
                                  {r.title.slice(matchIdx, matchIdx + nq.length)}
                                </span>
                                {r.title.slice(matchIdx + nq.length)}
                              </>
                            ) : (
                              r.title
                            )}
                          </span>
                        </span>
                        <small className="truncate text-bw-dim">{r.snip}</small>
                      </button>
                    );
                  })
                ) : (
                  <div className="p-2.5 text-bw-dim">Nada encontrado para “{query}”.</div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            className="bw-btn pri"
            onClick={() => setModal({ kind: "create" })}
          >
            <Plus className="h-[18px] w-[18px]" />
            <span>Criar</span>
          </button>
          <button
            type="button"
            className="bw-btn"
            aria-label="Menu de opções"
            onClick={() => setModal({ kind: "emenu" })}
          >
            <MoreHorizontal className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="bw-lbl">{area === "financas" ? "Pastas" : "Categorias"}</div>
        {!cats.length ? (
          <div className="bw-empty">Nenhuma categoria. Toque em Criar para começar.</div>
        ) : (
          cats.map((c) => {
            const n = pages.filter((p) => p.area === area && p.cat === c).length;
            return (
              <button
                key={c}
                type="button"
                className="bw-row"
                onClick={() => {
                  setCat(c);
                  setPageId(null);
                }}
              >
                <Folder className="h-[18px] w-[18px] flex-none text-bw-muted" />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{c}</b>
                  <small className="text-[13px] text-bw-dim">
                    {plural(n, "página", "páginas")}
                  </small>
                </span>
                <ChevronRight className="h-[18px] w-[18px] flex-none text-bw-dim" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}