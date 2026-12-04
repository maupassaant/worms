/** Décisions du menu d'étape, droits par rôle, invitation, notes rangées en dossiers, notifications. */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { followDeal, moveDeal, postponeDeal, rejectDeal } from "@/server/modules/dealflow";
import { getRights, inviteMember, requireRight, setRight } from "@/server/modules/rights";
import { addNote, dealNotes, deleteNote, updateNote } from "@/server/modules/memory";
import { markSeen, notifications } from "@/server/modules/notifications";
import { todayItems } from "@/server/modules/today";
import { checkPassword } from "@/server/auth";
import { POSTPONED, REJECT_REASONS } from "@/lib/schemas";
import type { SessionUser } from "@/server/auth";

let users: Record<string, SessionUser> = {};
beforeAll(async () => {
  const db = await getDb();
  users = Object.fromEntries((await db.select().from(schema.users)).map((u) => [u.role, { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title }]));
});
const deal = async (name: string) => (await (await getDb()).select().from(schema.deals).where(eq(schema.deals.name, name)))[0];
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

describe("décisions du menu d'étape", () => {
  it("propose les motifs de rejet du fonds", () => {
    expect(REJECT_REASONS).toEqual(expect.arrayContaining(["Tour bouclé sans nous", "Absence de réponse", "Doublon", "Hors périmètre (ticket)"]));
    expect(REJECT_REASONS.length).toBe(11);
  });
  it("reporter garde l'étape, pose la date et revient comme « Revoir le dossier »", async () => {
    const d = await deal("Thermion");
    await expect(postponeDeal(d, users.associate, { until: inDays(-1) })).rejects.toThrow(/futur/);
    await postponeDeal(d, users.associate, { until: inDays(10), reason: "Valorisation" });
    const after = await deal("Thermion");
    expect(after.stage).toBe(d.stage);
    const [mem] = await (await getDb()).select().from(schema.companyMemory).where(eq(schema.companyMemory.dealId, d.id));
    expect(mem.followUpAt).toBe(inDays(10));
    expect(mem.followUpNote).toBe(`${POSTPONED} · Valorisation`);
    // Échéance atteinte : l'élément de priorité renvoie au dossier, pas à la relance du fondateur.
    await (await getDb()).update(schema.companyMemory).set({ followUpAt: inDays(0) }).where(eq(schema.companyMemory.dealId, d.id));
    const { items } = await todayItems(users.associate);
    expect(items.find((i) => i.id === `r-${d.id}`)).toMatchObject({ title: "Revoir le dossier · valorisation", href: `/deals/${d.slug}` });
  });
  it("à suivre enregistre la décision « suivre » sans changer l'étape", async () => {
    const d = await deal("Furrow AI");
    await followDeal(d, users.associate, { note: "Attendre la première usine", condition: "Un client payant en Europe" });
    const decs = await (await getDb()).select().from(schema.decisions).where(eq(schema.decisions.dealId, d.id));
    expect(decs.at(-1)).toMatchObject({ verdict: "suivre", reason: "Attendre la première usine" });
    expect((await deal("Furrow AI")).stage).toBe(d.stage);
  });
  it("refuse de suivre ou de reporter un dossier rejeté", async () => {
    const d = await deal("Hydrolytic");
    await rejectDeal(d, users.associate, "Doublon");
    const passed = await deal("Hydrolytic");
    await expect(followDeal(passed, users.associate, {})).rejects.toThrow(/Rouvrez/);
    await expect(postponeDeal(passed, users.associate, { until: inDays(5) })).rejects.toThrow(/rouvrez/);
  });
});

describe("droits par rôle", () => {
  it("donne par défaut chaque droit à toute l'équipe", async () => {
    const r = await getRights();
    expect(r.trier).toEqual(["analyste", "associate", "partner", "impact"]);
  });
  it("seul un partner règle les droits, et garde toujours les siens", async () => {
    await expect(setRight(users.associate, "investir", "analyste", false)).rejects.toThrow(/partner/);
    await expect(setRight(users.partner, "investir", "partner", false)).rejects.toThrow(/garde/);
  });
  it("applique un droit retiré au changement d'étape", async () => {
    await setRight(users.partner, "trier", "analyste", false);
    const d = await deal("Nereus Labs");
    await expect(moveDeal(d, users.analyste, "phase1")).rejects.toThrow(/Trier les decks/);
    await expect(requireRight(users.associate, "trier")).resolves.toBeUndefined();
    await setRight(users.partner, "trier", "analyste", true);
    await moveDeal(d, users.analyste, "phase1");
    expect((await deal("Nereus Labs")).stage).toBe("phase1");
  });
  it("une invitation crée un compte avec un mot de passe provisoire, ouvert aux dossiers de l'équipe", async () => {
    await expect(inviteMember(users.associate, { name: "Léa Martin", email: "lea@fonds.fr", role: "analyste" })).rejects.toThrow(/partner/);
    const { id, password } = await inviteMember(users.partner, { name: "Léa Martin", email: "Lea@Fonds.fr", role: "analyste" });
    const db = await getDb();
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id));
    expect(u.email).toBe("lea@fonds.fr");
    expect(checkPassword(password, u.passwordHash)).toBe(true);
    expect((await db.select().from(schema.dealMembers).where(eq(schema.dealMembers.userId, id))).length).toBeGreaterThan(0);
    await expect(inviteMember(users.partner, { name: "Léa Martin", email: "lea@fonds.fr", role: "analyste" })).rejects.toThrow(/existe déjà/);
  });
});

describe("notes d'un dossier", () => {
  it("range une note dans un dossier ; seule son autrice la modifie ou la supprime", async () => {
    const d = await deal("Oriel Carbon");
    const id = await addNote(users.associate, { dealId: d.id }, "Appel fondatrice\nMéthode à revoir.", "  Appels ");
    let notes = await dealNotes(users.associate, d.id);
    expect(notes.find((n) => n.id === id)).toMatchObject({ folder: "Appels", mine: true, edited: false });
    await expect(updateNote(users.partner, d.id, id, { text: "x" })).rejects.toThrow(/Seule la personne/);
    await updateNote(users.associate, d.id, id, { text: "Appel fondatrice\nMéthode reçue.", folder: "Lectures" });
    notes = await dealNotes(users.partner, d.id);
    expect(notes.find((n) => n.id === id)).toMatchObject({ folder: "Lectures", mine: false, edited: true });
    await expect(deleteNote(users.partner, d.id, id)).rejects.toThrow(/Seule la personne/);
    await deleteNote(users.associate, d.id, id);
    expect((await dealNotes(users.associate, d.id)).some((n) => n.id === id)).toBe(false);
  });
});

describe("notifications", () => {
  it("signale ce que d'autres font sur mes dossiers, et se marque comme lu", async () => {
    const d = await deal("Kelpwise");
    const db = await getDb();
    await db.insert(schema.dealStaff).values({ dealId: d.id, userId: users.partner.id }).onConflictDoNothing();
    await markSeen(users.partner);
    await new Promise((r) => setTimeout(r, 5));
    await rejectDeal(d, users.associate, "Traction");
    const n = await notifications(users.partner);
    expect(n.items[0]).toMatchObject({ kind: "dossier", sub: "Kelpwise", unread: true });
    expect(n.items[0].title).toMatch(/rejeté le dossier · Traction/);
    await markSeen(users.partner);
    expect((await notifications(users.partner)).unread).toBe(0);
    // Mes propres actions ne me sont pas notifiées.
    expect((await notifications(users.associate)).items.some((i) => i.id.startsWith("a-") && i.sub === "Kelpwise")).toBe(false);
  });
});
