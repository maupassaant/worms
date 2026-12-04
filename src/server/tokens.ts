/**
 * Lit les design tokens depuis src/styles/tokens.css pour les exports (PDF, DOCX).
 * Les exports n'ont pas accès aux variables CSS : on relit donc le fichier source
 * plutôt que de recopier des valeurs.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./env";
import { brandVars } from "@/lib/fund-theme";
import { fundTheme } from "./fund-config";

let cache: Record<string, string> | null = null;

export function tokens(): Record<string, string> {
  if (cache) return cache;
  const out: Record<string, string> = {};
  try {
    const css = fs.readFileSync(path.join(ROOT, "src/styles/tokens.css"), "utf8");
    const root = css.slice(css.indexOf(":root"), css.indexOf("[data-theme"));
    for (const m of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  } catch {
    /* repli ci-dessous */
  }
  // Les couleurs du fonds (config/fund.json, mode clair) l'emportent sur l'accent par défaut.
  const light = fundTheme()?.light;
  if (light) for (const [k, v] of Object.entries(brandVars(light, "light"))) out[k.slice(2)] = v;
  cache = out;
  return out;
}

export const token = (name: string, fallback: string) => tokens()[name] ?? fallback;
