/** Références dans la messagerie : citer un dossier, un document ou une personne, sans faire fuir un dossier fermé. */
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type U = { id: string; role: string; name: string; email: string; title: string };
const users: Record<string, U> = {};
let schema: typeof import("../src/server/db/client").schema;
let db: Awaited<ReturnType<typeof import("../src/server/db/client").getDb>>;

beforeAll(async () => {
  const client = await import("../src/server/db/client");
  db = await client.getDb();
  schema = client.schema;
  for (const u of await db.select().from(schema.users)) users[u.role] = u;
}, 120_000);

const member = async (userId: string, dealId: string) => (await db.select().from(schema.dealMembers).where(and(eq(schema.dealMembers.userId, userId), eq(schema.dealMembers.dealId, dealId)))).length > 0;

describe("références dans la messagerie", () => {
  it("cite un dossier et une page du deck ; un lecteur sans accès voit « dossier restreint »", async () => {
    const m = await import("../src/server/modules/messages");
    const { refToken } = await import("../src/server/modules/refs");
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
    const [deck] = await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, deal.id), eq(schema.documents.category, "deck")));
    const general = (await m.listConversations(users.associate as never)).find((c) => c.kind === "general")!;
    const text = `${refToken("person", users.analyste.id)} peux-tu analyser ${refToken("doc", deck.id, 4)} ? Contexte : ${refToken("deal", deal.id)}`;
    const msg = await m.postChat(users.associate as never, general.id, text);
    expect(msg.mentions).toEqual([users.analyste.id]);
    const seen = (await m.conversationMessages(users.associate as never, general.id)).find((x) => x.id === msg.id)!;
    const refs = Object.values(seen.refs);
    expect(refs.find((r) => r.kind === "doc")).toMatchObject({ label: "Deck Oriel Carbon · p. 4", href: `/api/documents/${deck.id}/file#page=4`, restricted: false });
    expect(refs.find((r) => r.kind === "deal")).toMatchObject({ label: "Oriel Carbon", restricted: false });
  });

  it("une personne hors du dossier le voit restreint, et son nom n'apparaît pas dans l'aperçu", async () => {
    const m = await import("../src/server/modules/messages");
    const { refToken, resolveRefs, plainText } = await import("../src/server/modules/refs");
    // Un dossier ouvert à l'associate et fermé à l'analyste.
    const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "thermion"));
    await db.delete(schema.dealMembers).where(and(eq(schema.dealMembers.dealId, d.id), eq(schema.dealMembers.userId, users.analyste.id)));
    expect(await member(users.associate.id, d.id)).toBe(true);
    const pair = { d };
    const t = `Vu ${refToken("deal", pair!.d.id)} ?`;
    const refs = await resolveRefs(users.analyste as never, [t]);
    expect(plainText(t, refs)).toBe("Vu Dossier restreint ?");
    expect(plainText(t, refs)).not.toContain(pair!.d.name);
    // Et l'analyste ne peut pas citer ce dossier lui-même.
    const general = (await m.listConversations(users.analyste as never)).find((c) => c.kind === "general")!;
    await expect(m.postChat(users.analyste as never, general.id, t)).rejects.toThrow("ne vous est pas ouvert");
  });

  it("refuse une page au-delà du document", async () => {
    const m = await import("../src/server/modules/messages");
    const { refToken } = await import("../src/server/modules/refs");
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
    const [deck] = await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, deal.id), eq(schema.documents.category, "deck")));
    const general = (await m.listConversations(users.associate as never)).find((c) => c.kind === "general")!;
    await expect(m.postChat(users.associate as never, general.id, `Voir ${refToken("doc", deck.id, deck.pages + 5)}`)).rejects.toThrow(`n'a que ${deck.pages} pages`);
  });

  it("la demande remonte dans Aujourd'hui de la personne citée, avec le dossier, et disparaît une fois lue", async () => {
    const m = await import("../src/server/modules/messages");
    const { todayItems } = await import("../src/server/modules/today");
    const reqs = await m.pendingRequests(users.analyste as never);
    const r = reqs.find((x) => x.text.startsWith("@Camille Roy peux-tu analyser Deck Oriel Carbon · p. 4"))!;
    expect(r).toMatchObject({ author: "Sacha Morin", deal: { name: "Oriel Carbon" } });
    const items = (await todayItems(users.analyste as never)).items.filter((i) => i.kind === "mention");
    const item = items.find((i) => i.href === `/messages/${r.conversationId}?m=${r.messageId}`)!;
    // Lue dans les priorités : le type (le deck), la société, la demande sans sa propre mention, et qui la fait.
    expect(item).toMatchObject({ deal: "Oriel Carbon", mine: true, tag: "Deck", from: { name: "Sacha Morin" } });
    expect(item.title).toMatch(/^Peux-tu analyser le deck \(p.\u00a04\)/);
    await m.markRead(users.analyste as never, r.conversationId);
    expect((await m.pendingRequests(users.analyste as never)).some((x) => x.messageId === r.messageId)).toBe(false);
  });

  it("propose à citer l'équipe, ses dossiers et leurs documents, deck en tête, avec qui y a accès", async () => {
    const { mentionables } = await import("../src/server/modules/refs");
    const items = await mentionables(users.associate as never);
    expect(items.some((i) => i.kind === "person" && i.id === users.associate.id)).toBe(false);
    const docs = items.filter((i) => i.kind === "doc" && i.label.includes("Oriel"));
    expect(docs[0]).toMatchObject({ label: "Deck Oriel Carbon", category: "deck" });
    const deal = items.find((i) => i.kind === "deal" && i.label === "Oriel Carbon") as { access: string[] };
    expect(deal.access).toContain(users.associate.id);
    expect(await mentionables(users.invite as never)).toEqual([]);
  });
});
