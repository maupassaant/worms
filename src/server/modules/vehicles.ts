/**
 * Les véhicules du fonds. Chaque véhicule a son identité (nom, millésime, devise, statut, capital
 * engagé, période d'investissement), sa thèse (stades, tickets, géographies, secteurs ; publiée ou en
 * préparation), ses participations et ses dossiers pressentis. Les véhicules de départ viennent de
 * la configuration du fonds (config/fund.json, premier démarrage) ; les suivants se créent dans Worms.
 *
 * Tout ce qui agrège des dossiers ne compte que ceux ouverts à la personne (cloisonnement).
 */
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { fundConfig } from "../fund-config";
import type { SessionUser } from "../auth";
import { newId, slugify, UserError } from "../util";
import { audit } from "../ai/client";
import { seriesLabel, THEMES } from "@/lib/thesis";
import { ACTION_LABEL } from "@/lib/activity";

/** Ce que la fiche d'un véhicule retient de l'activité de ses dossiers. */
const VEH_ACTIONS = new Set(["deal.stade", "deal.rejet", "deal.cree", "deal.vehicule", "ia.generation", "deal.logo", "document.depot"]);
import { trails } from "./dealflow";

export type VehicleStatus = "actif" | "levee" | "historique";
export type Thesis = { stages: string[]; ticketMin: number | null; ticketMax: number | null; geographies: string[]; sectors: string[] };
export type Vehicle = typeof schema.vehicles.$inferSelect;
export const STATUS_LABEL: Record<VehicleStatus, string> = { actif: "Actif", levee: "En levée", historique: "Historique" };
const CURRENCIES = ["EUR", "USD", "GBP", "CHF"] as const;
const EMPTY_THESIS: Thesis = { stages: [], ticketMin: null, ticketMax: null, geographies: [], sectors: [] };

/** Premier démarrage : les véhicules d'exemple. */
export async function seedVehicles() {
  const db = await getDb();
  if ((await db.select({ key: schema.vehicles.key }).from(schema.vehicles)).length) return;
  for (const v of fundConfig().vehicles) await db.insert(schema.vehicles).values({ ...v, createdBy: null });
}
/** Nom de départ de la société de gestion (config/fund.json). */
const configManager = () => fundConfig().name;

/** Nom du fonds affiché partout : celui choisi dans Mon profil, sinon celui du fichier de configuration. */
export async function managerName(): Promise<string> {
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, "fund.name"));
  return typeof row?.value === "string" && row.value ? row.value : configManager();
}

export async function renameFund(user: SessionUser, name: string) {
  if (user.role !== "partner") throw new UserError("Seul un partner peut renommer le fonds.", 403);
  const value = name.trim().replace(/\s+/g, " ");
  if (!value || value.length > 60) throw new UserError("Le nom du fonds compte de 1 à 60 caractères.");
  const db = await getDb();
  await db.insert(schema.settings).values({ key: "fund.name", value }).onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
  await audit("fonds.nom", { nom: value }, { userId: user.id });
}

let seeded: Promise<void> | null = null;
export async function listVehicles(): Promise<Vehicle[]> {
  // Une base créée avant les véhicules en base reçoit les véhicules d'exemple au premier accès.
  await (seeded ??= seedVehicles());
  const db = await getDb();
  return db.select().from(schema.vehicles).orderBy(desc(schema.vehicles.vintage), schema.vehicles.name);
}
export async function vehicleByKey(key: string): Promise<Vehicle | null> {
  if (!key) return null;
  const db = await getDb();
  return (await db.select().from(schema.vehicles).where(eq(schema.vehicles.key, key)))[0] ?? null;
}
/** Véhicules auxquels proposer un dossier : les actifs d'abord, du plus récent au plus ancien. */
export async function targetVehicles(): Promise<Vehicle[]> {
  const all = await listVehicles();
  return [...all.filter((v) => v.status !== "historique"), ...all.filter((v) => v.status === "historique")];
}

