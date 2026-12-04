/**
 * Q&A sur la data room.
 *  - modèle connecté : recherche hybride → reclassement → réponse rédigée, citations contrôlées ;
 *  - question d'exemple reconnue : réponse précalculée ;
 *  - sinon : réponse extractive (les passages eux-mêmes, sans rédaction) ou abstention.
 * Dans tous les cas, quand la data room ne contient pas la réponse, Worms le dit.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { demoPace, isLive } from "../env";
import { newId, sleep } from "../util";
import { search, type Passage } from "../search/hybrid";
import { tokenize } from "../search/text";
import { demoCompany } from "../demo/cache";
import { recordCall, runStructured, streamStructured } from "../ai/client";
import { loadPrompt } from "../ai/prompts";
import { makeResolver } from "./analysis";
import { QaOut, type Source } from "@/lib/schemas";
import enDemo from "@/i18n/en-demo.json";

export type QaResult = { id: string; question: string; answer: string; answerable: boolean; sources: Source[]; mode: "cache" | "live" | "extractive"; latencyMs: number };
const NOT_IN_DATAROOM = "L'information n'est pas dans la data room.";
/** Couverture minimale des termes de la question pour qu'un passage soit présenté comme pertinent. */
export const COVERAGE_MIN = 0.5;

const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a);
  const B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / (A.size + B.size - inter || 1);
};

export function matchCached<T extends { question: string }>(list: T[], question: string): T | null {
  const q = tokenize(question);
  // Une question d'exemple se reconnaît aussi dans sa traduction anglaise.
  const en = enDemo as Record<string, string>;
  const score = (x: T) => Math.max(jaccard(q, tokenize(x.question)), en[x.question] ? jaccard(q, tokenize(en[x.question])) : 0);
  const best = list.map((x) => ({ x, s: score(x) })).sort((a, b) => b.s - a.s)[0];
  return best && best.s >= 0.6 ? best.x : null;
}

/** La ligne du passage qui recouvre le mieux la question : c'est elle qu'on cite. */
function bestLine(p: Passage, question: string): string {
  const q = new Set(tokenize(question));
  const lines = p.text.split("\n").filter((l) => l.trim().length > 3);
  const scored = lines.map((l) => ({ l, s: tokenize(l).filter((t) => q.has(t)).length })).sort((a, b) => b.s - a.s);
  return (scored[0]?.l ?? lines[0] ?? "").slice(0, 260);
}

async function rerank(question: string, passages: Passage[], ctx: { dealId: string; userId: string | null }): Promise<Passage[]> {
  if (passages.length <= 6) return passages;
  try {
    const out = await runStructured({ prompt: "rerank", schema: z.object({ ids: z.array(z.string()) }), context: [{ type: "text", text: passages.map((p, i) => `<passage id="P${i + 1}">\n${p.text}\n</passage>`).join("\n") }], instruction: `Question : ${question}`, maxTokens: 500, effort: "low", ...ctx });
    const picked = out.ids.map((id) => passages[Number(id.replace(/\D/g, "")) - 1]).filter(Boolean);
    return picked.length ? picked.slice(0, 6) : passages.slice(0, 6);
  } catch {
    return passages.slice(0, 6);
  }
}

export async function ask(dealId: string, userId: string | null, question: string, onText: (delta: string) => void = () => {}): Promise<QaResult> {
  const db = await getDb();
  const t0 = Date.now();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  const r = await makeResolver(dealId);
  let answer = "";
  let answerable = true;
  let sources: Source[] = [];
  let mode: QaResult["mode"];

  const typeOut = async (text: string) => {
    const words = text.split(/(?<=\s)/);
    const pause = Math.min(28, demoPace() / 22);
    for (const w of words) {
      onText(w);
      await sleep(pause);
    }
  };

  const cached = matchCached(demoCompany(deal?.demoSlug)?.qa ?? [], question);
  const cachedUsable = cached && cached.sources.every((s) => r.docs.some((d) => d.key === s.docKey));
  if (cached && cachedUsable) {
    mode = "cache";
    answer = cached.answer;
    answerable = cached.answerable;
    sources = r.fromCached(cached.sources);
    await sleep(demoPace());
    await typeOut(answer);
    await recordCall({ task: "qa", promptVersion: loadPrompt("qa").version, model: "cache-demo", mode: "demo", latencyMs: Date.now() - t0, dealId, userId, sources: sources.length });
  } else if (isLive()) {
    mode = "live";
    const found = await rerank(question, await search(dealId, question, { k: 12 }), { dealId, userId });
    const ids = new Map<string, (typeof r.docs)[number]>();
    const idOf = new Map<string, string>();
    for (const p of found) if (!idOf.has(p.documentId)) { const id = `D${idOf.size + 1}`; idOf.set(p.documentId, id); ids.set(id, r.docs.find((d) => d.id === p.documentId)!); }
    const context: Anthropic.ContentBlockParam[] = [{ type: "text", text: found.length ? found.map((p) => `<passage doc="${idOf.get(p.documentId)}" nom="${p.docName}" page="${p.page}">\n${p.text}\n</passage>`).join("\n") : "Aucun passage trouvé dans la data room." }];
    const out = await streamStructured({ prompt: "qa", schema: QaOut, context, instruction: `Question : ${question}`, field: "answer", onText, dealId, userId });
    answer = out.answer;
    answerable = out.answerable;
    sources = out.answerable ? r.fromRefs(out.sources, ids) : [];
  } else {
    mode = "extractive";
    const found = (await search(dealId, question, { k: 6 })).filter((p) => p.coverage >= COVERAGE_MIN).slice(0, 3);
    if (found.length === 0) {
      answerable = false;
      answer = `${NOT_IN_DATAROOM} Aucun passage ne recouvre suffisamment les termes de la question.`;
    } else {
      answer = "Aucun modèle n'est connecté : voici les passages de la data room les plus proches de votre question, sans rédaction ni interprétation.";
      sources = found.map((p) => ({ documentId: p.documentId, docName: p.docName, page: p.page, quote: bestLine(p, question), kind: "text" as const, verified: true }));
    }
    await typeOut(answer);
    await recordCall({ task: "qa", promptVersion: loadPrompt("qa").version, model: "extractif-local", mode: "demo", latencyMs: Date.now() - t0, dealId, userId, sources: sources.length });
  }
  const row = { id: newId("qa"), dealId, userId, question, answer, answerable, sources, mode, latencyMs: Date.now() - t0 };
  await db.insert(schema.qaMessages).values(row);
  return row;
}

export async function history(dealId: string): Promise<QaResult[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.qaMessages).where(eq(schema.qaMessages.dealId, dealId)).orderBy(desc(schema.qaMessages.createdAt)).limit(40);
  return rows.map((x) => ({ id: x.id, question: x.question, answer: x.answer, answerable: x.answerable, sources: x.sources as Source[], mode: x.mode as QaResult["mode"], latencyMs: x.latencyMs }));
}

export function suggestions(demoSlug: string | null): string[] {
  return demoCompany(demoSlug)?.qa.slice(0, 6).map((q) => q.question) ?? ["Quel est l'ARR à la dernière clôture ?", "Quel est le poids du premier client ?", "De combien de mois de trésorerie la société dispose-t-elle ?", "Comment l'indicateur d'impact est-il calculé ?"];
}
