/**
 * npx tsx artifact/build.ts [sortie.html] [--page]
 *
 * Construit la « visite » de Worms : une page autonome, sans serveur, publiable comme artefact.
 * Elle reprend les tokens et les classes du vrai design system (CSS compilé par Tailwind à partir
 * de src/styles/tokens.css) et embarque les données du jeu d'exemple : analyses précalculées,
 * texte des pages citées, emails, reportings, mémoire du fonds, brouillons des agents. Les actions
 * modifient un état en mémoire.
 *
 * Ce n'est pas l'application : pas de base, pas de modèle, pas d'export de fichier.
 *
 * --page écrit un document HTML complet (doctype, encodage, viewport) pour un hébergement statique
 * comme Netlify. Sans l'option, le fragment est celui qu'attend la publication en artefact.
 */
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";
import { buildSync } from "esbuild";
import tailwind from "@tailwindcss/postcss";
import { parseDocument, readXlsxGrids, type ParsedDoc } from "../src/server/ingest/parse";
import { chunkDocument } from "../src/server/ingest/chunk";
import { tokenize } from "../src/server/search/text";
import { simpleParser } from "mailparser";
import { defaultThesis } from "../src/server/modules/thesis";
import { loadPrompt } from "../src/server/ai/prompts";
import { ANALYSIS_STEPS } from "../src/server/modules/analysis";
import { FICHE_FIELDS, MEMO_SECTIONS } from "../src/lib/schemas";
import type { CachedCompany } from "../src/lib/demo-types";
import { PIPELINE } from "../demo/pipeline";
import { PEOPLE as MEM_PEOPLE, COMPANIES as MEM_COMPANIES } from "../demo/memory";
import { KPI_CATALOG, PORTFOLIO_EVENTS, kpiOf, labelKey, rowsFromGrid } from "./portfolio";
import { GEOGRAPHIES, ROLES, SERIES, THEME_GROUPS, THEMES } from "../src/lib/thesis";
import { fundConfig, fundLogoFile } from "../src/server/fund-config";
import { themeCss } from "../src/lib/fund-theme";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const asPage = args.includes("--page");
const out = args.find((a) => !a.startsWith("--")) ?? path.join(ROOT, "artifact/dist/worms-visite.html");

