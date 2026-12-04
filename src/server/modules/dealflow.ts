/**
 * Dealflow : tous les dossiers par étape, le tri à la réception, la base des rejets,
 * le staffing et la discussion d'équipe.
 *
 * L'entonnoir tient en une règle : un deck reçu se lit et se trie (rejeter ou continuer).
 * Le staffing et la discussion n'existent qu'à partir de la phase 1.
 */
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { newId, UserError } from "../util";
import { audit } from "../ai/client";
import { listDeals, type DealRow } from "./deals";
import { BOARD_STAGES, isWorked } from "@/lib/schemas";
import { rightForMove } from "@/lib/rights";
import { requireRight } from "./rights";

export type Person = { id: string; name: string; title: string };
export type BoardCard = {
  id: string; slug: string; name: string; tagline: string; theme: string; stage: string; logoUrl: string;
  critical: number; docs: number; round: string; roundName: string; vehicleKey: string;
  days: number; staff: Person[]; mine: boolean; origin: string;
  /** Ticket envisagé (ou investi, en portefeuille) et taille du tour, en M€. */
  ticket: number | null; roundAmount: number | null;
  rejectReason: string; rejectedBy: string | null; since: string;
};

const DAY = 864e5;
const daysSince = (d: Date) => Math.max(0, Math.floor((Date.now() - d.getTime()) / DAY));

export async function board(user: SessionUser): Promise<BoardCard[]> {
  const deals = await listDeals(user);
  if (deals.length === 0) return [];
  const db = await getDb();
  const users = await db.select().from(schema.users);
  const staff = await db.select().from(schema.dealStaff).where(inArray(schema.dealStaff.dealId, deals.map((d) => d.id)));
  const person = (id: string): Person => { const u = users.find((x) => x.id === id); return { id, name: u?.name ?? "—", title: u?.title ?? "" }; };
  return deals.map((d) => {
    const team = staff.filter((s) => s.dealId === d.id).map((s) => person(s.userId));
    return {
      id: d.id, slug: d.slug, name: d.name, tagline: d.tagline ?? "", theme: d.theme ?? "", stage: d.stage, logoUrl: d.logoUrl,
      critical: d.flags.critique, docs: d.docs,
      round: [d.roundName, d.roundAmountMeur ? `${String(d.roundAmountMeur).replace(".", ",")} M€` : ""].filter(Boolean).join(" · "),
      roundName: d.roundName, vehicleKey: d.vehicleKey ?? "", ticket: d.ticketMeur ?? null, roundAmount: d.roundAmountMeur ?? null,
      days: daysSince(d.stageSince), staff: team, mine: team.some((p) => p.id === user.id) || d.ownerId === user.id, origin: d.origin,
      rejectReason: d.rejectReason, rejectedBy: d.rejectedBy ? person(d.rejectedBy).name : null, since: d.stageSince.toISOString(),
    };
  });
}

type Step = { stage: string; days: number; current: boolean };
const MOVES = ["deal.stade", "deal.rejet", "deal.reouverture"];
function walk(deal: { stage: string; createdAt: Date }, moves: { at: Date; detail: Record<string, unknown> }[]): Step[] {
  const out: Step[] = [];
  let from = deal.createdAt;
  let stage = String(moves[0]?.detail.de ?? deal.stage);
  for (const m of moves) {
    out.push({ stage, days: Math.max(0, Math.round((m.at.getTime() - from.getTime()) / DAY)), current: false });
    stage = String(m.detail.vers ?? stage);
    from = m.at;
  }
  out.push({ stage: deal.stage, days: daysSince(from), current: true });
  return out;
}

/** Le parcours du dossier : temps passé à chaque étape, tiré du journal. */
export async function trail(deal: DealRow): Promise<Step[]> {
  const db = await getDb();
  const moves = await db.select().from(schema.auditLog).where(and(eq(schema.auditLog.dealId, deal.id), inArray(schema.auditLog.action, MOVES))).orderBy(asc(schema.auditLog.at));
  return walk(deal, moves);
}
/** Les parcours de plusieurs dossiers en une lecture du journal (tableau du dealflow). */
export async function trails(dealIds: string[]): Promise<Record<string, Step[]>> {
  if (dealIds.length === 0) return {};
  const db = await getDb();
  const deals = await db.select({ id: schema.deals.id, stage: schema.deals.stage, createdAt: schema.deals.createdAt }).from(schema.deals).where(inArray(schema.deals.id, dealIds));
  const moves = await db.select().from(schema.auditLog).where(and(inArray(schema.auditLog.dealId, dealIds), inArray(schema.auditLog.action, MOVES))).orderBy(asc(schema.auditLog.at));
  return Object.fromEntries(deals.map((d) => [d.id, walk(d, moves.filter((m) => m.dealId === d.id))]));
}

