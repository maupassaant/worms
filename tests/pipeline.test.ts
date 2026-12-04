/**
 * Intégration, sans clé API : seed, versions, traçabilité, analyse vivante, Q&A,
 * grille impact historisée, humain dans la boucle, portefeuille, cloisonnement.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { demoCompany, readDemoFile } from "@/server/demo/cache";
import { getAnalysis, listVersions, traceability, type Diff } from "@/server/modules/analysis";
import { listDeals, startUpload } from "@/server/modules/deals";
import { drainJobs, getJob } from "@/server/jobs";
import { ask } from "@/server/modules/qa";
import { search } from "@/server/search/hybrid";
import { approval, approve, collab, deepDive, requireApproval, saveMemoSection } from "@/server/modules/workspace";
import { isMember, type SessionUser } from "@/server/auth";
import { memoDocx } from "@/server/modules/exports";
import { companyView, lpSynthesis, validateMappings } from "@/server/modules/portfolio";

let dealId = "";
let users: Record<string, SessionUser> = {};
const company = demoCompany("oriel")!;

beforeAll(async () => {
  const db = await getDb();
  const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
  dealId = d.id;
  users = Object.fromEntries((await db.select().from(schema.users)).map((u) => [u.role, { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title }]));
});

describe("seed et versions", () => {
  it("rejoue l'histoire du dossier : deck seul, puis data room", async () => {
    const versions = (await listVersions(dealId)).reverse();
    expect(versions.map((v) => v.variantId)).toEqual(["v1", "v2"]);
    expect((versions[1].diff as Diff).fiche.find((f) => f.key === "arr")).toBeTruthy();
    expect((versions[1].diff as Diff).flagsAdded.length).toBeGreaterThan(5);
  });
  it("toutes les sources sont contrôlées mot pour mot contre le texte indexé", async () => {
    const t = traceability((await getAnalysis(dealId))!);
    expect(t.sources).toBeGreaterThan(80);
    expect(t.unverified).toBe(0);
    expect(t.memoTracedBlocks).toBe(t.memoNumericBlocks);
  });
  it("le mémo ouvre sur des risques, jamais vides", async () => {
    const memo = (await getAnalysis(dealId))!.memo!;
    expect(memo.sections[0].key).toBe("risks");
    expect(memo.sections[0].blocks.length).toBeGreaterThan(3);
  });
  it("recoupe les affirmations du deck et détecte les contradictions d'impact", async () => {
    const claims = (await getAnalysis(dealId))!.claims;
    expect(claims.filter((c) => c.category === "impact" && c.status === "contredite").length).toBeGreaterThanOrEqual(2);
    expect(claims.filter((c) => c.status !== "non_verifiable").every((c) => c.external.length > 0)).toBe(true);
  });
});

describe("Q&A sur la data room", () => {
  it("répond avec des sources vérifiées", async () => {
    const r = await ask(dealId, users.analyste.id, "Quel est l'ARR réellement récurrent d'Oriel à fin septembre 2026 ?");
    expect(r.answer).toContain("11,6 M€");
    expect(r.sources.length).toBeGreaterThan(0);
    expect(r.sources.every((s) => s.verified)).toBe(true);
  });
  it("dit quand l'information n'est pas dans la data room", async () => {
    const r = await ask(dealId, users.analyste.id, "Quel est le coût d'acquisition client (CAC) d'Oriel ?");
    expect(r.answerable).toBe(false);
    expect(r.answer).toContain("n'est pas dans la data room");
    expect(r.sources).toEqual([]);
  });
  it("n'invente rien sur une question hors sujet (mode extractif)", async () => {
    const r = await ask(dealId, users.analyste.id, "Quelle est la couleur préférée du directeur technique ?");
    expect(r.mode).toBe("extractive");
    expect(r.answerable).toBe(false);
  });
  it("retrouve le bon document par la recherche hybride", async () => {
    const hits = await search(dealId, "Qui est la directrice financière et quand est-elle partie ?", { k: 3 });
    expect(hits.map((h) => h.docKey)).toContain("dr-pv");
    const cash = await search(dealId, "De combien de mois de trésorerie la société dispose-t-elle ?", { k: 3 });
    expect(cash.map((h) => h.docKey)).toContain("dr-pv");
  });
});

describe("analyse vivante", () => {
  it("un nouveau document recalcule l'analyse, fige une version et explique l'écart", async () => {
    const doc = company.documents.find((d) => d.key === "dr-revue")!;
    const { jobId } = await startUpload(users.associate, dealId, [{ name: doc.filename, buffer: readDemoFile(doc) }]);
    await drainJobs();
    const job = (await getJob(jobId))!;
    expect(job.status).toBe("done");
    expect(job.steps.every((s) => s.status === "done")).toBe(true);
    const [v3, v2] = await listVersions(dealId);
    expect(v3.number).toBe(3);
    expect((v3.change as { headline: string }).headline).toContain("38 % des crédits");
    expect(v2.number).toBe(2);
    expect((await getAnalysis(dealId, 2))!.screening!.red_flags).toHaveLength(8);
    expect((await getAnalysis(dealId))!.screening!.red_flags.some((f) => f.id === "credits-suspendus")).toBe(true);
  });
  it("déposer deux fois le même fichier ne crée pas de version", async () => {
    const doc = company.documents.find((d) => d.key === "dr-revue")!;
    await startUpload(users.associate, dealId, [{ name: "copie.pdf", buffer: readDemoFile(doc) }]);
    await drainJobs();
    expect(await listVersions(dealId)).toHaveLength(3);
  });
});

describe("humain dans la boucle", () => {
  it("refuse tout export avant validation, l'autorise après, et la retire si le mémo change", async () => {
    const a = (await getAnalysis(dealId))!;
    await expect(requireApproval(dealId, "memo", a.version.id)).rejects.toThrow(/validé/);
    await approve(dealId, users.partner.id, "memo", a.version.id);
    const stamp = await requireApproval(dealId, "memo", a.version.id);
    expect(stamp.userName).toBe("Hélène Vasseur");
    expect((await memoDocx({ name: "Oriel Carbon", roundName: "Série B" }, a.memo!, a.version.number, stamp)).length).toBeGreaterThan(8000);
    await saveMemoSection(dealId, users.associate, "open_questions", "- Statut des projets de crédits.\n- Le burn atteint 610 k€ par mois.");
    expect(await approval(dealId, "memo", a.version.id)).toBeNull();
    const edited = (await getAnalysis(dealId))!;
    expect(edited.memo!.overrides.open_questions.blocks[1].sources).toEqual([]);
    expect(traceability(edited).memoTracedBlocks).toBe(traceability(edited).memoNumericBlocks - 1);
    await expect(saveMemoSection(dealId, users.associate, "risks", "  ")).rejects.toThrow(/risques/);
  });
});

describe("collaboration", () => {
  it("avis sur la décision, creuse un point, liste les tâches", async () => {
    const { postMessage, opinions } = await import("@/server/modules/dealflow");
    const db = await getDb();
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
    const before = (await opinions(dealId)).length;
    await postMessage(deal, users.partner, "Je présenterais en comité une fois l'ARR recalculé.", "decision");
    expect(await opinions(dealId)).toHaveLength(before + 1);
    const c = await collab(dealId);
    expect(c.tasks.length).toBeGreaterThan(0);
    const dd = await deepDive(dealId, users.associate.id, "flag:arr-gonfle");
    expect(dd.mode).toBe("demo");
    expect(dd.blocks.every((b) => b.sources.every((s) => s.verified))).toBe(true);
    const free = await deepDive(dealId, users.associate.id, "flag:cfo");
    expect(free.mode).toBe("extractif");
    expect(free.blocks.length).toBeGreaterThan(0);
  });
});

describe("portefeuille", () => {
  it("attend la validation humaine d'un gabarit inconnu, puis intègre", async () => {
    const v = (await companyView(dealId))!;
    expect(v.periods).toEqual(["2026-T1", "2026-T2"]);
    expect(v.pending).toHaveLength(1);
    expect(v.pending[0].proposals.map((p) => p.kpi).sort()).toEqual(["arr", "burn", "cash", "headcount"]);
    await validateMappings(dealId, v.pending[0].reportId, v.pending[0].proposals.map((p) => ({ labelKey: p.labelKey, kpi: p.kpi, multiplier: p.multiplier })), users.analyste.id);
    const after = (await companyView(dealId))!;
    expect(after.periods).toEqual(["2025-T4", "2026-T1", "2026-T2"]);
    expect(after.series.arr.map((p) => p.value)).toEqual([9_100_000, 9_900_000, 10_800_000]);
  });
  it("intègre sans intervention le trimestre suivant d'une société déjà mappée", async () => {
    const doc = company.documents.find((d) => d.key === "rep-2026t3")!;
    await startUpload(users.analyste, dealId, [{ name: doc.filename, buffer: readDemoFile(doc) }]);
    await drainJobs();
    const v = (await companyView(dealId))!;
    expect(v.pending).toHaveLength(0);
    expect(v.periods.at(-1)).toBe("2026-T3");
    expect(v.series.cash.at(-1)).toMatchObject({ value: 6_100_000, budget: 7_300_000 });
    expect(v.alerts.find((a) => a.kpi === "cash")).toMatchObject({ level: "risk", kind: "plan" });
    const lp = (await lpSynthesis(dealId, users.analyste.id))!;
    expect(lp.period).toBe("2026-T3");
    expect(lp.blocks.filter((b) => /\d/.test(b.text)).every((b) => b.sources.length > 0)).toBe(true);
  });
});


describe("cloisonnement et audit", () => {
  it("le compte invité n'est membre d'aucun deal", async () => {
    expect(await isMember(users.invite.id, dealId)).toBe(false);
    expect(await listDeals(users.invite)).toEqual([]);
    expect(await isMember(users.analyste.id, dealId)).toBe(true);
  });
  it("journalise générations, validations et avis", async () => {
    const db = await getDb();
    const actions = new Set((await db.select().from(schema.auditLog)).map((l) => l.action));
    for (const a of ["ia.generation", "analyse.version", "document.indexe", "validation.export", "memo.edition", "avis.donne"]) expect(actions, a).toContain(a);
    const calls = await db.select().from(schema.aiCalls);
    expect(calls.length).toBeGreaterThan(10);
    expect(calls.every((c) => c.promptVersion.includes("@"))).toBe(true);
  });
});
