/**
 * Génération des fichiers de démonstration (PDF, XLSX, DOCX, PPTX) à partir des
 * spécifications `demo/companies/*.ts`. Utilisé uniquement par `npm run demo:build`.
 */
import path from "node:path";
import { createRequire } from "node:module";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { Document, HeadingLevel, Packer, Paragraph, Table as DocxTable, TableCell, TableRow, TextRun, WidthType } from "docx";
import type { CompanySpec, DemoDoc, DemoSection, DemoSlide, Table } from "../types";
import { formatNumber } from "../../src/server/ingest/parse";

const require = createRequire(import.meta.url);
const FONT_DIR = path.resolve("node_modules/geist/dist/fonts/geist-sans");
const FONTS = {
  regular: path.join(FONT_DIR, "Geist-Regular.ttf"),
  medium: path.join(FONT_DIR, "Geist-Medium.ttf"),
  bold: path.join(FONT_DIR, "Geist-SemiBold.ttf"),
};

const INK = "#1f1f1c";
const INK2 = "#55534d";
const INK3 = "#86837b";
const LINE = "#e2ded4";
const PAPER = "#fbfaf7";

const cell = (v: string | number) => (typeof v === "number" ? formatNumber(v) : v);

function collect(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}

function registerFonts(doc: PDFKit.PDFDocument) {
  doc.registerFont("r", FONTS.regular);
  doc.registerFont("m", FONTS.medium);
  doc.registerFont("b", FONTS.bold);
}

/* ----------------------------- Graphiques --------------------------- */

export function chartSvg(chart: NonNullable<DemoSlide["chart"]>, color: string, w = 760, h = 300): string {
  const max = Math.max(...chart.points.map((p) => p.value)) * 1.15;
  const n = chart.points.length;
  const padL = 10;
  const baseY = h - 34;
  const slot = (w - padL * 2) / n;
  const barW = Math.min(64, slot * 0.56);
  const bars = chart.points
    .map((p, i) => {
      const bh = Math.max(2, (p.value / max) * (baseY - 30));
      const x = padL + slot * i + (slot - barW) / 2;
      const y = baseY - bh;
      const last = i === n - 1;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${last ? color : "#c9c5ba"}"/>
<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="middle" font-size="15" font-weight="600" fill="${INK}">${formatNumber(p.value).replace(".", ",")}</text>
<text x="${(x + barW / 2).toFixed(1)}" y="${h - 12}" text-anchor="middle" font-size="13" fill="${INK2}">${p.label}</text>`;
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Geist, Inter, Helvetica, Arial, sans-serif">
<rect width="${w}" height="${h}" fill="${PAPER}"/>
<line x1="${padL}" x2="${w - padL}" y1="${baseY}" y2="${baseY}" stroke="${LINE}"/>
${bars}
</svg>`;
}

/** Rend des SVG en PNG avec le Chromium préinstallé (étape de build uniquement). */
export async function rasterize(svgs: string[]): Promise<Buffer[]> {
  if (svgs.length === 0) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { chromium } = require("playwright") as any;
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 800, height: 340 } });
  const out: Buffer[] = [];
  for (const svg of svgs) {
    await page.setContent(`<html><body style="margin:0;background:${PAPER}">${svg}</body></html>`);
    const el = await page.$("svg");
    out.push(await el!.screenshot({ type: "png" }));
  }
  await browser.close();
  return out;
}

