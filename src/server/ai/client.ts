/**
 * Point d'entrée unique des appels au modèle.
 *  - sorties structurées validées par schéma Zod (le modèle ne peut pas rendre autre chose) ;
 *  - prompt caching sur le contexte documentaire (réutilisé d'une tâche à l'autre) ;
 *  - coût et latence enregistrés (table ai_calls), génération tracée (audit_log).
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { getDb, schema } from "../db/client";
import { MODELS, PRICES } from "../env";
import { newId, UserError } from "../util";
import { loadPrompt } from "./prompts";

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

export type Ctx = { dealId?: string | null; userId?: string | null };

export async function recordCall(row: { task: string; promptVersion: string; model: string; mode: string; inputTokens?: number; outputTokens?: number; cacheReadTokens?: number; cacheWriteTokens?: number; latencyMs: number; ok?: boolean; error?: string; sources?: number } & Ctx) {
  const db = await getDb();
  const price = PRICES[row.model] ?? { in: 0, out: 0 };
  const cost = row.mode === "live" ? ((row.inputTokens ?? 0) * price.in + (row.cacheWriteTokens ?? 0) * price.in * 1.25 + (row.cacheReadTokens ?? 0) * price.in * 0.1 + (row.outputTokens ?? 0) * price.out) / 1e6 : 0;
  await db.insert(schema.aiCalls).values({ id: newId("call"), task: row.task, promptVersion: row.promptVersion, model: row.model, mode: row.mode, inputTokens: row.inputTokens ?? 0, outputTokens: row.outputTokens ?? 0, cacheReadTokens: row.cacheReadTokens ?? 0, cacheWriteTokens: row.cacheWriteTokens ?? 0, costUsd: cost, latencyMs: row.latencyMs, dealId: row.dealId ?? null, userId: row.userId ?? null, ok: row.ok ?? true, error: row.error ?? null });
  await db.insert(schema.auditLog).values({ id: newId("log"), userId: row.userId ?? null, dealId: row.dealId ?? null, action: "ia.generation", detail: { tache: row.task, prompt: row.promptVersion, modele: row.model, mode: row.mode, sources: row.sources ?? null, latence_ms: row.latencyMs, ok: row.ok ?? true } });
}

export async function audit(action: string, detail: Record<string, unknown>, ctx: Ctx = {}) {
  const db = await getDb();
  await db.insert(schema.auditLog).values({ id: newId("log"), userId: ctx.userId ?? null, dealId: ctx.dealId ?? null, action, detail });
}

function humanize(e: unknown): UserError {
  if (e instanceof UserError) return e;
  if (e instanceof Anthropic.AuthenticationError) return new UserError("La clé API Anthropic est refusée. Vérifiez ANTHROPIC_API_KEY, ou retirez-la pour revenir au mode démo.", 502);
  if (e instanceof Anthropic.RateLimitError) return new UserError("Le modèle est momentanément saturé. Réessayez dans une minute.", 503);
  if (e instanceof Anthropic.APIConnectionError) return new UserError("Impossible de joindre le modèle. Vérifiez la connexion réseau.", 503);
  if (e instanceof Anthropic.APIError) return new UserError(`Le modèle a renvoyé une erreur (${e.status ?? "?"}). L'appel est consigné dans le journal.`, 502);
  return new UserError("L'analyse a échoué pour une raison inattendue. Le détail est dans le journal.", 500);
}

export type RunOpts<S extends z.ZodType> = {
  /** Identifiant du prompt (fichier prompts/<id>.md). */
  prompt: string;
  schema: S;
  /** Blocs stables (documents) : placés en premier et mis en cache. */
  context: Anthropic.ContentBlockParam[];
  /** Consigne variable de l'appel : placée après le point de cache. */
  instruction: string;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
  tools?: Anthropic.ToolUnion[];
} & Ctx;

