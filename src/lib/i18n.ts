/**
 * Langue de l'interface. Le français est la langue source : chaque texte du code est sa propre clé.
 * L'anglais vit dans src/i18n/en.json (texte français → texte anglais). Une clé à trous ({0}, {1}…)
 * est un motif : « Relance de {0} » traduit « Relance de Léna Boyer », et chaque trou est traduit
 * à son tour s'il est lui-même un texte connu (une étape, un statut).
 *
 * La traduction s'applique au rendu : un observateur relit les nœuds de texte et les attributs
 * lisibles (title, placeholder, aria-label, alt) à chaque changement. Ce qui vient des personnes
 * ou des documents (notes, messages, passages, noms) n'est pas une clé et reste tel quel ; une zone
 * marquée translate="no" n'est jamais relue. Le module ne dépend de rien : la visite l'embarque.
 */
export type Locale = "fr" | "en";
export const LOCALES: Locale[] = ["fr", "en"];
export const LOCALE_COOKIE = "worms_lang";
export const isLocale = (v: unknown): v is Locale => v === "fr" || v === "en";

/** La forme d'une clé : espaces insécables ramenées à des espaces simples, blancs réduits. */
export const normalizeKey = (s: string) => s.replace(/[   ]/g, " ").replace(/\s+/g, " ").trim();

type Pattern = { re: RegExp; alt: RegExp; to: string; needle: string; weak: boolean; short: boolean };
export type Translator = { text: (s: string) => string; stats: () => { exact: number; patterns: number } };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ------------------------------ Dates et nombres ------------------------------ */
const MONTHS: [RegExp, string][] = [
  [/^janv(\.|ier)$/, "Jan"], [/^févr(\.|ier)$/, "Feb"], [/^mars$/, "Mar"], [/^avr(\.|il)$/, "Apr"], [/^mai$/, "May"], [/^juin$/, "Jun"],
  [/^juil(\.|let)$/, "Jul"], [/^août$/, "Aug"], [/^sept(\.|embre)$/, "Sep"], [/^oct(\.|obre)$/, "Oct"], [/^nov(\.|embre)$/, "Nov"], [/^déc(\.|embre)$/, "Dec"],
];
const LONG: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December" };
const DAYS: Record<string, string> = { lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday", vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday", "lun.": "Mon", "mar.": "Tue", "mer.": "Wed", "jeu.": "Thu", "ven.": "Fri", "sam.": "Sat", "dim.": "Sun" };
const MONTH_WORD = "janv\\.|janvier|févr\\.|février|mars|avr\\.|avril|mai|juin|juil\\.|juillet|août|sept\\.|septembre|oct\\.|octobre|nov\\.|novembre|déc\\.|décembre";
const DATE_RE = new RegExp(`\\b(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lun\\.|mar\\.|mer\\.|jeu\\.|ven\\.|sam\\.|dim\\.)\\s)?(\\d{1,2}|1er)\\s(${MONTH_WORD})(?:\\s(\\d{4}))?(?:\\s(?:à\\s)?(\\d{1,2})[:h](\\d{2}))?(?![\\p{L}])`, "giu");
const MONTH_YEAR_RE = new RegExp(`(?<![\\d\\p{L}]\\s?)\\b(${MONTH_WORD})\\s(\\d{4})\\b`, "giu");
const month = (w: string) => MONTHS.find(([r]) => r.test(w.toLowerCase()))?.[1] ?? w;

