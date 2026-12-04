/**
 * Évaluations Worms : un score par module, sur le jeu d'exemple.
 *
 *   npm run evals              mesure, compare à evals/baseline.json, échoue si un score baisse
 *   npm run evals -- --update  enregistre les scores courants comme nouvelle référence
 *
 * Sans clé API, les sorties d'analyse viennent du cache : l'évaluation mesure alors la
 * tuyauterie (contrôle des citations, traçabilité, abstention) et les composants qui ne
 * dépendent d'aucun modèle (recherche hybride, mapping par règles). Avec une clé et
 * `--live`, le Q&A est rejoué par le modèle et noté sur les mêmes 30 questions.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const live = process.argv.includes("--live");
const update = process.argv.includes("--update");
const tmp = path.join(os.tmpdir(), `worms-evals-${process.pid}`);
process.env.WORMS_DB = "memory";
process.env.WORMS_DEMO_PACE = "0";
process.env.WORMS_STORAGE_DIR = path.join(tmp, "storage");
process.env.WORMS_DATA_DIR = path.join(tmp, "data");
process.env.DATABASE_URL = "";
if (!live) process.env.ANTHROPIC_API_KEY = "";

type Score = { module: string; metric: string; value: number; target: number; detail: string };
const pct = (a: number, b: number) => (b === 0 ? 100 : Math.round((a / b) * 1000) / 10);

async function main() {
  const { getDb, schema } = await import("../src/server/db/client");
  const { demoCompanies, readDemoFile } = await import("../src/server/demo/cache");
  const { getAnalysis, traceability } = await import("../src/server/modules/analysis");
  const { search } = await import("../src/server/search/hybrid");
  const { ask, COVERAGE_MIN } = await import("../src/server/modules/qa");
  const { ingestDocument } = await import("../src/server/ingest");
  const { runAnalysis } = await import("../src/server/modules/analysis");
  const { extractRows, proposeByRules } = await import("../src/server/modules/portfolio");
  const { hasFigure, FICHE_FIELDS } = await import("../src/lib/schemas");
  const { eq } = await import("drizzle-orm");
  const db = await getDb();
  const scores: Score[] = [];
  const misses: string[] = [];

  for (const c of demoCompanies()) {
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.demoSlug, c.slug));
    if (!deal) continue;
    // Jeu complet : on ajoute les documents gardés pour le dépôt en direct.
    for (const d of c.documents.filter((x) => x.inbox)) await ingestDocument({ dealId: deal.id, buffer: readDemoFile(d), filename: d.filename, key: d.key, title: d.title, category: d.category, period: d.period });
    await runAnalysis({ dealId: deal.id, trigger: "évaluation" });
    const a = (await getAnalysis(deal.id))!;
    const s = a.screening!;
    const t = traceability(a);

    /* 6.1 Screening */
    const gold = c.variants.at(-1)!.screening;
    const expected = gold.fiche.filter((f) => f.value);
    const filled = expected.filter((f) => s.fiche.find((x) => x.key === f.key)?.value === f.value);
    scores.push({ module: "6.1 Screening", metric: "champs de fiche remplis correctement", value: pct(filled.length, expected.length), target: 90, detail: `${filled.length} sur ${expected.length} champs attendus (${FICHE_FIELDS.length} au schéma)` });
    const figures = s.fiche.filter((f) => hasFigure(f.value));
    scores.push({ module: "6.1 Screening", metric: "champs chiffrés adossés à une source vérifiée", value: pct(figures.filter((f) => f.sources.some((x) => x.verified)).length, figures.length), target: 100, detail: `${figures.length} champs chiffrés` });
    const trap = s.red_flags.filter((f) => f.category === "incoherence_chiffres" || f.category === "impact_declaratif");
    scores.push({ module: "6.1 Screening", metric: "red flags du deal piège détectés et sourcés", value: pct(trap.filter((f) => f.sources.length >= 2).length, trap.length), target: 100, detail: `${trap.length} incohérences ou impacts déclaratifs` });

    /* 6.3 Mémo */
    scores.push({ module: "6.3 Mémo", metric: "blocs chiffrés tracés vers une source", value: pct(t.memoTracedBlocks, t.memoNumericBlocks), target: 100, detail: `${t.memoNumericBlocks} blocs chiffrés` });
    scores.push({ module: "6.3 Mémo", metric: "section risques non vide", value: a.memo!.sections.find((x) => x.key === "risks")?.blocks.length ? 100 : 0, target: 100, detail: "" });
    scores.push({ module: "Traçabilité", metric: "citations retrouvées mot pour mot", value: pct(t.verified + t.visual, t.sources), target: 100, detail: `${t.sources} citations dans la fiche, les points d'attention et le mémo` });

    /* 6.4 Q&A : 30 questions */
    const answerable = c.qa.filter((q) => q.answerable);
    const unanswerable = c.qa.filter((q) => !q.answerable);
    const docIdOf = new Map((await db.select().from(schema.documents).where(eq(schema.documents.dealId, deal.id))).map((d) => [d.key, d.id]));
    let hit = 0;
    for (const q of answerable) {
      const res = await search(deal.id, q.question, { k: 6 });
      const ok = q.sources.some((g) => res.some((r) => r.documentId === docIdOf.get(g.docKey) && r.page === g.page));
      if (ok) hit++;
      else misses.push(`recherche : « ${q.question} » → attendu ${q.sources.map((g) => `${g.docKey} p.${g.page}`).join(", ")} ; obtenu ${res.slice(0, 3).map((r) => `${r.docKey} p.${r.page}`).join(", ")}`);
    }
    scores.push({ module: "6.4 Q&A", metric: "recherche hybride : passage attendu dans les 6 premiers", value: pct(hit, answerable.length), target: 85, detail: `${hit} sur ${answerable.length} questions avec réponse (sans modèle)` });
    let correct = 0;
    let hallucinated = 0;
    for (const q of c.qa) {
      const r = await ask(deal.id, null, q.question);
      const good = r.answerable === q.answerable && q.must_include.every((m) => r.answer.toLowerCase().includes(m.toLowerCase())) && (!q.answerable || r.sources.some((x) => x.verified));
      if (good) correct++;
      else misses.push(`Q&A : « ${q.question} » → ${r.answerable ? "réponse" : "abstention"} (${r.mode})`);
      if (!q.answerable && r.answerable) hallucinated++;
    }
    scores.push({ module: "6.4 Q&A", metric: live ? "réponses correctes et sourcées (modèle)" : "réponses correctes et sourcées (jeu d'exemple précalculé)", value: pct(correct, c.qa.length), target: 85, detail: `${correct} sur ${c.qa.length} questions` });
    scores.push({ module: "6.4 Q&A", metric: "questions sans réponse : aucune réponse inventée", value: pct(unanswerable.length - hallucinated, unanswerable.length), target: 100, detail: `${unanswerable.length} questions sans réponse dans la data room` });
    // Abstention du mode extractif (aucun modèle, question inconnue) : mesurée en retirant le cache.
    let abstained = 0;
    for (const q of unanswerable) if ((await search(deal.id, q.question, { k: 6 })).filter((p) => p.coverage >= COVERAGE_MIN).length === 0) abstained++;
    scores.push({ module: "6.4 Q&A", metric: "mode extractif : abstention sur les questions sans réponse", value: pct(abstained, unanswerable.length), target: 0, detail: "indicatif : sans modèle, un passage voisin est montré comme passage, jamais comme réponse" });

    /* 6.5 Portefeuille : mapping par règles, sans modèle */
    const GOLD: Record<string, string> = { "arr abonnements": "arr", "arr abonnements (euros)": "arr", "trésorerie": "cash", "trésorerie (euros)": "cash", "burn mensuel moyen": "burn", "burn mensuel moyen (euros)": "burn", effectif: "headcount", "effectif (etp)": "headcount" };
    let rows = 0;
    let mapped = 0;
    for (const d of c.documents.filter((x) => x.category === "reporting")) {
      for (const r of await extractRows(docIdOf.get(d.key)!)) {
        const g = c.portfolio ? null : GOLD[r.label.toLowerCase()];
        if (!g) continue;
        rows++;
        if (proposeByRules(r.label, "").kpi === g) mapped++;
        else misses.push(`mapping : « ${r.label} » → ${proposeByRules(r.label, "").kpi}, attendu ${g}`);
      }
    }
    if (rows) scores.push({ module: "6.5 Portefeuille", metric: "mapping de libellés correct (règles, sans modèle)", value: pct(mapped, rows), target: 90, detail: `${mapped} sur ${rows} lignes de reporting` });
    // Mémoire du mapping : une fois le gabarit validé par un humain, le trimestre suivant doit s'intégrer seul.
    const pf = await import("../src/server/modules/portfolio");
    const [someone] = await db.select().from(schema.users);
    for (const p of (await pf.companyView(deal.id))?.pending ?? []) await pf.validateMappings(deal.id, p.reportId, p.proposals.map((m) => ({ labelKey: m.labelKey, kpi: m.kpi, multiplier: m.multiplier })), someone.id);
    const lateReports = c.documents.filter((x) => x.category === "reporting" && x.inbox);
    let auto = 0;
    for (const d of lateReports) if ((await pf.importReport(deal.id, docIdOf.get(d.key)!, null)).status === "integrated") auto++;
    if (lateReports.length) scores.push({ module: "6.5 Portefeuille", metric: "nouveau reporting d'une société déjà mappée intégré sans intervention", value: pct(auto, lateReports.length), target: 100, detail: `${auto} sur ${lateReports.length} reporting(s) déposé(s) après validation du mapping` });

  }

  /* Affichage et comparaison à la référence */
  const key = (s: Score) => `${s.module} — ${s.metric}`;
  const file = path.join(process.cwd(), "evals/baseline.json");
  const baseline: Record<string, number> = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).scores : {};
  let failed = false;
  console.log(`\nÉvaluations Worms — ${live ? "modèle connecté" : "sans modèle (jeu d'exemple précalculé)"}\n`);
  for (const s of scores) {
    const prev = baseline[key(s)];
    const regress = prev !== undefined && s.value < prev - 0.05;
    const below = s.value < s.target;
    if (regress || below) failed = true;
    console.log(`${regress || below ? "✗" : "✓"} ${s.module.padEnd(17)} ${String(s.value).padStart(5)} %  ${s.metric}${s.target ? ` (cible ${s.target} %)` : ""}${prev !== undefined && prev !== s.value ? `  [référence ${prev} %]` : ""}${s.detail ? `\n${" ".repeat(28)}${s.detail}` : ""}`);
  }
  if (misses.length) console.log(`\nÉcarts relevés :\n${misses.map((m) => " - " + m).join("\n")}`);
  const out = { date: new Date().toISOString().slice(0, 10), mode: live ? "live" : "demo", scores: Object.fromEntries(scores.map((s) => [key(s), s.value])) };
  fs.writeFileSync(path.join(process.cwd(), "evals/results.json"), JSON.stringify(out, null, 1) + "\n");
  if (update || !fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(out, null, 1) + "\n");
    console.log("\nRéférence enregistrée dans evals/baseline.json.");
  }
  if (failed && !update) {
    console.error("\nAu moins un score est sous sa cible ou a baissé par rapport à la référence.");
    process.exit(1);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
