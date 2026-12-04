/**
 * Pipeline d'analyse d'un deal : fiche, red flags, questions, mémo, recoupement externe,
 * synthèse. Aucune note ni avis sur la décision : elle revient à l'équipe. Chaque exécution fige une VERSION.
 *
 * Deux alimentations, une seule forme de sortie :
 *  - connecteur modèle branché (clé API) : pré-prompts versionnés + gabarits de rendu (schémas Zod) ;
 *  - sinon, ou pour un jeu d'exemple reconnu : sorties précalculées du cache.
 * Dans les deux cas, chaque citation est re-contrôlée ici contre le texte indexé.
 */
import { mapSources } from "@/lib/brief";
import type Anthropic from "@anthropic-ai/sdk";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { demoPace, isLive } from "../env";
import { newId, sleep, UserError } from "../util";
import { containsQuote } from "../ingest/parse";
import { storage } from "../storage";
import { demoCompany, pickVariant } from "../demo/cache";
import { audit, recordCall, runStructured } from "../ai/client";
import { loadPrompt } from "../ai/prompts";
import { setStep } from "../jobs";
import { getThesis, thesisText } from "./thesis";
import type { CachedSource, CachedVariant } from "@/lib/demo-types";
import { BriefOut, hasFigure, ChangeNarrativeOut, FICHE_FIELDS, MemoOut, MEMO_SECTIONS, ScreeningOut, VerificationOut } from "@/lib/schemas";
import type { Brief, Claim, MemoBlock, MemoSection, Screening, Source, SourceRef } from "@/lib/schemas";

export const ANALYSIS_STEPS = [
  { key: "read", label: "Lecture des documents" },
  { key: "fiche", label: "Fiche et métriques" },
  { key: "flags", label: "Red flags et questions" },
  { key: "memo", label: "Mémo" },
  { key: "verify", label: "Recoupement avec les sources externes" },
  { key: "brief", label: "Synthèse de l'analyse initiale" },
];

type DocRow = typeof schema.documents.$inferSelect;

/* ------------------------------------------------------------------ */
/* Contrôle des sources                                                */
/* ------------------------------------------------------------------ */

export async function makeResolver(dealId: string) {
  const db = await getDb();
  const docs = await db.select().from(schema.documents).where(eq(schema.documents.dealId, dealId));
  const chunks = await db.select({ documentId: schema.chunks.documentId, page: schema.chunks.page, ord: schema.chunks.ord, text: schema.chunks.text }).from(schema.chunks).where(eq(schema.chunks.dealId, dealId));
  const pages = new Map<string, Map<number, string>>();
  for (const c of chunks.sort((a, b) => a.ord - b.ord)) {
    const m = pages.get(c.documentId) ?? new Map<number, string>();
    m.set(c.page, (m.get(c.page) ?? "") + "\n" + c.text);
    pages.set(c.documentId, m);
  }
  const byKey = new Map(docs.map((d) => [d.key, d]));

  const check = (doc: DocRow | undefined, page: number, quote: string, visual: boolean): Source | null => {
    if (!doc) return null;
    if (visual || !quote.trim()) return { documentId: doc.id, docName: doc.filename, page, quote: "", kind: "visual", verified: false };
    const m = pages.get(doc.id);
    if (m && containsQuote(m.get(page) ?? "", quote)) return { documentId: doc.id, docName: doc.filename, page, quote, kind: "text", verified: true };
    // Le modèle se trompe parfois de page : on cherche le passage dans tout le document avant de le déclarer non vérifié.
    for (const [p, text] of m ?? []) if (containsQuote(text, quote)) return { documentId: doc.id, docName: doc.filename, page: p, quote, kind: "text", verified: true };
    return { documentId: doc.id, docName: doc.filename, page, quote, kind: "text", verified: false };
  };
  return {
    docs,
    fromCached: (list: CachedSource[]): Source[] => list.map((s) => check(byKey.get(s.docKey), s.page, s.quote, s.kind === "visual")).filter((s): s is Source => s !== null),
    fromRefs: (list: SourceRef[], ids: Map<string, DocRow>): Source[] => list.map((s) => check(ids.get(s.doc.trim()), s.page, s.quote, s.visual)).filter((s): s is Source => s !== null),
  };
}

/* ------------------------------------------------------------------ */
/* Contexte documentaire envoyé au modèle                              */
/* ------------------------------------------------------------------ */

