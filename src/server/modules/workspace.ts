/**
 * Travail d'équipe sur un deal : édition et validation du mémo, approbations avant export, commentaires, tâches, « creuser ce point ».
 */
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { demoPace, isLive } from "../env";
import { newId, sleep, UserError } from "../util";
import { demoCompany } from "../demo/cache";
import { audit, recordCall, runStructured } from "../ai/client";
import { loadPrompt } from "../ai/prompts";
import { search } from "../search/hybrid";
import { buildContext, getAnalysis, makeResolver } from "./analysis";
import { getThesis, thesisText } from "./thesis";
import { DeepDiveOut, MEMO_SECTIONS, MemoOut, type DeepDive, type MemoBlock, type MemoSectionKey } from "@/lib/schemas";

/* ------------------------------ Mémo ------------------------------ */

export async function saveMemoSection(dealId: string, user: { id: string; name: string }, key: MemoSectionKey, text: string) {
  const db = await getDb();
  const a = await getAnalysis(dealId);
  if (!a?.memo) throw new UserError("Aucun mémo pour ce dossier.", 404);
  const original = a.memo.sections.find((s) => s.key === key)?.blocks ?? [];
  const current = a.memo.overrides[key]?.blocks ?? original;
  // Un bloc inchangé garde ses sources ; un bloc réécrit à la main n'en a plus et sera signalé s'il contient un chiffre.
  const blocks: MemoBlock[] = text.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const bullet = /^[-•]\s+/.test(l);
    const t = l.replace(/^[-•]\s+/, "");
    const same = [...current, ...original].find((b) => b.text === t);
    return { text: t, bullet, sources: same?.sources ?? [] };
  });
  if (key === "risks" && blocks.length === 0) throw new UserError("La section risques ne peut pas être vide.");
  const overrides = { ...a.memo.overrides, [key]: { blocks, by: user.name, at: new Date().toISOString() } };
  await db.update(schema.memos).set({ overrides }).where(eq(schema.memos.versionId, a.version.id));
  await revoke(dealId, "memo", a.version.id);
  await audit("memo.edition", { section: key }, { dealId, userId: user.id });
}

export async function regenerateMemoSection(dealId: string, user: { id: string; name: string }, key: MemoSectionKey): Promise<{ mode: string }> {
  const db = await getDb();
  const a = await getAnalysis(dealId);
  if (!a?.memo) throw new UserError("Aucun mémo pour ce dossier.", 404);
  const overrides = { ...a.memo.overrides };
  const label = MEMO_SECTIONS.find((s) => s.key === key)?.label ?? key;
  if (isLive()) {
    const { blocks, ids } = await buildContext(dealId);
    const r = await makeResolver(dealId);
    const thesis = await getThesis();
    const rest = a.memo.sections.filter((s) => s.key !== key).map((s) => `## ${s.key}\n${s.blocks.map((b) => b.text).join("\n")}`).join("\n\n");
    const out = await runStructured({ prompt: "memo", schema: MemoOut, context: blocks, instruction: `${thesisText(thesis)}\n\nReste du mémo (à ne pas réécrire) :\n${rest}\n\nRédige uniquement la section « ${key} » (${label}).`, maxTokens: 6000, dealId, userId: user.id });
    const sec = out.sections.find((s) => s.key === key) ?? out.sections[0];
    if (!sec?.blocks.length) throw new UserError("Le modèle n'a rien rendu pour cette section. Relancez.", 502);
    overrides[key] = { blocks: sec.blocks.map((b) => ({ text: b.text, bullet: b.bullet, sources: r.fromRefs(b.sources, ids) })), by: `${user.name} (régénérée)`, at: new Date().toISOString() };
    await db.update(schema.memos).set({ overrides }).where(eq(schema.memos.versionId, a.version.id));
  } else {
    // Sans modèle : on restaure la section telle que produite par l'analyse.
    await sleep(demoPace() * 1.5);
    delete overrides[key];
    await db.update(schema.memos).set({ overrides }).where(eq(schema.memos.versionId, a.version.id));
    await recordCall({ task: "memo", promptVersion: loadPrompt("memo").version, model: "cache-demo", mode: "demo", latencyMs: demoPace(), dealId, userId: user.id });
  }
  await revoke(dealId, "memo", a.version.id);
  await audit("memo.regeneration", { section: key, mode: isLive() ? "live" : "demo" }, { dealId, userId: user.id });
  return { mode: isLive() ? "live" : "demo" };
}

