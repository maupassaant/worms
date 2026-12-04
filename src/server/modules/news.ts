/**
 * Nouvelles des sociétés du portefeuille : le prochain board et ce qui s'est passé depuis.
 *
 * Le fil réunit deux origines, chacune avec sa source :
 *  - des entrées saisies (board, financement, équipe, clients…), qui disent d'où elles viennent
 *    (email, compte rendu, article avec son lien) ;
 *  - des entrées tirées de ce que Worms connaît déjà du dossier : reportings reçus, notes de
 *    réunion, emails rattachés, sources externes (presse, registre, communiqués).
 * Rien n'est rédigé par un modèle ici : une nouvelle sans origine n'entre pas.
 */
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { newId, UserError } from "../util";
import { audit } from "../ai/client";
import { periodLabel } from "./portfolio";
import { ENTRY_KINDS, EVENT_KIND_LABEL } from "@/lib/format";

export const EVENT_KINDS = EVENT_KIND_LABEL;
export type EventKind = keyof typeof EVENT_KIND_LABEL;

export type FeedItem = {
  id: string;
  kind: EventKind;
  date: string;
  title: string;
  body: string;
  place: string;
  source: { label: string; url: string | null; href: string | null };
  manual: boolean;
};
export type Board = FeedItem & { inDays: number };

const day = (d: Date) => d.toISOString().slice(0, 10);
const daysUntil = (date: string) => Math.round((new Date(`${date}T00:00:00Z`).getTime() - new Date(`${day(new Date())}T00:00:00Z`).getTime()) / 864e5);

export const EventInput = z.object({
  kind: z.enum(ENTRY_KINDS),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format AAAA-MM-JJ."),
  title: z.string().trim().min(3, "Donnez un titre à la nouvelle.").max(160),
  body: z.string().trim().max(2000).default(""),
  place: z.string().trim().max(120).default(""),
  sourceLabel: z.string().trim().max(160).default(""),
  sourceUrl: z.string().trim().max(500).default(""),
});
export type EventInput = z.input<typeof EventInput>;

