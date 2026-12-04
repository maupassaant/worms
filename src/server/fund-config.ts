/**
 * La configuration du fonds : un seul fichier, config/fund.json par défaut (ou celui que désigne
 * WORMS_FUND_CONFIG). Nom du fonds, langue par défaut, logo, couleurs et véhicules de départ.
 * Documentation : docs/configuration.md ; schéma pour l'éditeur : config/fund.schema.json.
 *
 * Le fichier est lu une fois et contrôlé ; une erreur dit quel champ corriger.
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ROOT } from "./env";
import { HEX, type FundTheme } from "@/lib/fund-theme";
import type { Locale } from "@/lib/i18n";

const color = z.string().regex(HEX, "a colour is written #rrggbb");
const brandColors = z.object({ brand: color, brandSolid: color.optional(), brandInk: color.optional(), brandTint: color.optional(), brandLine: color.optional() }).strict();

const thesis = z.object({
  stages: z.array(z.string()), ticketMin: z.number().nullable(), ticketMax: z.number().nullable(),
  geographies: z.array(z.string()), sectors: z.array(z.string()),
}).strict();

const vehicle = z.object({
  key: z.string().regex(/^[a-z0-9-]+$/, "a key uses lowercase letters, digits and hyphens"),
  name: z.string().min(2).max(80),
  vintage: z.number().int().nullable(),
  currency: z.enum(["EUR", "USD", "GBP", "CHF"]),
  status: z.enum(["actif", "levee", "historique"]),
  committedM: z.number().nullable(),
  period: z.string(),
  thesis,
  thesisPublished: z.boolean(),
  sourceUrl: z.string().default(""),
  sourceLabel: z.string().default(""),
}).strict();

export const fundConfigSchema = z.object({
  $schema: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  locale: z.enum(["en", "fr"]).default("en"),
  logo: z.object({ src: z.string().regex(/\.(svg|png|jpe?g|webp)$/i, "a logo is a .svg, .png, .jpg or .webp file"), alt: z.string().optional() }).strict().optional(),
  theme: z.object({ light: brandColors.optional(), dark: brandColors.optional() }).strict().optional(),
  vehicles: z.array(vehicle),
}).strict();

export type FundConfig = z.infer<typeof fundConfigSchema>;

/** Le chemin du fichier de configuration en vigueur. */
export const fundConfigPath = () => path.resolve(/*turbopackIgnore: true*/ ROOT, process.env.WORMS_FUND_CONFIG || "config/fund.json");

let cache: FundConfig | null = null;

/** Lit et contrôle la configuration. Une configuration invalide arrête Worms avec un message lisible. */
export function fundConfig(): FundConfig {
  if (cache) return cache;
  const file = fundConfigPath();
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8"));
  } catch (e) {
    throw new Error(`Fund configuration unreadable (${file}): ${(e as Error).message}`);
  }
  const parsed = fundConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
    throw new Error(`Fund configuration invalid (${file}):\n${issues}`);
  }
  const keys = parsed.data.vehicles.map((v) => v.key);
  const dup = keys.find((k, i) => keys.indexOf(k) !== i);
  if (dup) throw new Error(`Fund configuration invalid (${file}): vehicle key "${dup}" is used twice.`);
  return (cache = parsed.data);
}

/** Langue de l'interface quand la personne n'en a pas choisi. */
export const defaultLocale = (): Locale => fundConfig().locale;

/** Couleurs de marque du fonds, s'il en a réglé. */
export const fundTheme = (): FundTheme | undefined => fundConfig().theme;

/** Le fichier du logo du fonds, résolu à côté du fichier de configuration. Null sans logo. */
export function fundLogoFile(): string | null {
  const logo = fundConfig().logo;
  if (!logo) return null;
  const file = path.resolve(/*turbopackIgnore: true*/ path.dirname(fundConfigPath()), logo.src);
  return fs.existsSync(/*turbopackIgnore: true*/ file) ? file : null;
}

/** Ce que l'écran affiche du logo : l'adresse qui le sert et son texte alternatif. */
export function fundLogo(): { url: string; alt: string } | null {
  const file = fundLogoFile();
  if (!file) return null;
  const stamp = Math.round(fs.statSync(/*turbopackIgnore: true*/ file).mtimeMs).toString(36);
  return { url: `/api/fund/logo?v=${stamp}`, alt: fundConfig().logo?.alt ?? fundConfig().name };
}

/** Le véhicule qui porte les dossiers d'exemple : le premier véhicule actif de la configuration. */
export function demoVehicle(): string | null {
  const vs = fundConfig().vehicles;
  return (vs.find((v) => v.status === "actif") ?? vs[0])?.key ?? null;
}

/** Réservé aux tests : relire le fichier au prochain accès. */
export const resetFundConfig = () => { cache = null; };