function drawVectorChart(doc: PDFKit.PDFDocument, chart: NonNullable<DemoSlide["chart"]>, color: string, x0: number, y0: number, w: number, h: number) {
  const max = Math.max(...chart.points.map((p) => p.value)) * 1.15;
  const n = chart.points.length;
  const baseY = y0 + h - 26;
  const slot = w / n;
  const barW = Math.min(56, slot * 0.56);
  doc.moveTo(x0, baseY).lineTo(x0 + w, baseY).lineWidth(1).strokeColor(LINE).stroke();
  chart.points.forEach((p, i) => {
    const bh = Math.max(2, (p.value / max) * (h - 60));
    const x = x0 + slot * i + (slot - barW) / 2;
    doc.roundedRect(x, baseY - bh, barW, bh, 3).fill(i === n - 1 ? color : "#c9c5ba");
    doc.font("b").fontSize(12).fillColor(INK).text(formatNumber(p.value), x - 30, baseY - bh - 18, { width: barW + 60, align: "center", lineBreak: false });
    doc.font("r").fontSize(10.5).fillColor(INK2).text(p.label, x - 30, baseY + 8, { width: barW + 60, align: "center", lineBreak: false });
  });
}

/* ------------------------------ Tableaux ---------------------------- */

function drawTable(doc: PDFKit.PDFDocument, table: Table, x0: number, y0: number, w: number, opts: { fontSize: number; rowH: number; maxY?: number; onBreak?: () => number }): number {
  const n = table.headers.length;
  const first = n > 3 ? 0.34 : n === 3 ? 0.5 : 0.6;
  const widths = table.headers.map((_, i) => (i === 0 ? w * first : (w * (1 - first)) / (n - 1)));
  const xs = widths.map((_, i) => x0 + widths.slice(0, i).reduce((a, b) => a + b, 0));
  let y = y0;
  const drawRow = (cells: (string | number)[], head: boolean) => {
    const heights = cells.map((c, i) => doc.font(head ? "m" : "r").fontSize(opts.fontSize).heightOfString(cell(c), { width: widths[i] - 10 }));
    const rowH = Math.max(opts.rowH, Math.max(...heights) + 10);
    if (opts.maxY && y + rowH > opts.maxY && opts.onBreak) y = opts.onBreak();
    cells.forEach((c, i) => {
      doc
        .font(head || i === 0 ? "m" : "r")
        .fontSize(opts.fontSize)
        .fillColor(head ? INK3 : INK)
        .text(cell(c), xs[i] + (i === 0 ? 0 : 6), y + 5, { width: widths[i] - 10, align: i === 0 ? "left" : "right" });
    });
    y += rowH;
    doc.moveTo(x0, y).lineTo(x0 + w, y).lineWidth(head ? 1 : 0.5).strokeColor(head ? "#bdb8ad" : LINE).stroke();
  };
  drawRow(table.headers, true);
  for (const r of table.rows) drawRow(r, false);
  return y;
}

/* ------------------------------- Deck ------------------------------- */

