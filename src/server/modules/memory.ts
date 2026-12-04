/**
 * Mémoire du fonds : la société et les personnes survivent aux dossiers. Une société refusée garde
 * ses décisions, son motif, la condition pour la revoir et sa date de relance ; une personne garde
 * ses sociétés et qui, dans l'équipe, la connaît.
 *
 * Cloisonnement : on ne lit que les sociétés dont la personne est membre (listDeals). Une fiche
 * personne n'est ouverte que si l'une de ses sociétés l'est.
 */
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { STAGES } from "@/lib/schemas";
import { dateFr } from "@/lib/format";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { listDeals, type DealRow } from "./deals";
import { newId, sha256, UserError } from "../util";
import { audit } from "../ai/client";
import type { MemoryRow } from "@/lib/memory-filter";

export const VERDICT_LABEL: Record<string, string> = { investir: "Investi", refuser: "Refusé", suivre: "À suivre" };

export type MemoryCompany = MemoryRow & { logoUrl: string };

const iso = (d: Date) => d.toISOString();
/** Ce qui compte comme un contact avec la société : une pièce reçue, un échange, une décision. Pas le travail de la machine. */
const NOISE = new Set(["ia.appel", "deal.logo"]);
const CONTACT = ["deal.cree", "deal.stade", "deal.rejet", "deal.reouverture", "document.depot", "email.mis_dans_la_boucle", "memoire.note", "question.archivee"];
const latest = (...ds: (Date | undefined)[]) => ds.filter((d): d is Date => Boolean(d)).sort((a, b) => b.getTime() - a.getTime())[0];

/** Toutes les sociétés connues du fonds, dossier ouvert ou non. */
export async function memoryCompanies(user: SessionUser): Promise<MemoryCompany[]> {
  const deals = await listDeals(user);
  if (deals.length === 0) return [];
  const ids = deals.map((d) => d.id);
  const db = await getDb();
  const [mem, decs, logs] = await Promise.all([
    db.select().from(schema.companyMemory).where(inArray(schema.companyMemory.dealId, ids)),
    db.select().from(schema.decisions).where(inArray(schema.decisions.dealId, ids)).orderBy(desc(schema.decisions.at)),
    db.select({ dealId: schema.auditLog.dealId, at: schema.auditLog.at }).from(schema.auditLog).where(and(inArray(schema.auditLog.dealId, ids), inArray(schema.auditLog.action, CONTACT))).orderBy(desc(schema.auditLog.at)),
  ]);
  return deals.map((d) => {
    const m = mem.find((x) => x.dealId === d.id);
    const dec = decs.find((x) => x.dealId === d.id);
    const last = latest(logs.find((l) => l.dealId === d.id)?.at, d.createdAt)!;
    return {
      id: d.id, slug: d.slug, name: d.name, logoUrl: d.logoUrl, theme: d.theme, roundName: d.roundName, stage: d.stage,
      city: d.city, roundAmountMeur: d.roundAmountMeur, origin: d.origin, ownerName: d.ownerName, firstContact: iso(d.createdAt), lastContact: iso(last), decision: dec ? { verdict: dec.verdict, reason: dec.reason, at: iso(dec.at) } : null,
      tags: m?.tags ?? [], followUpAt: m?.followUpAt ?? null, revisitCondition: m?.revisitCondition ?? "",
    };
  }).sort((a, b) => b.lastContact.localeCompare(a.lastContact));
}

export type MemoryPerson = { id: string; name: string; role: string; email: string; linkedin: string; tags: string[]; companies: { slug: string; name: string; role: string; founder: boolean }[]; knownBy: { userId: string; name: string; how: string }[] };