async function data() {
  const c: CachedCompany = JSON.parse(fs.readFileSync(path.join(ROOT, "demo/cache/oriel.json"), "utf8"));
  const pages: Record<string, { label: string; text: string }[]> = {};
  const parsedBy: Record<string, ParsedDoc> = {};
  const reports: Record<string, { period: string; filename: string; docKey: string; rows: { label: string; kpi: string; value: number; budget: number | null; page: number; key: string }[] }> = {};
  for (const d of c.documents) {
    const buf = fs.readFileSync(path.join(ROOT, d.path));
    const parsed = await parseDocument(buf, d.filename);
    parsedBy[d.key] = parsed;
    pages[d.key] = parsed.pages.map((p) => ({ label: p.label, text: p.text }));
    // Reportings : une ligne par libellé, avec la valeur du trimestre et le budget, et l'indicateur normalisé.
    if (d.category === "reporting" && d.period) {
      const grids = d.filename.endsWith(".xlsx") ? (await readXlsxGrids(buf)).map((g) => g.rows) : parsed.pages.map((p) => p.text.split("\n").filter((l) => l.includes(" | ")).map((l) => l.split(" | ").map((x) => x.trim())));
      const rows = grids.flatMap((g, i) => rowsFromGrid(g, d.period, i + 1)).map((r) => ({ label: r.label, kpi: kpiOf(r.label), value: r.value ?? 0, budget: r.budget, page: r.page, key: labelKey(r.label) })).filter((r) => r.kpi !== "ignore");
      reports[d.key] = { period: d.period, filename: d.filename, docKey: d.key, rows };
    }
  }
  const questions = openQuestions(c, parsedBy);
  // Emails d'exemple de la boîte du fonds (demo/emails, écrits par npm run demo:build) : expéditeur, objet,
  // texte, pièces. Une pièce qui est déjà un document du jeu d'exemple garde sa clé ; un PDF nouveau est embarqué.
  const emails = [];
  for (const f of fs.readdirSync(path.join(ROOT, "demo/emails")).filter((x) => x.endsWith(".eml")).sort()) {
    const m = await simpleParser(fs.readFileSync(path.join(ROOT, "demo/emails", f)));
    const from = m.from?.value[0];
    emails.push({
      id: f.replace(/\.eml$/, "").replace(/^\d+_/, ""), fromName: from?.name ?? "", fromEmail: (from?.address ?? "").toLowerCase(), subject: m.subject ?? "(sans objet)", at: (m.date ?? new Date()).toISOString(), body: (m.text ?? "").trim(),
      attachments: m.attachments.filter((a) => a.filename && a.contentDisposition !== "inline").map((a) => {
        const doc = c.documents.find((d) => d.filename === a.filename);
        const ext = a.filename!.split(".").pop()!.toLowerCase();
        return { filename: a.filename!, size: a.content.length, supported: ["pdf", "xlsx", "docx", "pptx"].includes(ext), doc: doc?.key ?? null, data: !doc && ext === "pdf" ? a.content.toString("base64") : null };
      }),
    });
  }
  const common = loadPrompt("_common").system.length;
  const prompts = ["screening", "brief", "memo", "qa", "verification", "deepdive", "change", "rerank"].map((id) => ({ id, version: loadPrompt(id).version, tier: loadPrompt(id).tier, body: loadPrompt(id).system.slice(common).trim() }));
  return {
    company: { slug: c.slug, name: c.name, tagline: c.tagline, city: c.city, country: c.country, foundedYear: c.foundedYear, theme: "Environnement", round: c.round, website: c.website },
    // Le fonds tel que le règle config/fund.json (ou WORMS_FUND_CONFIG) : nom, véhicules, logo.
    vehicles: { manager: fundConfig().name, vehicles: fundConfig().vehicles },
    fundLogo: logoData(),
    locale: fundConfig().locale,
    // Les PDF lus dans la visite : le deck d'Oriel et un deck fictif pour essayer l'ajout d'une startup.
    pdfs: {
      oriel: { name: path.basename(c.documents.find((d) => d.category === "deck")!.path), data: fs.readFileSync(path.join(ROOT, c.documents.find((d) => d.category === "deck")!.path)).toString("base64") },
      sample: { name: "Torvik-Robotics-DECK.pdf", data: fs.readFileSync(path.join(ROOT, "demo/samples/Torvik-Robotics-DECK.pdf")).toString("base64") },
      // Decks des fiches d'exemple encore à l'instruction (scripts/pipeline-decks.mjs).
      pipeline: Object.fromEntries(fs.readdirSync(path.join(ROOT, "demo/samples/pipeline")).filter((f) => f.endsWith(".pdf")).map((f) => [f.replace(/-DECK\.pdf$/, "").replace(/-/g, " "), { name: f, data: fs.readFileSync(path.join(ROOT, "demo/samples/pipeline", f)).toString("base64") }])),
    },
    documents: c.documents.map((d) => ({ key: d.key, filename: d.filename, title: d.title, category: d.category, inbox: d.inbox, period: d.period, pages: d.pages })),
    pages,
    variants: c.variants,
    qa: c.qa,
    claims: c.claims,
    externalSources: c.externalSources,
    deepDives: c.deepDives,
    team: c.team,
    legalName: c.legalName,
    pipeline: PIPELINE.map((p) => ({ ...p, portfolio: p.portfolio ? { ...p.portfolio, events: (p.portfolio as { events?: unknown[] }).events ?? PORTFOLIO_EVENTS[p.name] ?? [] } : undefined })),
    reports,
    kpis: KPI_CATALOG,
    // Mémoire du fonds : personnes, qui les connaît, conditions pour revoir et relances (demo/memory.ts).
    memory: { people: MEM_PEOPLE, companies: MEM_COMPANIES },
    // Questions du dossier (analyse de la première version) et réponses possibles trouvées dans les pièces.
    questions,
    emails,
    // Logos dessinés pour les sociétés d'exemple (demo/logos), par nom de société.
    logos: Object.fromEntries([c.name, ...PIPELINE.map((p) => p.name)].map((n) => [n, path.join(ROOT, "demo/logos", `${n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.svg`)]).filter(([, f]) => fs.existsSync(f)).map(([n, f]) => [n, `data:image/svg+xml;base64,${fs.readFileSync(f).toString("base64")}`])),
    thesis: defaultThesis(),
    vocab: { series: SERIES, roles: ROLES, themes: THEMES, themeGroups: THEME_GROUPS, geographies: GEOGRAPHIES },
    prompts,
    steps: ANALYSIS_STEPS,
    fiche: FICHE_FIELDS,
    memoSections: MEMO_SECTIONS,
  };
}


