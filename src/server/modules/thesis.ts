/**
 * Thèse d'investissement paramétrable. Valeurs de départ dans config/thesis.json ; le fonds les
 * règle dans l'écran Fonds › Thèse (profil enregistré en base). Le texte passé aux analyses suit
 * ces réglages : il cadre la lecture, il ne sert pas à noter le dossier.
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { getDb, schema } from "../db/client";
import { ROOT } from "../env";
import { UserError } from "../util";
import { GEOGRAPHIES, geographiesText, roleText, ROLES, SERIES, stagesText, THEMES, themesText, type ThesisProfile } from "@/lib/thesis";

type Question = { key: string; label: string; answer: string };
type Config = ThesisProfile & { name: string; version: number; description: string; questions: Question[] };
export type Thesis = Omit<Config, "questions"> & { questions: Question[]; updatedAt: string | null };

// Le fichier de configuration est lu une fois par processus (il ne change qu'au déploiement).
let configCache: Config | null = null;
const config = (): Config => (configCache ??= JSON.parse(fs.readFileSync(path.join(ROOT, "config/thesis.json"), "utf8")));

/** Thèse de départ, sans les réglages enregistrés. */
export function defaultThesis(): Thesis {
  return resolve(config(), {}, null);
}

function resolve(c: Config, saved: Partial<ThesisProfile>, updatedAt: Date | null): Thesis {
  const answers = { ...Object.fromEntries(c.questions.map((q) => [q.key, q.answer])), ...(saved.answers ?? {}) };
  const profile: ThesisProfile = { ticket: { ...c.ticket, ...(saved.ticket ?? {}) }, stages: { ...c.stages, ...(saved.stages ?? {}) }, role: saved.role ?? c.role, themes: saved.themes ?? c.themes, extraThemes: saved.extraThemes ?? [], geographies: saved.geographies ?? c.geographies ?? [], answers };
  return {
    ...c,
    ...profile,
    questions: c.questions.map((q) => ({ ...q, answer: answers[q.key] ?? "" })),
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };
}

export async function getThesis(): Promise<Thesis> {
  const db = await getDb();
  const rows = await db.select().from(schema.settings);
  const p = rows.find((r) => r.key === "thesis.profile");
  return resolve(config(), (p?.value ?? {}) as Partial<ThesisProfile>, p?.updatedAt ?? null);
}


const seriesKeys = SERIES.map((s) => s.key) as [string, ...string[]];
export const ProfileInput = z
  .object({
    ticket: z.object({ minMEUR: z.number().min(0).max(500), maxMEUR: z.number().min(0).max(500), arrMinMEUR: z.number().min(0).max(200) }),
    stages: z.object({ from: z.enum(seriesKeys), to: z.enum(seriesKeys) }),
    role: z.enum(ROLES.map((r) => r.key) as [string, ...string[]]),
    themes: z.array(z.string()).max(THEMES.length + 30),
    extraThemes: z.array(z.string().trim().min(2, "Un secteur compte au moins 2 caractères.").max(40, "Un secteur compte au plus 40 caractères.")).max(30).default([]),
    geographies: z.array(z.enum(GEOGRAPHIES.map((g) => g.key) as [string, ...string[]], { message: "Zone inconnue." })).max(GEOGRAPHIES.length).default([]),
    answers: z.record(z.string(), z.string().max(3000)),
  })
  .refine((p) => p.themes.every((t) => THEMES.some((x) => x.key === t) || p.extraThemes.includes(t)), "Secteur inconnu.")
  .refine((p) => p.ticket.minMEUR <= p.ticket.maxMEUR, "Le ticket minimal dépasse le ticket maximal.")
  .refine((p) => seriesKeys.indexOf(p.stages.from) <= seriesKeys.indexOf(p.stages.to), "La première série vient après la dernière.");

export async function saveProfile(input: unknown) {
  const parsed = ProfileInput.safeParse(input);
  if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Réglages incomplets.");
  const known = new Set(config().questions.map((q) => q.key));
  const value = { ...parsed.data, answers: Object.fromEntries(Object.entries(parsed.data.answers).filter(([k]) => known.has(k)).map(([k, v]) => [k, v.trim()])) };
  const db = await getDb();
  await db.insert(schema.settings).values({ key: "thesis.profile", value }).onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
}

/** Ce que les analyses reçoivent de la thèse. */
export function thesisText(t: Thesis): string {
  return [
    `Thèse du fonds : ${t.description}`,
    `Tour : ${stagesText(t.stages)}, de ${t.ticket.minMEUR} à ${t.ticket.maxMEUR} M€, ${roleText(t.role)} ; ARR minimal attendu : ${t.ticket.arrMinMEUR} M€.`,
    `Secteurs : ${themesText(t.themes) || "aucun retenu"}.`,
    `Géographies : ${geographiesText(t.geographies) || "non précisées"}.`,
    ...t.questions.filter((q) => q.answer).map((q) => `${q.label} ${q.answer}`),
  ].join("\n");
}
