/**
 * Suivi de portefeuille : des reportings hétérogènes (XLSX, PDF…) vers un schéma unique de KPIs.
 *
 * 1. Lecture : on repère dans chaque reporting les lignes « libellé → valeur (→ budget) ».
 * 2. Mapping : chaque libellé est rapproché d'un KPI normalisé. Proposition par règles
 *    (synonymes, unités), complétée par le modèle rapide s'il est connecté.
 * 3. Validation humaine, MÉMORISÉE : un libellé validé une fois est reconnu ensuite.
 *    Un nouveau reporting dont tous les libellés sont connus s'intègre sans intervention.
 * 4. Alertes : écarts au budget ou au plan, engagements d'impact (covenants).
 */
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { isLive } from "../env";
import { newId, UserError } from "../util";
import { storage } from "../storage";
import { readXlsxGrids } from "../ingest/parse";
import { pageTexts } from "../ingest";
import { fold } from "../search/text";
import { audit, recordCall, runStructured } from "../ai/client";
import { loadPrompt } from "../ai/prompts";
import { demoCompany } from "../demo/cache";
import { KPI_CATALOG, MappingOut, LpSynthesisOut, type KpiKey, type MemoBlock, type Source } from "@/lib/schemas";

export type ReportRow = { label: string; raw: string; value: number | null; budget: number | null; unit: string; page: number; quote: string };
export type Covenant = { kpi: KpiKey; label: string; operator: ">=" | "<="; threshold: number; unit: string };
type Company = typeof schema.portfolioCompanies.$inferSelect;

/* ---------------------------- Lecture ----------------------------- */

/** « 9,1 M€ » → 9 100 000 ; « 530 k€ » → 530 000 ; « 72 % » → 72 ; 11600000 → 11 600 000. */
export function parseValue(cell: string | number | null | undefined): { value: number; unit: string } | null {
  if (cell === null || cell === undefined || cell === "") return null;
  if (typeof cell === "number") return { value: cell, unit: "" };
  const m = cell.replace(/[  ]/g, " ").match(/^\s*([+-]?\d[\d ]*(?:[.,]\d+)?)\s*(M€|Md€|k€|€|%|ETP|[A-Za-zéèêàç0-9]{0,12})?\s*$/);
  if (!m) return null;
  const n = Number(m[1].replace(/ /g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const unit = m[2] ?? "";
  const mult = unit === "M€" ? 1e6 : unit === "Md€" ? 1e9 : unit === "k€" ? 1e3 : 1;
  return { value: n * mult, unit };
}

export function periodLabel(period: string): string {
  const m = period.match(/^(\d{4})-T([1-4])$/);
  return m ? `T${m[2]} ${m[1]}` : period;
}

export function rowsFromGrid(grid: (string | number | null)[][], period: string | null, page: number): ReportRow[] {
  const headerIdx = grid.findIndex((r) => r.length >= 2 && r.slice(1).some((c) => typeof c === "string" && /(r[ée]alis|actual|valeur|budget|plan|pr[ée]vu|[TQ][1-4]\s?20\d\d|20\d\d)/i.test(c)));
  const header = headerIdx >= 0 ? grid[headerIdx].map((c) => String(c ?? "")) : [];
  const wanted = period ? fold(periodLabel(period)) : "";
  let valueCol = header.findIndex((h, i) => i > 0 && wanted && fold(h).replace(/\s+/g, " ").includes(wanted));
  if (valueCol < 0) valueCol = header.findIndex((h, i) => i > 0 && /(r[ée]alis|actual|valeur)/i.test(h));
  if (valueCol < 0) valueCol = 1;
  const budgetCol = header.findIndex((h, i) => i > 0 && i !== valueCol && /(budget|plan|pr[ée]vu)/i.test(h));
  const out: ReportRow[] = [];
  grid.forEach((r, i) => {
    if (i <= headerIdx || typeof r[0] !== "string" || !r[0].trim()) return;
    const v = parseValue(r[valueCol]);
    if (!v) return;
    const b = budgetCol >= 0 ? parseValue(r[budgetCol]) : null;
    const cells = r.map((c) => (c === null ? "" : String(c)));
    out.push({ label: r[0].trim(), raw: String(r[valueCol]), value: v.value, budget: b?.value ?? null, unit: v.unit, page, quote: cells[0] });
  });
  return out;
}

export async function extractRows(documentId: string): Promise<ReportRow[]> {
  const db = await getDb();
  const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, documentId));
  if (!doc) throw new UserError("Document introuvable.", 404);
  if (doc.format === "xlsx") {
    const grids = await readXlsxGrids(await storage.get(doc.storagePath));
    return grids.flatMap((g, i) => rowsFromGrid(g.rows, doc.period, i + 1));
  }
  const pages = await pageTexts(documentId);
  const rows: ReportRow[] = [];
  for (const [page, p] of pages) {
    const grid = p.text.split("\n").filter((l) => l.includes(" | ")).map((l) => l.split(" | ").map((c) => c.trim()));
    rows.push(...rowsFromGrid(grid, doc.period, page));
  }
  return rows;
}