/* ------------------------------ Création, modification ------------------------------ */
export type VehicleInput = { name: string; vintage?: number | null; currency: string; status: string; committedM?: number | null; period?: string };
function clean(input: VehicleInput) {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) throw new UserError("Le nom du véhicule compte entre 2 et 80 caractères.");
  const vintage = input.vintage ?? null;
  if (vintage !== null && (!Number.isInteger(vintage) || vintage < 1990 || vintage > 2100)) throw new UserError("Le millésime est une année, par exemple 2026.");
  if (!(CURRENCIES as readonly string[]).includes(input.currency)) throw new UserError("Devise non prise en charge.");
  if (!(input.status in STATUS_LABEL)) throw new UserError("Statut inconnu.");
  const committedM = input.committedM ?? null;
  if (committedM !== null && !(committedM > 0 && committedM < 100000)) throw new UserError("Le capital engagé s'écrit en millions, par exemple 300.");
  return { name, vintage, currency: input.currency, status: input.status, committedM, period: (input.period ?? "").trim().slice(0, 40) };
}
export async function createVehicle(user: SessionUser, input: VehicleInput): Promise<string> {
  if (user.role === "invite") throw new UserError("Réservé à l'équipe du fonds.", 403);
  const v = clean(input);
  const db = await getDb();
  if ((await listVehicles()).some((x) => x.name.toLowerCase() === v.name.toLowerCase())) throw new UserError(`Un véhicule « ${v.name} » existe déjà.`);
  let key = slugify(v.name) || newId("veh");
  if (await vehicleByKey(key)) key = `${key}-${newId().slice(0, 4)}`;
  await db.insert(schema.vehicles).values({ key, ...v, thesis: EMPTY_THESIS, createdBy: user.id });
  await audit("vehicule.cree", { vehicule: v.name }, { userId: user.id });
  return key;
}
export async function updateVehicle(user: SessionUser, key: string, input: VehicleInput) {
  if (user.role === "invite") throw new UserError("Réservé à l'équipe du fonds.", 403);
  if (!(await vehicleByKey(key))) throw new UserError("Véhicule introuvable.", 404);
  const v = clean(input);
  const db = await getDb();
  await db.update(schema.vehicles).set({ ...v, updatedAt: new Date() }).where(eq(schema.vehicles.key, key));
  await audit("vehicule.modifie", { vehicule: v.name }, { userId: user.id });
}
export async function updateThesis(user: SessionUser, key: string, t: Thesis, publish: boolean) {
  if (user.role === "invite") throw new UserError("Réservé à l'équipe du fonds.", 403);
  const v = await vehicleByKey(key);
  if (!v) throw new UserError("Véhicule introuvable.", 404);
  const stages = t.stages.filter((s) => ["Seed", "A", "B", "C", "D", "E"].includes(s));
  const sectors = t.sectors.filter((s) => THEMES.some((x) => x.key === s));
  const geographies = [...new Set(t.geographies.map((g) => g.trim()).filter(Boolean))].slice(0, 12);
  const num = (x: number | null) => (x === null || Number.isNaN(x) ? null : Math.max(0, Math.round(x * 10) / 10));
  const [lo, hi] = [num(t.ticketMin), num(t.ticketMax)];
  if (lo !== null && hi !== null && lo > hi) throw new UserError("Le ticket minimal dépasse le ticket maximal.");
  if (publish && (!stages.length || lo === null || hi === null || !geographies.length)) throw new UserError("Pour publier la thèse, renseignez les stades, les tickets et au moins une géographie.");
  const db = await getDb();
  await db.update(schema.vehicles).set({ thesis: { stages, ticketMin: lo, ticketMax: hi, geographies, sectors }, thesisPublished: publish, updatedAt: new Date() }).where(eq(schema.vehicles.key, key));
  await audit(publish ? "vehicule.these_publiee" : "vehicule.these", { vehicule: v.name }, { userId: user.id });
}
export async function setVehicleStatus(user: SessionUser, key: string, status: VehicleStatus) {
  const v = await vehicleByKey(key);
  if (!v) throw new UserError("Véhicule introuvable.", 404);
  await updateVehicle(user, key, { name: v.name, vintage: v.vintage, currency: v.currency, status, committedM: v.committedM, period: v.period });
}