export async function buildContext(dealId: string): Promise<{ blocks: Anthropic.ContentBlockParam[]; ids: Map<string, DocRow> }> {
  const db = await getDb();
  // Une pièce en quarantaine reste hors de l'analyse tant qu'une personne ne l'a pas relâchée.
  const docs = (await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, dealId), eq(schema.documents.status, "indexed"), eq(schema.documents.quarantine, "")))).sort((a, b) => (a.category === "deck" ? -1 : 0) - (b.category === "deck" ? -1 : 0) || a.filename.localeCompare(b.filename));
  const chunks = await db.select().from(schema.chunks).where(eq(schema.chunks.dealId, dealId));
  const blocks: Anthropic.ContentBlockParam[] = [];
  const ids = new Map<string, DocRow>();
  let n = 0;
  for (const d of docs) {
    const id = `D${++n}`;
    ids.set(id, d);
    // Le deck est aussi transmis en PDF : le modèle lit ainsi les graphiques et les chiffres incrustés en image.
    if (d.category === "deck" && d.format === "pdf" && d.sizeBytes < 20 * 1024 * 1024) {
      const data = (await storage.get(d.storagePath)).toString("base64");
      blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data }, title: `${id} — ${d.filename}` });
    }
    const pages = new Map<number, string[]>();
    for (const c of chunks.filter((c) => c.documentId === d.id).sort((a, b) => a.ord - b.ord)) pages.set(c.page, [...(pages.get(c.page) ?? []), c.text]);
    const body = [...pages.entries()].sort((a, b) => a[0] - b[0]).map(([p, t]) => `<page n="${p}">\n${t.join("\n")}\n</page>`).join("\n");
    blocks.push({ type: "text", text: `<document id="${id}" nom="${d.filename}" categorie="${d.category}" format="${d.format}">\n${body}\n</document>` });
  }
  return { blocks, ids };
}


/* ------------------------------------------------------------------ */
/* Lecture de l'analyse courante                                       */
/* ------------------------------------------------------------------ */

export type VersionRow = typeof schema.versions.$inferSelect;
export type Diff = {
  fiche: { key: string; label: string; before: string; after: string }[];
  flagsAdded: string[];
  flagsRemoved: string[];
};
export type Change = { headline: string; reasons: { field: string; reason: string; sources: Source[] }[] };
export type Memo = { sections: MemoSection[]; overrides: Record<string, { blocks: MemoBlock[]; by: string; at: string }> };
export type Analysis = { version: VersionRow; screening: Screening | null; memo: Memo | null; claims: Claim[] };

export async function listVersions(dealId: string): Promise<VersionRow[]> {
  const db = await getDb();
  return db.select().from(schema.versions).where(eq(schema.versions.dealId, dealId)).orderBy(desc(schema.versions.number));
}

export async function getAnalysis(dealId: string, number?: number): Promise<Analysis | null> {
  const db = await getDb();
  const all = await listVersions(dealId);
  const version = number ? all.find((v) => v.number === number) : all[0];
  if (!version) return null;
  const [ex] = await db.select().from(schema.extractions).where(eq(schema.extractions.versionId, version.id));
  const [me] = await db.select().from(schema.memos).where(eq(schema.memos.versionId, version.id));
  const cl = await db.select().from(schema.claims).where(eq(schema.claims.versionId, version.id));
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  return {
    version,
    screening: ex ? { company_name: deal?.name ?? "", theme: deal?.theme ?? "", one_liner: ex.oneLiner, brief: (ex.brief as Brief | null) ?? null, fiche: ex.fiche as Screening["fiche"], red_flags: ex.redFlags as Screening["red_flags"], questions: ex.questions as Screening["questions"] } : null,
    memo: me ? { sections: me.sections as MemoSection[], overrides: (me.overrides as Memo["overrides"]) ?? {} } : null,
    claims: cl.map((c) => ({ id: c.claimId, claim: c.claim, category: c.category as Claim["category"], deck_source: (c.deckSource as Source | null) ?? null, status: c.status as Claim["status"], explanation: c.explanation, external: c.external as Claim["external"] })),
  };
}