/* ---------------------------- Mapping ----------------------------- */

export const labelKey = (label: string) => fold(label).replace(/[^a-z0-9%€]+/g, " ").trim();

const RULES: { kpi: KpiKey; re: RegExp }[] = [
  { kpi: "nrr_pct", re: /\bnrr\b|retention nette/ },
  { kpi: "arr", re: /\barr\b|revenus? (annuels? )?recurrents?|mrr x ?12|recurrent annualise/ },
  { kpi: "gross_margin_pct", re: /marge brute/ },
  { kpi: "ebitda", re: /ebitda|resultat d'exploitation|\bebe\b/ },
  { kpi: "burn", re: /\bburn\b|consommation de tresorerie/ },
  { kpi: "cash", re: /tresorerie|\bcash\b|disponibilites/ },
  { kpi: "revenue", re: /chiffre d'affaires|\bca\b|revenus? du trimestre/ },
  { kpi: "women_mgmt_pct", re: /femmes/ },
  { kpi: "accident_rate", re: /accident|taux de frequence/ },
  { kpi: "ghg_scope12", re: /scopes? 1|emissions|\bges\b|tco2/ },
  { kpi: "headcount", re: /effectif|\betp\b|salaries|collaborateurs/ },
  { kpi: "customers", re: /clients/ },
];

export type Proposal = { label: string; labelKey: string; kpi: KpiKey | "ignore"; multiplier: number; confidence: "elevee" | "moyenne" | "faible"; origin: "regles" | "modele" | "memoire"; reason: string };

export function proposeByRules(label: string, impactLabel: string): Omit<Proposal, "origin"> {
  const key = labelKey(label);
  const multiplier = /\(k€\)|milliers d'euros|\bk€\b|\bkeur\b/i.test(label) ? 1000 : /\(M€\)|millions d'euros|\bM€\b/.test(label) ? 1e6 : 1;
  const impactTokens = labelKey(impactLabel).split(" ").filter((t) => t.length > 4);
  if (impactTokens.length && impactTokens.filter((t) => key.includes(t)).length >= Math.min(2, impactTokens.length)) return { label, labelKey: key, kpi: "impact_primary", multiplier: 1, confidence: "moyenne", reason: `Libellé proche du KPI d'impact suivi (« ${impactLabel} »).` };
  const hit = RULES.find((r) => r.re.test(key));
  if (!hit) return { label, labelKey: key, kpi: "ignore", multiplier: 1, confidence: "faible", reason: "Aucun indicateur normalisé ne correspond à ce libellé." };
  const meta = KPI_CATALOG.find((k) => k.key === hit.kpi)!;
  const exact = new RegExp(`^(${hit.re.source})( |$)`).test(key);
  return { label, labelKey: key, kpi: hit.kpi, multiplier: meta.unit === "EUR" ? multiplier : 1, confidence: exact ? "elevee" : "moyenne", reason: `Le libellé contient un terme associé à « ${meta.label} »${multiplier !== 1 ? `, valeurs converties (×${multiplier.toLocaleString("fr-FR")})` : ""}.` };
}

async function propose(company: Company, rows: ReportRow[], ctx: { dealId: string; userId?: string | null }): Promise<Proposal[]> {
  const base = rows.map((r) => ({ ...proposeByRules(r.label, company.impactKpiLabel), origin: "regles" as const }));
  const t0 = Date.now();
  if (!isLive()) {
    await recordCall({ task: "mapping", promptVersion: loadPrompt("mapping").version, model: "regles-locales", mode: "demo", latencyMs: Date.now() - t0, ...ctx });
    return base;
  }
  try {
    const out = await runStructured({ prompt: "mapping", schema: MappingOut, context: [{ type: "text", text: `Indicateurs normalisés :\n${KPI_CATALOG.map((k) => `- ${k.key} : ${k.label} (${k.unit})`).join("\n")}\nKPI d'impact principal de cette société : ${company.impactKpiLabel} (${company.impactKpiUnit}).` }], instruction: `Lignes du reporting :\n${rows.map((r) => `- « ${r.label} » = ${r.raw}`).join("\n")}`, maxTokens: 4000, ...ctx });
    return base.map((b) => {
      const m = out.mappings.find((x) => labelKey(x.source_label) === b.labelKey);
      return m ? { ...b, kpi: m.kpi, multiplier: m.multiplier || 1, confidence: m.confidence, origin: "modele" as const, reason: m.reason } : b;
    });
  } catch {
    return base;
  }
}

/* --------------------------- Intégration -------------------------- */

async function companyOf(dealId: string): Promise<Company | null> {
  const db = await getDb();
  const [c] = await db.select().from(schema.portfolioCompanies).where(eq(schema.portfolioCompanies.dealId, dealId));
  return c ?? null;
}

async function integrate(company: Company, reportId: string) {
  const db = await getDb();
  // Le reporting doit appartenir à la société : un identifiant d'un autre dossier est refusé.
  const [report] = await db.select().from(schema.reports).where(and(eq(schema.reports.id, reportId), eq(schema.reports.companyId, company.id)));
  if (!report) throw new UserError("Reporting introuvable pour cette société.", 404);
  const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, report.documentId));
  const maps = await db.select().from(schema.columnMappings).where(eq(schema.columnMappings.companyId, company.id));
  const rows = report.rows as ReportRow[];
  let n = 0;
  for (const r of rows) {
    const m = maps.find((x) => x.labelKey === labelKey(r.label) && x.validatedAt);
    if (!m || m.kpi === "ignore" || r.value === null) continue;
    const source: Source = { documentId: doc.id, docName: doc.filename, page: r.page, quote: r.quote, kind: "text", verified: true };
    const values = { value: r.value * m.multiplier, budget: r.budget === null ? null : r.budget * m.multiplier, sourceLabel: r.label, reportId, source };
    await db.insert(schema.portfolioKpis).values({ id: newId("kpi"), companyId: company.id, period: report.period, kpi: m.kpi, ...values }).onConflictDoUpdate({ target: [schema.portfolioKpis.companyId, schema.portfolioKpis.period, schema.portfolioKpis.kpi], set: values });
    n++;
  }
  await db.update(schema.reports).set({ status: "integrated" }).where(eq(schema.reports.id, reportId));
  return n;
}