/* --------------------------------- Thèse et mandat --------------------------------- */
export type Check = { ok: boolean | null; label: string; info?: boolean };
const EUROPE = ["France", "Allemagne", "Royaume-Uni", "Espagne", "Italie", "Pays-Bas", "Belgique", "Suisse", "Suède", "Danemark", "Finlande", "Norvège", "Portugal", "Irlande", "Autriche", "Pologne", "Luxembourg"];
export const hasThesis = (v: Vehicle) => v.thesis.stages.length > 0 || v.thesis.geographies.length > 0;
const periodEnd = (p: string) => { const y = [...p.matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0])); return y.length > 1 ? y[y.length - 1] : null; };
export const ticketText = (t: Thesis, cur = "EUR") => (t.ticketMin === null && t.ticketMax === null ? "" : `${t.ticketMin ?? "?"} à ${t.ticketMax ?? "?"} M${cur === "EUR" ? "€" : ` ${cur}`}`);
export const stagesList = (t: Thesis) => t.stages.map(seriesLabel).join(", ");
export const sectorsList = (t: Thesis) => t.sectors.map((k) => THEMES.find((x) => x.key === k)?.label ?? k).join(", ");

/** Le dossier entre-t-il dans la thèse du véhicule ? Chaque contrôle dit ce qu'il a regardé. */
export function eligibility(deal: { roundName: string; roundAmountMeur: number | null; country: string; theme: string }, v: Vehicle): Check[] {
  if (!hasThesis(v)) return [{ ok: null, label: "La thèse du véhicule n'est pas renseignée." }];
  const t = v.thesis, checks: Check[] = [];
  if (t.stages.length) {
    const stage = /s[ée]rie\s+([A-E])/i.exec(deal.roundName)?.[1]?.toUpperCase() ?? (/seed|amor/i.test(deal.roundName) ? "Seed" : null);
    checks.push(stage ? { ok: t.stages.includes(stage), label: `Stade : ${seriesLabel(stage)} ; thèse : ${stagesList(t)}.` } : { ok: null, label: `Stade inconnu ; thèse : ${stagesList(t)}.` });
  }
  if (t.geographies.length) {
    const inGeo = t.geographies.includes(deal.country) || (t.geographies.includes("Europe") && EUROPE.includes(deal.country));
    checks.push(deal.country ? { ok: inGeo, label: `Géographie : ${deal.country} ; thèse : ${t.geographies.join(", ")}.` } : { ok: null, label: "Géographie inconnue." });
  }
  if (t.sectors.length && deal.theme) checks.push({ ok: t.sectors.includes(deal.theme), label: `Secteur : ${THEMES.find((x) => x.key === deal.theme)?.label ?? deal.theme} ; thèse : ${sectorsList(t)}.` });
  if (t.ticketMin !== null || t.ticketMax !== null) checks.push({ ok: null, info: true, label: `Ticket de ${ticketText(t, v.currency)} par société.` });
  const end = periodEnd(v.period);
  if (v.status === "historique" || (end !== null && end < new Date().getFullYear())) checks.push({ ok: false, label: v.status === "historique" ? "Véhicule historique : pas de nouvel investissement." : `Période d'investissement close en ${end}.` });
  return checks;
}
export const verdict = (checks: Check[]): "dans" | "hors" | "a_verifier" => (checks.some((c) => c.ok === false) ? "hors" : checks.every((c) => c.info || c.ok !== null) ? "dans" : "a_verifier");

/* --------------------------------- Participations --------------------------------- */
export type HoldingRow = { dealId: string; slug: string; name: string; logoUrl: string; vehicleKey: string; investedMeur: number; ownershipPct: number | null; date: string };
export async function holdings(dealIds?: string[]): Promise<HoldingRow[]> {
  const db = await getDb();
  const rows = dealIds ? (dealIds.length ? await db.select().from(schema.vehicleHoldings).where(inArray(schema.vehicleHoldings.dealId, dealIds)) : []) : await db.select().from(schema.vehicleHoldings);
  if (!rows.length) return [];
  const deals = await db.select().from(schema.deals).where(inArray(schema.deals.id, [...new Set(rows.map((r) => r.dealId))]));
  return rows.map((r) => { const d = deals.find((x) => x.id === r.dealId)!; return { dealId: r.dealId, slug: d.slug, name: d.name, logoUrl: d.logoUrl, vehicleKey: r.vehicleKey, investedMeur: r.investedMeur, ownershipPct: r.ownershipPct, date: r.date }; });
}

