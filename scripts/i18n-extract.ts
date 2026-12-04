/**
 * Relève les textes d'interface en français : textes JSX, chaînes et gabarits du code de l'application
 * et de la visite (artifact/app.js), questions de la thèse. Un gabarit devient un motif à trous
 * ({0}, {1}…). Le relevé est large : une chaîne de code relevée par erreur ne coûte qu'une ligne de
 * dictionnaire, une phrase oubliée resterait en français à l'écran.
 *
 *   npx tsx scripts/i18n-extract.ts            → écrit src/i18n/strings.json (clé → fichiers)
 *   npx tsx scripts/i18n-extract.ts --check    → échoue si une clé manque dans src/i18n/en.json
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { normalizeKey } from "../src/lib/i18n";

const ROOT = path.resolve(__dirname, "..");
// Le jeu d'exemple (personnes, messages, tâches semées) est du contenu : il reste dans sa langue.
// La configuration du fonds parle à qui installe Worms, en anglais : rien à traduire.
const SKIP_FILES = [/src\/server\/db\/schema\.ts$/, /src\/server\/fund-config\.ts$/, /src\/lib\/fund-theme\.ts$/, /src\/server\/seed\.ts$/, /src\/lib\/i18n\.ts$/, /src\/i18n\//, /\.test\.ts$/];
const SKIP_ATTRS = new Set(["className", "href", "id", "key", "htmlFor", "type", "role", "name", "src", "style", "autoComplete", "method", "action", "rel", "target", "lang", "dir", "inputMode", "accept", "encType", "viewBox", "d", "fill", "stroke", "strokeLinecap", "strokeLinejoin", "transform", "points", "pattern", "variant", "tone", "size", "side", "align", "mode", "kind", "as", "form", "data-theme", "data-src", "data-stage", "data-act", "data-form", "data-tab"]);
const SKIP_CALLS = new Set(["cn", "clsx", "require", "import", "audit", "eq", "ne", "like", "ilike", "sql", "fetch", "querySelector", "querySelectorAll", "getElementById", "addEventListener", "removeEventListener", "getAttribute", "setAttribute", "startsWith", "endsWith", "includes", "split", "join", "replace", "replaceAll", "match", "test", "get", "set", "has", "delete", "redirect", "revalidatePath", "newId", "index", "uniqueIndex", "text", "integer", "boolean", "jsonb", "timestamp", "vector", "real", "pgTable", "log", "warn", "error", "info", "debug", "mkdtemp", "readFileSync", "writeFileSync", "join", "resolve", "env", "getItem", "setItem", "removeItem", "matchMedia", "createElement", "closest", "$", "$$", "I", "toLocaleDateString", "toLocaleString", "toLocaleTimeString", "Intl.NumberFormat", "NumberFormat", "DateTimeFormat", "localeCompare"]);

const LETTER = /\p{L}/u;
/** Un texte d'interface, pas un identifiant, une classe CSS, un chemin ou une clé technique. */
export function looksLikeText(raw: string, jsx = false): boolean {
  const s = raw.replace(/\{\d+\}/g, " ").trim();
  if (!s || !LETTER.test(s)) return false;
  if (s.length === 1 && !/\{\d+\}/.test(raw)) return false;
  // Un texte JSX est toujours de l'interface, même d'un seul mot (« vous », « sur »).
  if (jsx) return !/^[MmLlHhVvCcSsQqTtAaZz0-9\s.,-]+$/.test(s);
  if (/^(https?:|mailto:|data:|#|\/|\.\/|\.\.\/|@\/|node:)/.test(s)) return false;
  if (/^[\w.+-]+@[\w.-]+$/.test(s)) return false;
  const holes = /\{\d+\}/.test(raw);
  if (/^[a-z0-9_.:/-]+$/.test(s) && !/[ ']/.test(s) && !(holes && /^\p{L}+$/u.test(s))) return false; // identifiants, clés, classes isolées
  if (/^[A-Z0-9_]+$/.test(s)) return false; // CONSTANTES
  if (/^[a-z]+[A-Z]\w*$/.test(s)) return false; // camelCase
  if (/^[\w-]+\/[\w.+-]+$/.test(s)) return false; // types MIME
  // Listes de classes Tailwind : plusieurs jetons, tous de forme utilitaire.
  const tokens = s.split(/\s+/);
  const util = /^(!?[a-z0-9]+:)*-?[a-z]+(-[\w.[\]/%#(),]+)*(\/\d+)?$|^\[.*\]$|^[a-z-]+-\[.*\]$/;
  const BARE = /^(flex|grid|block|hidden|inline|contents|relative|absolute|fixed|sticky|static|truncate|tnum|italic|underline|uppercase|lowercase|capitalize|grow|shrink|group|peer|container|prose|transition|antialiased|invisible|visible|isolate|caret|fold|show-src|gutter|menu|label)$/;
  if (tokens.length > 1 && tokens.every((t) => util.test(t) && !/[A-ZÀ-Ý]/.test(t)) && tokens.some((t) => /[-:[/]/.test(t) || BARE.test(t)) && !/[àâçéèêëîïôûùüÿœ]/.test(s)) return false;
  if (/^[\w-]+(\s[\w-]+)*$/.test(s) && tokens.some((t) => /^(flex|grid|text|bg|border|rounded|px|py|mt|mb|p|m|w|h|gap|items|justify|font|leading|tracking|shadow|ring|transition|hover|focus|inline|block|hidden|absolute|relative|sr|size|min|max|overflow|z|top|left|right|bottom|opacity|animate|space|divide|col|row|order|self|place|object|cursor|select|pointer|truncate|tnum|shrink|grow)(-|$)/.test(t)) && !/[àâçéèêëîïôûùüÿœ]/.test(s) && !/^[A-ZÀ-Ý]/.test(s)) return false;
  if (/^[\d\s.,:%+-]+$/.test(s)) return false;
  if (/^[MmLlHhVvCcSsQqTtAaZz0-9\s.,-]+$/.test(s)) return false; // tracés SVG
  if (/^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/.test(s)) return false;
  if (/^[a-z][\w-]*(\s[a-z][\w-]*)*$/.test(s) && !/[àâçéèêëîïôûùüÿœ']/.test(s) && s.split(" ").length === 1 && !/\{\d+\}/.test(raw)) return false;
  return true;
}

const ENTITIES: Record<string, string> = { apos: "'", quot: '"', amp: "&", lt: "<", gt: ">", nbsp: " ", rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", hellip: "…", middot: "·", mdash: "—", ndash: "–", thinsp: " ", times: "×", rarr: "→", larr: "←" };
const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e] ?? m));
/** Le blanc d'un texte JSX, comme React le rend : lignes rognées, jointes par une espace. */
const jsxWhitespace = (s: string) => s.split(/\r?\n/).map((l, i, a) => (i === 0 ? l.replace(/\s+$/, a.length > 1 ? "" : "$&") : i === a.length - 1 ? l.replace(/^\s+/, "") : l.trim())).filter((l, i, a) => l !== "" || i === 0 || i === a.length - 1).join(" ");

const found = new Map<string, Set<string>>();
function add(raw: string, where: string, jsx = false) {
  let n = 0;
  const key = normalizeKey(/\{\d+\}/.test(raw) ? raw : raw.replace(/\{[a-z]+\}/g, () => `{${n++}}`));
  if (!looksLikeText(key, jsx)) return;
  if (!found.has(key)) found.set(key, new Set());
  found.get(key)!.add(where);
}

/** Les textes d'un morceau de HTML écrit en gabarit (la visite) : texte entre balises et attributs lisibles. */
function addHtml(html: string, where: string) {
  for (const m of html.matchAll(/\s(?:title|placeholder|aria-label|alt|data-tip)="([^"]*)"/g)) addSegment(m[1], where);
  const noAttrs = html.replace(/<[^>]*>/g, "\u0001");
  for (const seg of noAttrs.split("\u0001")) addSegment(seg, where);
}
/** Un segment où les trous sont notés \u0000n\u0000 : renuméroté de 0, rogné. */
function addSegment(seg: string, where: string) {
  let n = 0;
  const text = decode(seg).replace(/\u0000\d+\u0000/g, () => `{${n++}}`);
  // Un trou isolé au bord ne porte aucun texte : on le retire pour garder la phrase.
  const renum = (t: string) => { let k = 0; return t.replace(/\{\d+\}/g, () => `{${k++}}`); };
  const full = text.trim();
  if (!full) return;
  add(renum(full), where);
  // Un trou au bord peut être une balise (une icône, une pastille) : le texte seul est aussi une clé.
  const inner = full.replace(/^(\{\d+\}\s*)+/, "").replace(/(\s*\{\d+\})+$/, "");
  if (inner !== full) add(renum(inner), where);
  // Dans la visite, un trou au milieu peut aussi être une balise : chaque morceau d'au moins deux mots.
  if (tourMode) for (const piece of full.split(/\{\d+\}/)) if (piece.trim().split(/\s+/).length >= 2) add(piece.trim(), where);
}
let tourMode = false;

function visit(file: string, isTour: boolean) {
  const code = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") || file.endsWith(".js") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rel = path.relative(ROOT, file);
  const where = (n: ts.Node) => `${rel}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;

  const skipped = (n: ts.Node): boolean => {
    for (let p: ts.Node | undefined = n.parent, child: ts.Node = n; p; child = p, p = p.parent) {
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isImportTypeNode(p) || ts.isLiteralTypeNode(p)) return true;
      if (ts.isJsxAttribute(p)) { const name = p.name.getText(sf); return SKIP_ATTRS.has(name) || name.startsWith("data-") && name !== "data-tip"; }
      if (ts.isPropertyAssignment(p) && p.name === child) return true;
      if (ts.isPropertyAssignment(p) && /^(className|class|href|key|id|type|icon|tone|variant|value|status|stage|kind|role|agent|action|category|mode|origin|importance|sev|severity|path|url|slug|format|unit|color|cls)$/.test(p.name.getText(sf)) && !LETTER.test("")) {
        if (/^(className|class|href|key|id|type|icon|tone|variant|path|url|slug|cls|color)$/.test(p.name.getText(sf))) return true;
      }
      if (ts.isCallExpression(p)) {
        const callee = p.expression.getText(sf).split(".").pop()!;
        if (SKIP_CALLS.has(callee) || SKIP_CALLS.has(p.expression.getText(sf))) return true;
        if (/^new Error|Error$/.test(callee)) return true;
        return false;
      }
      if (ts.isNewExpression(p)) { const callee = p.expression.getText(sf); return callee === "Error" || callee === "RegExp" || callee === "URL" || callee === "Date" || callee === "Set" && false; }
      if (ts.isElementAccessExpression(p)) return true;
      if (ts.isCaseClause(p) && p.expression === child) return true;
      if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
      if (ts.isTaggedTemplateExpression(p)) return true;
      if (ts.isJsxExpression(p) || ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p) || ts.isVariableDeclaration(p) || ts.isReturnStatement(p) || ts.isArrayLiteralExpression(p) || ts.isConditionalExpression(p) || ts.isBinaryExpression(p) || ts.isParenthesizedExpression(p) || ts.isArrowFunction(p) || ts.isObjectLiteralExpression(p) || ts.isPropertyAssignment(p) || ts.isTemplateSpan(p) || ts.isTemplateExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isSpreadElement(p) || ts.isNonNullExpression(p) || ts.isShorthandPropertyAssignment(p) || ts.isParameter(p) || ts.isPropertyAccessExpression(p)) continue;
      if (ts.isExpressionStatement(p) || ts.isBlock(p) || ts.isSourceFile(p) || ts.isFunctionDeclaration(p) || ts.isIfStatement(p) || ts.isThrowStatement(p)) return false;
    }
    return false;
  };

  /** Une chaîne posée dans du JSX (« {n > 1 ? "dossiers" : "dossier"} ») ou passée à plural() s'affiche telle quelle. */
  const shownInJsx = (n: ts.Node): boolean => {
    for (let p: ts.Node | undefined = n.parent; p; p = p.parent) {
      if (ts.isJsxExpression(p)) return !ts.isJsxAttribute(p.parent);
      if (ts.isCallExpression(p)) return /^(plural|pl)$/.test(p.expression.getText(sf));
      if (!(ts.isConditionalExpression(p) || ts.isParenthesizedExpression(p) || ts.isBinaryExpression(p))) return false;
    }
    return false;
  };

  const templateText = (t: ts.TemplateExpression) => {
    let s = t.head.text, i = 0;
    for (const span of t.templateSpans) s += `\u0000${i++}\u0000` + span.literal.text;
    return s;
  };

  const walk = (n: ts.Node) => {
    if (ts.isJsxText(n)) {
      const t = jsxWhitespace(decode(n.text));
      if (t.trim()) add(t.trim(), where(n), true);
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (!skipped(n)) {
        if (isTour && /<\/?[a-z][^>]*>/i.test(n.text)) addHtml(n.text, where(n));
        else add(n.text, where(n), shownInJsx(n));
      }
    } else if (ts.isTemplateExpression(n)) {
      if (!skipped(n)) {
        const s = templateText(n);
        if (/<\/?[a-z][^>]*>/i.test(s)) addHtml(s, where(n));
        else addSegment(s, where(n));
      }
      // Les gabarits imbriqués dans les trous sont relevés à leur tour.
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
}

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return files(p);
    return /\.(tsx?|js)$/.test(e.name) && !SKIP_FILES.some((r) => r.test(p)) ? [p] : [];
  });
}

export function extract() {
  found.clear();
  for (const f of files(path.join(ROOT, "src"))) visit(f, false);
  tourMode = true;
  visit(path.join(ROOT, "artifact/app.js"), true);
  tourMode = false;
  // La thèse du fonds : ses questions et ses choix s'affichent tels quels.
  const thesis = JSON.parse(fs.readFileSync(path.join(ROOT, "config/thesis.json"), "utf8"));
  const walkJson = (v: unknown, where: string) => {
    if (typeof v === "string") add(v, where);
    else if (Array.isArray(v)) v.forEach((x) => walkJson(x, where));
    else if (v && typeof v === "object") Object.values(v).forEach((x) => walkJson(x, where));
  };
  walkJson(thesis, "config/thesis.json");
  return found;
}

/* ------------------------------ Analyses de la démo ------------------------------ */

/**
 * Ce que Worms a écrit dans le jeu d'exemple : analyses d'Oriel (fiche, synthèse, mémo, points
 * creusés, recoupement, questions-réponses, versions), descriptions des dossiers, fil des
 * participations, rôles et conditions de la mémoire. Les passages cités, les extraits et titres des
 * sources externes et les noms de documents restent dans leur langue : la traçabilité tient au
 * texte d'origine.
 */
const DEMO_SKIP = new Set(["quote", "docKey", "kind", "key", "id", "url", "path", "sha256", "filename", "date", "category", "severity", "status", "topic", "theme", "stage", "owner", "by", "assignee", "target", "requires", "must_include", "excerpt", "body", "publisher", "period", "company_name", "name", "legalName", "slug", "website", "country", "city", "trend", "company", "email", "logo", "logoUrl", "text_hash", "hash", "unit"]);
export function extractDemo() {
  const out = new Map<string, Set<string>>();
  const put = (v: string, where: string) => {
    const k = normalizeKey(v);
    if (!k || !/\p{L}/u.test(k) || /^[a-z0-9_.:/-]+$/.test(k)) return;
    if (!out.has(k)) out.set(k, new Set());
    out.get(k)!.add(where);
  };
  const walk = (v: unknown, where: string, field = "", skipAll = false) => {
    if (typeof v === "string") { if (!skipAll) put(v, `${where}:${field}`); return; }
    if (Array.isArray(v)) return v.forEach((x) => walk(x, where, field, skipAll));
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      // Les sources externes et les documents sont des pièces : on ne traduit que ce qui les décrit.
      const skip = skipAll || DEMO_SKIP.has(k) || k === "externalSources" || k === "documents" || k === "external" || k === "team" || k === "sources" || k === "deck_source";
      walk(x, where, k, skip);
    }
  };
  const cache = path.join(ROOT, "demo/cache");
  for (const f of fs.readdirSync(cache).filter((x) => x.endsWith(".json") && x !== "index.json")) walk(JSON.parse(fs.readFileSync(path.join(cache, f), "utf8")), `demo/cache/${f}`);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PIPELINE } = require("../demo/pipeline") as typeof import("../demo/pipeline");
  for (const p of PIPELINE) {
    put(p.tagline, "demo/pipeline.ts:tagline"); put(p.origin, "demo/pipeline.ts:origin");
    for (const e of p.portfolio?.events ?? []) for (const k of ["title", "body", "place", "source"] as const) if (e[k]) put(e[k]!, `demo/pipeline.ts:${k}`);
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PEOPLE, COMPANIES } = require("../demo/memory") as typeof import("../demo/memory");
  for (const p of PEOPLE) { put(p.role, "demo/memory.ts:role"); for (const t of p.tags ?? []) put(t, "demo/memory.ts:tags"); for (const k of p.known ?? []) put(k.how, "demo/memory.ts:known"); }
  for (const c of COMPANIES) { for (const t of c.tags ?? []) put(t, "demo/memory.ts:tags"); if (c.revisit) put(c.revisit.condition, "demo/memory.ts:revisit"); }
  return out;
}

if (require.main === module) {
  const all = extract();
  const out = path.join(ROOT, "src/i18n/strings.json");
  const enPath = path.join(ROOT, "src/i18n/en.json");
  const en: Record<string, string> = fs.existsSync(enPath) ? JSON.parse(fs.readFileSync(enPath, "utf8")) : {};
  const missing = [...all.keys()].filter((k) => !(k in en));
  if (process.argv.includes("--check")) {
    if (missing.length) {
      console.error(`✗ ${missing.length} texte${missing.length > 1 ? "s" : ""} sans traduction anglaise (npx tsx scripts/i18n-extract.ts, puis compléter src/i18n/en.json) :`);
      for (const k of missing.slice(0, 30)) console.error(`  « ${k} »  ${[...all.get(k)!][0]}`);
      process.exit(1);
    }
    console.log(`✓ ${all.size} textes d'interface, tous traduits en anglais.`);
    const demo = extractDemo();
    const enDemo: Record<string, string> = JSON.parse(fs.readFileSync(path.join(ROOT, "src/i18n/en-demo.json"), "utf8"));
    const lack = [...demo.keys()].filter((k) => !(k in enDemo) && !(k in en));
    if (lack.length) {
      console.error(`✗ ${lack.length} texte${lack.length > 1 ? "s" : ""} du jeu d'exemple sans traduction (npm run i18n, puis compléter src/i18n/en-demo.json) :`);
      for (const k of lack.slice(0, 20)) console.error(`  « ${k.slice(0, 120)} »  ${[...demo.get(k)!][0]}`);
      process.exit(1);
    }
    console.log(`✓ ${demo.size} textes du jeu d'exemple, tous traduits en anglais.`);
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const sorted = Object.fromEntries([...all.entries()].sort(([a], [b]) => a.localeCompare(b, "fr")).map(([k, v]) => [k, [...v].slice(0, 3)]));
    fs.writeFileSync(out, JSON.stringify(sorted, null, 1) + "\n");
    console.log(`${all.size} textes relevés · ${missing.length} sans traduction → ${path.relative(ROOT, out)}`);
    const demo = extractDemo();
    const demoPath = path.join(ROOT, "src/i18n/en-demo.json");
    const enDemo: Record<string, string> = fs.existsSync(demoPath) ? JSON.parse(fs.readFileSync(demoPath, "utf8")) : {};
    const lack = [...demo.keys()].filter((k) => !(k in enDemo) && !(k in en));
    fs.writeFileSync(path.join(ROOT, "src/i18n/demo-strings.json"), JSON.stringify(Object.fromEntries([...demo.entries()].map(([k, v]) => [k, [...v].slice(0, 2)])), null, 1) + "\n");
    console.log(`${demo.size} textes du jeu d'exemple · ${lack.length} sans traduction → src/i18n/demo-strings.json`);
  }
}
