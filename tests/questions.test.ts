/** Questions d'un dossier : rangées, envoyées, archivées avec une source contrôlée. */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { addQuestion, archiveQuestion, composeMessage, listQuestions, reorderQuestions } from "@/server/modules/questions";
import type { SessionUser } from "@/server/auth";

let users: Record<string, SessionUser> = {};
beforeAll(async () => {
  const db = await getDb();
  users = Object.fromEntries((await db.select().from(schema.users)).map((u) => [u.role, { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title }]));
});
const deal = async (name: string) => (await (await getDb()).select().from(schema.deals).where(eq(schema.deals.name, name)))[0];

describe("questions", () => {
  it("reprend les questions de l'analyse, puis se range, s'envoie et s'archive avec une source contrôlée", async () => {
    const oriel = await deal("Oriel Carbon");
    const qs = await listQuestions(oriel.id);
    expect(qs.filter((q) => q.origin === "analyse")).toHaveLength(10);
    const id = await addQuestion(users.associate, oriel.id, { text: "Qui porte la relation avec le groupe Marelec ?", kind: "interne", importance: "haute" });
    await reorderQuestions(oriel.id, [id, ...qs.map((q) => q.id)]);
    expect((await listQuestions(oriel.id))[0].id).toBe(id);
    const m = await composeMessage(users.associate, oriel.id, [qs[0].id, qs[1].id]);
    expect(m.body).toMatch(/1\. /);
    expect(m.to).toBe("clemence@oriel.example");
    expect((await listQuestions(oriel.id)).find((q) => q.id === qs[0].id)!.status).toBe("envoyee");
    const withCand = (await listQuestions(oriel.id)).find((q) => q.candidates.length > 0)!;
    const c = withCand.candidates[0];
    await expect(archiveQuestion(users.associate, oriel.id, withCand.id, { source: { ...c, passage: "Un passage qui n'existe nulle part dans la pièce." } })).rejects.toThrow(/ne se retrouve pas/);
    await archiveQuestion(users.associate, oriel.id, withCand.id, { source: c });
    expect((await listQuestions(oriel.id)).find((q) => q.id === withCand.id)).toMatchObject({ status: "archivee", answerSource: c });
  });
});
