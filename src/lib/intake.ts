/**
 * Lecture d'un deck à l'ajout d'une startup : ce qui peut pré-remplir la fiche, lu dans le texte
 * du document, page par page. Règles simples et vérifiables ; chaque valeur dit la page où elle
 * a été lue. Rien n'est deviné hors du texte : un champ sans indice reste vide.
 */

export type Found = { value: string; page: number | null; from: "deck" | "fichier" | "exemple" };
export type DeckFacts = { name?: Found; website?: Found; tagline?: Found; theme?: Found; city?: Found; round?: Found; amount?: Found };
type Page = { text: string };

const CITIES = ["Paris", "Lyon", "Marseille", "Toulouse", "Bordeaux", "Lille", "Nantes", "Rennes", "Grenoble", "Montpellier", "Strasbourg", "Nice", "Reims", "Rouen", "Clermont-Ferrand", "Dijon", "Angers", "Tours", "Brest", "Metz", "Nancy", "Caen", "Orléans", "Limoges", "Poitiers", "Roubaix", "Berlin", "Munich", "Londres", "London", "Amsterdam", "Bruxelles", "Brussels", "Madrid", "Barcelone", "Barcelona", "Milan", "Lisbonne", "Lisbon", "Copenhague", "Stockholm", "Zurich", "Genève", "Geneva", "Luxembourg", "Dublin", "Vienne", "Helsinki", "Oslo", "Varsovie"];

const THEME_WORDS: Record<string, RegExp> = {
  industrie: /\b(industri\w*|usines?|manufactur\w*|robot\w*|cobots?|automatisation|automation|maintenance)\b/gi,
  construction: /\b(b[âa]timent\w*|construction|chantiers?|r[ée]novation|immobili\w*|building)\b/gi,
  agrifood: /\b(agricult\w*|agri\w*|alimentai\w*|farm\w*|food|[ée]levage|cultures?)\b/gi,
  environnement: /\b(carbone|climat\w*|co2|biodiversit[ée]|environnement\w*|d[ée]chets|pollution|emissions?)\b/gi,
  energie: /\b([ée]nergie\w*|energy|solaire|photovolta\w*|[ée]olien\w*|batteri\w*|hydrog[èe]ne|r[ée]seau [ée]lectrique)\b/gi,
  mobilite: /\b(mobilit[ée]\w*|transports?|v[ée]hicules?|logistique|flottes?|autocars?|v[ée]los?)\b/gi,
  eau: /\b(eau|water|fuites?|assainissement|irrigation)\b/gi,
  circulaire: /\b(recycl\w*|r[ée]emploi|circulai\w*|seconde main|upcycl\w*)\b/gi,
  sante: /\b(sant[ée]|m[ée]dic\w*|patients?|h[ôo]pita\w*|soins?|health\w*|clinique\w*)\b/gi,
  education: /\b([ée]ducati\w*|formation|[ée]l[èe]ves?|enseign\w*|learning)\b/gi,
  inclusion: /\b(inclusi\w*|insertion|handicap\w*|pr[ée]carit[ée]|accessibilit[ée])\b/gi,
};
const NOT_SITES = /(linkedin|twitter|x\.com|facebook|instagram|youtube|gmail|google|notion|calendly|docsend|example\.org)/i;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const lines = (t: string) => t.split("\n").map(clean).filter(Boolean);

/** Nom tiré du nom de fichier : « Prensilia-DECK.pdf » → « Prensilia ». */
export function nameFromFilename(filename: string): string {
  return clean(filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\b(deck|pitch|teaser|pr[ée]sentation|investisseurs?|investors?|s[ée]rie [a-e]|series [a-e]|seed|v\d+|final|20\d\d[\d .-]*)\b/gi, " ")) || "";
}

