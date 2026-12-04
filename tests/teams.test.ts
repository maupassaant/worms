/** Équipes du fonds : création, unicité du nom, membres filtrés, compte invité, suppression, fiche personne. */
import { beforeAll, describe, expect, it } from "vitest";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type U = { id: string; role: string; name: string; email: string; title: string };
const users: Record<string, U> = {};

beforeAll(async () => {
  const client = await import("../src/server/db/client");
  const db = await client.getDb();
  for (const u of await db.select().from(client.schema.users)) users[u.role] = { id: u.id, role: u.role, name: u.name, email: u.email, title: u.title };
}, 120_000);

describe("équipes", () => {
  it("crée, renomme et supprime une équipe ; seuls les membres du fonds y entrent", async () => {
    const t = await import("../src/server/modules/teams");
    const before = (await t.listTeams()).length;
    const id = await t.saveTeam(users.partner as never, { name: "  Space   & Defense ", members: [users.analyste.id, users.invite.id, "inconnu"] });
    let team = (await t.listTeams()).find((x) => x.id === id)!;
    expect(team.name).toBe("Space & Defense");
    expect(team.members).toEqual([users.analyste.id]);
    await expect(t.saveTeam(users.associate as never, { name: "space & defense", members: [] })).rejects.toThrow("existe déjà");
    await expect(t.saveTeam(users.invite as never, { name: "Autre", members: [] })).rejects.toThrow("Réservé");
    await t.saveTeam(users.associate as never, { id, name: "Space", members: [users.associate.id, users.partner.id] });
    team = (await t.listTeams()).find((x) => x.id === id)!;
    expect(team.name).toBe("Space");
    expect(team.members.sort()).toEqual([users.associate.id, users.partner.id].sort());
    await t.deleteTeam(users.associate as never, id);
    expect((await t.listTeams()).length).toBe(before);
  });

  it("la fiche d'une personne sépare dossiers en cours et participations, et cite ses équipes", async () => {
    const { fundTeam } = await import("../src/server/modules/fund");
    const people = await fundTeam(users.associate as never);
    const me = people.find((p) => p.id === users.associate.id)!;
    expect(me.active.every((d) => d.stage !== "portfolio" && d.stage !== "passed")).toBe(true);
    expect(me.portfolio.every((d) => d.stage === "portfolio")).toBe(true);
    expect(me.teams.length).toBeGreaterThan(0);
    expect(people.some((p) => p.id === users.invite.id)).toBe(false);
  });
});