export async function runStructured<S extends z.ZodType>(opts: RunOpts<S>): Promise<z.infer<S>> {
  const p = loadPrompt(opts.prompt);
  const model = MODELS[p.tier]();
  const t0 = Date.now();
  const context = opts.context.map((b, i) => (i === opts.context.length - 1 ? ({ ...b, cache_control: { type: "ephemeral" } } as Anthropic.ContentBlockParam) : b));
  try {
    const res = await anthropic().messages.parse({
      model,
      max_tokens: opts.maxTokens ?? 16000,
      system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: [...context, { type: "text", text: opts.instruction }] }],
      output_config: { format: zodOutputFormat(opts.schema), effort: opts.effort ?? (p.tier === "smart" ? "high" : "medium") },
      ...(opts.tools ? { tools: opts.tools } : {}),
    });
    if (res.stop_reason === "refusal") throw new UserError("Le modèle a décliné cette demande. Reformulez-la ou retirez le document concerné.", 422);
    if (res.stop_reason === "max_tokens") throw new UserError("La réponse du modèle a été tronquée. Réduisez le nombre de documents ou relancez.", 502);
    if (!res.parsed_output) throw new UserError("Le modèle n'a pas respecté le format attendu. Relancez l'analyse.", 502);
    await recordCall({ task: opts.prompt, promptVersion: p.version, model, mode: "live", inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, cacheReadTokens: res.usage.cache_read_input_tokens ?? 0, cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0, latencyMs: Date.now() - t0, dealId: opts.dealId, userId: opts.userId });
    return res.parsed_output as z.infer<S>;
  } catch (e) {
    const err = humanize(e);
    console.error(`[worms] appel IA « ${opts.prompt} » en échec :`, e);
    await recordCall({ task: opts.prompt, promptVersion: p.version, model, mode: "live", latencyMs: Date.now() - t0, ok: false, error: String((e as Error)?.message ?? e).slice(0, 400), dealId: opts.dealId, userId: opts.userId }).catch(() => {});
    throw err;
  }
}

/**
 * Variante en flux pour le Q&A : le texte de la réponse est transmis au fur et à
 * mesure, extrait du JSON partiel (le champ « answer » précède les sources dans le schéma).
 */
export async function streamStructured<S extends z.ZodType>(opts: RunOpts<S> & { field: string; onText: (delta: string) => void }): Promise<z.infer<S>> {
  const p = loadPrompt(opts.prompt);
  const model = MODELS[p.tier]();
  const t0 = Date.now();
  try {
    const stream = anthropic().messages.stream({
      model,
      max_tokens: opts.maxTokens ?? 8000,
      system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: [...opts.context, { type: "text", text: opts.instruction }] }],
      output_config: { format: zodOutputFormat(opts.schema), effort: opts.effort ?? "medium" },
    });
    let raw = "";
    let sent = 0;
    const re = new RegExp(`"${opts.field}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)`);
    stream.on("text", (delta) => {
      raw += delta;
      const m = raw.match(re);
      if (!m) return;
      let partial = m[1].replace(/\\u[0-9a-fA-F]{0,3}$/, "").replace(/\\$/, "");
      try {
        partial = JSON.parse(`"${partial}"`);
      } catch {
        return;
      }
      if (partial.length > sent) {
        opts.onText(partial.slice(sent));
        sent = partial.length;
      }
    });
    const res = await stream.finalMessage();
    if (res.stop_reason === "refusal") throw new UserError("Le modèle a décliné cette question.", 422);
    const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    const parsed = opts.schema.safeParse(JSON.parse(text));
    if (!parsed.success) throw new UserError("Le modèle n'a pas respecté le format attendu. Reposez la question.", 502);
    await recordCall({ task: opts.prompt, promptVersion: p.version, model, mode: "live", inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, cacheReadTokens: res.usage.cache_read_input_tokens ?? 0, cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0, latencyMs: Date.now() - t0, dealId: opts.dealId, userId: opts.userId });
    return parsed.data as z.infer<S>;
  } catch (e) {
    const err = humanize(e);
    console.error(`[worms] flux IA « ${opts.prompt} » en échec :`, e);
    await recordCall({ task: opts.prompt, promptVersion: p.version, model, mode: "live", latencyMs: Date.now() - t0, ok: false, error: String((e as Error)?.message ?? e).slice(0, 400), dealId: opts.dealId, userId: opts.userId }).catch(() => {});
    throw err;
  }
}