export async function importReport(dealId: string, documentId: string, userId: string | null): Promise<{ reportId: string; status: "integrated" | "needs_mapping"; kpis: number; unknown: number }> {
  const db = await getDb();
  const company = await companyOf(dealId);
  if (!company) throw new UserError("Cette société n'est pas suivie dans le portefeuille.");
  const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, documentId));
  if (!doc?.period) throw new UserError(`Impossible de déterminer le trimestre de « ${doc?.filename ?? "ce document"} ». Indiquez-le dans le nom du fichier (ex. T3_2026).`);
  const [dupe] = await db.select().from(schema.reports).where(and(eq(schema.reports.companyId, company.id), eq(schema.reports.documentId, documentId)));
  if (dupe) return { reportId: dupe.id, status: dupe.status as "integrated" | "needs_mapping", kpis: 0, unknown: 0 };
  const rows = await extractRows(documentId);
  if (rows.length === 0) throw new UserError(`Aucun tableau d'indicateurs n'a été trouvé dans « ${doc.filename} ».`);
  const reportId = newId("rep");
  await db.insert(schema.reports).values({ id: reportId, companyId: company.id, documentId, period: doc.period, status: "needs_mapping", rows });
  const known = await db.select().from(schema.columnMappings).where(eq(schema.columnMappings.companyId, company.id));
  const unknownRows = rows.filter((r) => !known.some((k) => k.labelKey === labelKey(r.label) && k.validatedAt));
  if (unknownRows.length === 0) {
    const kpis = await integrate(company, reportId);
    await audit("portefeuille.reporting_integre", { fichier: doc.filename, periode: doc.period, kpis, intervention: "aucune (mapping mémorisé)" }, { dealId, userId });
    return { reportId, status: "integrated", kpis, unknown: 0 };
  }
  const proposals = await propose(company, unknownRows, { dealId, userId });
  for (const p of proposals) {
    if (known.some((k) => k.labelKey === p.labelKey)) continue;
    await db.insert(schema.columnMappings).values({ id: newId("map"), companyId: company.id, labelKey: p.labelKey, sourceLabel: p.label, kpi: p.kpi, multiplier: p.multiplier, confidence: p.confidence, origin: p.origin, reason: p.reason }).onConflictDoNothing();
  }
  await audit("portefeuille.mapping_propose", { fichier: doc.filename, periode: doc.period, libelles_a_valider: unknownRows.length }, { dealId, userId });
  return { reportId, status: "needs_mapping", kpis: 0, unknown: unknownRows.length };
}

