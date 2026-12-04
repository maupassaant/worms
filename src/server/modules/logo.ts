/**
 * Logo d'une société, récupéré sur son propre site : la page d'accueil déclare ses icônes
 * (icône Apple, icône SVG, logo de l'organisation en JSON-LD, image « logo »), à défaut le
 * favicon. Le fichier est téléchargé et conservé dans le stockage de Worms : l'interface ne
 * va jamais le chercher chez un tiers.
 *
 * Garde-fous : http(s) seulement, aucune adresse interne (sauf WORMS_LOGO_ALLOW_PRIVATE=1, pour
 * les tests), trois redirections au plus, délai et tailles bornés, images seulement.
 * WORMS_LOGO_FETCH=0 désactive la récupération : visiter le site d'une société lui révèle
 * l'adresse du serveur de Worms, ce qu'un fonds peut vouloir éviter.
 */
import dns from "node:dns/promises";
import net from "node:net";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { storage } from "../storage";
import { UserError } from "../util";
import { audit } from "../ai/client";

const TIMEOUT_MS = 6000;
const MAX_HTML = 2 * 1024 * 1024;
const MAX_IMAGE = 1024 * 1024;
const UA = "Mozilla/5.0 (compatible; Worms/1.0; +logo)";
const EXT: Record<string, string> = { "image/png": "png", "image/svg+xml": "svg", "image/jpeg": "jpg", "image/webp": "webp", "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico", "image/gif": "gif" };
export const LOGO_TYPES: Record<string, string> = Object.fromEntries(Object.entries(EXT).map(([t, e]) => [e, t]));

const logoFetchEnabled = () => process.env.WORMS_LOGO_FETCH !== "0";

function privateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || (v.startsWith("::ffff:") && privateAddress(v.slice(7)));
}

async function assertPublic(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UserError("Adresse non prise en charge.");
  if (process.env.WORMS_LOGO_ALLOW_PRIVATE === "1") return;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (addrs.length === 0) throw new UserError(`Le site ${url.hostname} ne répond pas.`);
  if (addrs.some((a) => privateAddress(a.address))) throw new UserError("Adresse interne refusée.");
}

/** Une requête GET bornée : redirections suivies une à une et contrôlées, corps tronqué au-delà de `max`. */
async function get(raw: string, max: number, accept: string): Promise<{ url: URL; type: string; body: Buffer }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": UA, accept } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok || !res.body) throw new UserError(`Le site a répondu ${res.status}.`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > max) throw new UserError("Fichier trop lourd.");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += c.length;
      if (size > max) break;
      chunks.push(Buffer.from(c));
    }
    return { url, type: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(), body: Buffer.concat(chunks) };
  }
  throw new UserError("Trop de redirections.");
}

type Candidate = { href: string; score: number };
const attrs = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), (m[3] ?? m[4] ?? m[5] ?? "").trim()]));
const sizeOf = (s?: string) => Math.max(0, ...(s ?? "").split(/\s+/).map((x) => Number(x.split("x")[0]) || 0));

/** Les images que la page déclare comme son identité, de la plus adaptée à une case carrée à la moins adaptée. */
export function logoCandidates(html: string, base: URL): string[] {
  const out: Candidate[] = [];
  const add = (href: string | undefined, score: number) => {
    if (!href || href.startsWith("data:")) return;
    try { out.push({ href: new URL(href, base).toString(), score }); } catch { /* lien invalide */ }
  };
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const rel = (a.rel ?? "").toLowerCase();
    if (rel.includes("apple-touch-icon")) add(a.href, 90 + Math.min(sizeOf(a.sizes), 512) / 100);
    else if (rel.split(/\s+/).includes("icon") || rel.includes("shortcut")) {
      const svg = a.type === "image/svg+xml" || /\.svg(\?|$)/i.test(a.href ?? "");
      const sz = sizeOf(a.sizes);
      add(a.href, svg ? 85 : sz >= 96 ? 80 + sz / 1000 : 40 + sz / 100);
    } else if (rel === "mask-icon") add(a.href, 30);
  }
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    for (const l of m[1].matchAll(/"logo"\s*:\s*(?:"([^"]+)"|\{[^}]*?"url"\s*:\s*"([^"]+)")/g)) add(l[1] ?? l[2], 70);
  }
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    if ((a.property ?? a.itemprop ?? a.name ?? "").toLowerCase() === "og:logo" || (a.itemprop ?? "").toLowerCase() === "logo") add(a.content, 68);
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    if (/logo/i.test(`${a.class ?? ""} ${a.id ?? ""} ${a.alt ?? ""} ${a.src ?? ""}`)) add(a.src, 60);
  }
  add("/favicon.ico", 10);
  const seen = new Set<string>();
  return out.sort((x, y) => y.score - x.score).map((c) => c.href).filter((h) => (seen.has(h) ? false : (seen.add(h), true)));
}

