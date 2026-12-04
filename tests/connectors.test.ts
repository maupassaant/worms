/** Connecteurs : boîte de réception (emails → boucle) et notes de réunion. Sans clé API. */
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { listEmails, parseEml, routeEmail, syncEmails, countNewEmails, ignoreEmail } from "@/server/connectors/email";
import { addMeetingNote, MEETING_PROVIDERS } from "@/server/connectors/meetings";
import { drainJobs } from "@/server/jobs";
import { listVersions, type Diff } from "@/server/modules/analysis";
import { search } from "@/server/search/hybrid";
import type { SessionUser } from "@/server/auth";

let dealId = "";
let user: SessionUser;

beforeAll(async () => {
  const db = await getDb();
  const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
  dealId = d.id;
  const [u] = await db.select().from(schema.users).where(eq(schema.users.role, "associate"));
  user = { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title };
});

describe("emails", () => {
  it("lit un email .eml : expéditeur, objet accentué, pièce jointe", async () => {
    const p = await parseEml(fs.readFileSync(path.join(process.cwd(), "demo/emails/01_revue_credits_oriel.eml")));
    expect(p.fromEmail).toBe("m.terrier@altiplano-capital.example");
    expect(p.subject).toBe("Oriel Carbon : revue indépendante des crédits");
    expect(p.text).toContain("revue indépendante du portefeuille de crédits");
    expect(p.attachments.map((a) => a.filename)).toEqual(["11_Revue_independante_credits_2026-10.pdf"]);
    expect(p.attachments[0].content.subarray(0, 4).toString()).toBe("%PDF");
  });
  it("relève la boîte au premier démarrage, sans doublon aux relèves suivantes", async () => {
    expect(await listEmails()).toHaveLength(8);
    expect((await syncEmails()).added).toBe(0);
    expect(await listEmails()).toHaveLength(8);
    expect(await countNewEmails()).toBe(7);
  });
  it("propose le bon dossier et classe sans suite un email sans pièce jointe", async () => {
    const emails = await listEmails();
    const revue = emails.find((e) => e.subject.includes("revue indépendante"))!;
    expect(revue.suggestedDealId).toBe(dealId);
    expect(revue.suggestion).toContain("pièce reconnue");
    expect(emails.find((e) => e.subject.includes("Cette semaine"))).toMatchObject({ status: "ignore", suggestion: "Sans pièce jointe" });
    // Une présentation sans deck reste à traiter ; un deck d'une société inconnue ouvre un dossier ; une société refusée est reconnue.
    expect(emails.find((e) => e.subject.startsWith("Présentation : Nuvola"))).toMatchObject({ status: "nouveau" });
    expect(emails.find((e) => e.subject.startsWith("Calcine"))).toMatchObject({ status: "nouveau", suggestedDealId: null, suggestion: "Nouveau dossier" });
    const db = await getDb();
    const [rubblr] = await db.select().from(schema.deals).where(eq(schema.deals.name, "Rubblr"));
    expect(emails.find((e) => e.subject.startsWith("Rubblr"))?.suggestedDealId).toBe(rubblr.id);
  });
  it("met un email dans la boucle : la pièce rejoint le dossier et l'analyse est recalculée", async () => {
    const revue = (await listEmails()).find((e) => e.subject.includes("revue indépendante"))!;
    await routeEmail(revue.id, user, revue.suggestedDealId);
    await drainJobs();
    const [v3] = await listVersions(dealId);
    expect(v3.number).toBe(3);
    expect((v3.diff as Diff).flagsAdded.length).toBeGreaterThan(0);
    expect(v3.trigger).toContain("11_Revue_independante_credits_2026-10.pdf");
    expect((await listEmails()).find((e) => e.id === revue.id)).toMatchObject({ status: "integre", dealId });
    await expect(routeEmail(revue.id, user, dealId)).rejects.toThrow(/déjà dans la boucle/);
  });
  it("un reporting reçu par email alimente le portefeuille", async () => {
    const rep = (await listEmails()).find((e) => e.subject.includes("Reporting investisseurs"))!;
    await routeEmail(rep.id, user, rep.suggestedDealId);
    await drainJobs();
    const db = await getDb();
    const docs = await db.select().from(schema.documents).where(eq(schema.documents.dealId, dealId));
    expect(docs.find((d) => d.filename === "Reporting_investisseurs_T3_2026.xlsx")?.category).toBe("reporting");
    expect(await countNewEmails()).toBe(5);
  });
  it("ignore un email et journalise les décisions", async () => {
    const any = (await listEmails())[0];
    await ignoreEmail(any.id, user);
    const db = await getDb();
    const actions = (await db.select().from(schema.auditLog)).map((l) => l.action);
    expect(actions).toContain("email.mis_dans_la_boucle");
    expect(actions).toContain("email.ignore");
  });
});

describe("réunions (carapace)", () => {
  it("une note saisie devient un document indexé, retrouvé par la recherche", async () => {
    await addMeetingNote(user, dealId, { title: "Appel avec la présidente", date: "2026-11-18", attendees: "Clémence Aubrac, Sacha Morin", text: "La présidente confirme que le recrutement d'un directeur financier débutera en janvier 2027." });
    await drainJobs();
    const db = await getDb();
    const doc = (await db.select().from(schema.documents).where(eq(schema.documents.dealId, dealId))).find((d) => d.category === "reunion");
    expect(doc).toMatchObject({ filename: "Reunion_2026-11-18_Appel_avec_la_presidente.txt", status: "indexed" });
    const hits = await search(dealId, "Quand débutera le recrutement du directeur financier ?", { k: 3 });
    expect(hits.map((h) => h.documentId)).toContain(doc!.id);
    await expect(addMeetingNote(user, dealId, { title: "x", date: "", attendees: "", text: " " })).rejects.toThrow(/vide/);
  });
  it("annonce les fournisseurs prévus sans prétendre être branché", () => {
    expect(MEETING_PROVIDERS.every((p) => p.status === "a_brancher")).toBe(true);
  });
});