/** Appelé au dépôt d'un document de catégorie « reporting » dans un deal suivi. */
export async function autoImportReports(dealId: string, documentIds: string[], userId: string | null) {
  if (!(await companyOf(dealId))) return;
  for (const id of documentIds) {
    try {
      await importReport(dealId, id, userId);
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
    }
  }
}

export async function validateMappings(dealId: string, reportId: string, decisions: { labelKey: string; kpi: string; multiplier: number }[], userId: string) {
  const db = await getDb();
  const company = await companyOf(dealId);
  if (!company) throw new UserError("Société non suivie.");
  for (const d of decisions) {
    if (d.kpi !== "ignore" && !KPI_CATALOG.some((k) => k.key === d.kpi)) throw new UserError(`Indicateur inconnu : ${d.kpi}`);
    await db.update(schema.columnMappings).set({ kpi: d.kpi, multiplier: d.multiplier || 1, validatedBy: userId, validatedAt: new Date(), origin: "humain" }).where(and(eq(schema.columnMappings.companyId, company.id), eq(schema.columnMappings.labelKey, d.labelKey)));
  }
  const kpis = await integrate(company, reportId);
  // Les indicateurs ont changé : synthèse LP et demande de données sont à revalider.
  const { revoke } = await import("./workspace");
  await revoke(dealId, "lp_synthesis");
  await revoke(dealId, "data_request");
  await audit("portefeuille.mapping_valide", { libelles: decisions.length, kpis }, { dealId, userId });
  return { kpis };
}