async function setStageRow(deal: DealRow, patch: Partial<typeof schema.deals.$inferInsert>) {
  const db = await getDb();
  await db.update(schema.deals).set({ ...patch, stageSince: new Date(), updatedAt: new Date() }).where(eq(schema.deals.id, deal.id));
}

export async function moveDeal(deal: DealRow, user: SessionUser, stage: string) {
  if (!BOARD_STAGES.some((s) => s.key === stage)) throw new UserError("Étape inconnue.");
  if (stage === deal.stage) return;
  await requireRight(user, rightForMove(deal.stage, stage));
  await setStageRow(deal, { stage, rejectReason: "", rejectedBy: null });
  // Qui fait avancer un deck reçu s'en charge : il rejoint l'équipe du dossier.
  if (!isWorked(deal.stage) && isWorked(stage)) await setStaff(deal, user.id, true, user, false);
  await audit(deal.stage === "passed" ? "deal.reouverture" : "deal.stade", { de: deal.stage, vers: stage }, { dealId: deal.id, userId: user.id });
  // La mémoire garde la décision d'investir, avec le véhicule pressenti.
  if (stage === "portfolio") await (await import("./memory")).recordDecision(deal, user, "investir", "");
}

/** Rejet : le motif, et s'il y a lieu la condition pour revoir la société et la date de relance, restent dans la mémoire. */
export async function rejectDeal(deal: DealRow, user: SessionUser, reason: string, revisit: { condition?: string; followUpAt?: string | null } = {}) {
  const why = reason.trim().slice(0, 200);
  if (!why) throw new UserError("Indiquez le motif du rejet : il reste dans la base des rejets.");
  await requireRight(user, deal.stage === "screening" ? "trier" : "avancer");
  await setStageRow(deal, { stage: "passed", rejectReason: why, rejectedBy: user.id });
  await audit("deal.rejet", { de: deal.stage, vers: "passed", motif: why }, { dealId: deal.id, userId: user.id });
  const memory = await import("./memory");
  await memory.recordDecision(deal, user, "refuser", why);
  if (revisit.condition?.trim() || revisit.followUpAt) await memory.setRevisit(deal, user, { condition: revisit.condition ?? "", followUpAt: revisit.followUpAt ?? null });
}

/**
 * À suivre : le fonds garde un œil sur la société sans trancher. La décision « suivre » entre dans la
 * mémoire, avec la condition pour revoir et la date de relance s'il y en a. Le dossier garde son étape.
 */
export async function followDeal(deal: DealRow, user: SessionUser, input: { note?: string; condition?: string; followUpAt?: string | null }) {
  if (deal.stage === "passed") throw new UserError("Rouvrez le dossier avant de le suivre.");
  await requireRight(user, deal.stage === "screening" ? "trier" : "avancer");
  const memory = await import("./memory");
  await memory.recordDecision(deal, user, "suivre", input.note ?? "");
  await memory.setRevisit(deal, user, { condition: input.condition ?? "", followUpAt: input.followUpAt ?? null, note: "" });
  await audit("deal.suivi", { note: input.note ?? "", condition: input.condition ?? "", date: input.followUpAt ?? "" }, { dealId: deal.id, userId: user.id });
}

/** Reporter : la décision attend une date. Le dossier garde son étape et revient dans les priorités ce jour-là. */
export async function postponeDeal(deal: DealRow, user: SessionUser, input: { until: string; reason?: string; note?: string }) {
  if (deal.stage === "passed") throw new UserError("Ce dossier est rejeté : rouvrez-le d'abord.");
  await requireRight(user, deal.stage === "screening" ? "trier" : "avancer");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.until ?? "")) throw new UserError("Choisissez la date à laquelle revoir le dossier.");
  if (input.until <= new Date().toISOString().slice(0, 10)) throw new UserError("La date doit être dans le futur.");
  const why = [input.reason?.trim(), input.note?.trim()].filter(Boolean).join(" · ").slice(0, 160);
  const { POSTPONED } = await import("@/lib/schemas");
  await (await import("./memory")).setRevisit(deal, user, { followUpAt: input.until, note: why ? `${POSTPONED} · ${why}` : POSTPONED });
  await audit("deal.report", { jusqu_au: input.until, motif: why }, { dealId: deal.id, userId: user.id });
}