export async function setDealVehicle(user: SessionUser, dealId: string, key: string) {
  if (key && !(await vehicleByKey(key))) throw new UserError("Véhicule inconnu.");
  const db = await getDb();
  await db.update(schema.deals).set({ vehicleKey: key, updatedAt: new Date() }).where(eq(schema.deals.id, dealId));
  await audit("deal.vehicule", { vehicule: key || "aucun" }, { dealId, userId: user.id });
}

/* ------------------------------- Liste et tableaux de bord ------------------------------- */
async function openDealIds(user: SessionUser) {
  const db = await getDb();
  return (await db.select().from(schema.dealMembers).where(eq(schema.dealMembers.userId, user.id))).map((m) => m.dealId);
}

/** La liste du fonds : chaque véhicule avec engagé, investi, participations, thèse et dernière activité. */
export async function fundList(user: SessionUser) {
  const db = await getDb();
  const [vs, open] = await Promise.all([listVehicles(), openDealIds(user)]);
  const hs = await holdings(open);
  const deals = open.length ? await db.select({ id: schema.deals.id, vehicleKey: schema.deals.vehicleKey, updatedAt: schema.deals.updatedAt }).from(schema.deals).where(inArray(schema.deals.id, open)) : [];
  const rows = vs.map((v) => {
    const mine = hs.filter((h) => h.vehicleKey === v.key);
    const touched = deals.filter((d) => d.vehicleKey === v.key).map((d) => d.updatedAt.getTime());
    return { ...v, invested: mine.length ? mine.reduce((a, h) => a + h.investedMeur, 0) : null, participations: new Set(mine.map((h) => h.dealId)).size, lastActivity: new Date(Math.max(v.updatedAt.getTime(), ...touched)).toISOString(), holdings: mine };
  });
  const committed = rows.filter((r) => r.committedM !== null);
  return {
    manager: await managerName(),
    rows,
    committed: committed.length ? committed.reduce((a, r) => a + (r.committedM ?? 0), 0) : null,
    invested: hs.length ? hs.reduce((a, h) => a + h.investedMeur, 0) : null,
    participations: new Set(hs.map((h) => h.dealId)).size,
  };
}