/**
 * Les questions de l'analyse et les passages qui semblent y répondre : les pièces de la data room
 * sont relues, une à une, contre les questions ouvertes (src/server/modules/questions.ts, scanDocument).
 * Les passages trouvés restent des candidats sur la question.
 */
function openQuestions(c: CachedCompany, parsed: Record<string, ParsedDoc>) {
  // Le même découpage que la recherche : mots vides retirés, pluriels réduits.
  const words = (s: string) => tokenize(s).filter((w) => w.length > 2);
  const best = (question: string, page: string) => {
    const q = new Set(words(question));
    let b = { passage: "", score: 0 };
    for (const s of page.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 25 && x.length < 400 && /^[A-ZÀ-Ý0-9«"]/.test(x))) {
      const w = new Set(words(s));
      const score = q.size ? [...q].filter((x) => w.has(x)).length / Math.min(q.size, 6) : 0;
      if (score > b.score) b = { passage: s, score };
    }
    return b;
  };
  const v1 = [...c.variants].sort((a, b) => a.requires.length - b.requires.length)[0];
  const questions = v1.screening.questions.map((q, i) => ({ id: `q${i + 1}`, text: q.question, reason: q.why, origin: "analyse", importance: i < 3 ? "haute" : i < 7 ? "moyenne" : "basse", kind: "fondateur", status: "ouverte", candidates: [] as { docKey: string; page: number; passage: string }[] }));
  // Ordre d'arrivée du jeu d'exemple : le deck, puis la data room, puis les reportings.
  const seeded = c.documents.filter((d) => !d.inbox && !v1.requires.includes(d.key));
  const order = [...seeded.filter((d) => d.category !== "reporting"), ...seeded.filter((d) => d.category === "reporting")];
  for (const d of order) {
    const pages = new Map<number, string>();
    for (const ch of chunkDocument(parsed[d.key])) pages.set(ch.page, `${pages.get(ch.page) ?? ""}\n${ch.text}`);
    for (const q of questions) {
      let b = { passage: "", score: 0, page: 0 };
      for (const [page, text] of pages) { const x = best(q.text, text); if (x.score > b.score) b = { ...x, page }; }
      if (b.score < 0.5 || q.candidates.some((x) => x.docKey === d.key && x.page === b.page)) continue;
      q.candidates = [...q.candidates, { docKey: d.key, page: b.page, passage: b.passage }].slice(-3);
    }
  }
  return questions;
}

/** Le logo du fonds embarqué dans la page, en data URI. */
function logoData() {
  const file = fundLogoFile();
  if (!file) return null;
  const type = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  return { url: `data:${type};base64,${fs.readFileSync(file).toString("base64")}`, alt: fundConfig().logo?.alt ?? fundConfig().name };
}

async function css() {
  let tokens = fs.readFileSync(path.join(ROOT, "src/styles/tokens.css"), "utf8");
  // Contrat de thème des artefacts : sombre par préférence système (sauf choix « clair »), ou par choix explicite.
  const a = tokens.indexOf('[data-theme="dark"] {');
  const b = tokens.indexOf("}", a);
  const dark = tokens.slice(tokens.indexOf("{", a) + 1, b);
  tokens = tokens.slice(0, a) + `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {${dark}}\n}\n[data-theme="dark"] {${dark}}` + tokens.slice(b + 1);
  let globals = fs.readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
  globals = globals.replace(/@import [^;]+;\n/g, "").replace(/@custom-variant[^;]+;\n/, "").replace(/\/\* Transitions de page[\s\S]*?(?=@media \(prefers-reduced-motion)/, "");
  const input = `@import "tailwindcss";\n@source "./app.js";\n${tokens}\n:root { --font-geist-sans: "Geist"; --font-geist-mono: "Geist Mono"; --font-geist-serif: "Geist Serif"; }\n@font-face { font-family: "Geist Serif"; font-weight: 100 900; font-display: swap; src: url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "node_modules/geist/dist/fonts/geist-serif/GeistSerifVF.woff2")).toString("base64")}) format("woff2"); }\n${globals}\n${fs.readFileSync(path.join(ROOT, "artifact/extra.css"), "utf8")}`;
  // Deux copies de postcss cohabitent dans les dépendances : le greffon est le bon, seuls ses types divergent.
  const res = await postcss([tailwind() as unknown as postcss.AcceptedPlugin]).process(input, { from: path.join(ROOT, "artifact/input.css") });
  // Couleurs du fonds : après la feuille compilée, comme dans l'application.
  return res.css + themeCss(fundConfig().theme, true);
}

async function main() {
  const [d, style] = await Promise.all([data(), css()]);
  // Les règles de lecture du deck sont celles de l'application, compilées depuis src/lib/intake.ts.
  const intake = buildSync({ entryPoints: [path.join(ROOT, "src/lib/intake.ts")], bundle: true, write: false, format: "iife", globalName: "Intake", target: "es2020", minify: true }).outputFiles[0].text;
  const curve = buildSync({ entryPoints: [path.join(ROOT, "src/lib/curve.ts")], bundle: true, write: false, format: "iife", globalName: "Curve", target: "es2020", minify: true }).outputFiles[0].text;
  // La langue : le même traducteur que l'application (src/lib/i18n.ts) et le même dictionnaire anglais.
  const i18n = buildSync({ entryPoints: [path.join(ROOT, "src/lib/i18n.ts")], bundle: true, write: false, format: "iife", globalName: "I18n", target: "es2020", minify: true }).outputFiles[0].text;
  const dict = { ...JSON.parse(fs.readFileSync(path.join(ROOT, "src/i18n/en-demo.json"), "utf8")), ...JSON.parse(fs.readFileSync(path.join(ROOT, "src/i18n/en.json"), "utf8")) };
  const en = `const EN_DICT = ${JSON.stringify(dict).replace(/</g, "\\u003c")};`;
  const js = intake + "\n" + curve + "\n" + i18n + "\n" + en + "\n" + fs.readFileSync(path.join(ROOT, "artifact/app.js"), "utf8").replace("__DATA__", () => JSON.stringify(d).replace(/</g, "\\u003c"));
  const head = asPage ? `<!doctype html>
<html lang="${fundConfig().locale}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
` : "";
  const html = `${head}<title>Worms</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap">
<style>${style}</style>
<div id="app"></div>
<script>${js}</script>
`;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`visite écrite : ${out} (${Math.round(html.length / 1024)} ko, dont ${Math.round(style.length / 1024)} ko de CSS)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