/* ------------------------------ Staffing --------------------------- */

export async function staffOf(dealId: string): Promise<Person[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.dealStaff).where(eq(schema.dealStaff.dealId, dealId)).orderBy(asc(schema.dealStaff.createdAt));
  if (rows.length === 0) return [];
  const users = await db.select().from(schema.users).where(inArray(schema.users.id, rows.map((r) => r.userId)));
  return rows.map((r) => users.find((u) => u.id === r.userId)).filter((u) => u !== undefined).map((u) => ({ id: u.id, name: u.name, title: u.title }));
}
const isStaffed = async (userId: string, dealId: string) => (await staffOf(dealId)).some((p) => p.id === userId);

export async function setStaff(deal: DealRow, userId: string, on: boolean, by: SessionUser, log = true) {
  if (!isWorked(deal.stage) && on && log) throw new UserError("Le staffing s'ouvre quand le dossier passe en phase 1.");
  const db = await getDb();
  const [target] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!target || target.role === "invite") throw new UserError("Cette personne ne fait pas partie de l'équipe d'investissement.");
  if (on) await db.insert(schema.dealStaff).values({ dealId: deal.id, userId }).onConflictDoNothing();
  else await db.delete(schema.dealStaff).where(and(eq(schema.dealStaff.dealId, deal.id), eq(schema.dealStaff.userId, userId)));
  if (log) await audit(on ? "deal.staffing.ajout" : "deal.staffing.retrait", { personne: target.name }, { dealId: deal.id, userId: by.id });
}

/* ----------------------------- Discussion -------------------------- */

export type Message = { id: string; text: string; ref: string; userId: string; userName: string; at: string };

/** Le fil du dossier. `ref` désigne ce dont on parle : "deal", "fiche:arr", "flag:<id>", "impact:<id>", "memo:<clé>". */
export async function messages(dealId: string): Promise<Message[]> {
  const db = await getDb();
  const rows = (await db.select().from(schema.comments).where(eq(schema.comments.dealId, dealId)).orderBy(asc(schema.comments.createdAt))).filter((c) => c.target !== "decision");
  if (rows.length === 0) return [];
  const users = await db.select().from(schema.users);
  return rows.map((c) => ({ id: c.id, text: c.text, ref: c.target, userId: c.userId, userName: users.find((u) => u.id === c.userId)?.name ?? "—", at: c.createdAt.toISOString() }));
}

/** La discussion est réservée aux personnes staffées, et n'existe pas avant la phase 1. */
export async function postMessage(deal: DealRow, user: SessionUser, text: string, ref: string) {
  if (!text.trim()) throw new UserError("Le message est vide.");
  if (!isWorked(deal.stage)) throw new UserError("La discussion s'ouvre quand le dossier passe en phase 1.");
  if (!(await isStaffed(user.id, deal.id))) throw new UserError("La discussion est réservée à l'équipe du dossier. Rejoignez-la pour écrire.", 403);
  const db = await getDb();
  await db.insert(schema.comments).values({ id: newId("cmt"), dealId: deal.id, target: ref || "deal", userId: user.id, text: text.trim().slice(0, 2000) });
  if (ref === "decision") await audit("avis.donne", { avis: text.trim().slice(0, 140) }, { dealId: deal.id, userId: user.id });
}

export type Opinion = { id: string; text: string; userId: string; userName: string; title: string; at: string };

/** Avis de l'équipe sur la décision à prendre : des messages courts, sur la fiche du dossier, du plus récent au plus ancien. */
export async function opinions(dealId: string): Promise<Opinion[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.comments).where(and(eq(schema.comments.dealId, dealId), eq(schema.comments.target, "decision"))).orderBy(desc(schema.comments.createdAt));
  if (rows.length === 0) return [];
  const users = await db.select().from(schema.users);
  return rows.map((c) => { const u = users.find((x) => x.id === c.userId); return { id: c.id, text: c.text, userId: c.userId, userName: u?.name ?? "—", title: u?.title ?? "", at: c.createdAt.toISOString() }; });
}