export function readDeck(pages: Page[], filename: string): DeckFacts {
  const out: DeckFacts = {};
  const at = (re: RegExp): { m: RegExpExecArray; page: number } | null => {
    for (let i = 0; i < pages.length; i++) {
      re.lastIndex = 0;
      const m = re.exec(pages[i].text);
      if (m) return { m, page: i + 1 };
    }
    return null;
  };
  const first = lines(pages[0]?.text ?? "");
  const fromFile = nameFromFilename(filename);
  // Nom : la première ligne de la couverture si elle est courte et reprend le nom du fichier, sinon le fichier.
  const cover = first.find((l) => l.length <= 40 && /[A-Za-zÀ-ÿ]/.test(l));
  if (cover && fromFile && cover.toLowerCase().includes(fromFile.toLowerCase().split(" ")[0])) out.name = { value: cover.replace(/\s*[—–|:-].*$/, ""), page: 1, from: "deck" };
  else if (fromFile) out.name = { value: fromFile.replace(/\b\w/g, (c) => c.toUpperCase()), page: null, from: "fichier" };
  else if (cover) out.name = { value: cover, page: 1, from: "deck" };

  const site = (() => {
    for (let i = 0; i < pages.length; i++) {
      for (const m of pages[i].text.matchAll(/\b((?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]{1,40}\.(?:com|fr|io|eu|co|ai|tech|org|net|de|uk|es|it|be|ch|example))\b/gi)) {
        if (!NOT_SITES.test(m[1]) && !/@/.test(pages[i].text.slice(Math.max(0, (m.index ?? 0) - 1), m.index))) return { v: m[1], page: i + 1 };
      }
    }
    return null;
  })();
  if (site) out.website = { value: /^https?:\/\//.test(site.v) ? site.v : `https://${site.v.replace(/^www\./, "www.")}`, page: site.page, from: "deck" };

  // Accroche : la première phrase de la couverture qui n'est pas le nom.
  const tag = first.find((l) => l !== cover && l.length >= 20 && l.length <= 160 && !/(confidentiel|confidential|©|www\.|https?:)/i.test(l));
  if (tag) out.tagline = { value: tag, page: 1, from: "deck" };

  const r = at(/\b(?:s[ée]rie|series)\s+([A-E])\b/gi);
  const seed = r ? null : at(/\bseed\b/gi);
  if (r) out.round = { value: `Série ${r.m[1].toUpperCase()}`, page: r.page, from: "deck" };
  else if (seed) out.round = { value: "Seed", page: seed.page, from: "deck" };

  // Montant du tour : seulement sur une ligne qui parle de levée ou de tour, jamais un chiffre d'affaires.
  const amount = (() => {
    for (let i = 0; i < pages.length; i++)
      for (const l of lines(pages[i].text)) {
        if (!/(lev[ée]e|l[eè]ve|recherch|raise|tour|round|s[ée]rie|series|seed|financement)/i.test(l)) continue;
        const m = /(\d{1,3}(?:[.,]\d)?)\s?(?:M€|M ?EUR|millions? d'euros|M\$)/i.exec(l);
        if (m) return { v: m[1].replace(".", ","), page: i + 1 };
      }
    return null;
  })();
  if (amount) out.amount = { value: amount.v, page: amount.page, from: "deck" };

  const city = (() => {
    for (let i = 0; i < pages.length; i++) for (const c of CITIES) if (new RegExp(`\\b${c}\\b`).test(pages[i].text)) return { c, page: i + 1 };
    return null;
  })();
  if (city) out.city = { value: city.c === "London" ? "Londres" : city.c === "Brussels" ? "Bruxelles" : city.c, page: city.page, from: "deck" };

  const all = pages.map((p) => p.text).join("\n");
  const scores = Object.entries(THEME_WORDS).map(([k, re]) => [k, (all.match(re) ?? []).length] as const).sort((x, y) => y[1] - x[1]);
  if (scores[0] && scores[0][1] >= 2) {
    const page = pages.findIndex((p) => { THEME_WORDS[scores[0][0]].lastIndex = 0; return THEME_WORDS[scores[0][0]].test(p.text); });
    out.theme = { value: scores[0][0], page: page >= 0 ? page + 1 : null, from: "deck" };
  }
  return out;
}