function computeDiff(prev: Analysis | null, next: { screening: Screening }): Diff | null {
  if (!prev?.screening) return null;
  const p = prev.screening;
  const n = next.screening;
  const label = (k: string) => FICHE_FIELDS.find((f) => f.key === k)?.label ?? k;
  return {
    fiche: n.fiche.map((f) => ({ key: f.key, label: label(f.key), before: p.fiche.find((x) => x.key === f.key)?.value ?? "", after: f.value })).filter((f) => f.before !== f.after),
    flagsAdded: n.red_flags.filter((f) => !p.red_flags.some((x) => x.id === f.id)).map((f) => f.title),
    flagsRemoved: p.red_flags.filter((f) => !n.red_flags.some((x) => x.id === f.id)).map((f) => f.title),
  };
}

/* ------------------------------------------------------------------ */
/* Exécution                                                           */
/* ------------------------------------------------------------------ */

type Produced = { screening: Screening; memo: { sections: MemoSection[] }; claims: Claim[]; change: Change | null; mode: "demo" | "live"; variantId: string | null; label: string };

async function fromCache(dealId: string, variant: CachedVariant, slug: string, jobId?: string): Promise<Produced> {
  const r = await makeResolver(dealId);
  const company = demoCompany(slug)!;
  const pace = demoPace();
  const tick = async (key: string) => {
    await setStep(jobId, key, "doing");
    await sleep(pace);
    await setStep(jobId, key, "done");
  };
  for (const k of ["fiche", "flags"]) await tick(k);
  const s = variant.screening;
  const screening: Screening = { ...s, fiche: s.fiche.map((f) => ({ ...f, sources: r.fromCached(f.sources) })), red_flags: s.red_flags.map((f) => ({ ...f, sources: r.fromCached(f.sources) })), brief: s.brief ? (mapSources(s.brief, r.fromCached) as Brief) : null };
  await tick("memo");
  const blocks = (list: { text: string; bullet: boolean; sources: CachedSource[] }[]) => list.map((b) => ({ ...b, sources: r.fromCached(b.sources) }));
  const memo = { sections: variant.memo.sections.map((sec) => ({ key: sec.key, blocks: blocks(sec.blocks) })) };
  await tick("verify");
  const claims: Claim[] = company.claims.map((c) => ({ ...c, deck_source: r.fromCached([c.deck_source])[0] ?? null }));
  const change: Change | null = variant.change ? { headline: variant.change.headline, reasons: variant.change.reasons.map((x) => ({ field: x.field, reason: x.reason, sources: r.fromCached(x.sources) })) } : null;
  await tick("brief");
  for (const task of ["screening", "memo", "verification", ...(s.brief ? ["brief"] : [])]) await recordCall({ task, promptVersion: loadPrompt(task).version, model: "cache-demo", mode: "demo", latencyMs: pace, dealId, sources: undefined });
  return { screening, memo, claims, change, mode: "demo", variantId: variant.id, label: variant.label };
}

