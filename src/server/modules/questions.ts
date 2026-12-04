/**
 * Questions d'un dossier, avec leur cycle de vie : d'où elles viennent (analyse, équipe, appel,
 * pièce), pourquoi, leur importance, leur ordre, leur destinataire (fondateur, interne, expert).
 *
 * Chaque pièce ajoutée est relue contre les questions ouvertes : un passage qui semble y répondre
 * est proposé avec sa page. C'est une personne qui l'accepte ; la question est alors archivée avec
 * sa réponse citée. Sans modèle connecté, la recherche est lexicale : Worms propose un passage,
 * il ne rédige pas de réponse.
 */
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { newId, UserError } from "../util";
import { audit } from "../ai/client";
import { getAnalysis } from "./analysis";
import { containsQuote } from "../ingest/parse";
import { tokenize } from "../search/text";

export type QuestionRow = typeof schema.questions.$inferSelect;
export const KINDS = ["fondateur", "interne", "expert"] as const;
export const IMPORTANCE = ["haute", "moyenne", "basse"] as const;

/** Les questions de l'analyse entrent une fois dans la liste ; ensuite elles vivent leur vie. */
async function importFromAnalysis(dealId: string) {
  const db = await getDb();
  const [any] = await db.select({ id: schema.questions.id }).from(schema.questions).where(and(eq(schema.questions.dealId, dealId), eq(schema.questions.origin, "analyse"))).limit(1);
  if (any) return;
  const a = await getAnalysis(dealId);
  const qs = a?.screening?.questions ?? [];
  if (qs.length === 0) return;
  await db.insert(schema.questions).values(qs.map((q, i) => ({ id: newId("q"), dealId, text: q.question, origin: "analyse", reason: q.why, importance: i < 3 ? "haute" : i < 7 ? "moyenne" : "basse", kind: "fondateur", position: i, createdAt: a!.version.createdAt })));
}

export async function listQuestions(dealId: string): Promise<QuestionRow[]> {
  await importFromAnalysis(dealId);
  const db = await getDb();
  return db.select().from(schema.questions).where(eq(schema.questions.dealId, dealId)).orderBy(asc(schema.questions.position), asc(schema.questions.createdAt));
}

export async function addQuestion(user: SessionUser, dealId: string, input: { text: string; kind?: string; importance?: string; reason?: string; origin?: string }) {
  const text = input.text.trim().replace(/\s+/g, " ");
  if (text.length < 5) throw new UserError("Écrivez la question en une phrase.");
  const kind = (KINDS as readonly string[]).includes(input.kind ?? "") ? input.kind! : "fondateur";
  const importance = (IMPORTANCE as readonly string[]).includes(input.importance ?? "") ? input.importance! : "moyenne";
  const db = await getDb();
  const rows = await listQuestions(dealId);
  const id = newId("q");
  await db.insert(schema.questions).values({ id, dealId, text: text.slice(0, 400), kind, importance, reason: input.reason?.trim().slice(0, 300) ?? "", origin: input.origin === "appel" ? "appel" : "equipe", position: rows.length, createdBy: user.id });
  await audit("question.ajoutee", { question: text.slice(0, 140) }, { dealId, userId: user.id });
  return id;
}

export async function updateQuestion(dealId: string, id: string, patch: { importance?: string; kind?: string; reason?: string }) {
  const set: Partial<QuestionRow> = {};
  if (patch.importance && (IMPORTANCE as readonly string[]).includes(patch.importance)) set.importance = patch.importance;
  if (patch.kind && (KINDS as readonly string[]).includes(patch.kind)) set.kind = patch.kind;
  if (patch.reason !== undefined) set.reason = patch.reason.trim().slice(0, 300);
  if (Object.keys(set).length === 0) return;
  const db = await getDb();
  await db.update(schema.questions).set(set).where(and(eq(schema.questions.id, id), eq(schema.questions.dealId, dealId)));
}

/** Nouvel ordre, tel que la personne l'a glissé. */
export async function reorderQuestions(dealId: string, ids: string[]) {
  const db = await getDb();
  const own = new Set((await db.select({ id: schema.questions.id }).from(schema.questions).where(eq(schema.questions.dealId, dealId))).map((r) => r.id));
  for (const [i, id] of ids.filter((x) => own.has(x)).entries()) await db.update(schema.questions).set({ position: i }).where(eq(schema.questions.id, id));
}