async function peopleRows(dealIds: string[]) {
  const db = await getDb();
  if (dealIds.length === 0) return [];
  const links = await db.select().from(schema.companyPeople).where(inArray(schema.companyPeople.dealId, dealIds));
  const pids = [...new Set(links.map((l) => l.personId))];
  if (pids.length === 0) return [];
  const [people, known, users, deals] = await Promise.all([
    db.select().from(schema.people).where(inArray(schema.people.id, pids)),
    db.select().from(schema.personLinks).where(inArray(schema.personLinks.personId, pids)),
    db.select().from(schema.users),
    db.select({ id: schema.deals.id, slug: schema.deals.slug, name: schema.deals.name }).from(schema.deals).where(inArray(schema.deals.id, dealIds)),
  ]);
  return people.map((p): MemoryPerson => ({
    id: p.id, name: p.name, role: p.role, email: p.email, linkedin: p.linkedin, tags: p.tags,
    companies: links.filter((l) => l.personId === p.id).map((l) => { const d = deals.find((x) => x.id === l.dealId)!; return { slug: d.slug, name: d.name, role: l.role, founder: l.founder }; }),
    knownBy: known.filter((k) => k.personId === p.id).map((k) => ({ userId: k.userId, name: users.find((u) => u.id === k.userId)?.name ?? "—", how: k.how })),
  })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/** Les personnes rattachées aux sociétés ouvertes à la personne. */
export async function memoryPeople(user: SessionUser): Promise<MemoryPerson[]> {
  return peopleRows((await listDeals(user)).map((d) => d.id));
}

export type ActivityRow = { id: string; at: string; action: string; detail: Record<string, unknown>; userName: string | null; company?: string };

/** Ce que la mémoire garde d'une société : décisions, condition, relance, personnes, notes, tâches, pièces, journal. */
export async function companyRecord(deal: DealRow) {
  const db = await getDb();
  const [[mem], decs, people, notes, tasks, docs, logs, users] = await Promise.all([
    db.select().from(schema.companyMemory).where(eq(schema.companyMemory.dealId, deal.id)),
    db.select().from(schema.decisions).where(eq(schema.decisions.dealId, deal.id)).orderBy(desc(schema.decisions.at)),
    peopleRows([deal.id]),
    db.select().from(schema.notes).where(eq(schema.notes.dealId, deal.id)).orderBy(desc(schema.notes.createdAt)),
    db.select().from(schema.tasks).where(eq(schema.tasks.dealId, deal.id)).orderBy(asc(schema.tasks.dueDate)),
    db.select().from(schema.documents).where(eq(schema.documents.dealId, deal.id)).orderBy(desc(schema.documents.createdAt)),
    db.select().from(schema.auditLog).where(eq(schema.auditLog.dealId, deal.id)).orderBy(desc(schema.auditLog.at)),
    db.select().from(schema.users),
  ]);
  const emails = await db.select().from(schema.inboundEmails).where(or(eq(schema.inboundEmails.dealId, deal.id), eq(schema.inboundEmails.suggestedDealId, deal.id)));
  const name = (id: string | null) => users.find((u) => u.id === id)?.name ?? null;
  return {
    tags: mem?.tags ?? [],
    revisit: mem?.revisitCondition ? { text: mem.revisitCondition, by: name(mem.revisitBy), at: iso(mem.updatedAt) } : null,
    followUp: mem?.followUpAt ? { date: mem.followUpAt, note: mem.followUpNote } : null,
    decisions: decs.map((d) => ({ id: d.id, verdict: d.verdict, vehicleKey: d.vehicleKey, reason: d.reason, by: name(d.userId), at: iso(d.at) })),
    people,
    notes: notes.map((n) => ({ id: n.id, text: n.text, by: name(n.userId) ?? "—", at: iso(n.createdAt) })),
    tasks: tasks.map((t) => ({ id: t.id, title: t.title, done: t.done, due: t.dueDate, who: name(t.assigneeId) })),
    files: docs.map((d) => ({ id: d.id, title: d.title, filename: d.filename, category: d.category, provenance: d.provenance, at: iso(d.createdAt) })),
    activity: logs.filter((l) => !NOISE.has(l.action)).slice(0, 60).map((l): ActivityRow => ({ id: l.id, at: iso(l.at), action: l.action, detail: l.detail, userName: name(l.userId) })),
    history: history(deal, logs, decs, emails, name),
    meetings: docs.filter((d) => /^Reunion_/i.test(d.filename)).map((d) => ({ id: d.id, title: d.title.replace(/^Reunion[_ ]\d{4}-\d{2}-\d{2}[_ ]?/i, "").replace(/_/g, " ") || d.title, date: d.filename.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? iso(d.createdAt).slice(0, 10) })),
  };
}

export type HistoryKind = "echange" | "decision" | "avancee" | "piece" | "note";
export type HistoryItem = { id: string; at: string; kind: HistoryKind; title: string; detail: string; by: string | null };

/**
 * L'histoire d'une société avec le fonds, en phrases : les échanges (emails, questions, messages
 * approuvés), les décisions et leurs motifs, les avancées d'étape, les pièces, les notes.
 */
function history(deal: DealRow, logs: (typeof schema.auditLog.$inferSelect)[], decs: (typeof schema.decisions.$inferSelect)[], emails: (typeof schema.inboundEmails.$inferSelect)[], name: (id: string | null) => string | null): HistoryItem[] {
  const stage = (k: unknown) => STAGES.find((x) => x.key === k)?.label ?? String(k ?? "");
  const out: HistoryItem[] = [];
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  for (const l of logs) {
    const d = l.detail as Record<string, unknown>;
    const by = name(l.userId);
    const push = (kind: HistoryKind, title: string, detail = "") => out.push({ id: l.id, at: iso(l.at), kind, title, detail, by });
    switch (l.action) {
      case "deal.cree": push("avancee", "Premier contact : dossier ouvert", str(d.source)); break;
      case "deal.stade": push("avancee", `${stage(d.de)} → ${stage(d.vers)}`); break;
      case "deal.reouverture": push("avancee", "Dossier rouvert", `${stage(d.de)} → ${stage(d.vers)}`); break;
      case "memoire.relance": push("decision", "Relance planifiée", [d.date ? `le ${dateFr(str(d.date))}` : "", str(d.condition)].filter(Boolean).join(" · ")); break;
      case "email.mis_dans_la_boucle": push("echange", `Email de ${str(d.expediteur)}`, str(d.objet)); break;
      case "question.envoyee": push("echange", `${Number(d.questions) || 1} question${Number(d.questions) > 1 ? "s" : ""} envoyée${Number(d.questions) > 1 ? "s" : ""} au fondateur`); break;
      case "question.archivee": push("echange", "Réponse obtenue", str(d.question)); break;
      case "document.depot": push("piece", "Pièces reçues", Array.isArray(d.fichiers) ? (d.fichiers as string[]).join(", ") : ""); break;
      case "memoire.note": push("note", "Note", str(d.note)); break;
      case "avis.donne": push("note", "Avis de l'équipe", str(d.avis)); break;
    }
  }
  for (const d of decs) out.push({ id: d.id, at: iso(d.at), kind: "decision", title: VERDICT_LABEL[d.verdict] ?? d.verdict, detail: d.reason, by: name(d.userId) });
  const logged = new Set(logs.filter((l) => l.action === "email.mis_dans_la_boucle").map((l) => str((l.detail as Record<string, unknown>).objet)));
  for (const e of emails.filter((x) => !logged.has(x.subject))) out.push({ id: e.id, at: iso(e.receivedAt), kind: "echange", title: `Email reçu de ${e.fromName || e.fromEmail}`, detail: e.subject, by: null });
  if (deal.stage === "passed" && !decs.length && deal.rejectReason) out.push({ id: `rej-${deal.id}`, at: iso(deal.updatedAt ?? deal.createdAt), kind: "decision", title: "Refusé", detail: deal.rejectReason, by: null });
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
export type CompanyRecord = Awaited<ReturnType<typeof companyRecord>>;

/** Fiche personne, si l'une de ses sociétés est ouverte à la personne connectée. */
export async function personRecord(user: SessionUser, personId: string) {
  const deals = await listDeals(user);
  const all = await peopleRows(deals.map((d) => d.id));
  const person = all.find((p) => p.id === personId);
  if (!person) return null;
  const db = await getDb();
  const ids = deals.filter((d) => person.companies.some((c) => c.slug === d.slug)).map((d) => d.id);
  const [staff, users, logs, notes] = await Promise.all([
    db.select().from(schema.dealStaff).where(inArray(schema.dealStaff.dealId, ids)),
    db.select().from(schema.users),
    db.select().from(schema.auditLog).where(inArray(schema.auditLog.dealId, ids)).orderBy(desc(schema.auditLog.at)),
    db.select().from(schema.notes).where(eq(schema.notes.personId, personId)).orderBy(desc(schema.notes.createdAt)),
  ]);
  const workedOn = [...new Set(staff.map((s) => s.userId))].map((id) => ({ id, name: users.find((u) => u.id === id)?.name ?? "—", title: users.find((u) => u.id === id)?.title ?? "" }));
  const company = (dealId: string | null) => deals.find((d) => d.id === dealId)?.name;
  return {
    person,
    workedOn,
    notes: notes.map((n) => ({ id: n.id, text: n.text, by: users.find((u) => u.id === n.userId)?.name ?? "—", at: iso(n.createdAt) })),
    activity: logs.filter((l) => !NOISE.has(l.action)).slice(0, 40).map((l): ActivityRow => ({ id: l.id, at: iso(l.at), action: l.action, detail: l.detail, userName: users.find((u) => u.id === l.userId)?.name ?? null, company: company(l.dealId) })),
  };
}

/**
 * « Déjà vu par le fonds » : une personne du dossier qui figure dans une autre société connue,
 * ou une société du même nom déjà passée. Tiré de la mémoire, jamais deviné.
 */
export async function alreadySeen(user: SessionUser, deal: DealRow) {
  const deals = await listDeals(user);
  const others = deals.filter((d) => d.id !== deal.id);
  if (others.length === 0) return [];
  const db = await getDb();
  const mine = await db.select().from(schema.companyPeople).where(eq(schema.companyPeople.dealId, deal.id));
  if (mine.length === 0) return [];
  const [links, people, decs] = await Promise.all([
    db.select().from(schema.companyPeople).where(and(inArray(schema.companyPeople.personId, mine.map((m) => m.personId)), inArray(schema.companyPeople.dealId, others.map((d) => d.id)))),
    db.select().from(schema.people).where(inArray(schema.people.id, mine.map((m) => m.personId))),
    db.select().from(schema.decisions).where(inArray(schema.decisions.dealId, others.map((d) => d.id))).orderBy(desc(schema.decisions.at)),
  ]);
  return links.map((l) => {
    const d = others.find((x) => x.id === l.dealId)!;
    const dec = decs.find((x) => x.dealId === d.id);
    return { personId: l.personId, person: people.find((p) => p.id === l.personId)?.name ?? "—", role: l.role, company: { slug: d.slug, name: d.name, stage: d.stage }, decision: dec ? { verdict: dec.verdict, reason: dec.reason, at: iso(dec.at) } : null };
  });
}

/* ----------------------------- Écritures ----------------------------- */

async function upsertMemory(dealId: string, patch: Partial<typeof schema.companyMemory.$inferInsert>) {
  const db = await getDb();
  await db.insert(schema.companyMemory).values({ dealId, ...patch, updatedAt: new Date() }).onConflictDoUpdate({ target: schema.companyMemory.dealId, set: { ...patch, updatedAt: new Date() } });
}

export async function recordDecision(deal: DealRow, user: SessionUser | null, verdict: "investir" | "refuser" | "suivre", reason: string, at = new Date()) {
  const db = await getDb();
  await db.insert(schema.decisions).values({ id: newId("dec"), dealId: deal.id, verdict, vehicleKey: deal.vehicleKey ?? "", reason: reason.trim().slice(0, 200), userId: user?.id ?? null, at });
}

/** Condition pour revoir la société et date de relance, posées ensemble ou séparément. */
export async function setRevisit(deal: DealRow, user: SessionUser, input: { condition?: string; followUpAt?: string | null; note?: string }) {
  const patch: Partial<typeof schema.companyMemory.$inferInsert> = {};
  if (input.condition !== undefined) { patch.revisitCondition = input.condition.trim().slice(0, 200); patch.revisitBy = user.id; }
  if (input.followUpAt !== undefined) {
    if (input.followUpAt && !/^\d{4}-\d{2}-\d{2}$/.test(input.followUpAt)) throw new UserError("La date de relance s'écrit au format AAAA-MM-JJ.");
    patch.followUpAt = input.followUpAt || null;
  }
  if (input.note !== undefined) patch.followUpNote = input.note.trim().slice(0, 200);
  await upsertMemory(deal.id, patch);
  if (input.followUpAt) await audit("memoire.relance", { date: input.followUpAt, condition: input.condition ?? "" }, { dealId: deal.id, userId: user.id });
}

export async function setTags(deal: DealRow, tags: string[]) {
  const clean = [...new Set(tags.map((t) => t.trim().replace(/\s+/g, " ").slice(0, 30)).filter((t) => t.length > 1))].slice(0, 12);
  await upsertMemory(deal.id, { tags: clean });
}

const cleanFolder = (f?: string) => (f ?? "").trim().replace(/\s+/g, " ").slice(0, 40);

export async function addNote(user: SessionUser, target: { dealId?: string; personId?: string }, text: string, folder?: string) {
  const t = text.trim();
  if (!t) throw new UserError("La note est vide.");
  const db = await getDb();
  const id = newId("note");
  await db.insert(schema.notes).values({ id, dealId: target.dealId ?? null, personId: target.personId ?? null, userId: user.id, text: t.slice(0, 4000), folder: cleanFolder(folder) });
  await audit("memoire.note", { note: t.slice(0, 120) }, { dealId: target.dealId ?? null, userId: user.id });
  return id;
}

export type DealNote = { id: string; text: string; folder: string; by: string; mine: boolean; at: string; edited: boolean };

/** Les notes d'un dossier, les plus récentes d'abord, avec leur dossier de rangement. */
export async function dealNotes(user: SessionUser, dealId: string): Promise<DealNote[]> {
  const db = await getDb();
  const [rows, users] = await Promise.all([db.select().from(schema.notes).where(eq(schema.notes.dealId, dealId)).orderBy(desc(schema.notes.createdAt)), db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users)]);
  return rows.map((n) => ({ id: n.id, text: n.text, folder: n.folder, by: users.find((u) => u.id === n.userId)?.name ?? "—", mine: n.userId === user.id, at: (n.updatedAt ?? n.createdAt).toISOString(), edited: Boolean(n.updatedAt) }));
}

/** Seule l'autrice ou l'auteur d'une note la modifie ou la supprime. */
async function ownNote(user: SessionUser, dealId: string, noteId: string) {
  const db = await getDb();
  const [n] = await db.select().from(schema.notes).where(and(eq(schema.notes.id, noteId), eq(schema.notes.dealId, dealId)));
  if (!n) throw new UserError("Cette note n'existe plus.", 404);
  if (n.userId !== user.id) throw new UserError("Seule la personne qui a écrit la note peut la modifier.", 403);
  return n;
}
export async function updateNote(user: SessionUser, dealId: string, noteId: string, input: { text: string; folder?: string }) {
  await ownNote(user, dealId, noteId);
  const t = input.text.trim();
  if (!t) throw new UserError("La note est vide.");
  const db = await getDb();
  await db.update(schema.notes).set({ text: t.slice(0, 4000), folder: cleanFolder(input.folder), updatedAt: new Date() }).where(eq(schema.notes.id, noteId));
}
export async function deleteNote(user: SessionUser, dealId: string, noteId: string) {
  await ownNote(user, dealId, noteId);
  const db = await getDb();
  await db.delete(schema.notes).where(eq(schema.notes.id, noteId));
  await audit("memoire.note.suppression", {}, { dealId, userId: user.id });
}

/** Rattache une personne à une société ; la crée si elle n'existe pas encore sous ce nom. */
export async function addPerson(deal: DealRow, input: { name: string; role?: string; founder?: boolean; email?: string }) {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2) throw new UserError("Indiquez le nom de la personne.");
  const db = await getDb();
  let [p] = await db.select().from(schema.people).where(eq(schema.people.name, name));
  if (!p) [p] = await db.insert(schema.people).values({ id: newId("per"), name, role: input.role?.trim() ?? "", email: input.email?.trim() ?? "" }).returning();
  await db.insert(schema.companyPeople).values({ dealId: deal.id, personId: p.id, role: input.role?.trim() ?? "", founder: Boolean(input.founder) }).onConflictDoNothing();
  return p;
}

export async function setKnownBy(user: SessionUser, personId: string, how: string, on = true) {
  const db = await getDb();
  if (!on) return db.delete(schema.personLinks).where(and(eq(schema.personLinks.personId, personId), eq(schema.personLinks.userId, user.id)));
  await db.insert(schema.personLinks).values({ personId, userId: user.id, how: how.trim().slice(0, 120) }).onConflictDoUpdate({ target: [schema.personLinks.personId, schema.personLinks.userId], set: { how: how.trim().slice(0, 120) } });
}

/* ---------------------------- Constellation --------------------------- */

export type Constellation = {
  sectors: { key: string; count: number }[];
  companies: { id: string; slug: string; name: string; theme: string; verdict: string | null; stage: string }[];
  people: { id: string; name: string; companies: string[]; knownBy: string[] }[];
  team: { id: string; name: string }[];
};

/** Le graphe des relations : sociétés par secteur, personnes qui les relient, qui dans l'équipe les connaît. */
export async function constellation(user: SessionUser): Promise<Constellation> {
  const companies = await memoryCompanies(user);
  const people = await peopleRows(companies.map((c) => c.id));
  const db = await getDb();
  const users = await db.select().from(schema.users);
  const bySlug = new Map(companies.map((c) => [c.slug, c.id]));
  const sectors = [...companies.reduce((m, c) => m.set(c.theme || "autre", (m.get(c.theme || "autre") ?? 0) + 1), new Map<string, number>())].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  const teamIds = new Set(people.flatMap((p) => p.knownBy.map((k) => k.userId)));
  return {
    sectors,
    companies: companies.map((c) => ({ id: c.id, slug: c.slug, name: c.name, theme: c.theme || "autre", verdict: c.decision?.verdict ?? null, stage: c.stage })),
    people: people.map((p) => ({ id: p.id, name: p.name, companies: p.companies.map((c) => bySlug.get(c.slug)!).filter(Boolean), knownBy: p.knownBy.map((k) => k.userId) })),
    team: users.filter((u) => teamIds.has(u.id)).map((u) => ({ id: u.id, name: u.name })),
  };
}

/* ------------------------------ Export ------------------------------ */

/**
 * La liste des sociétés telle que filtrée à l'écran, prête à sortir. L'objet validé est l'empreinte
 * de son contenu : si une société change après la validation, l'export doit être revalidé (règle 2).
 */
export async function memoryExport(user: SessionUser, params: string) {
  const { decodeFilters, filterMemory, memoryTable } = await import("@/lib/memory-filter");
  const { themeLabel } = await import("@/lib/format");
  const { STAGES } = await import("@/lib/schemas");
  const rows = filterMemory(await memoryCompanies(user), decodeFilters(params));
  const table = memoryTable(rows, { theme: themeLabel, stage: (k) => STAGES.find((x) => x.key === k)?.label ?? k, verdict: (k) => VERDICT_LABEL[k] ?? k });
  const subject = `societes:${sha256(JSON.stringify(table))}`;
  return { ...table, count: rows.length, subject };
}