async function fromModel(dealId: string, userId: string | null, prev: Analysis | null, trigger: string, jobId?: string): Promise<Produced> {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  const { blocks, ids } = await buildContext(dealId);
  if (blocks.length === 0) throw new UserError("Aucun document lisible dans ce dossier. Déposez au moins un deck.");
  const r = await makeResolver(dealId);
  const thesis = await getThesis();
  const ctx = { dealId, userId };
  const notes = [deal?.website ? `Site web : ${deal.website}` : "", deal?.notes ? `Notes de l'équipe : ${deal.notes}` : ""].filter(Boolean).join("\n");

  for (const k of ["fiche", "flags"]) await setStep(jobId, k, "doing");
  const sOut = await runStructured({ prompt: "screening", schema: ScreeningOut, context: blocks, instruction: `${thesisText(thesis)}\n\n${notes}\n\nProduis le screening complet de ce dossier.`, ...ctx });
  const screening: Screening = { ...sOut, fiche: FICHE_FIELDS.map((f) => { const x = sOut.fiche.find((y) => y.key === f.key); return { key: f.key, value: x?.value ?? "", detail: x?.detail ?? "", sources: r.fromRefs(x?.sources ?? [], ids) }; }), red_flags: sOut.red_flags.map((f) => ({ ...f, sources: r.fromRefs(f.sources, ids) })) };
  for (const k of ["fiche", "flags"]) await setStep(jobId, k, "done");


  await setStep(jobId, "memo", "doing");
  const summary = JSON.stringify({ fiche: sOut.fiche.map((f) => ({ [f.key]: f.value })), red_flags: sOut.red_flags.map((f) => f.title) });
  const toBlocks = (list: { text: string; bullet: boolean; sources: SourceRef[] }[]) => list.map((b) => ({ text: b.text, bullet: b.bullet, sources: r.fromRefs(b.sources, ids) }));
  const mOut = await runStructured({ prompt: "memo", schema: MemoOut, context: blocks, instruction: `${thesisText(thesis)}\n\nSynthèse du screening déjà réalisé : ${summary}\n\nRédige le mémo complet, les dix sections.`, ...ctx });
  const memo = { sections: MEMO_SECTIONS.map((m) => mOut.sections.find((x) => x.key === m.key)).filter((x): x is NonNullable<typeof x> => Boolean(x)).map((sec) => ({ key: sec.key, blocks: toBlocks(sec.blocks) })) };
  if (!memo.sections.find((x) => x.key === "risks")?.blocks.length) throw new UserError("Le mémo généré ne contient pas de section risques. L'analyse est rejetée : relancez-la.", 502);
  await setStep(jobId, "memo", "done");

  // Recoupement externe : utile mais non bloquant (dépend de l'outil de recherche web du connecteur).
  await setStep(jobId, "verify", "doing");
  let claims: Claim[] = prev?.claims ?? [];
  try {
    const vOut = await runStructured({ prompt: "verification", schema: VerificationOut, context: blocks, instruction: "Recoupe les affirmations du deck avec des sources publiques.", tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 8 } as unknown as Anthropic.ToolUnion], ...ctx });
    claims = vOut.claims.map((c) => ({ ...c, deck_source: r.fromRefs([c.deck_source], ids)[0] ?? null }));
    await setStep(jobId, "verify", "done");
  } catch (e) {
    await setStep(jobId, "verify", "skipped", e instanceof UserError ? e.message : "Recoupement indisponible.");
  }

  // Synthèse de l'analyse initiale : utile mais non bloquante.
  await setStep(jobId, "brief", "doing");
  try {
    const bOut = await runStructured({ prompt: "brief", schema: BriefOut, context: blocks, instruction: `${thesisText(thesis)}\n\nScreening déjà réalisé : ${summary}\n\nAffirmations recoupées : ${JSON.stringify(claims.map((c) => ({ affirmation: c.claim, statut: c.status, explication: c.explanation })))}\n\nRédige la synthèse de l'analyse initiale.`, tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 8 } as unknown as never], ...ctx });
    screening.brief = mapSources(bOut, (refs: SourceRef[]) => r.fromRefs(refs, ids)) as Brief;
    await setStep(jobId, "brief", "done");
  } catch (e) {
    screening.brief = null;
    await setStep(jobId, "brief", "skipped", e instanceof UserError ? e.message : "Synthèse indisponible.");
  }

  let change: Change | null = null;
  if (prev?.screening) {
    try {
      const before = JSON.stringify({ fiche: prev.screening.fiche.map((f) => ({ [f.key]: f.value })), red_flags: prev.screening.red_flags.map((f) => f.title) });
      const ch = await runStructured({ prompt: "change", schema: ChangeNarrativeOut, context: blocks, instruction: `Événement : ${trigger}\n\nAnalyse avant : ${before}\n\nAnalyse après : ${summary}`, ...ctx });
      change = { headline: ch.headline, reasons: ch.reasons.map((x) => ({ field: x.field, reason: x.reason, sources: r.fromRefs(x.sources, ids) })) };
    } catch {
      change = null;
    }
  }
  return { screening, memo, claims, change, mode: "live", variantId: null, label: `Analyse du ${new Date().toLocaleDateString("fr-FR")}` };
}

