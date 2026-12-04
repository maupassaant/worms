import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type Mod = typeof import("../src/server/modules/dealflow");
let flow: Mod;
let db: Awaited<ReturnType<typeof import("../src/server/db/client").getDb>>;
let schema: typeof import("../src/server/db/client").schema;
const users: Record<string, { id: string; role: string; name: string; email: string; title: string }> = {};
const deal = async (name: string) => (await db.select().from(schema.deals).where(eq(schema.deals.name, name)))[0];

beforeAll(async () => {
  const client = await import("../src/server/db/client");
  db = await client.getDb();
  schema = client.schema;
  flow = await import("../src/server/modules/dealflow");
  for (const u of await db.select().from(schema.users)) users[u.role] = u;
}, 120_000);

describe("dealflow", () => {
  it("range les dossiers par étape, avec leur équipe et leur parcours", async () => {
    const cards = await flow.board(users.analyste);
    const by = (stage: string) => cards.filter((c) => c.stage === stage).map((c) => c.name).sort();
    expect(by("screening")).toEqual(["Ampwell", "Carebridge", "Facadeo", "Fleetzero", "Hydrolytic", "Kelpwise", "Mycelia Works", "Nereus Labs", "Soilsense", "Strata Twin"]);
    expect(by("phase1")).toEqual(["Furrow AI", "Thermion"]);
    expect(by("phase2")).toEqual(["Routeline Health"]);
    expect(by("dd")).toEqual(["Oriel Carbon"]);
    expect(by("passed")).toEqual(["Cargoloop", "Gridsight", "Rubblr", "Tidalis"]);
    expect(by("portfolio")).toEqual(["Heliogrid", "Loomcycle", "Voltfleet"]);
    // Un deck reçu n'a pas d'équipe ; un dossier travaillé en a une.
    expect(cards.filter((c) => c.stage === "screening").every((c) => c.staff.length === 0)).toBe(true);
    expect(cards.find((c) => c.name === "Oriel Carbon")!.staff).toHaveLength(4);
    expect(cards.find((c) => c.name === "Rubblr")).toMatchObject({ rejectReason: "Trop tôt", rejectedBy: "Sacha Morin" });
    // « Mes dossiers » : ceux où je suis staffé, ou que j'ai reçus.
    expect(cards.filter((c) => c.mine && c.stage !== "passed").map((c) => c.name).sort()).toEqual(["Facadeo", "Fleetzero", "Furrow AI", "Oriel Carbon", "Routeline Health", "Strata Twin", "Voltfleet"]);

    const paths = await flow.trails(cards.map((c) => c.id));
    const lumen = paths[cards.find((c) => c.name === "Routeline Health")!.id];
    expect(lumen.map((s) => s.stage)).toEqual(["screening", "phase1", "phase2"]);
    expect(lumen.map((s) => s.days)).toEqual([8, 17, 16]);
    expect(lumen[2].current).toBe(true);
  });

  it("continuer : le deck passe en phase 1 et celui qui décide rejoint le dossier", async () => {
    const d = await deal("Strata Twin");
    await expect(flow.postMessage(d, users.analyste, "Un avis ?", "deal")).rejects.toThrow(/phase 1/);
    await expect(flow.setStaff(d, users.partner.id, true, users.analyste)).rejects.toThrow(/phase 1/);
    await flow.moveDeal(d, users.analyste, "phase1");
    const after = await deal("Strata Twin");
    expect(after.stage).toBe("phase1");
    expect(Date.now() - after.stageSince.getTime()).toBeLessThan(5000);
    expect((await flow.staffOf(d.id)).map((p) => p.name)).toEqual(["Camille Roy"]);
    expect((await flow.trail(after)).map((s) => s.stage)).toEqual(["screening", "phase1"]);
    await expect(flow.moveDeal(after, users.analyste, "nimporte")).rejects.toThrow(/inconnue/);
  });

  it("la discussion est réservée aux personnes staffées", async () => {
    const d = await deal("Strata Twin");
    await flow.postMessage(d, users.analyste, "Qu'est-ce que tu penses du carnet de commandes ?", "deal");
    await expect(flow.postMessage(d, users.partner, "Je regarde.", "deal")).rejects.toThrow(/réservée/);
    await flow.setStaff(d, users.partner.id, true, users.analyste);
    await flow.postMessage(d, users.partner, "Je regarde.", "deal");
    expect((await flow.messages(d.id)).map((m) => m.userName)).toEqual(["Camille Roy", "Hélène Vasseur"]);
    await flow.setStaff(d, users.partner.id, false, users.analyste);
    await expect(flow.postMessage(d, users.partner, "Encore moi.", "deal")).rejects.toThrow(/réservée/);
    await expect(flow.setStaff(d, users.invite.id, true, users.analyste)).rejects.toThrow(/équipe d'investissement/);
    await expect(flow.postMessage(d, users.analyste, "   ", "deal")).rejects.toThrow(/vide/);
  });

  it("un message peut viser un chiffre de la fiche", async () => {
    const d = await deal("Oriel Carbon");
    const about = (await flow.messages(d.id)).filter((m) => m.ref === "fiche:nrr");
    expect(about).toHaveLength(2);
    expect(about[0].text).toContain("NRR");
  });

  it("rejeter : un motif est exigé et le dossier rejoint la base des rejets ; on peut le rouvrir", async () => {
    const d = await deal("Nereus Labs");
    await expect(flow.rejectDeal(d, users.associate, " ")).rejects.toThrow(/motif/);
    await flow.rejectDeal(d, users.associate, "Hors thèse");
    const out = (await flow.board(users.associate)).find((c) => c.id === d.id)!;
    expect(out).toMatchObject({ stage: "passed", rejectReason: "Hors thèse", rejectedBy: "Sacha Morin", days: 0 });
    await flow.moveDeal(await deal("Nereus Labs"), users.associate, "screening");
    const back = await deal("Nereus Labs");
    expect(back).toMatchObject({ stage: "screening", rejectReason: "", rejectedBy: null });
    const log = await db.select().from(schema.auditLog).where(eq(schema.auditLog.dealId, d.id));
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(["deal.rejet", "deal.reouverture"]));
  });
});
