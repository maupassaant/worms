/**
 * Chemin « modèle connecté », de bout en bout, contre un faux serveur qui parle le
 * protocole de l'API Messages d'Anthropic. Ce test ne prouve pas la qualité des
 * réponses du modèle ; il prouve que la tuyauterie fonctionne : envoi du deck,
 * sorties structurées, contrôle des citations, versions, journal, coûts.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import PDFDocument from "pdfkit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

type Call = { system: string; hasPdf: boolean; cached: boolean; schemaKeys: string[]; model: string; stream: boolean };
const calls: Call[] = [];
let server: http.Server;

const src = (quote: string, page = 1) => ({ doc: "D1", page, quote, visual: false });
const REPLIES: Record<string, unknown> = {
  screening: {
    company_name: "Halcyon Thermique",
    theme: "industrie",
    one_liner: "Pompes à chaleur industrielles pilotées par logiciel, vendues en abonnement aux sites agroalimentaires.",
    fiche: [
      { key: "arr", value: "14,2 M€", detail: "À fin septembre 2026.", sources: [src("ARR de 14,2 M€ à fin septembre 2026", 2)] },
      { key: "growth", value: "+61 %", detail: "", sources: [src("croissance de 61 % sur douze mois", 2)] },
      // Citation volontairement inexacte : le serveur doit la marquer « non vérifiée ».
      { key: "nrr", value: "140 %", detail: "", sources: [src("NRR de 140 % sur douze mois", 2)] },
      { key: "problem", value: "La chaleur industrielle dépend du gaz.", detail: "", sources: [src("La chaleur industrielle représente", 1)] },
    ],
    red_flags: [{ id: "burn", severity: "majeur", category: "metrique_manquante", title: "Burn non communiqué", detail: "Le deck ne donne ni burn ni trésorerie.", sources: [src("ARR de 14,2 M€ à fin septembre 2026", 2)] }],
    questions: Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, question: `Question ${i + 1} ?`, why: "Tranche un point de la décision.", topic: "finance" })),
  },
  impact: { summary: "Impact mesuré par site, à vérifier.", article9_view: "compatible_sous_conditions", lines: [{ id: "kpi-mwh", section: "kpi", label: "MWh de gaz évités", assessment: "Mesuré par site.", value: "212 GWh en 2025", status: "declaratif", confidence: "moyenne", sources: [src("212 GWh de gaz évités en 2025", 2)], evidence_needed: "Rapport de vérification." }], questionnaire: [{ ref: "kpi-mwh", question: "Qui vérifie la mesure ?", expected_evidence: "Rapport du vérificateur." }] },
  memo: { sections: [{ key: "risks", blocks: [{ text: "Burn non communiqué alors que l'ARR atteint 14,2 M€.", bullet: true, sources: [src("ARR de 14,2 M€ à fin septembre 2026", 2)] }] }, { key: "summary", blocks: [{ text: "Halcyon vend de la chaleur décarbonée en abonnement.", bullet: false, sources: [] }] }] },
  verification: { claims: [{ id: "c1", claim: "ARR de 14,2 M€", category: "finance", deck_source: src("ARR de 14,2 M€ à fin septembre 2026", 2), status: "non_verifiable", explanation: "Aucune source publique.", external: [] }] },
  qa: { answerable: true, answer: "L'ARR est de 14,2 M€ à fin septembre 2026.", sources: [src("ARR de 14,2 M€ à fin septembre 2026", 2)] },
  change: { headline: "parce que rien n'a changé.", reasons: [] },
  brief: {
    sectors: ["Industrie", "Énergie"], stage: "Série B",
    judgment: "Le deck coche la thèse. Le burn n'est pas communiqué.",
    as_of: { period: "2026-09", what: "Chiffres du deck arrêtés à fin septembre 2026" },
    change_mind: "Un burn et une trésorerie communiqués.", follow_up: { months: 0, reason: "La data room tranchera." },
    ratings: [{ key: "traction", level: "fort", basis: "declare", rationale: "14,2 M€ d'ARR selon le deck." }],
    key_figures: [{ label: "Chiffre clé", value: "14,2 M€", detail: "ARR, déclaré", sources: [src("ARR de 14,2 M€ à fin septembre 2026", 2)], external: [] }],
    founders: [], team_view: "Aucune source sur l'équipe.",
    model: { summary: "Abonnement.", segments: [] }, traction: { summary: "ARR déclaré.", figures: [] },
    equity: { figures: [], rounds: [] }, competitors: { items: [], note: "Aucun concurrent nommé dans les sources." },
    market: { segment: "Chaleur industrielle", size: "", growth: "", scope: "", method: "Aucune source.", sources: [], external: [] },
    capital: { trend: "inconnue", summary: "Aucune source.", window: { title: "Inconnue", text: "Aucune source." }, rounds: [] },
  },
  // Appelé pendant le seed pour les reportings du jeu d'exemple : le modèle confirme les propositions par règles.
  mapping: { mappings: [] },
};

function taskOf(system: string): string {
  const m = system.match(/Tâche : ([^.\n]+)/g)?.pop() ?? "";
  if (m.includes("screening")) return "screening";
  if (m.includes("grille de due diligence impact")) return "impact";
  if (m.includes("mémo de comité")) return "memo";
  if (m.includes("contradicteur")) return "contradictor";
  if (m.includes("recouper")) return "verification";
  if (m.includes("répondre à une question")) return "qa";
  if (m.includes("faire correspondre")) return "mapping";
  if (m.includes("synthèse de l'analyse initiale")) return "brief";
  return "change";
}

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const json = JSON.parse(body);
      const system = (json.system as { text: string }[]).map((s) => s.text).join("\n");
      const content = json.messages[0].content as { type: string; cache_control?: unknown }[];
      const task = taskOf(system);
      calls.push({ system, hasPdf: content.some((b) => b.type === "document"), cached: content.some((b) => b.cache_control), schemaKeys: Object.keys(json.output_config?.format?.schema?.properties ?? {}), model: json.model, stream: Boolean(json.stream) });
      const text = JSON.stringify(REPLIES[task]);
      const message = { id: "msg_test", type: "message", role: "assistant", model: json.model, content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 800, cache_creation_input_tokens: 0 } };
      if (!json.stream) {
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify(message));
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      send("message_start", { type: "message_start", message: { ...message, content: [], stop_reason: null } });
      send("content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
      for (let i = 0; i < text.length; i += 24) send("content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + 24) } });
      send("content_block_stop", { type: "content_block_stop", index: 0 });
      send("message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 300 } });
      send("message_stop", { type: "message_stop" });
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.ANTHROPIC_API_KEY = "test-key-not-real";
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  delete process.env.ANTHROPIC_AUTH_TOKEN;
});
afterAll(() => server.close());

function deckPdf(): Promise<Buffer> {
  const doc = new PDFDocument({ size: [960, 540], margin: 60 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((r) => doc.on("end", () => r(Buffer.concat(chunks))));
  doc.fontSize(28).text("Halcyon Thermique").fontSize(16).text("La chaleur industrielle représente 20 % des émissions européennes.");
  doc.addPage().fontSize(16).text("ARR de 14,2 M€ à fin septembre 2026, croissance de 61 % sur douze mois.").text("212 GWh de gaz évités en 2025, mesurés par site.");
  doc.end();
  return done;
}

describe("modèle connecté (faux serveur Anthropic)", () => {
  let dealId = "";
  it("analyse un nouveau deck de bout en bout", async () => {
    const { getDb, schema } = await import("@/server/db/client");
    const { startUpload } = await import("@/server/modules/deals");
    const { drainJobs, getJob } = await import("@/server/jobs");
    const { getAnalysis } = await import("@/server/modules/analysis");
    const db = await getDb();
    const [user] = await db.select().from(schema.users).where(eq(schema.users.role, "analyste"));
    const r = await startUpload({ ...user }, null, [{ name: "Halcyon_deck_2026.pdf", buffer: await deckPdf() }]);
    await drainJobs();
    const job = (await getJob(r.jobId))!;
    expect(job.error).toBeNull();
    expect(job.status).toBe("done");
    dealId = r.dealId;
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
    expect(deal.name).toBe("Halcyon Thermique");
    expect(deal.theme).toBe("industrie");
    const a = (await getAnalysis(dealId))!;
    expect(a.version).toMatchObject({ number: 1, mode: "live" });
    expect(a.screening!.fiche).toHaveLength(20);
    const arr = a.screening!.fiche.find((f) => f.key === "arr")!;
    expect(arr.sources[0]).toMatchObject({ verified: true, page: 2, docName: "Halcyon_deck_2026.pdf" });
    // Une citation que le document ne contient pas est conservée mais marquée non vérifiée.
    expect(a.screening!.fiche.find((f) => f.key === "nrr")!.sources[0].verified).toBe(false);
    // Un champ que le modèle n'a pas rendu reste vide : rien n'est inventé.
    expect(a.screening!.fiche.find((f) => f.key === "burn")!.value).toBe("");
    expect(a.memo!.sections[0].key).toBe("risks");
    expect(a.claims).toHaveLength(1);
    // La synthèse est stockée, ses chiffres renvoient à des passages contrôlés.
    expect(a.screening!.brief!.key_figures[0].sources[0]).toMatchObject({ verified: true, page: 2 });
  });
  it("envoie le deck en PDF (lecture des images), met le contexte en cache, impose le gabarit de rendu", () => {
    const screening = calls.find((c) => taskOf(c.system) === "screening")!;
    expect(screening.hasPdf).toBe(true);
    expect(screening.cached).toBe(true);
    expect(screening.schemaKeys).toEqual(expect.arrayContaining(["fiche", "red_flags", "questions"]));
    expect(screening.schemaKeys).not.toContain("criteria");
    expect(screening.system).toContain("Toute affirmation factuelle renvoie à une source");
    expect(new Set(calls.map((c) => taskOf(c.system)))).toEqual(new Set(["screening", "memo", "verification", "brief", "mapping"]));
    // Modèle puissant pour le raisonnement, modèle rapide pour le mapping.
    expect(calls.filter((c) => ["screening", "memo"].includes(taskOf(c.system))).every((c) => c.model === "claude-opus-5-5")).toBe(true);
    expect(calls.filter((c) => taskOf(c.system) === "mapping").every((c) => c.model === "claude-haiku-5-5")).toBe(true);
  });
  it("répond en flux à une question, citations contrôlées", async () => {
    const { ask } = await import("@/server/modules/qa");
    let streamed = "";
    const r = await ask(dealId, null, "Quel est l'ARR ?", (d) => (streamed += d));
    expect(r.mode).toBe("live");
    expect(streamed).toBe("L'ARR est de 14,2 M€ à fin septembre 2026.");
    expect(r.sources[0].verified).toBe(true);
    expect(calls.at(-1)!.stream).toBe(true);
  });
  it("consigne coût, latence et version de prompt de chaque appel", async () => {
    const { getDb, schema } = await import("@/server/db/client");
    const db = await getDb();
    const rows = (await db.select().from(schema.aiCalls)).filter((c) => c.mode === "live");
    expect(rows.length).toBeGreaterThanOrEqual(4);
    expect(rows.every((c) => c.ok && c.costUsd > 0 && c.promptVersion.includes("@") && c.cacheReadTokens === 800)).toBe(true);
  });
  it("fige l'analyse dans un cache rejouable sans modèle (demo:record)", async () => {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const { recordDeal } = await import("@/server/demo/record");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worms-record-"));
    const r = (await recordDeal(dealId, { cacheDir: path.join(dir, "cache"), filesDir: path.join(dir, "files") }))!;
    expect(r).toMatchObject({ variants: 1, documents: 1 });
    const cached = JSON.parse(fs.readFileSync(path.join(dir, "cache", `${r.slug}.json`), "utf8"));
    expect(cached.name).toBe("Halcyon Thermique");
    expect(cached.variants[0].screening.fiche.find((f: { key: string }) => f.key === "arr").sources[0]).toMatchObject({ docKey: cached.documents[0].key, page: 2, kind: "text" });
    expect(cached.qa[0].answer).toContain("14,2 M€");
    expect(fs.existsSync(path.join(dir, "files", r.slug, "Halcyon_deck_2026.pdf"))).toBe(true);
  });
  it("garde le jeu d'exemple sur son cache, même avec un modèle connecté", () => {
    const tasks = calls.map((c) => taskOf(c.system));
    expect(tasks.filter((t) => t === "screening")).toHaveLength(1);
    expect(tasks.filter((t) => t === "memo")).toHaveLength(1);
  });
});
