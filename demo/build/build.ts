/**
 * npm run demo:build [-- slug…]
 *
 * 1. Génère les fichiers de chaque société fictive (demo/files, demo/inbox).
 * 2. Les relit avec le parseur de l'application.
 * 3. Résout et CONTRÔLE chaque citation : le passage doit exister mot pour mot.
 * 4. Écrit le cache du mode démo (demo/cache/<slug>.json), validé par les schémas Zod.
 *
 * Le build échoue à la première citation introuvable.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SLUGS } from "../companies";
import type { Block, Cite, CompanySpec, DemoBrief, DemoDoc, DemoSlide, DemoVariant, ExtCite } from "../types";
import { chartSvg, rasterize, renderDoc } from "./render";
import { containsQuote, parseDocument, type ParsedPage } from "../../src/server/ingest/parse";
import { BriefOut, hasFigure, FICHE_FIELDS, MEMO_SECTIONS, MemoOut, ScreeningOut } from "../../src/lib/schemas";
import type { CachedCompany, CachedSource, CachedVariant } from "../../src/lib/demo-types";
import { mapSources } from "../../src/lib/brief";

export const CACHE_VERSION = 1;
const ROOT = process.cwd();
const errors: string[] = [];


async function buildCompany(c: CompanySpec): Promise<CachedCompany> {
  const filesDir = path.join(ROOT, "demo/files", c.slug);
  const inboxDir = path.join(ROOT, "demo/inbox", c.slug);
  for (const d of [filesDir, inboxDir]) fs.rmSync(d, { recursive: true, force: true });

  // Graphiques en image (cas multimodal) : rendus en une passe de navigateur.
  const imageSlides: DemoSlide[] = [];
  for (const d of c.documents) if (d.format === "slides-pdf") for (const s of d.slides) if (s.chart?.asImage) imageSlides.push(s);
  const pngs = await rasterize(imageSlides.map((s) => chartSvg(s.chart!, c.brandColor)));
  const images = new Map(imageSlides.map((s, i) => [s, pngs[i]]));

  const parsed = new Map<string, { doc: DemoDoc; pages: ParsedPage[] }>();
  const manifest: CachedCompany["documents"] = [];
  const keys = new Set<string>();
  for (const d of c.documents) {
    if (keys.has(d.key)) errors.push(`[${c.slug}] clé de document en double : ${d.key}`);
    keys.add(d.key);
    const buf = await renderDoc(d, c, images);
    const inbox = Boolean(d.inbox || c.inboxOnly);
    const dir = inbox ? inboxDir : filesDir;
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, d.filename);
    fs.writeFileSync(file, buf);
    const { pages } = await parseDocument(buf, d.filename);
    parsed.set(d.key, { doc: d, pages });
    manifest.push({ key: d.key, filename: d.filename, title: d.title, category: d.category, inbox, period: d.period ?? null, sha256: createHash("sha256").update(buf).digest("hex"), pages: pages.length, path: path.relative(ROOT, file) });
  }

  const resolve = (cite: Cite, where: string): CachedSource | null => {
    const p = parsed.get(cite.doc);
    if (!p) {
      errors.push(`[${c.slug}] ${where} : document inconnu « ${cite.doc} »`);
      return null;
    }
    if (cite.visual) {
      if (!cite.page) errors.push(`[${c.slug}] ${where} : une citation visuelle doit préciser la page`);
      return { docKey: cite.doc, page: cite.page ?? 1, quote: cite.quote, kind: "visual" };
    }
    const hits = p.pages.filter((pg) => containsQuote(pg.text, cite.quote));
    const hit = cite.page ? hits.find((h) => h.page === cite.page) : hits[0];
    if (!hit) {
      errors.push(`[${c.slug}] ${where} : citation introuvable dans « ${cite.doc} »${cite.page ? ` p.${cite.page}` : ""} → « ${cite.quote} »`);
      return null;
    }
    return { docKey: cite.doc, page: hit.page, quote: cite.quote, kind: "text" };
  };
  const cites = (list: Cite[] | undefined, where: string) => (list ?? []).map((x) => resolve(x, where)).filter((x): x is CachedSource => x !== null);
  const blocks = (list: Block[], where: string) => list.map((b, i) => ({ text: b.t, bullet: Boolean(b.bullet), sources: cites(b.cites, `${where}[${i}]`) }));

  /* ---------------- Fusion des variantes (extends) ---------------- */
  const byId = new Map(c.variants.map((v) => [v.id, v]));
  // Synthèse : chaque `cites` devient `sources` (contrôlées), chaque `ext` devient `external` (extrait retrouvé dans la source).
  const extIndex = new Map(c.externalSources.map((x) => [x.id, x]));
  const briefOf = (b: DemoBrief, w: string): unknown => {
    const walk = (v: unknown, where: string): unknown => {
      if (Array.isArray(v)) return v.map((x, i) => walk(x, `${where}[${i}]`));
      if (!v || typeof v !== "object") return v;
      const o = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(o)) if (k !== "cites" && k !== "ext") out[k] = walk(x, `${where}.${k}`);
      // Un élément est sourcé dès qu'il porte `cites` ou `ext` ; un chiffre doit l'être.
      if ("cites" in o || "ext" in o) {
        out.sources = cites(o.cites as Cite[] | undefined, `${w} synthèse${where}`);
        out.external = ((o.ext as ExtCite[] | undefined) ?? []).map((e) => {
          const src = extIndex.get(e.source);
          if (!src) errors.push(`[${c.slug}] ${w} synthèse${where} : source externe inconnue « ${e.source} »`);
          else if (!containsQuote(src.body.join("\n"), e.excerpt)) errors.push(`[${c.slug}] ${w} synthèse${where} : extrait introuvable dans « ${e.source} » → « ${e.excerpt} »`);
          return { title: src?.title ?? "", publisher: src?.publisher ?? "", url: `/sources/${c.slug}/${e.source}`, date: src?.date ?? "", excerpt: e.excerpt };
        });
        if ((out.sources as unknown[]).length === 0 && (out.external as unknown[]).length === 0) errors.push(`[${c.slug}] ${w} synthèse${where} : élément sans source`);
      } else if ("value" in o) errors.push(`[${c.slug}] ${w} synthèse${where} : chiffre sans source`);
      return out;
    };
    const parsed = BriefOut.safeParse(mapSources(walk(b, ""), () => []));
    if (!parsed.success) errors.push(`[${c.slug}] ${w} synthèse : ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join(" ; ")}`);
    return walk(b, "");
  };

  const merged = (v: DemoVariant): DemoVariant => {
    if (!v.extends) return v;
    const parent = byId.get(v.extends);
    if (!parent) {
      errors.push(`[${c.slug}] variante ${v.id} : parent inconnu ${v.extends}`);
      return v;
    }
    const p = merged(parent);
    return {
      ...v,
      screening: {
        one_liner: v.screening?.one_liner ?? p.screening?.one_liner,
        fiche: { ...p.screening?.fiche, ...v.screening?.fiche },
        red_flags: v.screening?.red_flags ?? p.screening?.red_flags,
        questions: v.screening?.questions ?? p.screening?.questions,
        brief: v.screening?.brief ?? p.screening?.brief,
      },
      memo: { sections: { ...p.memo?.sections, ...v.memo?.sections } },
    };
  };

  const variants: CachedVariant[] = c.variants.map((raw) => {
    const v = merged(raw);
    const w = `variante ${v.id}`;
    for (const k of v.requires) if (!keys.has(k)) errors.push(`[${c.slug}] ${w} : requires inconnu « ${k} »`);
    const s = v.screening ?? {};
    const screening = {
      company_name: c.name,
      theme: c.theme,
      one_liner: s.one_liner ?? "",
      fiche: FICHE_FIELDS.map((f) => {
        const x = s.fiche?.[f.key];
        return { key: f.key, value: x?.value ?? "", detail: x?.detail ?? (x ? "" : "Absent des documents fournis."), sources: cites(x?.cites, `${w} fiche.${f.key}`) };
      }),
      red_flags: (s.red_flags ?? []).map((f) => ({ id: f.id, severity: f.severity, category: f.category, title: f.title, detail: f.detail, sources: cites(f.cites, `${w} flag.${f.id}`) })),
      questions: (s.questions ?? []).map((q, i) => ({ rank: i + 1, ...q })),
      brief: s.brief ? (briefOf(s.brief, w) as CachedVariant["screening"]["brief"]) : null,
    };
    if (screening.questions.length !== 10) errors.push(`[${c.slug}] ${w} : ${screening.questions.length} questions au lieu de 10`);
    if (screening.red_flags.length === 0) errors.push(`[${c.slug}] ${w} : aucun red flag (un dossier sans réserve n'existe pas)`);
    for (const f of screening.fiche) if (f.value && f.sources.length === 0) errors.push(`[${c.slug}] ${w} : champ « ${f.key} » renseigné sans source`);

    const sections = MEMO_SECTIONS.filter((m) => v.memo?.sections?.[m.key]).map((m) => ({ key: m.key, blocks: blocks(v.memo!.sections[m.key]!, `${w} mémo.${m.key}`) }));
    if (!sections.find((x) => x.key === "risks")?.blocks.length) errors.push(`[${c.slug}] ${w} : la section risques du mémo est vide`);
    for (const sec of sections) for (const b of sec.blocks) if (hasFigure(b.text) && b.sources.length === 0) errors.push(`[${c.slug}] ${w} mémo.${sec.key} : bloc chiffré sans source → « ${b.text.slice(0, 70)}… »`);

    // Validation de forme par les schémas des sorties IA (mêmes contraintes que le modèle).
    const toRef = (x: CachedSource) => ({ doc: x.docKey, page: x.page, quote: x.quote, visual: x.kind === "visual" });
    const deep = <T,>(o: T): T => JSON.parse(JSON.stringify(o, (k, val) => (k === "sources" && Array.isArray(val) ? val.map(toRef) : val)));
    for (const [name, schema, value] of [
      ["screening", ScreeningOut, deep(screening)],
      ["memo", MemoOut, deep({ sections })],
    ] as const) {
      const r = schema.safeParse(value);
      if (!r.success) errors.push(`[${c.slug}] ${w} ${name} : schéma invalide — ${r.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join(" ; ")}`);
    }
    return {
      id: v.id,
      label: v.label,
      requires: v.requires,
      change: raw.change ? { headline: raw.change.headline, reasons: raw.change.reasons.map((r, i) => ({ field: r.field, reason: r.reason, sources: cites(r.cites, `${w} change[${i}]`) })) } : null,
      screening,
      memo: { sections },
    };
  });

  const ext = new Map(c.externalSources.map((s) => [s.id, s]));
  const claims = c.claims.map((cl) => {
    const deck = resolve(cl.cite, `claim ${cl.id}`);
    if (cl.status !== "non_verifiable" && cl.external.length === 0) errors.push(`[${c.slug}] claim ${cl.id} : statut ${cl.status} sans source externe`);
    return {
      id: cl.id,
      claim: cl.claim,
      category: cl.category,
      deck_source: deck ?? { docKey: cl.cite.doc, page: 1, quote: cl.cite.quote, kind: "text" as const },
      status: cl.status,
      explanation: cl.explanation,
      external: cl.external.map((e) => {
        const s = ext.get(e.source);
        if (!s) errors.push(`[${c.slug}] claim ${cl.id} : source externe inconnue « ${e.source} »`);
        else if (!containsQuote(s.body.join("\n"), e.excerpt)) errors.push(`[${c.slug}] claim ${cl.id} : extrait introuvable dans la source « ${e.source} » → « ${e.excerpt} »`);
        return { title: s?.title ?? "", publisher: s?.publisher ?? "", url: `/sources/${c.slug}/${e.source}`, date: s?.date ?? "", excerpt: e.excerpt };
      }),
    };
  });

  for (const q of c.qa) {
    if (q.answerable && q.cites.length === 0) errors.push(`[${c.slug}] qa ${q.id} : réponse sans source`);
    if (!q.answerable && q.cites.length > 0) errors.push(`[${c.slug}] qa ${q.id} : question sans réponse mais avec sources`);
    for (const m of q.must_include) if (!q.answer.toLowerCase().includes(m.toLowerCase())) errors.push(`[${c.slug}] qa ${q.id} : must_include « ${m} » absent de la réponse`);
  }

  return {
    cacheVersion: CACHE_VERSION,
    slug: c.slug,
    name: c.name,
    legalName: c.legalName,
    tagline: c.tagline,
    theme: c.theme,
    country: c.country,
    city: c.city,
    foundedYear: c.foundedYear,
    website: c.website,
    stage: c.stage,
    inboxOnly: Boolean(c.inboxOnly),
    round: c.round,
    owner: c.owner,
    documents: manifest,
    variants,
    qa: c.qa.map((q) => ({ id: q.id, question: q.question, answerable: q.answerable, answer: q.answer, sources: cites(q.cites, `qa ${q.id}`), must_include: q.must_include })),
    externalSources: c.externalSources,
    claims,
    portfolio: c.portfolio ? { ...c.portfolio, lpSynthesis: blocks(c.portfolio.lpSynthesis, "portfolio.lpSynthesis") } : null,
    deepDives: c.deepDives.map((d) => ({ target: d.target, conclusion: d.conclusion, blocks: blocks(d.blocks, `deepDive ${d.target}`), next_steps: d.next_steps })),
    team: c.team ?? { comments: [], tasks: [], opinions: [] },
  };
}

