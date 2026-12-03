import { useMemo } from "react";
import { useBw } from "@/lib/bw/store";
import { renderMarkdown } from "@/lib/bw/markdown";
import { FALLBACK } from "@/lib/bw/types";

interface MarkdownViewProps {
  source: string;
  staticTasks?: boolean;
  onToggleTaskLine?: (lineIndex: number) => void;
}

export function MarkdownView({ source, staticTasks, onToggleTaskLine }: MarkdownViewProps) {
  const { pages, cat, pageId, createPage, openPage, toast } = useBw();

  const html = useMemo(
    () => renderMarkdown(source, pages, staticTasks ? { staticTasks: true } : {}),
    [source, pages, staticTasks],
  );

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    const copyBtn = target.closest(".bw-copy-code") as HTMLButtonElement | null;
    if (copyBtn) {
      const code = copyBtn.closest(".bw-code")?.querySelector("code")?.textContent ?? "";
      navigator.clipboard
        .writeText(code)
        .then(() => {
          copyBtn.textContent = "Copiado";
          setTimeout(() => {
            copyBtn.textContent = "Copiar";
          }, 1400);
        })
        .catch(() => toast("Não foi possível copiar."));
      return;
    }
    const wl = target.closest("a.wl") as HTMLAnchorElement | null;
    if (wl) {
      e.preventDefault();
      const title = (wl.dataset["wl"] ?? "").trim();
      if (!title) return;
      const found = pages.find((p) => (p.title || "").trim().toLowerCase() === title.toLowerCase());
      if (found) openPage(found.id);
      else {
        const np = createPage(cat || FALLBACK, title, "", pageId || "");
        openPage(np.id, true);
      }
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLDivElement>) {
    const input = e.target as HTMLInputElement;
    if (input.type === "checkbox" && input.dataset["line"] !== undefined && onToggleTaskLine) {
      onToggleTaskLine(Number(input.dataset["line"]));
    }
  }

  return (
    <div
      className="bw-md"
      onClick={handleClick}
      onChange={handleChange}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}