export async function runAnalysis(opts: { dealId: string; userId?: string | null; trigger: string; jobId?: string; force?: boolean }): Promise<{ version: number; created: boolean; mode: string }> {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, opts.dealId));
  if (!deal) throw new UserError("Dossier introuvable.", 404);
  await setStep(opts.jobId, "read", "doing");
  const docs = await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, deal.id), eq(schema.documents.status, "indexed")));
  const keys = docs.map((d) => d.key).sort();
  await sleep(demoPace() / 2);
  await setStep(opts.jobId, "read", "done", `${docs.length} document${docs.length > 1 ? "s" : ""}`);

  const prev = await getAnalysis(deal.id);
  const company = demoCompany(deal.demoSlug);
  const variant = company ? pickVariant(company, keys) : null;
  const skipAll = async (detail: string) => {
    for (const s of ANALYSIS_STEPS.slice(1)) await setStep(opts.jobId, s.key, "skipped", detail);
  };

  let produced: Produced;
  if (variant && !opts.force) {
    // Jeu d'exemple reconnu : on sert le précalculé, clé ou non (reproductible, sans coût).
    if (prev?.version.variantId === variant.id) {
      await skipAll("Analyse déjà à jour pour ces documents.");
      await db.update(schema.versions).set({ documentKeys: keys }).where(eq(schema.versions.id, prev.version.id));
      return { version: prev.version.number, created: false, mode: prev.version.mode };
    }
    produced = await fromCache(deal.id, variant, company!.slug, opts.jobId);
  } else if (isLive()) {
    produced = await fromModel(deal.id, opts.userId ?? null, prev, opts.trigger, opts.jobId);
  } else {
    await skipAll("Aucun modèle connecté : le document est indexé et interrogeable, l'analyse attend le connecteur.");
    if (!prev) {
      const number = deal.currentVersion + 1;
      await db.insert(schema.versions).values({ id: newId("ver"), dealId: deal.id, number, label: "En attente d'analyse", trigger: opts.trigger, documentKeys: keys, mode: "pending", createdBy: opts.userId ?? null });
      await db.update(schema.deals).set({ currentVersion: number, updatedAt: new Date() }).where(eq(schema.deals.id, deal.id));
      return { version: number, created: true, mode: "pending" };
    }
    return { version: prev.version.number, created: false, mode: prev.version.mode };
  }

  const diff = computeDiff(prev, produced);
  const number = deal.currentVersion + 1;
  const versionId = newId("ver");
  const base = { dealId: deal.id, versionId };
  await db.insert(schema.versions).values({ id: versionId, dealId: deal.id, number, label: produced.label, trigger: opts.trigger, documentKeys: keys, variantId: produced.variantId, mode: produced.mode, change: produced.change, diff, createdBy: opts.userId ?? null });
  await db.insert(schema.extractions).values({ id: newId("ext"), ...base, oneLiner: produced.screening.one_liner, fiche: produced.screening.fiche, redFlags: produced.screening.red_flags, questions: produced.screening.questions, brief: produced.screening.brief ?? null });
  await db.insert(schema.memos).values({ id: newId("mem"), ...base, sections: produced.memo.sections, overrides: {} });
  for (const c of produced.claims) await db.insert(schema.claims).values({ id: newId("clm"), ...base, claimId: c.id, claim: c.claim, category: c.category, deckSource: c.deck_source, status: c.status, explanation: c.explanation, external: c.external });
  const patch: Partial<typeof schema.deals.$inferInsert> = { currentVersion: number, updatedAt: new Date(), tagline: deal.tagline || produced.screening.one_liner };
  if (produced.mode === "live" && !deal.demoSlug) {
    if (produced.screening.company_name) patch.name = produced.screening.company_name;
    if (produced.screening.theme && produced.screening.theme !== "autre") patch.theme = produced.screening.theme;
    patch.tagline = produced.screening.one_liner;
  }
  await db.update(schema.deals).set(patch).where(eq(schema.deals.id, deal.id));
  const all = [...produced.screening.fiche, ...produced.screening.red_flags].flatMap((x) => x.sources);
  await audit("analyse.version", { version: number, declencheur: opts.trigger, mode: produced.mode, sources: all.length, sources_non_verifiees: all.filter((s) => s.kind === "text" && !s.verified).length }, { dealId: deal.id, userId: opts.userId });
  return { version: number, created: true, mode: produced.mode };
}

/* ------------------------------------------------------------------ */
/* Indicateurs de traçabilité                                          */
/* ------------------------------------------------------------------ */

export function traceability(a: Analysis) {
  const blocks = (a.memo?.sections ?? []).flatMap((s) => (a.memo?.overrides[s.key]?.blocks ?? s.blocks));
  const numeric = blocks.filter((b) => hasFigure(b.text));
  const traced = numeric.filter((b) => b.sources.length > 0);
  const sources = [...(a.screening?.fiche ?? []), ...(a.screening?.red_flags ?? []), ...blocks].flatMap((x) => x.sources);
  return { memoNumericBlocks: numeric.length, memoTracedBlocks: traced.length, sources: sources.length, verified: sources.filter((s) => s.verified).length, visual: sources.filter((s) => s.kind === "visual").length, unverified: sources.filter((s) => s.kind === "text" && !s.verified).length };
}
