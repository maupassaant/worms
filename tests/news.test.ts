import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type Mod = typeof import("../src/server/modules/news");
let news: Mod;
let db: Awaited<ReturnType<typeof import("../src/server/db/client").getDb>>;
let schema: typeof import("../src/server/db/client").schema;
const users: Record<string, { id: string; role: string; name: string; email: string; title: string }> = {};
const deal = async (name: string) => (await db.select().from(schema.deals).where(eq(schema.deals.name, name)))[0];

beforeAll(async () => {
  const client = await import("../src/server/db/client");
  db = await client.getDb();
  schema = client.schema;
  news = await import("../src/server/modules/news");
  for (const u of await db.select().from(schema.users)) users[u.role] = u;
}, 120_000);

describe("vie des sociétés du portefeuille", () => {
  it("liste les sociétés avec leur prochain board, le plus proche d'abord", async () => {
    const ids = (await db.select().from(schema.deals)).map((d) => d.id);
    const cards = await news.portfolioCards(ids, async () => 0);
    expect(cards.map((c) => c.name)).toEqual(["Loomcycle", "Heliogrid", "Voltfleet", "Oriel Carbon"]);
    expect(cards[0].next).toMatchObject({ inDays: 6, place: "Roubaix, siège" });
    expect(cards[3].next).toBeNull();
    expect(cards.every((c) => typeof c.logoUrl === "string")).toBe(true);
  });

  it("tire le fil du dossier : reportings, sources externes, chacun avec sa source", async () => {
    const feed = await news.companyFeed((await deal("Oriel Carbon")).id);
    expect(feed.items.some((i) => i.kind === "reporting" && i.source.href?.endsWith("/documents"))).toBe(true);
    const press = feed.items.find((i) => i.kind === "presse");
    expect(press?.source.href).toMatch(/^\/sources\/oriel\//);
    expect(feed.items.every((i) => i.source.label.length > 0)).toBe(true);
  });

  it("ajoute une nouvelle saisie, sourcée par défaut par son auteur, et la retire", async () => {
    const d = await deal("Voltfleet");
    const { id } = await news.addEvent(users.associate as never, d.id, { kind: "financement", date: new Date().toISOString().slice(0, 10), title: "Ligne de crédit renouvelée" });
    let feed = await news.companyFeed(d.id);
    expect(feed.items.find((i) => i.id === id)?.source.label).toBe(`Saisie par ${users.associate.name}`);
    await news.removeEvent(users.associate as never, d.id, id);
    feed = await news.companyFeed(d.id);
    expect(feed.items.some((i) => i.id === id)).toBe(false);
  });

  it("refuse une saisie incomplète ou un lien qui n'en est pas un", async () => {
    const d = await deal("Voltfleet");
    await expect(news.addEvent(users.associate as never, d.id, { kind: "presse", date: "19/11/2026", title: "Article" })).rejects.toThrow("AAAA-MM-JJ");
    await expect(news.addEvent(users.associate as never, d.id, { kind: "presse", date: "2026-11-19", title: "Article", sourceUrl: "javascript:alert(1)" })).rejects.toThrow("http");
  });
});