export async function follow(dealId: string, userId: string | null, init: Partial<typeof schema.portfolioCompanies.$inferInsert> = {}) {
  const db = await getDb();
  const existing = await companyOf(dealId);
  if (existing) return existing;
  await db.insert(schema.portfolioCompanies).values({ id: newId("pfc"), dealId, status: "suivi", plan: {}, covenants: [], ...init });
  await audit("portefeuille.suivi", { statut: init.status ?? "suivi" }, { dealId, userId });
  // Les reportings déjà présents dans la data room sont repris.
  const docs = await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, dealId), eq(schema.documents.category, "reporting")));
  await autoImportReports(dealId, docs.sort((a, b) => (a.period ?? "").localeCompare(b.period ?? "")).map((d) => d.id), userId);
  return (await companyOf(dealId))!;
}

/* ----------------------------- Lecture ---------------------------- */

export type Alert = { level: "risk" | "warn"; kind: "plan" | "covenant"; kpi: string; label: string; message: string; source: Source | null };
export type KpiPoint = { period: string; value: number; budget: number | null; source: Source | null; sourceLabel: string };
export type CompanyView = {
  company: Company;
  deal: typeof schema.deals.$inferSelect;
  periods: string[];
  series: Record<string, KpiPoint[]>;
  alerts: Alert[];
  pending: { reportId: string; period: string; filename: string; documentId: string; rows: ReportRow[]; proposals: (typeof schema.columnMappings.$inferSelect)[] }[];
  reports: { id: string; period: string; filename: string; status: string; documentId: string }[];
  mappings: (typeof schema.columnMappings.$inferSelect)[];
};

const fmt = (kpi: string, v: number, impactUnit = "") => {
  const meta = KPI_CATALOG.find((k) => k.key === kpi);
  if (meta?.unit === "EUR") return Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M€` : `${Math.round(v / 1e3).toLocaleString("fr-FR")} k€`;
  if (meta?.unit === "%") return `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
  return `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}${kpi === "impact_primary" && impactUnit ? " " + impactUnit : meta?.unit === "ETP" ? " ETP" : ""}`;
};
export const formatKpi = fmt;

function computeAlerts(company: Company, series: Record<string, KpiPoint[]>): Alert[] {
  const alerts: Alert[] = [];
  for (const [kpi, points] of Object.entries(series)) {
    const last = points[points.length - 1];
    const meta = KPI_CATALOG.find((k) => k.key === kpi);
    if (!last || !meta) continue;
    const target = last.budget ?? company.plan?.[last.period]?.[kpi] ?? null;
    if (target !== null && target !== 0) {
      const gap = (last.value - target) / Math.abs(target);
      const bad = meta.higherIsBetter ? gap < -0.05 : gap > 0.05;
      if (bad) {
        const label = kpi === "impact_primary" ? company.impactKpiLabel : meta.label;
        alerts.push({ level: Math.abs(gap) >= 0.15 ? "risk" : "warn", kind: "plan", kpi, label, message: `${label} : ${fmt(kpi, last.value, company.impactKpiUnit)} au ${periodLabel(last.period)}, soit ${gap > 0 ? "+" : ""}${(gap * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % par rapport au budget (${fmt(kpi, target, company.impactKpiUnit)}).`, source: last.source });
      }
    }
  }
  for (const c of (company.covenants ?? []) as Covenant[]) {
    const last = series[c.kpi]?.[series[c.kpi].length - 1];
    if (!last) continue;
    const ok = c.operator === ">=" ? last.value >= c.threshold : last.value <= c.threshold;
    if (!ok) alerts.push({ level: "risk", kind: "covenant", kpi: c.kpi, label: c.label, message: `Engagement d'impact non tenu — ${c.label} : ${last.value.toLocaleString("fr-FR")} ${c.unit} au ${periodLabel(last.period)}, pour un seuil ${c.operator === ">=" ? "minimal" : "maximal"} de ${c.threshold.toLocaleString("fr-FR")} ${c.unit}.`, source: last.source });
  }
  return alerts.sort((a, b) => (a.level === b.level ? 0 : a.level === "risk" ? -1 : 1));
}

