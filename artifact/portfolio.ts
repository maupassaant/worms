/**
 * Suivi de portefeuille de la visite : lecture des reportings d'exemple (libellé, valeur, budget),
 * correspondance avec les indicateurs normalisés, et nouvelles des participations d'exemple.
 * Repris du module de portefeuille de l'application (lecture par règles, sans modèle) pour que la
 * visite se construise seule.
 */
import { fold } from "../src/server/search/text";

export const KPI_CATALOG = [
  { key: "arr", label: "ARR", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "revenue", label: "Chiffre d'affaires du trimestre", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "gross_margin_pct", label: "Marge brute", unit: "%", family: "finance", higherIsBetter: true },
  { key: "ebitda", label: "EBITDA du trimestre", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "cash", label: "Trésorerie", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "burn", label: "Burn mensuel moyen", unit: "EUR", family: "finance", higherIsBetter: false },
  { key: "headcount", label: "Effectif (ETP)", unit: "ETP", family: "finance", higherIsBetter: true },
  { key: "customers", label: "Clients actifs", unit: "nb", family: "finance", higherIsBetter: true },
  { key: "nrr_pct", label: "Rétention nette (NRR)", unit: "%", family: "finance", higherIsBetter: true },
  { key: "ghg_scope12", label: "Émissions scopes 1 et 2", unit: "tCO2e", family: "impact", higherIsBetter: false },
  { key: "women_mgmt_pct", label: "Femmes au management", unit: "%", family: "impact", higherIsBetter: true },
  { key: "accident_rate", label: "Taux de fréquence des accidents", unit: "taux", family: "impact", higherIsBetter: false },
] as const;
type KpiKey = (typeof KPI_CATALOG)[number]["key"];

export type ReportRow = { label: string; value: number | null; budget: number | null; page: number };

/** « 9,1 M€ » → 9 100 000 ; « 530 k€ » → 530 000 ; « 72 % » → 72 ; 11600000 → 11 600 000. */
function parseValue(cell: string | number | null | undefined): { value: number; unit: string } | null {
  if (cell === null || cell === undefined || cell === "") return null;
  if (typeof cell === "number") return { value: cell, unit: "" };
  const m = cell.replace(/[  ]/g, " ").match(/^\s*([+-]?\d[\d ]*(?:[.,]\d+)?)\s*(M€|Md€|k€|€|%|ETP|[A-Za-zéèêàç0-9]{0,12})?\s*$/);
  if (!m) return null;
  const n = Number(m[1].replace(/ /g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const unit = m[2] ?? "";
  const mult = unit === "M€" ? 1e6 : unit === "Md€" ? 1e9 : unit === "k€" ? 1e3 : 1;
  return { value: n * mult, unit };
}

const periodLabel = (period: string) => { const m = period.match(/^(\d{4})-T([1-4])$/); return m ? `T${m[2]} ${m[1]}` : period; };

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
    out.push({ label: r[0].trim(), value: v.value, budget: b?.value ?? null, page });
  });
  return out;
}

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

/** L'indicateur normalisé d'un libellé de reporting, par règles ; « ignore » si aucun ne correspond. */
export function kpiOf(label: string): KpiKey | "ignore" {
  const key = labelKey(label);
  return RULES.find((r) => r.re.test(key))?.kpi ?? "ignore";
}

type Event = { kind: string; inDays: number; title: string; place?: string; body?: string; source?: string };

/** Nouvelles et boards des participations d'exemple, quand demo/pipeline.ts ne les porte pas. */
export const PORTFOLIO_EVENTS: Record<string, Event[]> = {
  Loomcycle: [
    { kind: "board", inDays: 6, title: "Board du T4", place: "Roubaix, siège", body: "Budget 2027. Deuxième ligne de tri automatisée. Recrutement du directeur de l'ingénierie." },
    { kind: "financement", inDays: -12, title: "Prêt de 6 M€ accordé pour la deuxième ligne de tri", body: "Prêt sur sept ans, deux ans de différé. Il couvre la moitié de l'investissement prévu.", source: "Email de la présidente, Inès Duval" },
    { kind: "commercial", inDays: -26, title: "Contrat de trois ans avec un groupe de prêt-à-porter", body: "12 000 tonnes triées par an. Le client accède aux données de composition par lot via l'API.", source: "Compte rendu du point mensuel" },
    { kind: "equipe", inDays: -41, title: "Arrivée d'un directeur financier", body: "Ancien directeur financier d'un équipementier automobile. Il prend en charge la levée de dette.", source: "Email de la présidente, Inès Duval" },
    { kind: "board", inDays: -84, title: "Board du T3", place: "Visioconférence", body: "Plan de financement de la deuxième ligne validé. Point de vigilance sur la précision du modèle de reconnaissance des fibres, à 94 %." },
  ],
  Heliogrid: [
    { kind: "board", inDays: 19, title: "Board du T4", place: "Paris, bureaux du fonds", body: "Raccordements en retard. Ouverture de l'API aux éditeurs de logiciels de gestion locative. Renouvellement du mandat du président." },
    { kind: "reglementaire", inDays: -8, title: "Nouvel arrêté tarifaire pour l'autoconsommation collective", body: "Le tarif de rachat du surplus baisse de 9 % au 1er janvier. Effet estimé par la société : -2 % de marge brute.", source: "Note de la direction financière" },
    { kind: "commercial", inDays: -20, title: "1 400 logements sur la plateforme au T3, pour 1 800 prévus", body: "Retard de raccordement chez le gestionnaire de réseau sur deux départements.", source: "Email du directeur général, Karim Benali" },
    { kind: "presse", inDays: -33, title: "Portrait dans la presse régionale", body: "Article consacré au programme mené avec un bailleur des Bouches-du-Rhône.", source: "Quotidien régional (presse fictive)" },
    { kind: "board", inDays: -71, title: "Board du T3", place: "Marseille, siège", body: "Feuille de route produit 2027 approuvée : prévision de production par apprentissage." },
  ],
  Voltfleet: [
    { kind: "board", inDays: 41, title: "Board du T4", place: "Clermont-Ferrand, usine", body: "Visite de la ligne d'assemblage. Plan de production 2027." },
    { kind: "commercial", inDays: -5, title: "Appel d'offres régional remporté : 60 autocars", body: "Livraisons échelonnées sur 2027 et 2028.", source: "Email du directeur général, Paul Mercier" },
    { kind: "produit", inDays: -18, title: "Kit homologué pour un deuxième modèle d'autocar", body: "Le logiciel de flotte est livré avec chaque kit ; 40 % des clients ont pris l'option de maintenance prédictive.", source: "Compte rendu du point mensuel" },
    { kind: "board", inDays: -48, title: "Board du T3", place: "Visioconférence", body: "Remplacement du directeur commercial. Recrutement confié à un cabinet." },
    { kind: "equipe", inDays: -52, title: "Départ du directeur commercial", source: "Email du directeur général, Paul Mercier" },
  ],
};