/** Écrit un email .eml (MIME multipart) avec, au besoin, une pièce jointe en base64. */
function eml(o: { id: string; from: string; to: string; subject: string; date: string; body: string; attachment?: { filename: string; content: Buffer; type: string } }): string {
  const b = "worms-demo-boundary";
  const head = [`Message-ID: <${o.id}@demo.worms>`, `From: ${o.from}`, `To: ${o.to}`, `Subject: =?UTF-8?B?${Buffer.from(o.subject).toString("base64")}?=`, `Date: ${o.date}`, "MIME-Version: 1.0"];
  const text = ["Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", Buffer.from(o.body).toString("base64").replace(/(.{76})/g, "$1\r\n")];
  if (!o.attachment) return [...head, ...text].join("\r\n") + "\r\n";
  const a = o.attachment;
  return [...head, `Content-Type: multipart/mixed; boundary="${b}"`, "", `--${b}`, ...text, `--${b}`, `Content-Type: ${a.type}; name="${a.filename}"`, "Content-Transfer-Encoding: base64", `Content-Disposition: attachment; filename="${a.filename}"`, "", a.content.toString("base64").replace(/(.{76})/g, "$1\r\n"), `--${b}--`, ""].join("\r\n");
}

/**
 * Emails fictifs de la boîte du fonds : une pièce de data room, un reporting, une lettre d'information,
 * deux decks de sociétés inconnues (fondatrice, banque d'affaires), une société refusée qui revient,
 * une présentation sans pièce jointe, les réponses écrites d'un fondateur.
 */