export async function companyView(dealId: string): Promise<CompanyView | null> {
  const db = await getDb();
  const company = await companyOf(dealId);
  if (!company) return null;
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  const kpis = await db.select().from(schema.portfolioKpis).where(eq(schema.portfolioKpis.companyId, company.id)).orderBy(asc(schema.portfolioKpis.period));
  const reports = await db.select().from(schema.reports).where(eq(schema.reports.companyId, company.id)).orderBy(asc(schema.reports.period));
  const docs = reports.length ? await db.select().from(schema.documents).where(inArray(schema.documents.id, reports.map((r) => r.documentId))) : [];
  const mappings = await db.select().from(schema.columnMappings).where(eq(schema.columnMappings.companyId, company.id));
  const series: Record<string, KpiPoint[]> = {};
  for (const k of kpis) (series[k.kpi] ??= []).push({ period: k.period, value: k.value, budget: k.budget, source: (k.source as Source | null) ?? null, sourceLabel: k.sourceLabel });
  const name = (id: string) => docs.find((d) => d.id === id)?.filename ?? "";
  return {
    company,
    deal,
    periods: [...new Set(kpis.map((k) => k.period))].sort(),
    series,
    alerts: computeAlerts(company, series),
    pending: reports.filter((r) => r.status === "needs_mapping").map((r) => ({ reportId: r.id, period: r.period, filename: name(r.documentId), documentId: r.documentId, rows: r.rows as ReportRow[], proposals: mappings.filter((m) => (r.rows as ReportRow[]).some((x) => labelKey(x.label) === m.labelKey)) })),
    reports: reports.map((r) => ({ id: r.id, period: r.period, filename: name(r.documentId), status: r.status, documentId: r.documentId })),
    mappings,
  };
}

/* -------------------------- Synthèse LP --------------------------- */

/** Sans modèle connecté : synthèse par gabarit, construite ligne à ligne depuis les KPIs intégrés et les alertes. */
function templateSynthesis(v: CompanyView): MemoBlock[] {
  const last = v.periods[v.periods.length - 1];
  if (!last) return [];
  const prev = v.periods[v.periods.length - 2];
  const at = (kpi: string, period: string) => v.series[kpi]?.find((p) => p.period === period) ?? null;
  const blocks: MemoBlock[] = [];
  const line = (kpi: string, label: string) => {
    const now = at(kpi, last);
    if (!now) return;
    const before = prev ? at(kpi, prev) : null;
    const evo = before && before.value ? ` (${now.value >= before.value ? "+" : ""}${(((now.value - before.value) / Math.abs(before.value)) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % sur le trimestre)` : "";
    const bud = now.budget !== null ? `, pour un budget de ${fmt(kpi, now.budget, v.company.impactKpiUnit)}` : "";
    blocks.push({ text: `${label} : ${fmt(kpi, now.value, v.company.impactKpiUnit)} au ${periodLabel(last)}${evo}${bud}.`, bullet: true, sources: now.source ? [now.source] : [] });
  };
  line("arr", "ARR");
  line("cash", "Trésorerie");
  line("burn", "Burn mensuel moyen");
  line("headcount", "Effectif");
  line("impact_primary", v.company.impactKpiLabel);
  for (const a of v.alerts) blocks.push({ text: `Point d'attention — ${a.message}`, bullet: true, sources: a.source ? [a.source] : [] });
  if (v.alerts.length === 0) blocks.push({ text: "Aucun écart défavorable au budget ni engagement d'impact non tenu sur le trimestre.", bullet: true, sources: [] });
  return blocks;
}