export async function renderSlidesPdf(doc: Extract<DemoDoc, { format: "slides-pdf" }>, company: CompanySpec, images: Map<DemoSlide, Buffer>): Promise<Buffer> {
  const W = 960;
  const H = 540;
  const pdf = new PDFDocument({ size: [W, H], margin: 0, info: { Title: doc.title, Author: company.name, CreationDate: new Date("2026-11-02T09:00:00Z") }, autoFirstPage: false });
  const done = collect(pdf);
  registerFonts(pdf);
  const accent = company.brandColor;
  doc.slides.forEach((s, idx) => {
    pdf.addPage({ size: [W, H], margin: 0 });
    pdf.rect(0, 0, W, H).fill(PAPER);
    const cover = idx === 0;
    const M = 64;
    if (cover) {
      pdf.rect(M, 150, 44, 5).fill(accent);
      pdf.font("b").fontSize(46).fillColor(INK).text(s.title, M, 176, { width: W - M * 2 });
      let y = pdf.y + 14;
      if (s.kicker) {
        pdf.font("r").fontSize(20).fillColor(INK2).text(s.kicker, M, y, { width: W - M * 2 - 120 });
        y = pdf.y + 18;
      }
      for (const b of s.bullets ?? []) {
        pdf.font("r").fontSize(14).fillColor(INK2).text(b, M, y, { width: W - M * 2 });
        y = pdf.y + 4;
      }
    } else {
      if (s.kicker) pdf.font("m").fontSize(10.5).fillColor(accent).text(s.kicker.toUpperCase(), M, 46, { lineBreak: false });
      pdf.font("b").fontSize(27).fillColor(INK).text(s.title, M, 64, { width: W - M * 2 });
      let y = pdf.y + 30;
      if (s.stats?.length) {
        const colW = (W - M * 2) / s.stats.length;
        s.stats.forEach((st, i) => {
          pdf.font("b").fontSize(40).fillColor(i === 0 ? accent : INK).text(st.value, M + colW * i, y + 6, { width: colW - 16, lineBreak: false });
          pdf.font("r").fontSize(13).fillColor(INK2).text(st.label, M + colW * i, y + 58, { width: colW - 20 });
        });
        y += 124;
      }
      const hasVisual = Boolean(s.chart);
      const textW = hasVisual && (s.bullets?.length ?? 0) > 0 ? 360 : W - M * 2;
      const bulletTop = y;
      for (const b of s.bullets ?? []) {
        pdf.circle(M + 3, y + 9, 2.4).fill(accent);
        pdf.font("r").fontSize(17).fillColor(INK).text(b, M + 16, y - 2, { width: textW - 16, lineGap: 3 });
        y = pdf.y + 16;
      }
      if (s.chart) {
        const cx = (s.bullets?.length ?? 0) > 0 ? M + 390 : M;
        const cw = W - M - cx;
        const cy = (s.bullets?.length ?? 0) > 0 ? bulletTop - 4 : y;
        pdf.font("m").fontSize(11.5).fillColor(INK2).text(`${s.chart.title} (${s.chart.unit})`, cx, cy, { width: cw, lineBreak: false });
        const ch = Math.min(300, H - cy - 96);
        const img = images.get(s);
        if (img) pdf.image(img, cx, cy + 20, { fit: [cw, ch], align: "center" });
        else drawVectorChart(pdf, s.chart, accent, cx, cy + 20, cw, ch);
        if (!(s.bullets?.length ?? 0)) y = cy + 20 + ch + 8;
      }
      if (s.table) y = drawTable(pdf, s.table, M, y + 2, W - M * 2, { fontSize: 13.5, rowH: 32 }) + 8;
      if (s.note) pdf.font("r").fontSize(10).fillColor(INK3).text(s.note, M, H - 62, { width: W - M * 2 - 120 });
    }
    pdf.font("m").fontSize(10).fillColor(INK3).text(company.name, M, H - 34, { lineBreak: false });
    pdf.font("r").fontSize(10).fillColor(INK3).text(`${doc.date ?? ""}  ·  Confidentiel  ·  ${idx + 1}`, W - M - 300, H - 34, { width: 300, align: "right", lineBreak: false });
  });
  pdf.end();
  return done;
}

/* ------------------------------ Rapport ----------------------------- */