/** Une date ou un nombre écrits à la française, réécrits à l'anglaise. */
export function localizeFormats(s: string): string {
  let out = s.replace(DATE_RE, (_m, wd: string | undefined, d: string, mo: string, y: string | undefined, hh: string | undefined, mm: string | undefined) => {
    const m = month(mo), long = mo.length > 4 && !mo.endsWith(".");
    const day = d === "1er" ? "1" : d;
    const base = `${wd ? `${DAYS[wd.toLowerCase()] ?? wd}, ` : ""}${long ? LONG[m] : m} ${day}${y ? `, ${y}` : ""}`;
    return hh ? `${base}, ${hh}:${mm}` : base;
  });
  // Unités : ETP → FTE.
  out = out.replace(/(\d)(\s|\u00a0)ETP\b/g, "$1$2FTE");
  // Trimestres : T3 2026 → Q3 2026.
  out = out.replace(/\bT([1-4])(\s|\u00a0)(\d{4})\b/g, "Q$1 $3");
  out = out.replace(MONTH_YEAR_RE, (_m, mo: string, y: string) => `${LONG[month(mo)] ?? mo} ${y}`);
  // Nombres : 1 234,5 → 1,234.5 ; 12,5 % → 12.5%.
  out = out.replace(/(\d)[   ](?=\d{3}(?!\d))/g, "$1,").replace(/(\d),(\d)/g, (m, a: string, b: string, i: number, all: string) => (/\d,\d{3}(?!\d)/.test(all.slice(i, i + 5)) && all[i - 1] !== "." ? m : `${a}.${b}`)).replace(/(\d)[   ]%/g, "$1%");
  return out;
}

