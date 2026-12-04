/**
 * Lecture des documents : PDF, XLSX, DOCX, PPTX → pages de texte.
 *
 * Une « page » est l'unité de citation : page de PDF, slide de PPTX, feuille
 * de XLSX, document entier pour un DOCX (Word n'a pas de pages stables).
 * Le même code sert à l'ingestion et à la construction du cache de démo, ce qui
 * garantit qu'une citation validée au build se retrouve à l'identique en base.
 */
import path from "node:path";

export type ParsedPage = { page: number; label: string; text: string };
export type ParsedDoc = { format: "pdf" | "xlsx" | "docx" | "pptx" | "txt"; pages: ParsedPage[] };

export class UnsupportedFormatError extends Error {}

export function formatOf(filename: string): ParsedDoc["format"] | null {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".pdf") return "pdf";
  if (ext === ".xlsx" || ext === ".xlsm") return "xlsx";
  if (ext === ".docx") return "docx";
  if (ext === ".pptx") return "pptx";
  if (ext === ".txt" || ext === ".md" || ext === ".csv") return "txt";
  return null;
}

/** Forme canonique pour comparer une citation à une page (espaces, apostrophes, tirets, casse). */
export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[    ​]/g, " ")
    .replace(/[‘’ʼ′]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function containsQuote(pageText: string, quote: string): boolean {
  const q = normalize(quote);
  if (q.length < 3) return false;
  return normalize(pageText).includes(q);
}

/** Nombres lisibles et stables : 11620000 → « 11 620 000 », 0.725 → « 0,73 ». */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  if (Number.isInteger(n) || abs >= 1000) {
    const s = Math.round(abs).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return (n < 0 ? "-" : "") + s;
  }
  const s = (Math.round(abs * 100) / 100).toString().replace(".", ",");
  return (n < 0 ? "-" : "") + s;
}

export async function parseDocument(buffer: Buffer, filename: string): Promise<ParsedDoc> {
  const format = formatOf(filename);
  if (!format) throw new UnsupportedFormatError(`Format non pris en charge : ${path.extname(filename) || filename}`);
  if (format === "pdf") return { format, pages: await parsePdf(buffer) };
  if (format === "xlsx") return { format, pages: await parseXlsx(buffer) };
  if (format === "docx") return { format, pages: await parseDocx(buffer) };
  if (format === "pptx") return { format, pages: await parsePptx(buffer) };
  return { format, pages: [{ page: 1, label: "Texte", text: buffer.toString("utf8") }] };
}

/* ------------------------------- PDF ------------------------------- */

type PdfItem = { str: string; transform: number[]; width: number; height: number };

async function parsePdf(buffer: Buffer): Promise<ParsedPage[]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const pages: ParsedPage[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const items = (content.items as unknown as PdfItem[]).filter((it) => typeof it.str === "string" && it.str.trim() !== "");
    pages.push({ page: i, label: `Page ${i}`, text: rebuildLines(items) });
  }
  return pages;
}

/**
 * Reconstitue les lignes à partir des positions. Deux fragments séparés par un
 * blanc large (cellules d'un tableau, chiffres clés côte à côte) sont joints par
 * « | », comme dans un tableur : les citations de tableaux ont ainsi la même
 * forme quel que soit le format du document.
 */
function rebuildLines(items: PdfItem[]): string {
  const rows: { y: number; parts: { x: number; w: number; str: string }[] }[] = [];
  for (const it of items) {
    const x = it.transform[4];
    const y = it.transform[5];
    let row = rows.find((r) => Math.abs(r.y - y) < 2.5);
    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x, w: it.width ?? 0, str: it.str });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((r) => {
      const parts = r.parts.sort((a, b) => a.x - b.x);
      let line = "";
      parts.forEach((p, i) => {
        if (i > 0) line += p.x - (parts[i - 1].x + parts[i - 1].w) > 9 ? " | " : " ";
        line += p.str.trim();
      });
      return line.replace(/[ \t]+/g, " ");
    })
    .join("\n");
}

/* ------------------------------- XLSX ------------------------------ */

export type SheetGrid = { name: string; rows: (string | number | null)[][] };

export async function readXlsxGrids(buffer: Buffer): Promise<SheetGrid[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const grids: SheetGrid[] = [];
  wb.eachSheet((ws) => {
    const rows: (string | number | null)[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const cells: (string | number | null)[] = [];
      for (let c = 1; c <= ws.columnCount; c++) cells.push(cellValue(row.getCell(c).value));
      while (cells.length && cells[cells.length - 1] === null) cells.pop();
      if (cells.some((c) => c !== null)) rows.push(cells);
    });
    grids.push({ name: ws.name, rows });
  });
  return grids;
}

function cellValue(v: unknown): string | number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return v;
  if (typeof v === "string") return v.trim() === "" ? null : v.trim();
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as { result?: unknown; text?: string; richText?: { text: string }[] };
    if (o.result !== undefined) return cellValue(o.result);
    if (o.richText) return o.richText.map((r) => r.text).join("");
    if (o.text) return o.text;
  }
  return String(v);
}

function gridToText(grid: SheetGrid): string {
  return grid.rows.map((r) => r.map((c) => (c === null ? "" : typeof c === "number" ? formatNumber(c) : c)).join(" | ").replace(/( \| )+$/g, "")).join("\n");
}

async function parseXlsx(buffer: Buffer): Promise<ParsedPage[]> {
  const grids = await readXlsxGrids(buffer);
  return grids.map((g, i) => ({ page: i + 1, label: `Feuille « ${g.name} »`, text: gridToText(g) }));
}

/* ------------------------------- DOCX ------------------------------ */

async function parseDocx(buffer: Buffer): Promise<ParsedPage[]> {
  const mammoth = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml({ buffer });
  return [{ page: 1, label: "Document", text: htmlToText(html) }];
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function htmlToText(html: string): string {
  const withRows = html.replace(/<tr[^>]*>([\s\S]*?)<\/tr>/g, (_, row: string) => {
    const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    return `\n${cells.join(" | ")}\n`;
  });
  const text = withRows
    .replace(/<h[1-6][^>]*>/g, "\n\n## ")
    .replace(/<li[^>]*>/g, "\n- ")
    .replace(/<\/(p|h[1-6]|li|table)>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""))
    .join("\n")
    .trim();
}

/* ------------------------------- PPTX ------------------------------ */

async function parsePptx(buffer: Buffer): Promise<ParsedPage[]> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1]));
  const pages: ParsedPage[] = [];
  for (let i = 0; i < names.length; i++) {
    const xml = await zip.files[names[i]].async("string");
    pages.push({ page: i + 1, label: `Slide ${i + 1}`, text: slideXmlToText(xml) });
  }
  return pages;
}

function slideXmlToText(xml: string): string {
  const paraText = (chunk: string) =>
    [...chunk.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
      .map((p) => [...p[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((t) => decodeEntities(t[1])).join(""))
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  // Tableaux : une ligne par <a:tr>, cellules séparées par « | ».
  const out: string[] = [];
  const withoutTables = xml.replace(/<a:tbl>([\s\S]*?)<\/a:tbl>/g, (_, tbl: string) => {
    for (const tr of tbl.matchAll(/<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/g)) {
      const cells = [...tr[1].matchAll(/<a:tc\b[^>]*>([\s\S]*?)<\/a:tc>/g)].map((c) => paraText(c[1]).join(" "));
      out.push(cells.join(" | "));
    }
    return "";
  });
  return [...paraText(withoutTables), ...out].join("\n");
}
