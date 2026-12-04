import { api, download } from "@/server/http";
import { apiUser } from "@/server/auth";
import { audit } from "@/server/ai/client";
import { requireApproval } from "@/server/modules/workspace";
import { memoryExport } from "@/server/modules/memory";
import { toCsv } from "@/lib/memory-filter";
import { requestTranslator } from "@/server/i18n";

export const dynamic = "force-dynamic";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Export de la mémoire du fonds, en CSV ou en Excel. Les filtres viennent de l'adresse ; seules les
 * sociétés ouvertes à la personne sortent. Tout export passe par requireApproval : sans validation
 * de ce contenu précis, la route répond 403.
 */
export const GET = (req: Request) =>
  api(async () => {
    const user = await apiUser();
    const url = new URL(req.url);
    const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
    const x = await memoryExport(user, url.searchParams.get("f") ?? "");
    await requireApproval(null, "memoire_export", x.subject);
    await audit("export", { objet: "mémoire du fonds", format, societes: x.count }, { userId: user.id });
    const stamp = new Date().toISOString().slice(0, 10);
    // Dans la langue de la personne qui exporte : en-têtes, étapes, motifs, étiquettes.
    const t = await requestTranslator();
    x.header = x.header.map(t);
    x.body = x.body.map((r) => r.map((c) => (typeof c === "string" ? t(c) : c)));
    if (format === "csv") return download(Buffer.from(toCsv(x.header, x.body), "utf8"), t(`Memoire_societes_${stamp}.csv`), "text/csv; charset=utf-8");
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = "Worms";
    const ws = wb.addWorksheet(t("Sociétés"), { views: [{ state: "frozen", ySplit: 1 }] });
    ws.addRow(x.header).font = { bold: true };
    for (const r of x.body) ws.addRow(r);
    ws.columns.forEach((c, i) => { c.width = Math.min(48, Math.max(10, x.header[i].length + 2, ...x.body.map((r) => String(r[i]).length + 2))); });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: x.header.length } };
    return download(Buffer.from(await wb.xlsx.writeBuffer()), t(`Memoire_societes_${stamp}.xlsx`), XLSX);
  });
