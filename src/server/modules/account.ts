/**
 * Le compte d'une personne : son profil, ses préférences et sa sécurité. Chaque préférence a un
 * effet réel dans l'app : page d'accueil après connexion, ce qui entre dans « Mes priorités »,
 * ce que compte la pastille des messages, les expéditeurs masqués de sa boîte de réception.
 * Le rôle (et donc les droits) ne se change pas ici : il relève de l'administration du fonds.
 */
import { and, desc, eq, inArray } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { getDb, schema } from "../db/client";
import { checkPassword, hashPassword, type SessionUser } from "../auth";
import { UserError } from "../util";
import { audit } from "../ai/client";
import { defaultLocale } from "../fund-config";

const PrefsSchema = z.object({
  home: z.enum(["/today", "/"]).default("/today"),
  badge: z.enum(["all", "mentions"]).default("all"),
  // Clés libres : une préférence d'un type retiré reste lisible sans faire échouer le compte.
  today: z.record(z.string(), z.boolean()).default({}),
  ignored: z.array(z.string()).default([]),
  lang: z.enum(["fr", "en"]).default(() => defaultLocale()),
  tz: z.string().default("Europe/Paris"),
  weekly: z.boolean().default(false),
  /** Dernière ouverture des notifications (ISO). */
  seen: z.string().default(""),
});
/** Fuseaux proposés : ceux des bureaux et des sociétés suivies. */
export const TIMEZONES: [string, string][] = [["Europe/Paris", "Paris"], ["Europe/London", "Londres"], ["Europe/Berlin", "Berlin"], ["Europe/Madrid", "Madrid"], ["America/New_York", "New York"], ["America/Los_Angeles", "San Francisco"], ["Africa/Lagos", "Lagos"], ["Africa/Nairobi", "Nairobi"], ["Asia/Dubai", "Dubaï"], ["Asia/Singapore", "Singapour"]];
export const LOCALE = { fr: "fr-FR", en: "en-GB" } as const;
export type Prefs = z.infer<typeof PrefsSchema>;

export const prefsOf = cache(async (userId: string): Promise<Prefs> => {
  const db = await getDb();
  const [u] = await db.select({ prefs: schema.users.prefs }).from(schema.users).where(eq(schema.users.id, userId));
  const parsed = PrefsSchema.safeParse(u?.prefs ?? {});
  return parsed.success ? parsed.data : PrefsSchema.parse({});
});

/** Une adresse (« nom@domaine.fr ») ou un domaine (« domaine.fr », « @domaine.fr »), en minuscules. */
function normalizeSender(raw: string): string {
  const v = raw.trim().toLowerCase().replace(/^@/, "");
  const ok = /^[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(v) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v);
  if (!ok) throw new UserError(`« ${raw.trim()} » n'est ni une adresse email ni un domaine.`);
  return v;
}
export const isIgnored = (fromEmail: string, ignored: string[]) => {
  const f = fromEmail.trim().toLowerCase();
  const domain = f.split("@")[1] ?? "";
  return ignored.some((x) => (x.includes("@") ? f === x : domain === x || domain.endsWith(`.${x}`)));
};

export async function updatePrefs(user: SessionUser, patch: Partial<Prefs>): Promise<Prefs> {
  const current = await prefsOf(user.id);
  const next = PrefsSchema.parse({ ...current, ...patch, today: { ...current.today, ...(patch.today ?? {}) } });
  if (patch.ignored) next.ignored = [...new Set(patch.ignored.map(normalizeSender))].slice(0, 200);
  const db = await getDb();
  await db.update(schema.users).set({ prefs: next }).where(eq(schema.users.id, user.id));
  await audit("compte.preferences", { champs: Object.keys(patch).join(", ") }, { userId: user.id });
  return next;
}

/** La langue de la personne : une préférence d'affichage, sans entrée au journal. */
export async function setLang(user: Pick<SessionUser, "id">, lang: "fr" | "en") {
  const db = await getDb();
  const p = await prefsOf(user.id);
  if (p.lang !== lang) await db.update(schema.users).set({ prefs: { ...p, lang } }).where(eq(schema.users.id, user.id));
}

export async function updateProfile(user: SessionUser, input: { name: string; title: string; lang?: "fr" | "en"; tz?: string }) {
  const name = input.name.trim().replace(/\s+/g, " ");
  const title = input.title.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) throw new UserError("Le nom compte entre 2 et 80 caractères.");
  if (title.length > 80) throw new UserError("La fonction compte 80 caractères au plus.");
  if (input.tz && !TIMEZONES.some(([z]) => z === input.tz)) throw new UserError("Fuseau horaire non pris en charge.");
  const db = await getDb();
  await db.update(schema.users).set({ name, title }).where(eq(schema.users.id, user.id));
  if (input.lang || input.tz) {
    const p = await prefsOf(user.id);
    await db.update(schema.users).set({ prefs: { ...p, lang: input.lang ?? p.lang, tz: input.tz ?? p.tz } }).where(eq(schema.users.id, user.id));
  }
  await audit("compte.profil", { nom: name, fonction: title }, { userId: user.id });
}

export async function changePassword(user: SessionUser, current: string, next: string, confirm: string) {
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
  if (!u || !checkPassword(current, u.passwordHash)) throw new UserError("Le mot de passe actuel est incorrect.");
  if (next.length < 10) throw new UserError("Le nouveau mot de passe compte au moins 10 caractères.");
  if (next !== confirm) throw new UserError("Les deux saisies du nouveau mot de passe diffèrent.");
  if (next === current) throw new UserError("Le nouveau mot de passe est identique à l'actuel.");
  await db.update(schema.users).set({ passwordHash: hashPassword(next) }).where(eq(schema.users.id, user.id));
  await audit("compte.mot_de_passe", {}, { userId: user.id });
}

const ACTIVITY: Record<string, string> = { "session.ouverture": "Connexion", "compte.profil": "Profil modifié", "compte.mot_de_passe": "Mot de passe changé", "compte.preferences": "Préférences modifiées" };

/** Les derniers événements du compte, tirés du journal d'audit. */
export async function accountActivity(user: SessionUser, limit = 8) {
  const db = await getDb();
  const rows = await db.select().from(schema.auditLog).where(and(eq(schema.auditLog.userId, user.id), inArray(schema.auditLog.action, Object.keys(ACTIVITY)))).orderBy(desc(schema.auditLog.at)).limit(limit);
  return rows.map((r) => ({ id: r.id, label: ACTIVITY[r.action] ?? r.action, at: r.at.toISOString() }));
}