/** Plusieurs questions en un seul message : le texte est rendu, elles passent « envoyées ». */
export async function composeMessage(user: SessionUser, dealId: string, ids: string[]): Promise<{ subject: string; body: string; to: string }> {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  const rows = (await listQuestions(dealId)).filter((q) => ids.includes(q.id) && q.status !== "archivee");
  if (rows.length === 0) throw new UserError("Choisissez au moins une question ouverte.");
  const links = await db.select().from(schema.companyPeople).where(eq(schema.companyPeople.dealId, dealId));
  const people = links.length ? await db.select().from(schema.people).where(inArray(schema.people.id, links.map((l) => l.personId))) : [];
  const founder = people.find((p) => links.some((l) => l.personId === p.id && l.founder) && p.email) ?? people.find((p) => p.email);
  const first = founder?.name.split(" ")[0];
  const body = [`Bonjour${first ? ` ${first}` : ""},`, "", `Merci pour les éléments transmis. Pour avancer sur ${deal.name}, nous avons ${rows.length > 1 ? `${rows.length} questions` : "une question"} :`, "", ...rows.map((q, i) => `${i + 1}. ${q.text}`), "", "Une réponse écrite, ou la pièce qui y répond, nous suffit.", "", "Bien à vous,", user.name].join("\n");
  await db.update(schema.questions).set({ status: "envoyee", sentAt: new Date() }).where(inArray(schema.questions.id, rows.filter((q) => q.status === "ouverte").map((q) => q.id)));
  await audit("question.envoyee", { questions: rows.length }, { dealId, userId: user.id });
  return { subject: `${deal.name} : nos questions`, body, to: founder?.email ?? "" };
}

/** Archive une question : avec un passage cité (contrôlé contre le texte indexé), ou avec une réponse écrite par l'équipe. */
export async function archiveQuestion(user: SessionUser, dealId: string, id: string, answer: { text?: string; source?: { docId: string; page: number; passage: string } | null }) {
  const db = await getDb();
  const [q] = await db.select().from(schema.questions).where(and(eq(schema.questions.id, id), eq(schema.questions.dealId, dealId)));
  if (!q) throw new UserError("Question introuvable.", 404);
  let source = answer.source ?? null;
  if (source) {
    const page = (await db.select().from(schema.chunks).where(and(eq(schema.chunks.documentId, source.docId), eq(schema.chunks.page, source.page)))).map((c) => c.text).join("\n");
    if (!containsQuote(page, source.passage)) throw new UserError("Le passage ne se retrouve pas à cette page : la réponse n'est pas archivée.");
  }
  if (!source && !answer.text?.trim()) throw new UserError("Donnez la réponse, ou acceptez un passage cité.");
  await db.update(schema.questions).set({ status: "archivee", archivedAt: new Date(), answer: answer.text?.trim().slice(0, 1000) ?? "", answerSource: source, candidates: [] }).where(eq(schema.questions.id, id));
  await audit("question.archivee", { question: q.text.slice(0, 140), source: source ? `p. ${source.page}` : "réponse de l'équipe" }, { dealId, userId: user.id });
}

export async function reopenQuestion(dealId: string, id: string) {
  const db = await getDb();
  await db.update(schema.questions).set({ status: "ouverte", archivedAt: null, answer: "", answerSource: null }).where(and(eq(schema.questions.id, id), eq(schema.questions.dealId, dealId)));
}

/* ------------------------- Pièce reçue, réponse possible ------------------------- */

/** Termes porteurs, sans mots vides ni pluriels : le même découpage que la recherche. */
const words = (s: string) => tokenize(s).filter((w) => w.length > 2);

/** Phrase d'une page qui partage le plus de termes avec la question. */
function bestSentence(question: string, page: string): { passage: string; score: number } {
  const q = new Set(words(question));
  let best = { passage: "", score: 0 };
  for (const s of page.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 25 && x.length < 400 && /^[A-ZÀ-Ý0-9«"]/.test(x))) {
    const w = new Set(words(s));
    const hit = [...q].filter((x) => w.has(x)).length;
    const score = q.size ? hit / Math.min(q.size, 6) : 0;
    if (score > best.score) best = { passage: s, score };
  }
  return best;
}

/**
 * Relit une pièce contre les questions ouvertes ou envoyées du dossier. Rend les passages candidats
 * (au plus un par question), sans rien archiver.
 */
export async function scanDocument(dealId: string, docId: string): Promise<{ questionId: string; question: string; docId: string; page: number; passage: string }[]> {
  const db = await getDb();
  const open = (await listQuestions(dealId)).filter((q) => q.status !== "archivee");
  if (open.length === 0) return [];
  const chunks = await db.select().from(schema.chunks).where(eq(schema.chunks.documentId, docId)).orderBy(asc(schema.chunks.ord));
  const pages = new Map<number, string>();
  for (const c of chunks) pages.set(c.page, `${pages.get(c.page) ?? ""}\n${c.text}`);
  const found: { questionId: string; question: string; docId: string; page: number; passage: string }[] = [];
  for (const q of open) {
    let best = { passage: "", score: 0, page: 0 };
    for (const [page, text] of pages) { const b = bestSentence(q.text, text); if (b.score > best.score) best = { ...b, page }; }
    if (best.score < 0.5 || q.candidates.some((c) => c.docId === docId && c.page === best.page)) continue;
    const cand = { docId, page: best.page, passage: best.passage };
    await db.update(schema.questions).set({ candidates: [...q.candidates, cand].slice(-3) }).where(eq(schema.questions.id, q.id));
    found.push({ questionId: q.id, question: q.text, ...cand });
  }
  return found;
}