async function writeDemoEmails() {
  const dir = path.join(ROOT, "demo/emails");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const read = (p: string) => fs.readFileSync(path.join(ROOT, p));
  const to = "Dealflow <dealflow@fonds.example>";
  if (fs.existsSync(path.join(ROOT, "demo/inbox/oriel/11_Revue_independante_credits_2026-10.pdf")))
    fs.writeFileSync(path.join(dir, "01_revue_credits_oriel.eml"), eml({ id: "revue-credits-oriel", from: "Maud Terrier <m.terrier@altiplano-capital.example>", to, subject: "Oriel Carbon : revue indépendante des crédits", date: "Mon, 16 Nov 2026 09:12:00 +0100", body: "Bonjour,\n\nComme convenu, voici la revue indépendante du portefeuille de crédits que nous avons commandée en tant qu'actionnaire d'Oriel Carbon. Les conclusions de la page 1 méritent votre attention avant votre comité.\n\nBien à vous,\nMaud Terrier\nAltiplano Capital", attachment: { filename: "11_Revue_independante_credits_2026-10.pdf", content: read("demo/inbox/oriel/11_Revue_independante_credits_2026-10.pdf"), type: "application/pdf" } }));
  if (fs.existsSync(path.join(ROOT, "demo/inbox/oriel/Reporting_investisseurs_T3_2026.xlsx")))
    fs.writeFileSync(path.join(dir, "02_reporting_t3_oriel.eml"), eml({ id: "reporting-t3-oriel", from: "Clémence Aubrac <clemence@oriel-carbon.example>", to, subject: "Reporting investisseurs T3 2026", date: "Tue, 17 Nov 2026 18:40:00 +0100", body: "Bonjour à tous,\n\nVous trouverez ci-joint notre reporting du troisième trimestre 2026.\n\nBonne lecture,\nClémence", attachment: { filename: "Reporting_investisseurs_T3_2026.xlsx", content: read("demo/inbox/oriel/Reporting_investisseurs_T3_2026.xlsx"), type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } }));
  fs.writeFileSync(path.join(dir, "03_lettre_information.eml"), eml({ id: "lettre-info-climat", from: "La Lettre du Carbone <lettre@lettre-du-carbone.example>", to, subject: "Cette semaine : le marché volontaire après la directive", date: "Wed, 18 Nov 2026 07:00:00 +0100", body: "Votre lettre hebdomadaire. Aucun dossier dans ce message." }));
  // Sociétés et chiffres inventés ; toute ressemblance avec une société existante est fortuite.
  const { deckPdf } = await import("../../scripts/pipeline-decks.mjs");
  const pdf = "application/pdf";
  fs.writeFileSync(path.join(dir, "04_deck_calcine.eml"), eml({ id: "deck-calcine", from: "Inès Morvan <ines@calcine.example>", to, subject: "Calcine : Série A de 9 M€", date: "Wed, 18 Nov 2026 16:05:00 +0100", body: "Bonjour,\n\nJe suis cofondatrice de Calcine. Nous remplaçons une partie du clinker par des argiles calcinées : le ciment émet 40 % de CO2 en moins, sans changer les recettes des cimentiers.\n\nNous levons 9 M€ en Série A pour notre première ligne de calcination. Le deck est en pièce jointe.\n\nBien à vous,\nInès Morvan\nCalcine, Lyon", attachment: { filename: "Calcine_Deck_Serie_A.pdf", type: pdf, content: await deckPdf({ name: "Calcine", round: "Série A de 9 M€", city: "Lyon, France", tagline: "Argiles calcinées qui remplacent une partie du clinker : un ciment à -40 % de CO2.", slides: [["Le problème", ["Le ciment pèse 7 % des émissions mondiales de CO2.", "Le clinker en est la cause principale."]], ["Le produit", ["Des argiles calcinées à 800 °C qui remplacent 30 à 50 % du clinker.", "Aucun changement de recette pour le cimentier."]], ["Traction", ["Deux cimentiers en essais industriels.", "Lettre d'intention pour 40 000 tonnes par an."]], ["Le tour", ["Série A de 9 M€.", "Première ligne de calcination, près de Lyon."]]] }) } }));
  fs.writeFileSync(path.join(dir, "05_teaser_halvard.eml"), eml({ id: "teaser-halvard", from: "Antoine Leclerc <a.leclerc@banque-rive.example>", to, subject: "Mandat : Halvard Robotics, Série B de 20 M€", date: "Thu, 19 Nov 2026 08:20:00 +0100", body: "Bonjour,\n\nNous accompagnons Halvard Robotics dans sa Série B de 20 M€. Halvard conçoit des robots de tri des déchets de chantier, installés dans les centres de tri existants.\n\nVous trouverez le teaser en pièce jointe. La data room ouvre le 1er décembre ; les marques d'intérêt sont attendues avant le 15 décembre.\n\nCordialement,\nAntoine Leclerc\nBanque Rive, Paris", attachment: { filename: "Halvard_Robotics_Teaser.pdf", type: pdf, content: await deckPdf({ name: "Halvard Robotics", round: "Série B de 20 M€", city: "Lille, France", tagline: "Robots de tri des déchets de chantier, installés dans les centres de tri existants.", slides: [["Le problème", ["Les déchets du BTP sont triés à la main, quand ils le sont.", "La réglementation impose 70 % de valorisation."]], ["Le produit", ["Un bras robotisé et un modèle de vision qui reconnaissent bois, plâtre, métaux et inertes.", "Vendu en location, maintenance comprise."]], ["Traction", ["38 robots en service dans 14 centres de tri.", "Revenu de 5,1 M€ en 2025."]], ["Le tour", ["Série B de 20 M€.", "Production en série, ouverture de l'Allemagne."]]] }) } }));
  fs.writeFileSync(path.join(dir, "06_retour_rubblr.eml"), eml({ id: "retour-rubblr", from: "Léna Boyer <lena@rubblr.example>", to, subject: "Rubblr : nos chiffres du troisième trimestre", date: "Thu, 19 Nov 2026 09:02:00 +0100", body: "Bonjour,\n\nVous nous aviez dit de revenir quand le volume mensuel aurait dépassé 50 k€. C'est le cas depuis septembre : 64 k€ en octobre, avec trois nouvelles plateformes de recyclage.\n\nNous ouvrons notre Série A au premier trimestre. Le point d'étape est joint.\n\nBien à vous,\nLéna Boyer\nRubblr", attachment: { filename: "Rubblr_Point_T3_2026.pdf", type: pdf, content: await deckPdf({ name: "Rubblr", round: "Point d'étape, troisième trimestre 2026", city: "Lyon, France", tagline: "Place de marché en ligne pour les granulats recyclés du BTP, avec traçabilité des lots.", slides: [["Volume", ["64 k€ de volume mensuel en octobre 2026, contre 21 k€ un an plus tôt.", "Trois nouvelles plateformes de recyclage depuis juillet."]], ["Clients", ["42 entreprises du BTP achètent chaque mois.", "Panier moyen de 1 500 €."]], ["La suite", ["Série A au premier trimestre 2027.", "Ouverture de la région Auvergne-Rhône-Alpes entière."]]] }) } }));
  fs.writeFileSync(path.join(dir, "07_intro_nuvola.eml"), eml({ id: "intro-nuvola", from: "Julien Marchal <j.marchal@altiplano-capital.example>", to, subject: "Présentation : Nuvola, biochar pour l'agriculture", date: "Thu, 19 Nov 2026 10:15:00 +0100", body: "Bonjour,\n\nJe vous présente Sofia Real, fondatrice de Nuvola. Nuvola transforme les résidus de taille des vignes en biochar, vendu aux exploitations et certifié pour les crédits carbone.\n\nIls lèvent 6 M€ en Série A. Nous regardons le dossier et chercherions un co-investisseur. Sofia vous enverra le deck si vous êtes intéressés.\n\nBien à vous,\nJulien Marchal\nAltiplano Capital" }));
  fs.writeFileSync(path.join(dir, "08_reponses_furrow.eml"), eml({ id: "reponses-furrow", from: "Romain Petit <romain@furrow-ai.example>", to, subject: "Furrow AI : réponses sur la rétention et le payeur", date: "Thu, 19 Nov 2026 11:40:00 +0100", body: "Bonjour,\n\nSuite à notre appel, voici nos réponses écrites sur la rétention des coopératives et sur qui paie l'API.\n\nBien à vous,\nRomain Petit\nFurrow AI", attachment: { filename: "Furrow_Reponses_retention.pdf", type: pdf, content: await deckPdf({ name: "Furrow AI", round: "Réponses aux questions du fonds", city: "Reims, France", tagline: "Recommandations d'azote parcelle par parcelle à partir d'images satellite.", slides: [["Rétention", ["Dix coopératives sur onze ont renouvelé leur contrat en 2026.", "La coopérative sortante a fusionné avec un client existant."]], ["Qui paie", ["La coopérative paie l'API, à l'hectare couvert.", "L'agriculteur ne paie rien : la recommandation arrive dans l'outil qu'il utilise déjà."]]] }) } }));
}

