/**
 * Références dans la messagerie : une personne, un dossier ou un document (avec sa page) cités dans
 * un message. Le message ne stocke que des identifiants (`@[d:<id>]`, `@[f:<id>:<page>]`,
 * `@[p:<id>]`) ; le libellé est résolu à la lecture, pour chaque lecteur. Un dossier qui n'est pas
 * ouvert au lecteur s'affiche « dossier restreint » : son nom ne fuit pas par la messagerie.
 */
import { eq, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { UserError } from "../util";
import { CATEGORY_LABEL } from "@/lib/format";

export type RefKind = "person" | "deal" | "doc";
export type Ref = { token: string; kind: RefKind; id: string; page: number | null; label: string; sub: string; href: string | null; logoUrl: string; format: string; restricted: boolean; category?: string };

export const REF_RE = /@\[(p|d|f):([A-Za-z0-9_-]+)(?::(\d{1,4}))?\]/g;
const KIND = { p: "person", d: "deal", f: "doc" } as const;
export const refToken = (kind: RefKind, id: string, page?: number | null) => `@[${kind === "person" ? "p" : kind === "deal" ? "d" : "f"}:${id}${page ? `:${page}` : ""}]`;

export function parseRefs(text: string): { token: string; kind: RefKind; id: string; page: number | null }[] {
  return [...text.matchAll(REF_RE)].map((m) => ({ token: m[0], kind: KIND[m[1] as "p" | "d" | "f"], id: m[2], page: m[3] ? Number(m[3]) : null }));
}

/** Libellé d'un document dans une conversation : « Deck Oriel Carbon », sinon son titre. */
const docLabel = (d: { title: string; category: string }, dealName: string) => (d.category === "deck" ? `Deck ${dealName}` : d.title);

async function accessibleDealIds(userId: string): Promise<Set<string>> {
  const db = await getDb();
  return new Set((await db.select().from(schema.dealMembers).where(eq(schema.dealMembers.userId, userId))).map((m) => m.dealId));
}

/** Résout les références de plusieurs messages pour un lecteur donné. */
export async function resolveRefs(user: SessionUser, texts: string[]): Promise<Record<string, Ref>> {
  const all = texts.flatMap(parseRefs);
  if (!all.length) return {};
  const db = await getDb();
  const ids = (k: RefKind) => [...new Set(all.filter((r) => r.kind === k).map((r) => r.id))];
  const docs = ids("doc").length ? await db.select().from(schema.documents).where(inArray(schema.documents.id, ids("doc"))) : [];
  const dealIds = [...new Set([...ids("deal"), ...docs.map((d) => d.dealId)])];
  const [deals, people, open] = await Promise.all([
    dealIds.length ? db.select().from(schema.deals).where(inArray(schema.deals.id, dealIds)) : Promise.resolve([]),
    ids("person").length ? db.select().from(schema.users).where(inArray(schema.users.id, ids("person"))) : Promise.resolve([]),
    accessibleDealIds(user.id),
  ]);
  const out: Record<string, Ref> = {};
  for (const r of all) {
    const base = { token: r.token, kind: r.kind, id: r.id, page: r.page, sub: "", href: null, logoUrl: "", format: "", restricted: false };
    if (r.kind === "person") {
      const p = people.find((x) => x.id === r.id);
      out[r.token] = p ? { ...base, label: p.name, sub: p.title, href: p.id === user.id ? null : `/messages/to/${p.id}` } : { ...base, label: "Personne inconnue", restricted: true };
    } else if (r.kind === "deal") {
      const d = deals.find((x) => x.id === r.id);
      out[r.token] = d && open.has(d.id) ? { ...base, label: d.name, sub: d.tagline, href: d.stage === "portfolio" ? `/portfolio/${d.slug}` : `/deals/${d.slug}`, logoUrl: d.logoUrl } : { ...base, label: "Dossier restreint", restricted: true };
    } else {
      const f = docs.find((x) => x.id === r.id);
      const d = f && deals.find((x) => x.id === f.dealId);
      out[r.token] = f && d && open.has(d.id)
        ? { ...base, label: `${docLabel(f, d.name)}${r.page ? ` · p. ${r.page}` : ""}`, sub: `${d.name} · ${CATEGORY_LABEL[f.category] ?? f.category}`, href: `/api/documents/${f.id}/file${r.page ? `#page=${r.page}` : ""}`, logoUrl: d.logoUrl, format: f.format, category: f.category }
        : { ...base, label: "Document restreint", restricted: true };
    }
  }
  return out;
}

/** Texte lisible d'un message (aperçus, Aujourd'hui) : chaque référence remplacée par son libellé. */
export const plainText = (text: string, refs: Record<string, Ref>) => text.replace(REF_RE, (t) => (refs[t] ? `${refs[t].kind === "person" ? "@" : ""}${refs[t].label}` : ""));

/** Contrôle à l'envoi : on ne cite que ce qu'on peut lire soi-même. */
export async function assertCitable(user: SessionUser, text: string) {
  const refs = parseRefs(text);
  if (!refs.length) return;
  const db = await getDb();
  const open = await accessibleDealIds(user.id);
  for (const r of refs) {
    if (r.kind === "deal" && !open.has(r.id)) throw new UserError("Ce message cite un dossier qui ne vous est pas ouvert.");
    if (r.kind === "doc") {
      const [f] = await db.select().from(schema.documents).where(eq(schema.documents.id, r.id));
      if (!f || !open.has(f.dealId)) throw new UserError("Ce message cite un document qui ne vous est pas ouvert.");
      if (r.page && f.pages && r.page > f.pages) throw new UserError(`Le document n'a que ${f.pages} pages.`);
    }
  }
}

export type Mentionable =
  | { kind: "person"; id: string; label: string; sub: string }
  | { kind: "deal"; id: string; label: string; sub: string; logoUrl: string; access: string[] }
  | { kind: "doc"; id: string; label: string; sub: string; logoUrl: string; dealId: string; category: string; pages: number; format: string; access: string[] };

/** Tout ce qu'une personne peut citer : l'équipe, ses dossiers, leurs documents. `access` : qui peut ouvrir chaque élément. */
export async function mentionables(user: SessionUser): Promise<Mentionable[]> {
  if (user.role === "invite") return [];
  const db = await getDb();
  const open = [...(await accessibleDealIds(user.id))];
  const [team, deals, docs, members] = await Promise.all([
    db.select().from(schema.users).where(ne(schema.users.role, "invite")),
    open.length ? db.select().from(schema.deals).where(inArray(schema.deals.id, open)) : Promise.resolve([]),
    open.length ? db.select().from(schema.documents).where(inArray(schema.documents.dealId, open)) : Promise.resolve([]),
    open.length ? db.select().from(schema.dealMembers).where(inArray(schema.dealMembers.dealId, open)) : Promise.resolve([]),
  ]);
  const access = (dealId: string) => members.filter((m) => m.dealId === dealId).map((m) => m.userId);
  // Les dossiers rejetés restent citables (« pourquoi l'a-t-on passé ? »), après les autres.
  const live = [...deals].sort((a, b) => Number(a.stage === "passed") - Number(b.stage === "passed") || b.updatedAt.getTime() - a.updatedAt.getTime());
  const rank = ["deck", "finance", "reporting", "impact", "commercial", "juridique", "produit", "rh", "reunion", "autre"];
  return [
    ...team.filter((u) => u.id !== user.id).map((u) => ({ kind: "person" as const, id: u.id, label: u.name, sub: u.title })),
    ...live.map((d) => ({ kind: "deal" as const, id: d.id, label: d.name, sub: d.tagline, logoUrl: d.logoUrl, access: access(d.id) })),
    ...live.flatMap((d) =>
      docs
        .filter((f) => f.dealId === d.id && f.status !== "failed")
        .sort((a, b) => rank.indexOf(a.category) - rank.indexOf(b.category) || a.filename.localeCompare(b.filename))
        .map((f) => ({ kind: "doc" as const, id: f.id, label: docLabel(f, d.name), sub: `${d.name} · ${CATEGORY_LABEL[f.category] ?? f.category}${f.pages ? ` · ${f.pages} p.` : ""}`, logoUrl: d.logoUrl, dealId: d.id, category: f.category, pages: f.pages, format: f.format, access: access(d.id) })),
    ),
  ];
}
