/**
 * Exports DOCX et PDF. Chaque export :
 *  - exige une validation humaine préalable (requireApproval, appelé par la route) ;
 *  - porte la mention de qui a validé et quand ;
 *  - liste ses sources (document, page, passage) en fin de document.
 */
import path from "node:path";
import PDFDocument from "pdfkit";
import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { ROOT } from "../env";
import { token } from "../tokens";
import { MEMO_SECTIONS, type MemoBlock, type Source } from "@/lib/schemas";
import type { Memo } from "./analysis";
import type { Tr } from "../i18n";

const same: Tr = (s) => s;

const hex = (name: string, fallback: string) => token(name, fallback).replace("#", "");
type Stamp = { userName: string; at: string };
const stampText = (s: Stamp, t: Tr = same) => t(`Validé pour export par ${s.userName} le ${new Date(s.at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}. Brouillon assisté par IA : chaque chiffre renvoie à sa source, listée en fin de document.`);

/** Numérote les sources dans l'ordre de première apparition. */
function indexSources(blocks: MemoBlock[]) {
  const list: Source[] = [];
  const refOf = (s: Source) => {
    let i = list.findIndex((x) => x.documentId === s.documentId && x.page === s.page && x.quote === s.quote);
    if (i < 0) i = list.push(s) - 1;
    return i + 1;
  };
  const refs = blocks.map((b) => b.sources.map(refOf));
  return { list, refs };
}
/** Une ligne de source. Le passage cité reste tel quel, dans la langue du document. */
const sourceLine = (s: Source, n: number, t: Tr = same) => {
  const quote = t === same ? `« ${s.quote} »` : `“${s.quote}”`;
  return `[${n}] ${s.docName}, p. ${s.page}${s.kind === "visual" ? ` — ${t("lecture visuelle")}` : ` — ${quote}`}${s.kind === "text" && !s.verified ? ` (${t("non vérifiée")})` : ""}`;
};

const P = (text: string, opts: { bold?: boolean; color?: string; size?: number; bullet?: boolean; after?: number; refs?: number[] } = {}) =>
  new Paragraph({
    children: [new TextRun({ text, bold: opts.bold, color: opts.color, size: opts.size ?? 21, font: "Calibri" }), ...(opts.refs?.length ? [new TextRun({ text: " " + opts.refs.map((r) => `[${r}]`).join(""), size: 16, color: hex("ink-3", "6e6b64"), font: "Calibri" })] : [])],
    bullet: opts.bullet ? { level: 0 } : undefined,
    spacing: { after: opts.after ?? 120 },
  });
const H = (text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel] = HeadingLevel.HEADING_2) => new Paragraph({ children: [new TextRun({ text, bold: true, size: level === HeadingLevel.HEADING_1 ? 36 : 26, color: hex("ink", "1f1f1c"), font: "Calibri" })], heading: level, spacing: { before: 320, after: 140 } });

function memoBlocks(memo: Memo) {
  const sections = MEMO_SECTIONS.map((m) => ({ ...m, blocks: memo.overrides[m.key]?.blocks ?? memo.sections.find((s) => s.key === m.key)?.blocks ?? [] })).filter((s) => s.blocks.length);
  return sections;
}

export async function memoDocx(deal: { name: string; roundName: string }, memo: Memo, version: number, stamp: Stamp, t: Tr = same): Promise<Buffer> {
  const sections = memoBlocks(memo);
  const { list, refs } = indexSources(sections.flatMap((s) => s.blocks));
  let i = 0;
  const children: (Paragraph | Table)[] = [H(t(`${deal.name} — mémo de comité d'investissement`), HeadingLevel.HEADING_1), P(t(`${deal.roundName || "Tour en cours"} · version ${version} de l'analyse`), { color: hex("ink-2", "55534d"), after: 60 }), P(stampText(stamp, t), { color: hex("ink-3", "6e6b64"), size: 18, after: 240 })];
  for (const s of sections) {
    children.push(H(t(s.label)));
    for (const b of s.blocks) children.push(P(t(b.text), { bullet: b.bullet, refs: refs[i++] }));
  }
  children.push(H(t("Sources")));
  list.forEach((s, n) => children.push(P(sourceLine(s, n + 1, t), { size: 17, color: hex("ink-2", "55534d"), after: 60 })));
  return Packer.toBuffer(new Document({ creator: "Worms", title: t(`Mémo IC — ${deal.name}`), sections: [{ children }] }));
}

