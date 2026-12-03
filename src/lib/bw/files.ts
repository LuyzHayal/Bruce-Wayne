import type { BwFileRef, BwFileType, BwImageData } from "./types";

const MAX_FILE = 20 * 1024 * 1024;
const MAX_TEXT = 60000;
const TEXT_EXT =
  /\.(txt|md|markdown|csv|tsv|json|js|mjs|ts|tsx|jsx|py|java|c|h|cpp|cs|go|rs|rb|php|sh|sql|html?|css|xml|ya?ml|toml|ini|log|srt|vtt|svg)$/i;

async function readImageAsBase64(file: File): Promise<BwImageData> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const x = new Image();
      x.onload = () => res(x);
      x.onerror = () => rej(new Error("Formato de imagem não suportado. Use JPG ou PNG."));
      x.src = url;
    });
    const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const g = c.getContext("2d");
    if (!g) throw new Error("Canvas indisponível.");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.85);
    const base64 = dataUrl.split(",")[1] ?? "";
    return { mediaType: "image/jpeg", base64 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readDocxText(file: File): Promise<string> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXml = await zip.file("word/document.xml")?.async("string");
  if (!docXml) throw new Error("Não foi possível ler o documento Word.");
  return docXml
    .replace(/<w:p[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .trim();
}

export async function readAttachmentFile(file: File): Promise<BwFileRef> {
  const nm = file.name || "arquivo";
  if (file.size > MAX_FILE) throw new Error("Arquivo maior que 20 MB.");
  if (/^image\//.test(file.type) && !/svg/.test(file.type)) {
    const img = await readImageAsBase64(file);
    return { name: nm, text: "", images: [img] };
  }
  if (/\.docx$/i.test(nm)) {
    const t = await readDocxText(file);
    if (!t) throw new Error("O arquivo está vazio.");
    return { name: nm, text: t.slice(0, MAX_TEXT), cut: t.length > MAX_TEXT };
  }
  if (/^text\//.test(file.type) || TEXT_EXT.test(nm)) {
    const t = await file.text();
    if (!t.trim()) throw new Error("O arquivo está vazio.");
    return { name: nm, text: t.slice(0, MAX_TEXT), cut: t.length > MAX_TEXT };
  }
  if (file.type === "application/pdf" || /\.pdf$/i.test(nm)) {
    // Extract printable text segments from PDF or inform the user
    const raw = await file.text();
    const matches = raw.match(/\(([^()\\]{4,})\)/g) ?? [];
    const cleaned = matches
      .map((s) => s.slice(1, -1))
      .filter((s) => /[a-zA-ZÀ-ÿ0-9]{3,}/.test(s))
      .join(" ")
      .trim();
    if (cleaned.length > 30) {
      return { name: nm, text: cleaned.slice(0, MAX_TEXT), cut: cleaned.length > MAX_TEXT };
    }
    throw new Error("PDF escaneado ou compactado: envie uma captura/foto da página ou copie o texto.");
  }
  throw new Error("Formato não suportado. Envie imagem, DOCX, CSV, JSON, Markdown ou texto.");
}

interface MdBlock {
  t: "h" | "li" | "code" | "table" | "gap" | "p";
  n?: number;
  b?: string;
  x?: string;
  rows?: string[][];
}

function mdBlocks(src: string): MdBlock[] {
  const out: MdBlock[] = [];
  let code = false;
  for (const l of String(src).replace(/\r/g, "").split("\n")) {
    if (/^\s*```/.test(l)) {
      code = !code;
      continue;
    }
    if (code) {
      out.push({ t: "code", x: l });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l)) {
      if (/^[\s|:-]+$/.test(l)) continue;
      const row = l
        .trim()
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      const last = out[out.length - 1];
      if (last && last.t === "table" && last.rows) last.rows.push(row);
      else out.push({ t: "table", rows: [row] });
      continue;
    }
    const hm = l.match(/^(#{1,6})\s+(.*)/);
    if (hm) {
      out.push({ t: "h", n: Math.min(3, hm[1]!.length), x: hm[2] ?? "" });
      continue;
    }
    const lm = l.match(/^(\s*)(?:[-*+]|(\d+[.)]))\s+(.*)/);
    if (lm) {
      out.push({
        t: "li",
        n: Math.floor((lm[1] ?? "").length / 2),
        b: lm[2] || "•",
        x: (lm[3] ?? "").replace(/^\[ \]/, "☐").replace(/^\[x\]/i, "☑"),
      });
      continue;
    }
    if (/^\s*(---|\*\*\*|___)\s*$/.test(l)) {
      out.push({ t: "gap" });
      continue;
    }
    out.push(l.trim() ? { t: "p", x: l.replace(/^>\s?/, "") } : { t: "gap" });
  }
  return out;
}

function plain(x: string): string {
  return String(x)
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1 ($2)")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|[^*\w])\*(?=\S)([^*]*\S)\*(?!\*)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1");
}

function xesc(t: string): string {
  return String(t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function buildPdfBlob(src: string): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const d = new jsPDF({ unit: "pt", format: "a4" });
  const M = 54;
  const W = d.internal.pageSize.getWidth() - M * 2;
  const H = d.internal.pageSize.getHeight() - M;
  let y = M;
  const safe = (t: string) =>
    String(t)
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—−]/g, "-")
      .replace(/…/g, "...")
      .replace(/•/g, "·")
      .replace(/☐/g, "[ ]")
      .replace(/[☑✓✔]/g, "[x]")
      .replace(/\t/g, "  ")
      .replace(/[^\n\x20-\x7e\xa0-\xff]/g, "");
  const put = (t: string, size: number, style = "normal", font = "helvetica", ind = 0) => {
    d.setFont(font, style);
    d.setFontSize(size);
    const lines = d.splitTextToSize(safe(t) || " ", W - ind) as string[];
    for (const ln of lines) {
      if (y + size > H) {
        d.addPage();
        y = M;
      }
      d.text(ln, M + ind, y + size);
      y += size * 1.45;
    }
  };
  for (const b of mdBlocks(src)) {
    if (b.t === "h") {
      y += 8;
      put(plain(b.x ?? ""), [18, 15, 12.5][(b.n ?? 1) - 1] ?? 12.5, "bold");
      y += 3;
    } else if (b.t === "li") {
      put(`${b.b ?? "•"} ${plain(b.x ?? "")}`, 11, "normal", "helvetica", 12 + (b.n ?? 0) * 14);
    } else if (b.t === "code") {
      put(b.x ?? "", 9, "normal", "courier", 8);
    } else if (b.t === "table" && b.rows) {
      b.rows.forEach((r, idx) => put(r.map(plain).join("  |  "), 10, idx ? "normal" : "bold"));
      y += 4;
    } else if (b.t === "gap") {
      y += 7;
    } else {
      put(plain(b.x ?? ""), 11);
    }
  }
  return d.output("blob");
}

export async function buildDocxBlob(src: string): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const run = (t: string, rp = "") =>
    `<w:r>${rp ? `<w:rPr>${rp}</w:rPr>` : ""}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;
  const rich = (x: string, bold = false) =>
    String(x)
      .split(/(\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((s) => run(plain(s), /^\*\*[^*]+\*\*$/.test(s) || bold ? "<w:b/>" : ""))
      .join("");
  const par = (inner: string, pp = "") => `<w:p>${pp ? `<w:pPr>${pp}</w:pPr>` : ""}${inner}</w:p>`;

  const body = mdBlocks(src)
    .map((b) => {
      if (b.t === "h") return par(rich(b.x ?? ""), `<w:pStyle w:val="Heading${b.n ?? 1}"/>`);
      if (b.t === "li")
        return par(
          run(`${b.b ?? "•"} `) + rich(b.x ?? ""),
          `<w:ind w:left="${540 + (b.n ?? 0) * 360}" w:hanging="270"/>`,
        );
      if (b.t === "code")
        return par(
          run(b.x ?? "", '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="18"/>'),
          '<w:spacing w:after="0"/>',
        );
      if (b.t === "gap") return "";
      return par(rich(b.x ?? ""));
    })
    .join("");

  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const z = new JSZip();
  z.file(
    "[Content_Types].xml",
    `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  z.file(
    "_rels/.rels",
    `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  z.file(
    "word/document.xml",
    `${X}<w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1273" w:right="1273" w:bottom="1273" w:left="1273"/></w:sectPr></w:body></w:document>`,
  );
  return z.generateAsync({ type: "blob" });
}

export async function downloadGeneratedFile(ext: BwFileType, filenameBase: string, data: string) {
  const safeName =
    filenameBase.replace(/[^\w\- áéíóúâêôãõçÁÉÍÓÚÂÊÔÃÕÇ]/g, "").trim().slice(0, 60) || "arquivo";
  let blob: Blob;
  let finalExt = ext;
  if (ext === "pdf") {
    blob = await buildPdfBlob(data);
  } else if (ext === "docx") {
    blob = await buildDocxBlob(data);
  } else if (ext === "xlsx" || ext === "csv") {
    finalExt = "csv";
    blob = new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8" });
  } else {
    const mime: Record<string, string> = {
      md: "text/markdown;charset=utf-8",
      txt: "text/plain;charset=utf-8",
      html: "text/html;charset=utf-8",
      svg: "image/svg+xml;charset=utf-8",
      json: "application/json;charset=utf-8",
    };
    blob = new Blob([data], { type: mime[ext] ?? "text/plain;charset=utf-8" });
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}.${finalExt}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return `${safeName}.${finalExt}`;
}