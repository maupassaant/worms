import { beforeAll, describe, expect, it } from "vitest";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type Mod = typeof import("../src/server/modules/messages");
let m: Mod;
const users: Record<string, { id: string; role: string; name: string; email: string; title: string }> = {};

beforeAll(async () => {
  const client = await import("../src/server/db/client");
  const db = await client.getDb();
  m = await import("../src/server/modules/messages");
  for (const u of await db.select().from(client.schema.users)) users[u.role] = u;
}, 120_000);

describe("messagerie interne", () => {
  it("retrouve les mentions parmi les membres, au nom complet ou au prénom", () => {
    const people = [{ id: "a", name: "Hélène Vasseur" }, { id: "b", name: "Noé Lambert" }];
    expect(m.findMentions("Pour @Hélène Vasseur et @Noé.", people).sort()).toEqual(["a", "b"]);
    expect(m.findMentions("Écrire à helene@fonds.example", people)).toEqual([]);
    expect(m.findMentions("@Hélènea n'existe pas", people)).toEqual([]);
  });

  it("réunit l'équipe dans Général, compte les non-lus et les mentions", async () => {
    const list = await m.listConversations(users.associate as never);
    const general = list.find((c) => c.kind === "general")!;
    expect(general.members).toHaveLength(4);
    const msg = await m.postChat(users.partner as never, general.id, "Point rapide avec @Sacha Morin demain.");
    expect(msg.mentions).toEqual([users.associate.id]);
    const after = (await m.listConversations(users.associate as never)).find((c) => c.id === general.id)!;
    expect(after.unread).toBeGreaterThan(0);
    expect(after.mentioned).toBe(true);
    await m.markRead(users.associate as never, general.id);
    expect((await m.listConversations(users.associate as never)).find((c) => c.id === general.id)!.unread).toBe(0);
  });

  it("rouvre le même message privé, crée un groupe, ferme la porte à l'invité", async () => {
    const a = await m.openConversation(users.analyste as never, "direct", [users.impact.id]);
    const b = await m.openConversation(users.impact as never, "direct", [users.analyste.id]);
    expect(a).toBe(b);
    await expect(m.openConversation(users.analyste as never, "group", [users.impact.id])).rejects.toThrow("au moins deux");
    const g = await m.openConversation(users.analyste as never, "group", [users.impact.id, users.partner.id], "Comité");
    expect((await m.listConversations(users.partner as never)).find((c) => c.id === g)!.title).toBe("Comité");
    await expect(m.listConversations(users.invite as never)).rejects.toThrow("réservée");
    await expect(m.postChat(users.associate as never, a, "intrus")).rejects.toThrow("pas ouverte");
  });

  it("répond à un message, réagit, joint un fichier lisible par les seuls membres", async () => {
    const general = (await m.listConversations(users.associate as never)).find((c) => c.kind === "general")!;
    const q = await m.postChat(users.partner as never, general.id, "Qui reprend le calcul de l'ARR ?");
    const r = await m.postChat(users.associate as never, general.id, "Moi, ci-joint la première version.", { replyTo: q.id, files: [{ name: "ARR recalculé.csv", buffer: Buffer.from("mois;arr\n2026-09;11600000\n") }] });
    expect(r.replyTo).toMatchObject({ id: q.id, author: users.partner.name });
    expect(r.attachments).toEqual([expect.objectContaining({ index: 0, name: "ARR recalculé.csv", format: "csv" })]);
    const f = await m.chatFile(users.analyste as never, r.id, 0);
    expect(f.data.toString()).toContain("11600000");
    expect(await m.toggleReaction(users.partner as never, r.id, "👍")).toEqual([{ emoji: "👍", count: 1, mine: true, who: [users.partner.name] }]);
    expect(await m.toggleReaction(users.partner as never, r.id, "👍")).toEqual([]);
    await expect(m.toggleReaction(users.partner as never, r.id, "🔥")).rejects.toThrow("inconnue");
    await expect(m.postChat(users.associate as never, general.id, "", { files: [{ name: "script.exe", buffer: Buffer.from("x") }] })).rejects.toThrow("format");
    const dm = await m.openConversation(users.analyste as never, "direct", [users.impact.id]);
    await expect(m.postChat(users.analyste as never, dm, "réponse croisée", { replyTo: q.id })).rejects.toThrow("n'existe plus");
    await expect(m.chatFile(users.invite as never, r.id, 0)).rejects.toThrow();
    const seen = (await m.conversationMessages(users.associate as never, general.id)).find((x) => x.id === r.id)!;
    expect(seen.replyTo?.text).toBe("Qui reprend le calcul de l'ARR ?");
  });

  it("l'auteur modifie et supprime son message ; les autres ne le peuvent pas", async () => {
    const general = (await m.listConversations(users.associate as never)).find((c) => c.kind === "general")!;
    const q = await m.postChat(users.associate as never, general.id, "Comité à 10 h.");
    const r = await m.postChat(users.partner as never, general.id, "Je serai là.", { replyTo: q.id });
    await expect(m.editChat(users.partner as never, q.id, "Comité à 11 h.")).rejects.toThrow("Seul l'auteur");
    const e = await m.editChat(users.associate as never, q.id, "Comité à 11 h, avec @Hélène Vasseur.");
    expect(e).toMatchObject({ text: "Comité à 11 h, avec @Hélène Vasseur.", mentions: [users.partner.id] });
    expect(e.editedAt).not.toBeNull();
    await expect(m.editChat(users.associate as never, q.id, "  ")).rejects.toThrow("vide");
    await m.toggleReaction(users.partner as never, q.id, "👍");
    await expect(m.deleteChat(users.partner as never, q.id)).rejects.toThrow("Seul l'auteur");
    await m.deleteChat(users.associate as never, q.id);
    const all = await m.conversationMessages(users.partner as never, general.id);
    expect(all.find((x) => x.id === q.id)).toMatchObject({ deleted: true, text: "", reactions: [], mentions: [] });
    expect(all.find((x) => x.id === r.id)!.replyTo).toMatchObject({ id: q.id, deleted: true, text: "" });
    await expect(m.editChat(users.associate as never, q.id, "retour")).rejects.toThrow("supprimé");
    await expect(m.toggleReaction(users.partner as never, q.id, "❤️")).rejects.toThrow("supprimé");
  });
});
