import type { BwPage } from "./types";

export function escapeHtml(s: unknown): string {
  return String(s ?? "").replace(/[&<>"]/g, (c) => {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    return "&quot;";
  });
}

function renderInline(src: string, pageTitlesLower: Set<string>): string {
  const codes: string[] = [];
  let s = String(src).replace(/`([^`\n]+)`/g, (_m, c: string) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = escapeHtml(s);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*\w])\*(?=\S)([^*\n]*\S)\*(?!\*)/g, "$1<em>$2</em>");
  s = s.replace(/\[\[([^\]\n]+)\]\]/g, (_m, t: string) => {
    const exists = pageTitlesLower.has(t.trim().toLowerCase());
    return `<a href="#" class="wl${exists ? "" : " broken"}" data-wl="${t}">${t}</a>`;
  });
  s = s.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, idx: string) => `<code>${escapeHtml(codes[Number(idx)] ?? "")}</code>`);
  return s;
}

export function renderMarkdown(
  src: string,
  pages: BwPage[],
  opt: { staticTasks?: boolean } = {},
): string {
  const titles = new Set(pages.map((p) => (p.title || "").trim().toLowerCase()).filter(Boolean));
  const lines = String(src ?? "").replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let i = 0;
  const isBlock = (l: string) => /^(#{1,3}\s|```|>\s?|\s*[-*]\s|\s*\d+[.)]\s|---+\s*$)/.test(l);

  while (i < lines.length) {
    const l = lines[i] ?? "";
    const codeMatch = l.match(/^```\s*([\w+#-]*)\s*$/);
    if (codeMatch) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? "")) {
        buf.push(lines[i] ?? "");
        i++;
      }
      i++;
      out.push(
        `<div class="bw-code"><div class="bw-code-h"><span>${escapeHtml(codeMatch[1] || "código")}</span><button type="button" class="bw-copy-code">Copiar</button></div><pre><code>${escapeHtml(buf.join("\n"))}</code></pre></div>`,
      );
      continue;
    }
    const headMatch = l.match(/^(#{1,3})\s+(.*)$/);
    if (headMatch) {
      const lvl = headMatch[1]!.length;
      out.push(`<h${lvl}>${renderInline(headMatch[2] ?? "", titles)}</h${lvl}>`);
      i++;
      continue;
    }
    if (/^---+\s*$/.test(l)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (/^>\s?/.test(l)) {
      const b: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? "")) {
        b.push(renderInline((lines[i] ?? "").replace(/^>\s?/, ""), titles));
        i++;
      }
      out.push(`<blockquote>${b.join("<br>")}</blockquote>`);
      continue;
    }
    if (/^\s*[-*]\s/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s/.test(lines[i] ?? "")) {
        const t = lines[i] ?? "";
        const taskMatch = t.match(/^\s*[-*]\s\[([ xX])\]\s(.*)$/);
        if (taskMatch) {
          const on = /x/i.test(taskMatch[1] ?? "");
          items.push(
            `<li class="task${on ? " done" : ""}"><input type="checkbox" data-line="${i}"${on ? " checked" : ""}${opt.staticTasks ? " disabled" : ""} aria-label="Concluir tarefa"><span>${renderInline(taskMatch[2] ?? "", titles)}</span></li>`,
          );
        } else {
          items.push(`<li>${renderInline(t.replace(/^\s*[-*]\s/, ""), titles)}</li>`);
        }
        i++;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (/^\s*\d+[.)]\s/.test(l)) {
      const ordered: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s/.test(lines[i] ?? "")) {
        ordered.push(`<li>${renderInline((lines[i] ?? "").replace(/^\s*\d+[.)]\s/, ""), titles)}</li>`);
        i++;
      }
      out.push(`<ol>${ordered.join("")}</ol>`);
      continue;
    }
    if (!l.trim()) {
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && (lines[i] ?? "").trim() && !isBlock(lines[i] ?? "")) {
      para.push(renderInline(lines[i] ?? "", titles));
      i++;
    }
    if (!para.length) {
      para.push(renderInline(lines[i] ?? "", titles));
      i++;
    }
    out.push(`<p>${para.join("<br>")}</p>`);
  }
  return out.join("");
}