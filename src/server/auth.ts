/**
 * Authentification par cookie signé (HMAC-SHA256). Pas de dépendance externe :
 * le besoin se limite à des comptes locaux par rôle et au cloisonnement par deal.
 */
import { createHmac, scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "./db/client";
import { sessionSecret } from "./env";
import { UserError } from "./util";

export const COOKIE = "worms_session";
export type SessionUser = { id: string; email: string; name: string; role: string; title: string; avatarUrl?: string };

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}
export function checkPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = scryptSync(password, salt, 32);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(payload).digest("base64url");

export function makeToken(userId: string, days = 14): string {
  const payload = Buffer.from(JSON.stringify({ u: userId, e: Date.now() + days * 864e5 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
export function readToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const { u, e } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof u === "string" && typeof e === "number" && e > Date.now() ? u : null;
  } catch {
    return null;
  }
}

/**
 * Mode aperçu : WORMS_AUTOLOGIN=<rôle> connecte d'office le compte de démonstration de ce rôle.
 * Sert uniquement à visiter le site dans un volet d'aperçu, où les cookies de session ne passent
 * pas toujours. Il contourne l'authentification : ne jamais le définir hors d'une démonstration.
 */
const autologinRole = () => process.env.WORMS_AUTOLOGIN?.trim() || null;

/** Une lecture par requête : layout, page et métadonnées partagent le même résultat. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const id = readToken((await cookies()).get(COOKIE)?.value);
  const db = await getDb();
  const role = autologinRole();
  const [u] = id ? await db.select().from(schema.users).where(eq(schema.users.id, id)) : role ? await db.select().from(schema.users).where(eq(schema.users.role, role)) : [];
  return u ? { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title, avatarUrl: u.avatarUrl } : null;
});

/** Pour les pages : redirige vers la connexion si besoin. */
export async function requireUser(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

/** Pour les routes API et les actions : lève une erreur 401. */
export async function apiUser(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) throw new UserError("Session expirée. Reconnectez-vous.", 401);
  return u;
}

export async function isMember(userId: string, dealId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db.select().from(schema.dealMembers).where(and(eq(schema.dealMembers.dealId, dealId), eq(schema.dealMembers.userId, userId)));
  return rows.length > 0;
}

/** Le compte invité lit ce qu'on lui montre ; il n'écrit rien et ne dépose rien. */
export function requireTeam<U extends SessionUser>(user: U): U {
  if (user.role === "invite") throw new UserError("Réservé à l'équipe du fonds.", 403);
  return user;
}

/** Cloisonnement par deal : tout accès à un deal passe par ici. */
export async function requireDeal(user: SessionUser, dealId: string) {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  if (!deal || !(await isMember(user.id, deal.id))) throw new UserError("Ce dossier n'existe pas ou ne vous est pas ouvert.", 404);
  return deal;
}