export async function renderReportPdf(doc: Extract<DemoDoc, { format: "report-pdf" }>, company: CompanySpec): Promise<Buffer> {
  const M = 62;
  const pdf = new PDFDocument({ size: "A4", margins: { top: 78, bottom: 70, left: M, right: M }, info: { Title: doc.title, Author: doc.issuer ?? company.name, CreationDate: new Date("2026-11-02T09:00:00Z") }, bufferPages: true });
  const done = collect(pdf);
  registerFonts(pdf);
  const W = pdf.page.width - M * 2;
  const maxY = pdf.page.height - 80;
  pdf.font("m").fontSize(10).fillColor(INK3).text((doc.issuer ?? company.legalName).toUpperCase(), M, 78);
  pdf.font("b").fontSize(22).fillColor(INK).text(doc.title, M, pdf.y + 10, { width: W });
  if (doc.date) pdf.font("r").fontSize(11).fillColor(INK2).text(doc.date, M, pdf.y + 6);
  pdf.moveTo(M, pdf.y + 14).lineTo(M + W, pdf.y + 14).lineWidth(1).strokeColor(LINE).stroke();
  pdf.y += 30;
  const ensure = (h: number) => {
    if (pdf.y + h > maxY) pdf.addPage();
  };
  for (const s of doc.sections) {
    ensure(70);
    pdf.font("b").fontSize(13.5).fillColor(INK).text(s.heading, M, pdf.y, { width: W });
    pdf.y += 6;
    for (const p of s.paragraphs ?? []) {
      ensure(40);
      pdf.font("r").fontSize(10.8).fillColor(INK).text(p, M, pdf.y, { width: W, lineGap: 3, align: "left" });
      pdf.y += 8;
    }
    for (const b of s.bullets ?? []) {
      ensure(30);
      const y = pdf.y;
      pdf.circle(M + 3, y + 7, 1.6).fill(INK2);
      pdf.font("r").fontSize(10.8).fillColor(INK).text(b, M + 14, y, { width: W - 14, lineGap: 3 });
      pdf.y += 5;
    }
    if (s.table) {
      ensure(60);
      pdf.y = drawTable(pdf, s.table, M, pdf.y + 2, W, {
        fontSize: 9.8,
        rowH: 22,
        maxY,
        onBreak: () => {
          pdf.addPage();
          return pdf.y;
        },
      });
      pdf.y += 10;
    }
    pdf.y += 10;
    pdf.x = M;
  }
  const range = pdf.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    pdf.switchToPage(i);
    pdf.page.margins.bottom = 0; // sinon pdfkit ajoute une page en écrivant le pied de page
    pdf.font("r").fontSize(8.5).fillColor(INK3).text(`${doc.issuer ?? company.legalName} — ${doc.title}`, M, pdf.page.height - 46, { width: W - 60, lineBreak: false });
    pdf.text(`${i + 1} / ${range.count}`, M + W - 60, pdf.page.height - 46, { width: 60, align: "right", lineBreak: false });
  }
  pdf.end();
  return done;
}

/* -------------------------------- XLSX ------------------------------ */

export async function renderXlsx(doc: Extract<DemoDoc, { format: "xlsx" }>, company: CompanySpec): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = company.legalName;
  wb.created = new Date("2026-11-02T09:00:00Z");
  wb.modified = new Date("2026-11-02T09:00:00Z");
  for (const sh of doc.sheets) {
    const ws = wb.addWorksheet(sh.name);
    sh.rows.forEach((r) => ws.addRow(r.map((c) => (c === null ? undefined : c))));
    ws.getColumn(1).width = 46;
    for (let c = 2; c <= ws.columnCount; c++) ws.getColumn(c).width = 18;
    ws.eachRow((row, i) => {
      row.font = { name: "Calibri", size: 11, bold: i === 1 };
      row.eachCell((c) => {
        if (typeof c.value === "number") c.numFmt = Number.isInteger(c.value) ? "#,##0" : "0.00";
      });
    });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/* -------------------------------- DOCX ------------------------------ */

function sectionsToDocx(sections: DemoSection[]) {
  const children: (Paragraph | DocxTable)[] = [];
  for (const s of sections) {
    children.push(new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 } }));
    for (const p of s.paragraphs ?? []) children.push(new Paragraph({ children: [new TextRun({ text: p, size: 22 })], spacing: { after: 140 } }));
    for (const b of s.bullets ?? []) children.push(new Paragraph({ children: [new TextRun({ text: b, size: 22 })], bullet: { level: 0 } }));
    if (s.table) {
      const rows = [s.table.headers, ...s.table.rows].map(
        (r, ri) =>
          new TableRow({
            children: r.map((c) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: cell(c), bold: ri === 0, size: 20 })] })] })),
          }),
      );
      children.push(new DocxTable({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    }
  }
  return children;
}