/* --------------------------- Approbations ------------------------- */

export async function approve(dealId: string | null, userId: string, kind: string, subject: string) {
  const db = await getDb();
  await db.insert(schema.approvals).values({ id: newId("apr"), dealId, kind, subject, userId });
  await audit("validation.export", { objet: kind, reference: subject }, { dealId, userId });
}
/** Un contenu modifié perd sa validation : il devra être relu avant de pouvoir sortir (règle 2). */
export async function revoke(dealId: string, kind: string, subject?: string) {
  const db = await getDb();
  await db.delete(schema.approvals).where(subject === undefined ? and(eq(schema.approvals.dealId, dealId), eq(schema.approvals.kind, kind)) : and(eq(schema.approvals.dealId, dealId), eq(schema.approvals.kind, kind), eq(schema.approvals.subject, subject)));
}
export async function approval(dealId: string | null, kind: string, subject: string): Promise<{ userName: string; at: string } | null> {
  const db = await getDb();
  const rows = await db.select().from(schema.approvals).where(and(eq(schema.approvals.kind, kind), eq(schema.approvals.subject, subject))).orderBy(desc(schema.approvals.createdAt));
  const row = rows.find((r) => r.dealId === dealId);
  if (!row) return null;
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, row.userId));
  return { userName: u?.name ?? "—", at: row.createdAt.toISOString() };
}
/** Humain dans la boucle : un export sans approbation est refusé. */
export async function requireApproval(dealId: string | null, kind: string, subject: string) {
  const a = await approval(dealId, kind, subject);
  if (!a) throw new UserError("Cet export n'a pas encore été validé. Une personne de l'équipe doit le valider dans Worms avant qu'il puisse sortir.", 403);
  return a;
}

/* ------------------------ Commentaires, tâches -------------------- */

export async function collab(dealId: string) {
  const db = await getDb();
  const users = await db.select().from(schema.users);
  const name = (id: string | null) => users.find((u) => u.id === id)?.name ?? "—";
  const role = (id: string | null) => users.find((u) => u.id === id)?.title ?? "";
  const comments = (await db.select().from(schema.comments).where(eq(schema.comments.dealId, dealId)).orderBy(asc(schema.comments.createdAt))).map((c) => ({ id: c.id, target: c.target, text: c.text, userName: name(c.userId), userTitle: role(c.userId), at: c.createdAt.toISOString() }));
  const tasks = (await db.select().from(schema.tasks).where(eq(schema.tasks.dealId, dealId)).orderBy(asc(schema.tasks.dueDate))).map((t) => ({ id: t.id, target: t.target, title: t.title, assigneeId: t.assigneeId, assigneeName: name(t.assigneeId), dueDate: t.dueDate, done: t.done }));
  const team = users.filter((u) => u.role !== "invite").map((u) => ({ id: u.id, name: u.name, title: u.title }));
  return { comments, tasks, team };
}
export type Collab = Awaited<ReturnType<typeof collab>>;

export async function addTask(dealId: string, userId: string, input: { title: string; assigneeId?: string | null; dueDate?: string | null; target?: string | null }) {
  if (!input.title.trim()) throw new UserError("Donnez un intitulé à la tâche.");
  const db = await getDb();
  await db.insert(schema.tasks).values({ id: newId("tsk"), dealId, title: input.title.trim().slice(0, 300), assigneeId: input.assigneeId || userId, dueDate: input.dueDate || null, target: input.target || null, createdBy: userId });
}
export async function toggleTask(dealId: string, taskId: string) {
  const db = await getDb();
  const [t] = await db.select().from(schema.tasks).where(and(eq(schema.tasks.id, taskId), eq(schema.tasks.dealId, dealId)));
  if (t) await db.update(schema.tasks).set({ done: !t.done }).where(eq(schema.tasks.id, taskId));
}

/* ------------------------ Creuser ce point ------------------------ */

export type DeepDiveRow = DeepDive & { id: string; target: string; targetLabel: string; mode: string; at: string };

export async function deepDives(dealId: string): Promise<DeepDiveRow[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.deepDives).where(eq(schema.deepDives.dealId, dealId)).orderBy(desc(schema.deepDives.createdAt));
  return rows.map((d) => ({ id: d.id, target: d.target, targetLabel: d.targetLabel, conclusion: d.conclusion, blocks: d.blocks as MemoBlock[], next_steps: d.nextSteps, mode: d.mode, at: d.createdAt.toISOString() }));
}

