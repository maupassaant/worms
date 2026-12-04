/** Mémoire du fonds : décisions gardées, relances, personnes reliées, cloisonnement. */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { alreadySeen, companyRecord, constellation, memoryCompanies, memoryPeople, personRecord } from "@/server/modules/memory";
import { rejectDeal } from "@/server/modules/dealflow";
import type { SessionUser } from "@/server/auth";

let users: Record<string, SessionUser> = {};
beforeAll(async () => {
  const db = await getDb();
  users = Object.fromEntries((await db.select().from(schema.users)).map((u) => [u.role, { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title }]));
});
const deal = async (name: string) => (await (await getDb()).select().from(schema.deals).where(eq(schema.deals.name, name)))[0];

describe("mémoire du fonds", () => {
  it("garde chaque société, sa dernière décision et sa relance", async () => {
    const rows = await memoryCompanies(users.associate);
    const rubblr = rows.find((r) => r.name === "Rubblr")!;
    expect(rubblr.decision).toMatchObject({ verdict: "refuser", reason: "Trop tôt" });
    expect(rubblr.revisitCondition).toMatch(/50 k€/);
    expect(rubblr.followUpAt).toBe(new Date().toISOString().slice(0, 10));
    expect(rows.find((r) => r.name === "Loomcycle")!.decision?.verdict).toBe("investir");
  });
  it("un rejet enregistre la décision, la condition pour revoir et la relance", async () => {
    const d = await deal("Kelpwise");
    await rejectDeal(d, users.associate, "Métriques insuffisantes", { condition: "À revoir à 1 M€ de revenu", followUpAt: "2027-03-01" });
    const rec = await companyRecord(d);
    expect(rec.decisions[0]).toMatchObject({ verdict: "refuser", reason: "Métriques insuffisantes" });
    expect(rec.revisit?.text).toBe("À revoir à 1 M€ de revenu");
    expect(rec.followUp?.date).toBe("2027-03-01");
    expect(rec.activity.map((a) => a.action)).toEqual(expect.arrayContaining(["deal.rejet", "memoire.relance"]));
  });
  it("retrouve une personne déjà vue dans une autre société", async () => {
    const seen = await alreadySeen(users.associate, await deal("Oriel Carbon"));
    expect(seen).toEqual([expect.objectContaining({ person: "Yanis Morel", company: expect.objectContaining({ name: "Gridsight" }), decision: expect.objectContaining({ verdict: "refuser" }) })]);
  });
  it("relie les personnes, et dit qui dans l'équipe les connaît", async () => {
    const people = await memoryPeople(users.associate);
    const olivier = people.find((p) => p.name === "Olivier Garnier")!;
    expect(olivier.companies.map((c) => c.name).sort()).toEqual(["Heliogrid", "Loomcycle"]);
    expect(olivier.knownBy.map((k) => k.name)).toEqual([users.partner.name]);
    const g = await constellation(users.associate);
    expect(g.people.find((p) => p.name === "Olivier Garnier")!.companies).toHaveLength(2);
  });
  it("le compte invité ne voit ni sociétés ni personnes", async () => {
    expect(await memoryCompanies(users.invite)).toEqual([]);
    const anyone = (await memoryPeople(users.associate))[0];
    expect(await personRecord(users.invite, anyone.id)).toBeNull();
  });
});