const IN_PLAY = ["phase1", "phase2", "dd", "portfolio"];
const MONTH = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** Le tableau de bord d'un véhicule : flux, entonnoir, secteurs, adéquation à la thèse, capital, activité. */
export async function vehicleDashboard(user: SessionUser, key: string) {
  const v = await vehicleByKey(key);
  if (!v) throw new UserError("Véhicule introuvable.", 404);
  const db = await getDb();
  const open = await openDealIds(user);
  const deals = open.length ? await db.select().from(schema.deals).where(and(inArray(schema.deals.id, open), eq(schema.deals.vehicleKey, key))) : [];
  const ids = deals.map((d) => d.id);
  const [vers, exts, paths, hs, log] = await Promise.all([
    ids.length ? db.select({ dealId: schema.versions.dealId }).from(schema.versions).where(inArray(schema.versions.dealId, ids)) : Promise.resolve([]),
    ids.length ? db.select({ dealId: schema.extractions.dealId, questions: schema.extractions.questions, createdAt: schema.extractions.createdAt }).from(schema.extractions).where(inArray(schema.extractions.dealId, ids)) : Promise.resolve([]),
    trails(ids),
    holdings(ids),
    ids.length ? db.select().from(schema.auditLog).where(inArray(schema.auditLog.dealId, ids)).orderBy(desc(schema.auditLog.at)).limit(40) : Promise.resolve([]),
  ]);
  const analysed = new Set(vers.map((x) => x.dealId));
  // Date d'entrée dans chaque étape, reconstituée depuis le parcours du dossier.
  const entered = (d: (typeof deals)[number]) => {
    const out: Record<string, Date> = {};
    let t = d.createdAt.getTime();
    for (const s of paths[d.id] ?? []) { out[s.stage] ??= new Date(t); t += s.days * 864e5; }
    return out;
  };
  const reached = (d: (typeof deals)[number], stages: string[]) => stages.some((s) => entered(d)[s]) || stages.includes(d.stage);
  const evald = hasThesis(v);
  const fitOf = (d: (typeof deals)[number]) => (evald ? verdict(eligibility(d, v)) : "non_evalue");
  const now = new Date();
  const recent = deals.filter((d) => now.getTime() - d.createdAt.getTime() < 30 * 864e5).length;
  const instruction = deals.filter((d) => reached(d, IN_PLAY));
  const analysedDeals = deals.filter((d) => analysed.has(d.id));
  const inThesis = analysedDeals.filter((d) => fitOf(d) === "dans").length;
  const latestQuestions = new Map<string, unknown[]>();
  for (const e of [...exts].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) latestQuestions.set(e.dealId, Array.isArray(e.questions) ? e.questions : []);
  const questions = deals.filter((d) => ["phase1", "phase2", "dd"].includes(d.stage)).reduce((a, d) => a + (latestQuestions.get(d.id)?.length ?? 0), 0);

  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { key: MONTH(d), label: d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""), received: 0, instruction: 0 }; });
  for (const d of deals) {
    const m = months.find((x) => x.key === MONTH(d.createdAt)); if (m) m.received++;
    const c = entered(d).call; const mc = c && months.find((x) => x.key === MONTH(c)); if (mc) mc.instruction++;
  }
  const sectors = [...new Set(deals.map((d) => d.theme).filter(Boolean))].map((t) => {
    const ds = deals.filter((d) => d.theme === t);
    return { key: t, label: THEMES.find((x) => x.key === t)?.label ?? t, received: ds.length, instruction: ds.filter((d) => reached(d, IN_PLAY)).length, dd: ds.filter((d) => d.stage === "dd").length, inThesis: ds.filter((d) => fitOf(d) === "dans").length };
  }).sort((a, b) => b.received - a.received);
  const fit = { dans: 0, a_verifier: 0, hors: 0, non_evalue: 0 } as Record<string, number>;
  for (const d of deals.filter((x) => x.stage !== "portfolio")) fit[fitOf(d)]++;
  const tickets = hs.map((h) => h.investedMeur).sort((a, b) => a - b);
  const median = tickets.length >= 3 ? tickets[Math.floor(tickets.length / 2)] : null;
  return {
    vehicle: v,
    metrics: { received: deals.length, recent, analysed: analysedDeals.length, passRate: analysedDeals.length ? Math.round((analysedDeals.filter((d) => reached(d, IN_PLAY)).length / analysedDeals.length) * 100) : null, inThesis: evald && analysedDeals.length ? Math.round((inThesis / analysedDeals.length) * 100) : null, dd: deals.filter((d) => d.stage === "dd").length, questions },
    // Entonnoir : des étapes emboîtées seulement (l'analyse par Worms dépend du modèle, elle reste dans les chiffres clés).
    funnel: [
      { label: "Decks reçus", n: deals.length },
      { label: "Passés en instruction", n: instruction.length },
      { label: "En due diligence ou au-delà", n: deals.filter((d) => reached(d, ["dd", "portfolio"])).length },
      { label: "Closing ou investis", n: deals.filter((d) => reached(d, ["portfolio"])).length },
    ],
    months,
    sectors,
    fit,
    todo: deals.filter((d) => ["screening", "phase1", "phase2", "dd"].includes(d.stage)).sort((a, b) => a.stageSince.getTime() - b.stageSince.getTime()).slice(0, 6).map((d) => ({ slug: d.slug, name: d.name, logoUrl: d.logoUrl, stage: d.stage, since: d.stageSince.toISOString(), verdict: fitOf(d) })),
    capital: { committed: v.committedM, invested: hs.length ? hs.reduce((a, h) => a + h.investedMeur, 0) : null, participations: new Set(hs.map((h) => h.dealId)).size, median },
    holdings: hs,
    pipeline: deals.filter((d) => d.stage !== "portfolio" && d.stage !== "passed").map((d) => ({ slug: d.slug, name: d.name, logoUrl: d.logoUrl, stage: d.stage, verdict: fitOf(d) })),
    // Activité : les événements identiques et consécutifs (une analyse en plusieurs générations) sont regroupés.
    activity: log.filter((l) => VEH_ACTIONS.has(l.action)).reduce<{ id: string; at: string; label: string; deal: string; n: number }[]>((out, l) => {
      const deal = deals.find((d) => d.id === l.dealId)?.name ?? "", last = out[out.length - 1];
      if (last && last.label === ACTION_LABEL[l.action] && last.deal === deal) last.n++;
      else out.push({ id: l.id, at: l.at.toISOString(), label: ACTION_LABEL[l.action], deal, n: 1 });
      return out;
    }, []),
  };
}