/** Le traducteur d'un dictionnaire : exact d'abord, puis motifs, puis dates et nombres. Mémorisé. */
export function makeTranslator(dict: Record<string, string>): Translator {
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [k, v] of Object.entries(dict)) {
    if (!v) continue;
    const key = normalizeKey(k);
    if (/\{\d+\}/.test(key)) {
      const parts = key.split(/(\{\d+\})/);
      const lits = parts.filter((p) => !/^\{\d+\}$/.test(p));
      const needle = lits.sort((a, b) => b.length - a.length)[0] ?? "";
      if (!/\p{L}/u.test(needle)) continue;
      const order: number[] = [];
      const re = new RegExp("^" + key.split(/(\{\d+\})/).map((p) => { const m = /^\{(\d+)\}$/.exec(p); if (m) { order.push(Number(m[1])); return "(.*?)"; } return escapeRe(p); }).join("") + "$", "su");
      // Les groupes capturés suivent l'ordre du texte ; la traduction les appelle par leur numéro.
      const to = v.replace(/\{(\d+)\}/g, (_m, n: string) => `\u0000${order.indexOf(Number(n)) + 1}\u0000`);
      // Un motif court pris entre deux trous (« {0} sur {1} ») ne vaut que pour des nombres : sinon il
      // prendrait n'importe quelle phrase contenant « sur ».
      // Un motif court ouvert par un mot (« par {0} ») ne prend qu'un nom, une date ou un nombre.
      const short = lits.join("").replace(/[^\p{L}]/gu, "").length < 6;
      const weak = short && /^\{\d+\}/.test(key) && /\{\d+\}$/.test(key);
      // Variante gourmande du premier trou : « Deck reçu 9 j » se coupe en « Deck reçu » et « 9 ».
      const alt = new RegExp(re.source.replace("(.*?)", "(.*)"), "su");
      patterns.push({ re, alt, to, needle, weak, short });
    } else exact.set(key, v);
  }
  // Les motifs les plus longs d'abord : le plus précis gagne.
  patterns.sort((a, b) => b.needle.length - a.needle.length || b.re.source.length - a.re.source.length);
  const memo = new Map<string, string>();

  const core = (key: string, depth: number): string | null => {
    const hit = exact.get(key);
    if (hit !== undefined) return hit;
    // Un libellé mis en minuscule dans une phrase (« en phase 1 ») se traduit comme le libellé.
    const up = key.charAt(0).toUpperCase() + key.slice(1);
    if (up !== key && exact.has(up)) { const v = exact.get(up)!; return /^[A-Z][a-z]/.test(v) && !/^[A-Z][a-z]*[A-Z]/.test(v) ? v.charAt(0).toLowerCase() + v.slice(1) : v; }
    // Un morceau qui commence par un séparateur (« · dans 6 jours ») : le séparateur reste, la suite se traduit.
    const lead = /^([·,—–:;(]\s*)(.+)$/su.exec(key);
    if (lead && depth < 3) { const r = core(lead[2], depth + 1); if (r !== null) return lead[1] + r; }
    // « Texte : » et « Texte. » se traduisent comme « Texte ».
    const tail = /^(.*?)(\s*[:.…]|\s*\?)$/.exec(key);
    if (tail && exact.has(tail[1])) return exact.get(tail[1])! + tail[2].replace(/^\s+/, "");
    // Un long passage est du contenu (une analyse, un email) : pas de motif, et pas de risque de
    // retour arrière sans fin dans les expressions.
    if (depth > 6 || key.length > 400) return null;
    for (const p of patterns) {
      if (p.needle && !key.includes(p.needle)) continue;
      const known = (g: string) => exact.has(normalizeKey(g));
      const fits = (m: RegExpExecArray) => !(p.weak && m.slice(1).some((g) => /\p{L}/u.test(g ?? "") && !known(g ?? "")))
        && !(p.short && m.slice(1).some((g) => /\p{L}/u.test(g ?? "") && !known(g ?? "") && (!/^\s*[\p{Lu}\d«"@#(]/u.test(g ?? "") || /[·,:;—→]\s*$|^\s*[·,:;—→]/.test(g ?? ""))));
      let m: RegExpExecArray | null = null;
      try {
        m = p.re.exec(key);
        if (m && !fits(m)) { m = p.alt.exec(key); if (m && !fits(m)) m = null; }
      } catch { m = null; }
      if (!m) continue;
      return p.to.replace(/\u0000(\d+)\u0000/g, (_x, i: string) => piece(m[Number(i)] ?? "", depth + 1));
    }
    return null;
  };

  /**
   * Ce qu'un trou a capturé. Deux trous côte à côte ({0}{1}) peuvent avoir mal partagé le texte :
   * on essaie alors chaque coupure à un séparateur, la partie droite devant être une clé connue.
   */
  const piece = (v: string, depth: number): string => {
    const lead = /^\s*/.exec(v)![0], trail = /\s*$/.exec(v)![0], t = v.trim();
    if (!t) return v;
    const whole = core(t, depth);
    if (whole !== null) return lead + whole + trail;
    // Une liste (« Deck reçu 9 j, Phase 1 6 j ») : chaque élément connu, ou rien.
    const items = t.split(/(, | → | · | — )/);
    if (items.length > 1) {
      const tr = items.map((x, i) => (i % 2 || !/\p{L}/u.test(x) ? localizeFormats(x) : core(x, depth)));
      if (tr.every((x) => x !== null)) return lead + tr.join("") + trail;
    }
    for (const m of t.matchAll(/, | · | — | \(/g)) {
      const left = t.slice(0, m.index), right = t.slice(m.index);
      const r = core(right.trim(), depth);
      if (r === null) continue;
      const l = depth < 4 ? piece(left, depth + 1) : localizeFormats(left);
      return lead + l + /^\s*/.exec(right)![0] + r + trail;
    }
    return lead + localizeFormats(t) + trail;
  };

  const text = (s: string): string => {
    const cached = memo.get(s);
    if (cached !== undefined) return cached;
    // Plusieurs lignes (une infobulle qui liste) : chaque ligne se traduit seule.
    if (s.includes("\n")) return s.split("\n").map(text).join("\n");
    const key = normalizeKey(s);
    let out = /\p{L}/u.test(key) ? s : localizeFormats(s);
    if (key && /\p{L}/u.test(key)) {
      const t = core(key, 0);
      if (t !== null) {
        const lead = /^\s*/.exec(s)![0], trail = /\s*$/.exec(s)![0];
        out = lead + t + trail;
      } else if (/^(.+?) : (.+)$/su.test(key) && (() => { const [, l, r] = /^(.+?) : (.+)$/su.exec(key)!; return exact.has(l) && (!/\p{L}/u.test(r) || core(r, 1) !== null); })()) {
        // « Libellé : valeur » : le libellé connu se traduit, la valeur aussi si elle est un texte connu.
        const [, l, r] = /^(.+?) : (.+)$/su.exec(key)!;
        out = `${exact.get(l)}: ${/\p{L}/u.test(r) ? core(r, 1) : localizeFormats(r)}`;
      } else {
        // Des morceaux joints par un séparateur (« Deck · Finance ») : chacun se traduit seul.
        const parts = s.split(/(\s[·—→]\s)/);
        out = parts.length > 1 ? parts.map((part, i) => (i % 2 ? part : text(part))).join("") : localizeFormats(s);
      }
    }
    if (memo.size > 20000) memo.clear();
    memo.set(s, out);
    return out;
  };
  return { text, stats: () => ({ exact: exact.size, patterns: patterns.length }) };
}

/* ------------------------------ Application au rendu ------------------------------ */
const ATTRS = ["title", "placeholder", "aria-label", "alt", "aria-description"];
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT"]);

/**
 * Traduit un sous-arbre et le garde traduit : chaque ajout, chaque texte changé repasse par le
 * dictionnaire. Les textes déjà produits sont retenus pour ne pas être relus. Rend la fonction d'arrêt.
 */
export function translateDom(root: Node, tr: Translator): () => void {
  const produced = new WeakMap<Node, string>();
  const attrDone = new WeakMap<Element, Map<string, string>>();
  const blocked = (el: Element | null) => {
    for (let e = el; e; e = e.parentElement) {
      if (SKIP_TAGS.has(e.tagName)) return true;
      if (e.getAttribute("translate") === "no" || (e as HTMLElement).isContentEditable) return true;
    }
    return false;
  };
  const doText = (n: Text) => {
    const v = n.nodeValue ?? "";
    if (produced.get(n) === v || !/\p{L}|\d[,\u00a0\u202f]\d/u.test(v)) return;
    if (blocked(n.parentElement)) return;
    const t = tr.text(v);
    produced.set(n, t);
    if (t !== v) n.nodeValue = t;
  };
  const doAttrs = (el: Element) => {
    let done = attrDone.get(el);
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v || done?.get(a) === v) continue;
      // Un champ de saisie garde son contenu, mais son libellé et son indication se traduisent.
      if (el.getAttribute("translate") === "no" || blocked(el.parentElement)) return;
      const t = tr.text(v);
      if (!done) attrDone.set(el, (done = new Map()));
      done.set(a, t);
      if (t !== v) el.setAttribute(a, t);
    }
    if (el instanceof HTMLInputElement && (el.type === "submit" || el.type === "button") && el.value) {
      const t = tr.text(el.value);
      if (t !== el.value) el.value = t;
    }
  };
  const walk = (n: Node) => {
    if (n.nodeType === 3) return doText(n as Text);
    if (n.nodeType !== 1 && n.nodeType !== 9 && n.nodeType !== 11) return;
    if (n.nodeType === 1) {
      const el = n as Element;
      if (el.getAttribute("translate") === "no") return;
      doAttrs(el);
      if (SKIP_TAGS.has(el.tagName)) return;
    }
    for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
  };
  walk(root);
  if (typeof document !== "undefined" && document.title) {
    const t = tr.text(document.title);
    if (t !== document.title) document.title = t;
  }
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") doText(r.target as Text);
      else if (r.type === "attributes") doAttrs(r.target as Element);
      else r.addedNodes.forEach(walk);
    }
    if (typeof document !== "undefined") {
      const t = tr.text(document.title);
      if (t !== document.title) document.title = t;
    }
  });
  mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  const head = typeof document !== "undefined" ? document.querySelector("title") : null;
  if (head) mo.observe(head, { subtree: true, childList: true, characterData: true });
  return () => mo.disconnect();
}