export async function memoPdf(deal: { name: string; roundName: string }, memo: Memo, version: number, stamp: Stamp, t: Tr = same): Promise<Buffer> {
  const sections = memoBlocks(memo);
  const { list, refs } = indexSources(sections.flatMap((s) => s.blocks));
  const fonts = path.join(ROOT, "node_modules/geist/dist/fonts/geist-sans");
  const ink = token("ink", "#1f1f1c");
  const ink2 = token("ink-2", "#55534d");
  const ink3 = token("ink-3", "#6e6b64");
  const green = token("green", "#2f8f5b");
  const M = 64;
  const doc = new PDFDocument({ size: "A4", margins: { top: 72, bottom: 72, left: M, right: M }, info: { Title: t(`Mémo IC — ${deal.name}`), Author: "Worms" } });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  try {
    doc.registerFont("r", path.join(fonts, "Geist-Regular.ttf"));
    doc.registerFont("b", path.join(fonts, "Geist-SemiBold.ttf"));
  } catch {
    doc.registerFont("r", "Helvetica");
    doc.registerFont("b", "Helvetica-Bold");
  }
  const W = doc.page.width - M * 2;
  doc.rect(M, 72, 28, 4).fill(green);
  doc.font("b").fontSize(22).fillColor(ink).text(deal.name, M, 90, { width: W });
  doc.font("r").fontSize(12).fillColor(ink2).text(t(`Mémo de comité d'investissement · ${deal.roundName || "tour en cours"} · version ${version}`), { width: W });
  doc.moveDown(0.5).font("r").fontSize(8.5).fillColor(ink3).text(stampText(stamp, t), { width: W });
  doc.moveDown(1.2);
  let i = 0;
  for (const s of sections) {
    if (doc.y > doc.page.height - 160) doc.addPage();
    doc.moveDown(0.6).font("b").fontSize(13).fillColor(ink).text(t(s.label), M, doc.y, { width: W });
    doc.moveDown(0.35);
    for (const b of s.blocks) {
      const r = refs[i++];
      const x = b.bullet ? M + 12 : M;
      if (b.bullet) doc.circle(M + 3, doc.y + 6.5, 1.5).fill(ink2);
      doc.font("r").fontSize(10.4).fillColor(ink).text(t(b.text), x, doc.y, { width: W - (b.bullet ? 12 : 0), lineGap: 2.5, continued: r.length > 0 });
      if (r.length) doc.fontSize(7.5).fillColor(ink3).text(" " + r.map((n) => `[${n}]`).join(""), { lineGap: 2.5 });
      doc.moveDown(0.45);
    }
  }
  doc.addPage().font("b").fontSize(13).fillColor(ink).text(t("Sources"), M, doc.y, { width: W });
  doc.moveDown(0.5);
  list.forEach((s, n) => doc.font("r").fontSize(8.6).fillColor(ink2).text(sourceLine(s, n + 1, t), M, doc.y, { width: W, lineGap: 1.5 }).moveDown(0.3));
  doc.end();
  return done;
}

export async function blocksDocx(title: string, subtitle: string, blocks: MemoBlock[], stamp: Stamp, t: Tr = same): Promise<Buffer> {
  const { list, refs } = indexSources(blocks);
  const children: Paragraph[] = [H(t(title), HeadingLevel.HEADING_1), P(t(subtitle), { color: hex("ink-2", "55534d"), after: 60 }), P(stampText(stamp, t), { color: hex("ink-3", "6e6b64"), size: 18, after: 240 })];
  blocks.forEach((b, i) => children.push(P(t(b.text), { bullet: b.bullet, refs: refs[i] })));
  if (list.length) children.push(H(t("Sources")));
  list.forEach((s, n) => children.push(P(sourceLine(s, n + 1, t), { size: 17, color: hex("ink-2", "55534d"), after: 60 })));
  return Packer.toBuffer(new Document({ creator: "Worms", title: t(title), sections: [{ children }] }));
}

export async function dataRequestDocx(company: string, period: string, missing: { label: string }[], known: { label: string; value: string }[], stamp: Stamp, t: Tr = same): Promise<Buffer> {
  const cell = (text: string, bold = false) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t(text), bold, size: 20, font: "Calibri" })] })] });
  const rows = [new TableRow({ children: [cell("Indicateur", true), cell("Dernière valeur connue", true), cell("Valeur du trimestre", true)] }), ...known.map((k) => new TableRow({ children: [cell(k.label), cell(k.value), cell("")] })), ...missing.map((m) => new TableRow({ children: [cell(m.label), cell("non communiqué"), cell("")] }))];
  const children: (Paragraph | Table)[] = [H(t(`${company} — demande de données, ${period}`), HeadingLevel.HEADING_1), P(t("Merci de compléter la dernière colonne. Les indicateurs marqués « non communiqué » ne figuraient pas dans votre dernier reporting."), { color: hex("ink-2", "55534d") }), P(stampText(stamp, t), { color: hex("ink-3", "6e6b64"), size: 18, after: 240 }), new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }), new Paragraph({ alignment: AlignmentType.LEFT, children: [] })];
  return Packer.toBuffer(new Document({ creator: "Worms", title: t(`Demande de données — ${company}`), sections: [{ children }] }));
}
