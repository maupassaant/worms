/** Paramètres du compte : chaque préférence a un effet réel, le rôle ne se change pas ici. */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type U = { id: string; role: string; name: string; email: string; title: string };
const users: Record<string, U> = {};
let client: typeof import("../src/server/db/client");

beforeAll(async () => {
  client = await import("../src/server/db/client");
  const db = await client.getDb();
  for (const u of await db.select().from(client.schema.users)) users[u.role] = { id: u.id, role: u.role, name: u.name, email: u.email, title: u.title };
}, 120_000);

describe("compte", () => {
  it("modifie le nom et la fonction, refuse un nom vide", async () => {
    const a = await import("../src/server/modules/account");
    await a.updateProfile(users.analyste as never, { name: "  Camille   Roy-Martin ", title: "Analyste senior" });
    const db = await client.getDb();
    const [u] = await db.select().from(client.schema.users).where(eq(client.schema.users.id, users.analyste.id));
    expect(u).toMatchObject({ name: "Camille Roy-Martin", title: "Analyste senior", role: "analyste" });
    await expect(a.updateProfile(users.analyste as never, { name: " ", title: "" })).rejects.toThrow("entre 2 et 80");
  });

  it("change le mot de passe seulement avec l'actuel, et l'inscrit au journal", async () => {
    const a = await import("../src/server/modules/account");
    const { checkPassword } = await import("../src/server/auth");
    const { DEMO_PASSWORD } = await import("../src/server/seed");
    await expect(a.changePassword(users.impact as never, "faux", "nouveau-secret-1", "nouveau-secret-1")).rejects.toThrow("actuel est incorrect");
    await expect(a.changePassword(users.impact as never, DEMO_PASSWORD, "court", "court")).rejects.toThrow("au moins 10");
    await expect(a.changePassword(users.impact as never, DEMO_PASSWORD, "nouveau-secret-1", "nouveau-secret-2")).rejects.toThrow("diffèrent");
    await a.changePassword(users.impact as never, DEMO_PASSWORD, "nouveau-secret-1", "nouveau-secret-1");
    const db = await client.getDb();
    const [u] = await db.select().from(client.schema.users).where(eq(client.schema.users.id, users.impact.id));
    expect(checkPassword("nouveau-secret-1", u.passwordHash)).toBe(true);
    expect((await a.accountActivity(users.impact as never)).map((x) => x.label)).toContain("Mot de passe changé");
  });

  it("un type retiré de Mes priorités n'y figure plus, mais reste dans la vue Équipe", async () => {
    const a = await import("../src/server/modules/account");
    const { todayItems } = await import("../src/server/modules/today");
    const before = (await todayItems(users.associate as never)).items;
    expect(before.some((i) => i.kind === "email" && i.mine)).toBe(true);
    await a.updatePrefs(users.associate as never, { today: { email: false } });
    const after = (await todayItems(users.associate as never)).items;
    expect(after.some((i) => i.kind === "email" && i.mine)).toBe(false);
    expect(after.some((i) => i.kind === "email")).toBe(true);
    await a.updatePrefs(users.associate as never, { today: { email: true } });
  });

  it("la pastille peut ne compter que les mentions", async () => {
    const a = await import("../src/server/modules/account");
    const m = await import("../src/server/modules/messages");
    const all = await m.unreadCount(users.associate as never);
    await a.updatePrefs(users.associate as never, { badge: "mentions" });
    const mentions = await m.unreadCount(users.associate as never);
    expect(mentions).toBe((await m.pendingRequests(users.associate as never)).length);
    expect(mentions).toBeLessThanOrEqual(all);
    await a.updatePrefs(users.associate as never, { badge: "all" });
  });

  it("un expéditeur ignoré sort de ma boîte et de mon compte d'emails, pas de celui des autres", async () => {
    const a = await import("../src/server/modules/account");
    const e = await import("../src/server/connectors/email");
    await e.syncEmails();
    const fresh = (await e.listEmails()).filter((x) => x.status === "nouveau");
    expect(fresh.length).toBeGreaterThan(0);
    const domain = fresh[0].fromEmail.split("@")[1];
    const mine = await e.countNewEmails(users.associate as never);
    await a.updatePrefs(users.associate as never, { ignored: [`@${domain.toUpperCase()}`] });
    expect((await a.prefsOf(users.associate.id)).ignored).toEqual([domain]);
    expect(await e.countNewEmails(users.associate as never)).toBe(mine - fresh.filter((x) => x.fromEmail.endsWith(`@${domain}`)).length);
    expect(await e.countNewEmails(users.partner as never)).toBe(fresh.length);
    await expect(a.updatePrefs(users.associate as never, { ignored: ["pas une adresse"] })).rejects.toThrow("ni une adresse email ni un domaine");
  });

  it("reconnaît une adresse ou un domaine, sous-domaines compris", async () => {
    const { isIgnored } = await import("../src/server/modules/account");
    expect(isIgnored("lettre@news.media.example", ["media.example"])).toBe(true);
    expect(isIgnored("lettre@media.example", ["autre@media.example"])).toBe(false);
    expect(isIgnored("Lettre@Media.example", ["lettre@media.example"])).toBe(true);
    expect(isIgnored("x@notmedia.example", ["media.example"])).toBe(false);
  });

  it("enregistre langue et fuseau horaire, refuse un fuseau inconnu", async () => {
    const a = await import("../src/server/modules/account");
    await a.updateProfile(users.partner as never, { name: "Hélène Vasseur", title: "Partner", lang: "en", tz: "America/New_York" });
    expect(await a.prefsOf(users.partner.id)).toMatchObject({ lang: "en", tz: "America/New_York" });
    await expect(a.updateProfile(users.partner as never, { name: "Hélène Vasseur", title: "Partner", tz: "Mars/Olympus" })).rejects.toThrow("Fuseau horaire");
  });

  it("le récapitulatif hebdomadaire compte la semaine sur les dossiers ouverts", async () => {
    const { weeklyDigest } = await import("../src/server/modules/today");
    const w = await weeklyDigest(users.associate as never);
    expect(w.received).toBeGreaterThan(0);
    expect(w.moved).toBeGreaterThanOrEqual(w.movedDeals.length);
    expect((await weeklyDigest(users.invite as never)).received).toBe(0);
  });
});