export async function lpSynthesis(dealId: string, userId: string | null, regenerate = false): Promise<{ blocks: MemoBlock[]; mode: string; period: string } | null> {
  const db = await getDb();
  const v = await companyView(dealId);
  if (!v) return null;
  const period = v.periods[v.periods.length - 1];
  if (!period) return null;
  const [existing] = await db.select().from(schema.lpSyntheses).where(and(eq(schema.lpSyntheses.companyId, v.company.id), eq(schema.lpSyntheses.period, period)));
  if (existing && !regenerate) return { blocks: existing.blocks as MemoBlock[], mode: existing.mode, period };
  if (regenerate) await (await import("./workspace")).revoke(dealId, "lp_synthesis");
  let blocks: MemoBlock[];
  let mode: string;
  const cached = demoCompany(v.deal.demoSlug)?.portfolio?.lpSynthesis;
  if (isLive()) {
    const { makeResolver } = await import("./analysis");
    const r = await makeResolver(dealId);
    const ids = new Map(r.docs.filter((d) => d.category === "reporting").map((d, i) => [`D${i + 1}`, d]));
    const data = [...ids.entries()].map(([id, d]) => `<document id="${id}" nom="${d.filename}" periode="${d.period}"/>`).join("\n");
    const table = Object.entries(v.series).map(([k, pts]) => `${k} : ${pts.map((p) => `${p.period}=${p.value}${p.budget !== null ? ` (budget ${p.budget})` : ""} [${[...ids.entries()].find(([, d]) => d.id === p.source?.documentId)?.[0] ?? "?"} p.${p.source?.page ?? 1} « ${p.sourceLabel} »]`).join(" ; ")}`).join("\n");
    const out = await runStructured({ prompt: "lp", schema: LpSynthesisOut, context: [{ type: "text", text: `${data}\n\nIndicateurs normalisés de ${v.deal.name} :\n${table}` }], instruction: `Alertes calculées : ${v.alerts.map((a) => a.message).join(" | ") || "aucune"}.\nRédige la synthèse du ${periodLabel(period)}. Pour chaque chiffre, cite le libellé de la ligne du reporting comme passage.`, maxTokens: 6000, dealId, userId });
    blocks = out.blocks.map((b) => ({ text: b.text, bullet: b.bullet, sources: r.fromRefs(b.sources, ids) }));
    mode = "live";
  } else if (cached?.length) {
    const { makeResolver } = await import("./analysis");
    const r = await makeResolver(dealId);
    blocks = cached.map((b) => ({ text: b.text, bullet: b.bullet, sources: r.fromCached(b.sources) }));
    mode = "demo";
    await recordCall({ task: "lp", promptVersion: loadPrompt("lp").version, model: "cache-demo", mode: "demo", latencyMs: 0, dealId, userId });
  } else {
    blocks = templateSynthesis(v);
    mode = "gabarit";
    await recordCall({ task: "lp", promptVersion: loadPrompt("lp").version, model: "gabarit-local", mode: "demo", latencyMs: 0, dealId, userId });
  }
  if (existing) await db.update(schema.lpSyntheses).set({ blocks, mode, createdAt: new Date() }).where(eq(schema.lpSyntheses.id, existing.id));
  else await db.insert(schema.lpSyntheses).values({ id: newId("lps"), companyId: v.company.id, period, blocks, mode });
  return { blocks, mode, period };
}

/** KPIs attendus mais absents du dernier reporting : base de la demande de données à la société. */
export function missingKpis(v: CompanyView): { key: string; label: string }[] {
  const last = v.periods[v.periods.length - 1];
  return KPI_CATALOG.filter((k) => !v.series[k.key]?.some((p) => p.period === last)).map((k) => ({ key: k.key, label: k.key === "impact_primary" ? v.company.impactKpiLabel : k.label }));
}

/** La synthèse LP telle qu'elle a été relue, sans en générer : l'export ne sort que ce qui a été validé. */
export async function existingLpSynthesis(dealId: string): Promise<{ blocks: MemoBlock[]; mode: string; period: string } | null> {
  const db = await getDb();
  const v = await companyView(dealId);
  const period = v?.periods[v.periods.length - 1];
  if (!v || !period) return null;
  const [s] = await db.select().from(schema.lpSyntheses).where(and(eq(schema.lpSyntheses.companyId, v.company.id), eq(schema.lpSyntheses.period, period)));
  return s ? { blocks: s.blocks as MemoBlock[], mode: s.mode, period } : null;
}