async function main() {
  const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const dumpText = process.argv.includes("--dump");
  // --emails : réécrit seulement les emails d'exemple (demo/emails), sans toucher aux documents ni au cache.
  if (process.argv.includes("--emails")) return writeDemoEmails();
  const companies: CompanySpec[] = [];
  for (const slug of only.length ? only : SLUGS) {
    const file = path.join(ROOT, "demo/companies", `${slug}.ts`);
    if (!fs.existsSync(file)) {
      console.warn(`… ${slug} : pas encore de spécification (${path.relative(ROOT, file)})`);
      continue;
    }
    companies.push((await import(file)).default as CompanySpec);
  }
  const list = companies;
  fs.mkdirSync(path.join(ROOT, "demo/cache"), { recursive: true });
  for (const c of list) {
    const before = errors.length;
    const out = await buildCompany(c);
    const n = errors.length - before;
    if (n === 0) fs.writeFileSync(path.join(ROOT, "demo/cache", `${c.slug}.json`), JSON.stringify(out, null, 1) + "\n");
    const stats = `${out.documents.length} documents, ${out.variants.length} variantes, ${out.qa.length} Q&A, ${out.claims.length} affirmations`;
    console.log(`${n === 0 ? "✓" : "✗"} ${c.slug} — ${stats}${n ? ` — ${n} erreur(s)` : ""}`);
    if (dumpText) {
      for (const d of out.documents) {
        const { pages } = await parseDocument(fs.readFileSync(path.join(ROOT, d.path)), d.filename);
        console.log(`\n===== ${d.key} (${d.filename}) =====`);
        for (const p of pages) console.log(`--- ${p.label} ---\n${p.text}`);
      }
    }
  }
  await writeDemoEmails();
  const index = fs.readdirSync(path.join(ROOT, "demo/cache")).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.replace(".json", ""));
  const ordered = SLUGS.filter((s) => index.includes(s));
  fs.writeFileSync(path.join(ROOT, "demo/cache/index.json"), JSON.stringify({ cacheVersion: CACHE_VERSION, companies: ordered }, null, 1) + "\n");
  if (errors.length) {
    console.error(`\n${errors.length} erreur(s) :\n` + errors.map((e) => " - " + e).join("\n"));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
