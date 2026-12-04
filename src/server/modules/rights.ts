/** Droits de décision par rôle (réglés par les partners) et invitation d'un membre. */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { hashPassword, type SessionUser } from "../auth";
import { newId, UserError } from "../util";
import { audit } from "../ai/client";
import { DECISION_RIGHTS, DEFAULT_RIGHTS, TEAM_ROLES, type DecisionRight, type Rights, type TeamRole } from "@/lib/rights";
import { ROLE_LABEL } from "@/lib/format";

const KEY = "decision_rights";

export async function getRights(): Promise<Rights> {
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, KEY));
  const saved = (row?.value ?? {}) as Partial<Rights>;
  return Object.fromEntries(DECISION_RIGHTS.map((r) => [r.key, (saved[r.key] ?? DEFAULT_RIGHTS[r.key]).filter((x) => (TEAM_ROLES as readonly string[]).includes(x))])) as Rights;
}

/** Refuse l'action si le rôle de la personne n'a pas ce droit. */
export async function requireRight(user: SessionUser, right: DecisionRight) {
  if (user.role === "invite") throw new UserError("Réservé à l'équipe du fonds.", 403);
  const rights = await getRights();
  if (!rights[right].includes(user.role as TeamRole)) {
    const label = DECISION_RIGHTS.find((r) => r.key === right)!.label;
    const who = rights[right].map((r) => ROLE_LABEL[r] ?? r).join(", ");
    throw new UserError(`Votre rôle n'a pas ce droit : « ${label} ». Il est réservé à : ${who}.`, 403);
  }
}

/** Les partners règlent les droits ; un partner garde toujours chaque droit, pour que personne ne s'enferme dehors. */
export async function setRight(user: SessionUser, right: DecisionRight, role: TeamRole, on: boolean) {
  if (user.role !== "partner") throw new UserError("Seul un partner règle les droits.", 403);
  if (!DECISION_RIGHTS.some((r) => r.key === right) || !(TEAM_ROLES as readonly string[]).includes(role)) throw new UserError("Droit ou rôle inconnu.");
  if (role === "partner" && !on) throw new UserError("Un partner garde chaque droit de décision.");
  const rights = await getRights();
  const next: Rights = { ...rights, [right]: on ? [...new Set([...rights[right], role])] : rights[right].filter((r) => r !== role) };
  const db = await getDb();
  await db.insert(schema.settings).values({ key: KEY, value: next }).onConflictDoUpdate({ target: schema.settings.key, set: { value: next, updatedAt: new Date() } });
  await audit("droits.modifies", { droit: right, role, accorde: on }, { userId: user.id });
  return next;
}

/**
 * Invitation : le compte est créé avec un mot de passe provisoire, affiché une seule fois à la
 * personne qui invite. Aucun email ne part de Worms. Un membre de l'équipe rejoint tous les dossiers ;
 * un invité n'en voit aucun tant qu'on ne lui en ouvre pas.
 */
export async function inviteMember(user: SessionUser, input: { name: string; email: string; role: string; title?: string }): Promise<{ id: string; password: string }> {
  if (user.role !== "partner") throw new UserError("Seul un partner invite un membre.", 403);
  const name = input.name.trim().replace(/\s+/g, " ");
  const email = input.email.trim().toLowerCase();
  if (name.length < 2) throw new UserError("Indiquez le prénom et le nom.");
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw new UserError("Cette adresse email n'est pas valide.");
  if (!["analyste", "associate", "partner", "impact", "invite"].includes(input.role)) throw new UserError("Rôle inconnu.");
  const db = await getDb();
  const [taken] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (taken) throw new UserError("Un compte existe déjà avec cette adresse.", 409);
  const id = newId("usr");
  const password = randomBytes(9).toString("base64url");
  await db.insert(schema.users).values({ id, email, name, role: input.role, title: input.title?.trim() || ROLE_LABEL[input.role] || "", passwordHash: hashPassword(password) });
  if (input.role !== "invite") {
    const deals = await db.select({ id: schema.deals.id }).from(schema.deals);
    if (deals.length) await db.insert(schema.dealMembers).values(deals.map((d) => ({ dealId: d.id, userId: id }))).onConflictDoNothing();
  }
  await audit("equipe.invitation", { personne: name, role: input.role }, { userId: user.id });
  return { id, password };
}