/** Largeur d'une image PNG (en-tête IHDR) ; null pour les autres formats. */
function pngWidth(b: Buffer): number | null {
  return b.length > 24 && b.readUInt32BE(0) === 0x89504e47 ? b.readUInt32BE(16) : null;
}
function sniff(b: Buffer, declared: string): string | null {
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (b.length > 4 && b.readUInt32LE(0) === 0x00010000) return "image/x-icon";
  if (b.length > 6 && b.toString("ascii", 0, 3) === "GIF") return "image/gif";
  const head = b.subarray(0, 512).toString("utf8").trimStart().toLowerCase();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "image/svg+xml";
  // Le type annoncé par le serveur ne suffit pas : seul le contenu fait foi.
  void declared;
  return null;
}

/** Cherche le logo sur le site, le conserve, met la fiche à jour. Rend l'adresse servie, ou une erreur lisible. */
export async function refreshLogo(dealId: string, userId: string | null = null): Promise<string> {
  if (!logoFetchEnabled()) throw new UserError("La récupération des logos est désactivée (WORMS_LOGO_FETCH=0).");
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  if (!deal) throw new UserError("Dossier introuvable.", 404);
  if (!deal.website) throw new UserError("Aucun site renseigné pour cette société.");
  const site = /^https?:\/\//.test(deal.website) ? deal.website : `https://${deal.website}`;
  let page: Awaited<ReturnType<typeof get>>;
  try {
    page = await get(site, MAX_HTML, "text/html,application/xhtml+xml");
  } catch (e) {
    throw e instanceof UserError ? e : new UserError(`Le site ${new URL(site).hostname} est injoignable.`);
  }
  const candidates = page.type.includes("html") ? logoCandidates(page.body.toString("utf8"), page.url) : [new URL("/favicon.ico", page.url).toString()];
  let fallback: { body: Buffer; type: string; from: string } | null = null;
  for (const c of candidates.slice(0, 8)) {
    try {
      const img = await get(c, MAX_IMAGE, "image/*");
      const type = sniff(img.body, img.type);
      if (!type) continue;
      const w = pngWidth(img.body);
      // Une icône minuscule ne sert qu'à défaut de mieux.
      if (w !== null && w < 48) { fallback ??= { body: img.body, type, from: c }; continue; }
      return save(deal.id, img.body, type, c, userId);
    } catch {
      /* candidat suivant */
    }
  }
  if (fallback) return save(deal.id, fallback.body, fallback.type, fallback.from, userId);
  throw new UserError("Aucun logo trouvé sur le site.");
}

async function save(dealId: string, body: Buffer, type: string, from: string, userId: string | null): Promise<string> {
  const ext = EXT[type];
  await storage.put(`logos/${dealId}.${ext}`, body);
  const url = `/api/logos/${dealId}?f=${ext}&v=${Date.now().toString(36)}`;
  const db = await getDb();
  await db.update(schema.deals).set({ logoUrl: url, updatedAt: new Date() }).where(eq(schema.deals.id, dealId));
  await audit("deal.logo", { source: from, format: ext }, { dealId, userId });
  return url;
}

export async function clearLogo(dealId: string, userId: string | null) {
  const db = await getDb();
  await db.update(schema.deals).set({ logoUrl: "" }).where(eq(schema.deals.id, dealId));
  await audit("deal.logo_retire", {}, { dealId, userId });
}

/** Au fil de l'eau : sans attendre, sans bloquer, sans bruit si le site ne répond pas. */
export function refreshLogoInBackground(dealId: string, userId: string | null) {
  if (!logoFetchEnabled()) return;
  void refreshLogo(dealId, userId).catch(() => undefined);
}
