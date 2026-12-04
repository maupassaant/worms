/** Véhicules : deux véhicules d'exemple, création, thèse publiée, contrôle des dossiers, tableau de bord. */
import { beforeAll, describe, expect, it } from "vitest";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type U = { id: string; role: string; name: string; email: string; title: string };
const users: Record<string, U> = {};
let v: typeof import("../src/server/modules/vehicles");

beforeAll(async () => {
  const client = await import("../src/server/db/client");
  const db = await client.getDb();
  for (const u of await db.select().from(client.schema.users)) users[u.role] = { id: u.id, role: u.role, name: u.name, email: u.email, title: u.title };
  v = await import("../src/server/modules/vehicles");
}, 120_000);

describe("véhicules", () => {
  it("part de deux véhicules d'exemple, fictifs", async () => {
    const all = await v.listVehicles();
    expect(all.map((x) => x.name).sort()).toEqual(["Growth Fund I", "Impact Fund I"]);
    const impact = all.find((x) => x.key === "impact-1")!;
    expect(impact).toMatchObject({ committedM: 300, vintage: 2026, currency: "EUR", status: "actif", thesisPublished: true });
    expect(impact.sourceUrl).toBe("");
  });

  it("crée un véhicule, refuse un doublon et les valeurs absurdes", async () => {
    const key = await v.createVehicle(users.partner as never, { name: "Impact Fund II", vintage: 2029, currency: "EUR", status: "levee", committedM: 450, period: "2029 – 2034" });
    expect(await v.vehicleByKey(key)).toMatchObject({ name: "Impact Fund II", status: "levee", thesisPublished: false, period: "2029 – 2034" });
    await expect(v.createVehicle(users.partner as never, { name: "impact fund ii", currency: "EUR", status: "actif" })).rejects.toThrow("existe déjà");
    await expect(v.createVehicle(users.partner as never, { name: "X Fund", vintage: 26, currency: "EUR", status: "actif" })).rejects.toThrow("millésime");
    await expect(v.createVehicle(users.invite as never, { name: "Fonds pirate", currency: "EUR", status: "actif" })).rejects.toThrow("Réservé");
  });

  it("ne publie qu'une thèse complète ; publiée, elle contrôle les dossiers", async () => {
    const key = (await v.listVehicles()).find((x) => x.name === "Impact Fund II")!.key;
    await expect(v.updateThesis(users.partner as never, key, { stages: ["B"], ticketMin: null, ticketMax: null, geographies: [], sectors: [] }, true)).rejects.toThrow("Pour publier");
    await v.updateThesis(users.partner as never, key, { stages: ["B", "C"], ticketMin: 5, ticketMax: 25, geographies: ["Europe"], sectors: ["sante"] }, true);
    const veh = (await v.vehicleByKey(key))!;
    expect(veh.thesisPublished).toBe(true);
    expect(v.verdict(v.eligibility({ roundName: "Série B", roundAmountMeur: 20, country: "France", theme: "sante" }, veh))).toBe("dans");
    expect(v.verdict(v.eligibility({ roundName: "Série A", roundAmountMeur: 5, country: "France", theme: "sante" }, veh))).toBe("hors");
    expect(v.verdict(v.eligibility({ roundName: "Série B", roundAmountMeur: 20, country: "", theme: "sante" }, veh))).toBe("a_verifier");
    // Période close : plus de nouvel investissement.
    const growth = (await v.vehicleByKey("growth-1"))!;
    expect(v.eligibility({ roundName: "Série B", roundAmountMeur: 20, country: "France", theme: "" }, growth).some((c) => c.ok === false && /close en 2021/.test(c.label))).toBe(true);
  });

  it("le tableau de bord ne compte que les dossiers ouverts à la personne", async () => {
    const d = await v.vehicleDashboard(users.associate as never, "impact-1");
    expect(d.metrics.received).toBeGreaterThan(5);
    expect(d.funnel[0].n).toBe(d.metrics.received);
    // Un entonnoir ne remonte jamais.
    for (let i = 1; i < d.funnel.length; i++) expect(d.funnel[i].n).toBeLessThanOrEqual(d.funnel[i - 1].n);
    expect(d.capital.participations).toBe(3);
    expect(d.months).toHaveLength(6);
    expect(Object.values(d.fit).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    const invite = await v.vehicleDashboard(users.invite as never, "impact-1");
    expect(invite.metrics.received).toBe(0);
    const growth = await v.vehicleDashboard(users.associate as never, "growth-1");
    expect(growth.metrics.received).toBe(0);
    expect(growth.todo).toEqual([]);
  });

  it("la liste du fonds totalise l'engagé, l'investi et les participations", async () => {
    const f = await v.fundList(users.associate as never);
    expect(f.manager).toBe("Example Capital");
    expect(f.committed).toBe(300 + 400 + 450);
    expect(f.participations).toBe(3);
    const impact = f.rows.find((r) => r.key === "impact-1")!;
    expect(impact.invested).toBe(8 + 10 + 12);
    expect(f.rows.find((r) => r.key === "growth-1")!.invested).toBeNull();
  });
});