export async function deepDive(dealId: string, userId: string, target: string): Promise<DeepDiveRow> {
  const db = await getDb();
  const a = await getAnalysis(dealId);
  if (!a?.screening) throw new UserError("Lancez d'abord une analyse du dossier.");
  const [kind, id] = target.split(":");
  const flag = kind === "flag" ? a.screening.red_flags.find((f) => f.id === id) : null;
  const section = kind === "memo" ? MEMO_SECTIONS.find((s) => s.key === id) : null;
  const label = flag?.title ?? section?.label;
  if (!label) throw new UserError("Ce point n'existe plus dans la version courante.", 404);
  const subject = flag ? `${flag.title}. ${flag.detail}` : `${label}. ${(a.memo?.sections.find((s) => s.key === id)?.blocks ?? []).map((b) => b.text).join(" ")}`;
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  const r = await makeResolver(dealId);
  const t0 = Date.now();
  let out: DeepDive;
  let mode: string;
  const cached = demoCompany(deal?.demoSlug)?.deepDives.find((d) => d.target === target);
  if (cached && cached.blocks.every((b) => b.sources.every((s) => r.docs.some((d) => d.key === s.docKey)))) {
    await sleep(demoPace() * 2);
    out = { conclusion: cached.conclusion, blocks: cached.blocks.map((b) => ({ ...b, sources: r.fromCached(b.sources) })), next_steps: cached.next_steps };
    mode = "demo";
    await recordCall({ task: "deepdive", promptVersion: loadPrompt("deepdive").version, model: "cache-demo", mode: "demo", latencyMs: Date.now() - t0, dealId, userId });
  } else if (isLive()) {
    const found = await search(dealId, subject, { k: 12 });
    const ids = new Map<string, (typeof r.docs)[number]>();
    const idOf = new Map<string, string>();
    for (const p of found) if (!idOf.has(p.documentId)) { const k = `D${idOf.size + 1}`; idOf.set(p.documentId, k); ids.set(k, r.docs.find((d) => d.id === p.documentId)!); }
    const res = await runStructured({ prompt: "deepdive", schema: DeepDiveOut, context: [{ type: "text", text: found.map((p) => `<passage doc="${idOf.get(p.documentId)}" nom="${p.docName}" page="${p.page}">\n${p.text}\n</passage>`).join("\n") }], instruction: `Point à creuser : ${subject}`, maxTokens: 6000, dealId, userId });
    out = { conclusion: res.conclusion, blocks: res.blocks.map((b) => ({ text: b.text, bullet: b.bullet, sources: r.fromRefs(b.sources, ids) })), next_steps: res.next_steps };
    mode = "live";
  } else {
    // Sans modèle : dossier de pièces. Les passages qui se rapportent au point, classés, sans interprétation.
    await sleep(demoPace());
    const found = (await search(dealId, subject, { k: 6 })).filter((p) => p.coverage > 0.15);
    out = {
      conclusion: "Aucun modèle n'est connecté : voici les passages de la data room qui se rapportent à ce point, classés par pertinence. La synthèse rédigée sera produite une fois le connecteur branché.",
      blocks: found.map((p) => ({ text: p.text.split("\n").slice(0, 4).join(" · ").slice(0, 420), bullet: true, sources: [{ documentId: p.documentId, docName: p.docName, page: p.page, quote: p.text.split("\n")[0].slice(0, 200), kind: "text" as const, verified: true }] })),
      next_steps: ["Relire les passages cités dans leur document d'origine.", "Poser la question dans l'onglet Q&A pour d'autres recoupements."],
    };
    mode = "extractif";
    await recordCall({ task: "deepdive", promptVersion: loadPrompt("deepdive").version, model: "extractif-local", mode: "demo", latencyMs: Date.now() - t0, dealId, userId });
  }
  const row = { id: newId("dd"), dealId, target, targetLabel: label, conclusion: out.conclusion, blocks: out.blocks, nextSteps: out.next_steps, mode, userId };
  await db.insert(schema.deepDives).values(row);
  return { id: row.id, target, targetLabel: label, ...out, mode, at: new Date().toISOString() };
}
