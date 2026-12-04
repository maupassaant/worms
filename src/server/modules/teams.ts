/**
 * Équipes internes au fonds : un nom et des membres, pour regrouper la page Équipe.
 * Tout membre de l'équipe du fonds peut en créer, les renommer ou les supprimer ; chaque geste est journalisé.
 */
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { requireTeam, type SessionUser } from "../auth";
import { audit } from "../ai/client";
import { newId, UserError } from "../util";

export type Team = { id: string; name: string; members: string[] };

export async function listTeams(): Promise<Team[]> {
  const db = await getDb();
  const [teams, members] = await Promise.all([db.select().from(schema.teams).orderBy(asc(schema.teams.name)), db.select().from(schema.teamMembers)]);
  return teams.map((t) => ({ id: t.id, name: t.name, members: members.filter((m) => m.teamId === t.id).map((m) => m.userId) }));
}

export async function saveTeam(user: SessionUser, input: { id?: string; name: string; members: string[] }): Promise<string> {
  requireTeam(user);
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) throw new UserError("Le nom d'une équipe compte de 2 à 40 caractères.");
  const db = await getDb();
  const all = await listTeams();
  if (all.some((t) => t.id !== input.id && t.name.toLowerCase() === name.toLowerCase())) throw new UserError(`L'équipe « ${name} » existe déjà.`);
  const people = new Set((await db.select({ id: schema.users.id, role: schema.users.role }).from(schema.users)).filter((u) => u.role !== "invite").map((u) => u.id));
  const members = [...new Set(input.members)].filter((m) => people.has(m));
  let id = input.id;
  if (id) {
    if (!all.some((t) => t.id === id)) throw new UserError("Équipe introuvable.", 404);
    await db.update(schema.teams).set({ name }).where(eq(schema.teams.id, id));
    await db.delete(schema.teamMembers).where(eq(schema.teamMembers.teamId, id));
  } else {
    id = newId("team");
    await db.insert(schema.teams).values({ id, name, createdBy: user.id });
  }
  if (members.length) await db.insert(schema.teamMembers).values(members.map((userId) => ({ teamId: id!, userId })));
  await audit(input.id ? "equipe.modifiee" : "equipe.creee", { nom: name, membres: members.length }, { userId: user.id });
  return id;
}

export async function deleteTeam(user: SessionUser, id: string) {
  requireTeam(user);
  const db = await getDb();
  const [t] = await db.select().from(schema.teams).where(eq(schema.teams.id, id));
  if (!t) throw new UserError("Équipe introuvable.", 404);
  await db.delete(schema.teams).where(eq(schema.teams.id, id));
  await audit("equipe.supprimee", { nom: t.name }, { userId: user.id });
}