export async function renderDocx(doc: Extract<DemoDoc, { format: "docx" }>, company: CompanySpec): Promise<Buffer> {
  const d = new Document({
    creator: doc.issuer ?? company.legalName,
    title: doc.title,
    sections: [
      {
        children: [
          new Paragraph({ text: doc.title, heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ children: [new TextRun({ text: [doc.issuer ?? company.legalName, doc.date].filter(Boolean).join(" — "), color: "6e6b64", size: 20 })], spacing: { after: 240 } }),
          ...sectionsToDocx(doc.sections),
        ],
      },
    ],
  });
  return Packer.toBuffer(d);
}

/* -------------------------------- PPTX ------------------------------ */

export async function renderPptx(doc: Extract<DemoDoc, { format: "pptx" }>, company: CompanySpec): Promise<Buffer> {
  const mod = require("pptxgenjs");
  const Pptx = mod.default ?? mod;
  const pptx = new Pptx();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = company.legalName;
  pptx.title = doc.title;
  const accent = company.brandColor.replace("#", "");
  for (const s of doc.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: "FBFAF7" };
    if (s.kicker) slide.addText(s.kicker.toUpperCase(), { x: 0.7, y: 0.45, w: 11.9, h: 0.3, fontSize: 11, color: accent, bold: true });
    slide.addText(s.title, { x: 0.7, y: 0.75, w: 11.9, h: 0.9, fontSize: 28, bold: true, color: "1F1F1C" });
    let y = 1.9;
    if (s.stats?.length) {
      const w = 11.9 / s.stats.length;
      s.stats.forEach((st, i) => {
        slide.addText(st.value, { x: 0.7 + w * i, y, w: w - 0.2, h: 0.7, fontSize: 30, bold: true, color: i === 0 ? accent : "1F1F1C" });
        slide.addText(st.label, { x: 0.7 + w * i, y: y + 0.7, w: w - 0.2, h: 0.4, fontSize: 12, color: "55534D" });
      });
      y += 1.4;
    }
    if (s.bullets?.length) {
      slide.addText(
        s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })),
        { x: 0.7, y, w: 11.9, h: Math.min(4.6, 0.55 * s.bullets.length + 0.3), fontSize: 15, color: "1F1F1C", valign: "top", paraSpaceAfter: 8 },
      );
      y += 0.55 * s.bullets.length + 0.4;
    }
    if (s.chart) {
      slide.addText(`${s.chart.title} (${s.chart.unit})`, { x: 0.7, y, w: 11.9, h: 0.3, fontSize: 12, color: "55534D" });
      slide.addTable([s.chart.points.map((p) => ({ text: p.label })), s.chart.points.map((p) => ({ text: formatNumber(p.value) }))], { x: 0.7, y: y + 0.4, w: 11.9, fontSize: 12, color: "1F1F1C", border: { type: "solid", color: "E2DED4", pt: 0.5 } });
      y += 1.4;
    }
    if (s.table) {
      slide.addTable([s.table.headers.map((h) => ({ text: h, options: { bold: true } })), ...s.table.rows.map((r) => r.map((c) => ({ text: cell(c) })))], {
        x: 0.7,
        y,
        w: 11.9,
        fontSize: 12,
        color: "1F1F1C",
        border: { type: "solid", color: "E2DED4", pt: 0.5 },
      });
    }
    if (s.note) slide.addText(s.note, { x: 0.7, y: 6.7, w: 11.9, h: 0.4, fontSize: 10, color: "86837B" });
  }
  const out = await pptx.write({ outputType: "nodebuffer" });
  return out as Buffer;
}

export async function renderDoc(doc: DemoDoc, company: CompanySpec, images: Map<DemoSlide, Buffer>): Promise<Buffer> {
  switch (doc.format) {
    case "slides-pdf":
      return renderSlidesPdf(doc, company, images);
    case "report-pdf":
      return renderReportPdf(doc, company);
    case "xlsx":
      return renderXlsx(doc, company);
    case "docx":
      return renderDocx(doc, company);
    case "pptx":
      return renderPptx(doc, company);
  }
}
