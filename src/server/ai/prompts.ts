/**
 * Prompts versionnés : un fichier par tâche dans /prompts, avec un en-tête
 * (id, version, tier). La version est enregistrée dans le journal d'audit à
 * chaque génération, et les évaluations (evals/) sont rejouées à chaque changement.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../env";

export type Prompt = { id: string; version: string; tier: "fast" | "smart"; system: string };
const cache = new Map<string, Prompt>();

export function loadPrompt(id: string): Prompt {
  const hit = cache.get(id);
  if (hit) return hit;
  const raw = fs.readFileSync(path.join(ROOT, "prompts", `${id}.md`), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`Prompt ${id} : en-tête manquant`);
  const meta = Object.fromEntries(m[1].split("\n").map((l) => l.split(":").map((x) => x.trim()) as [string, string]));
  const common = id === "_common" ? "" : loadPrompt("_common").system + "\n\n";
  const p: Prompt = { id, version: `${id}@${meta.version}`, tier: meta.tier === "fast" ? "fast" : "smart", system: common + m[2].trim() };
  cache.set(id, p);
  return p;
}
