/** Configuration lue depuis l'environnement. Aucun secret n'a de valeur par défaut dans le code. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";

export const ROOT = process.cwd();
/**
 * Données de travail (base embarquée, fichiers déposés). Par défaut HORS du dossier du projet,
 * dans ~/.worms : le serveur de développement surveille le projet et se rechargerait en boucle
 * à chaque écriture. docker compose fixe ces chemins sur un volume.
 */
const HOME = path.join(/*turbopackIgnore: true*/ os.homedir(), ".worms");
export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.WORMS_DATA_DIR || path.join(HOME, "data"));
export const STORAGE_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.WORMS_STORAGE_DIR || path.join(HOME, "storage"));

/** Mode direct si une clé Anthropic est présente, mode démo sinon. */
export const isLive = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());
export const aiMode = () => (isLive() ? "live" : "demo") as "live" | "demo";

export const MODELS = {
  /** Extraction, mapping, reranking : rapide et peu coûteux. */
  fast: () => process.env.WORMS_MODEL_FAST || "claude-haiku-5-5",
  /** Screening, mémo, synthèse, recoupement : le plus de raisonnement. */
  smart: () => process.env.WORMS_MODEL_SMART || "claude-opus-5-5",
};

/** Prix publics en dollars par million de tokens (entrée, sortie). Sert à l'estimation du coût de chaque appel (table ai_calls). */
export const PRICES: Record<string, { in: number; out: number }> = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
  "claude-opus-5-5": { in: 4, out: 20 },
  "claude-fable-5-2": { in: 8, out: 40 },
};

/** Durée simulée d'une étape en mode démo (ms). 0 dans les tests. */
export const demoPace = () => {
  const v = process.env.WORMS_DEMO_PACE;
  return v === undefined || v === "" ? 650 : Number(v);
};

let secret: string | null = null;
export function sessionSecret(): string {
  if (secret) return secret;
  if (process.env.SESSION_SECRET?.trim()) return (secret = process.env.SESSION_SECRET.trim());
  const file = path.join(DATA_DIR, "session-secret");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  return (secret = fs.readFileSync(file, "utf8").trim());
}