export async function addEvent(user: SessionUser, dealId: string, input: EventInput) {
  const parsed = EventInput.safeParse(input);
  if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Saisie incomplète.");
  const e = parsed.data;
  if (e.sourceUrl && !/^https?:\/\//.test(e.sourceUrl)) throw new UserError("Le lien de la source doit commencer par http:// ou https://.");
  // Traçabilité : une nouvelle dit d'où elle vient. À défaut d'autre origine, c'est la personne qui la saisit.
  const sourceLabel = e.sourceLabel || (e.kind === "board" ? "" : `Saisie par ${user.name}`);
  const db = await getDb();
  const id = newId("evt");
  await db.insert(schema.companyEvents).values({ id, dealId, kind: e.kind, date: e.date, title: e.title, body: e.body, place: e.place, sourceLabel, sourceUrl: e.sourceUrl, createdBy: user.id });
  await audit("portefeuille.nouvelle", { type: e.kind, date: e.date }, { dealId, userId: user.id });
  return { id };
}

export async function removeEvent(user: SessionUser, dealId: string, eventId: string) {
  const db = await getDb();
  const [e] = await db.select().from(schema.companyEvents).where(and(eq(schema.companyEvents.id, eventId), eq(schema.companyEvents.dealId, dealId)));
  if (!e) throw new UserError("Cette entrée n'existe plus.", 404);
  await db.delete(schema.companyEvents).where(eq(schema.companyEvents.id, eventId));
  await audit("portefeuille.nouvelle_retiree", { type: e.kind, titre: e.title }, { dealId, userId: user.id });
}

/** Fil complet d'un dossier, du plus récent au plus ancien, et son prochain board. */
export async function companyFeed(dealId: string): Promise<{ next: Board | null; boards: Board[]; items: FeedItem[] }> {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  if (!deal) return { next: null, boards: [], items: [] };
  const slug = deal.slug;
  const docsHref = `/deals/${slug}/documents`;
  const items: FeedItem[] = [];

  const events = await db.select().from(schema.companyEvents).where(eq(schema.companyEvents.dealId, dealId));
  for (const e of events) items.push({ id: e.id, kind: e.kind as EventKind, date: e.date, title: e.title, body: e.body, place: e.place, source: { label: e.sourceLabel, url: e.sourceUrl || null, href: null }, manual: true });

  const docs = await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, dealId), inArray(schema.documents.category, ["reporting", "reunion"])));
  for (const d of docs) {
    const reporting = d.category === "reporting";
    items.push({ id: `doc-${d.id}`, kind: reporting ? "reporting" : "reunion", date: day(d.createdAt), title: reporting ? `Reporting ${d.period ? periodLabel(d.period) : ""} reçu`.replace("  ", " ") : d.title, body: "", place: "", source: { label: d.filename, url: null, href: docsHref }, manual: false });
  }

  const emails = await db.select().from(schema.inboundEmails).where(eq(schema.inboundEmails.dealId, dealId));
  for (const m of emails) items.push({ id: `mail-${m.id}`, kind: "email", date: day(m.receivedAt), title: m.subject || "Email sans objet", body: "", place: "", source: { label: `Email de ${m.fromName || m.fromEmail}`, url: null, href: "/inbox" }, manual: false });

  const external = await db.select().from(schema.externalSources).where(eq(schema.externalSources.dealSlug, deal.demoSlug ?? slug));
  // Seules les sources qui parlent de la société : pas les levées des concurrents ni les études de marché.
  const about = (x: (typeof external)[number]) => `${x.title} ${x.body.join(" ")}`.toLowerCase().includes(deal.name.toLowerCase());
  for (const x of external.filter((s) => (s.kind === "presse" || s.kind === "site_tiers" || s.kind === "registre") && about(s))) {
    items.push({ id: `ext-${x.id}`, kind: x.kind === "registre" ? "reglementaire" : x.kind === "site_tiers" ? "commercial" : "presse", date: x.date, title: x.title, body: x.body[0] ?? "", place: "", source: { label: x.publisher, url: null, href: `/sources/${x.dealSlug}/${x.sourceId}` }, manual: false });
  }

  const today = day(new Date());
  const boards = items.filter((i) => i.kind === "board").map((b) => ({ ...b, inDays: daysUntil(b.date) })).sort((a, b) => a.date.localeCompare(b.date));
  const next = boards.find((b) => b.date >= today) ?? null;
  const past = items.filter((i) => i.date <= today && i.id !== next?.id).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  return { next, boards, items: past };
}

export type PortfolioCard = {
  dealId: string; slug: string; name: string; tagline: string; theme: string; city: string; logoUrl: string;
  /** Stade et montant du tour, ticket du fonds (M€). */
  roundName: string; roundAmount: number | null; ticket: number | null;
  status: string; investedAt: string | null; next: Board | null; latest: FeedItem | null; news30: number; alerts: number;
};

/** Les sociétés suivies, avec leur prochain board et leur dernière nouvelle. */
export async function portfolioCards(dealIds: string[], alertsOf: (dealId: string) => Promise<number>): Promise<PortfolioCard[]> {
  if (dealIds.length === 0) return [];
  const db = await getDb();
  const companies = await db.select().from(schema.portfolioCompanies).where(inArray(schema.portfolioCompanies.dealId, dealIds));
  const deals = await db.select().from(schema.deals).where(inArray(schema.deals.id, companies.map((c) => c.dealId)));
  const since = day(new Date(Date.now() - 30 * 864e5));
  const cards = await Promise.all(companies.map(async (c) => {
    const d = deals.find((x) => x.id === c.dealId)!;
    const feed = await companyFeed(d.id);
    return { dealId: d.id, slug: d.slug, name: d.name, tagline: d.tagline, theme: d.theme, city: d.city, logoUrl: d.logoUrl, roundName: d.roundName, roundAmount: d.roundAmountMeur, ticket: c.ticketMeur ?? d.ticketMeur ?? null, status: c.status, investedAt: c.investedAt, next: feed.next, latest: feed.items.find((i) => i.kind !== "board") ?? feed.items[0] ?? null, news30: feed.items.filter((i) => i.date >= since).length, alerts: await alertsOf(d.id) };
  }));
  // Le prochain board d'abord : c'est ce qui se prépare.
  return cards.sort((a, b) => (a.next?.date ?? "9999").localeCompare(b.next?.date ?? "9999") || a.name.localeCompare(b.name));
}
