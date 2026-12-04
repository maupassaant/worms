/**
 * Recherche hybride dans la data room d'un deal.
 *   1. BM25 (lexical) sur les passages ;
 *   2. vecteurs (pgvector, distance cosinus) ;
 *   3. fusion des deux classements (Reciprocal Rank Fusion) ;
 *   4. reclassement : par le modèle rapide en mode direct, par une heuristique de
 *      couverture des termes de la question en mode démo.
 * Le score de couverture sert aussi à savoir quand répondre « ce n'est pas dans la data room ».
 */
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { embed } from "./embed";
import { tokenize } from "./text";

export type Passage = { chunkId: string; documentId: string; docName: string; docKey: string; category: string; page: number; label: string; text: string; score: number; coverage: number };

type Row = { id: string; documentId: string; page: number; label: string; text: string; title?: string };

function bm25(rows: Row[], query: string[], k1 = 1.4, b = 0.75) {
  const docs = rows.map((r) => tokenize(`${r.label} ${r.title ?? ""} ${r.text}`));
  const N = docs.length || 1;
  const avg = docs.reduce((a, d) => a + d.length, 0) / N || 1;
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
  const scores = docs.map((d) => {
    const tf = new Map<string, number>();
    for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    let s = 0;
    for (const q of new Set(query)) {
      const f = tf.get(q) ?? 0;
      if (f) s += (idf(q) * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avg));
    }
    return s;
  });
  /** Part des termes de la question présents dans le passage, pondérée par leur rareté. */
  const coverage = docs.map((d) => {
    const set = new Set(d);
    const qs = [...new Set(query)];
    const total = qs.reduce((a, q) => a + idf(q), 0) || 1;
    return qs.filter((q) => set.has(q)).reduce((a, q) => a + idf(q), 0) / total;
  });
  return { scores, coverage };
}

export async function search(dealId: string, question: string, opts: { k?: number; documentId?: string } = {}): Promise<Passage[]> {
  const k = opts.k ?? 6;
  const db = await getDb();
  const docs = await db.select().from(schema.documents).where(eq(schema.documents.dealId, dealId));
  const docById = new Map(docs.map((d) => [d.id, d]));
  let rows: Row[] = await db.select({ id: schema.chunks.id, documentId: schema.chunks.documentId, page: schema.chunks.page, label: schema.chunks.label, text: schema.chunks.text }).from(schema.chunks).where(eq(schema.chunks.dealId, dealId));
  if (opts.documentId) rows = rows.filter((r) => r.documentId === opts.documentId);
  // Les pièces en quarantaine ne répondent pas aux questions.
  rows = rows.filter((r) => !docById.get(r.documentId)?.quarantine);
  // Le titre du document et le nom de la feuille comptent pour la recherche (« Revenus récurrents », « Table de capitalisation »).
  rows = rows.map((r) => ({ ...r, title: docById.get(r.documentId)?.title }));
  if (rows.length === 0) return [];
  const q = tokenize(question);
  const { scores, coverage } = bm25(rows, q);
  const lexical = rows.map((r, i) => ({ id: r.id, s: scores[i] })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 24);

  const [qv] = await embed([question], "query");
  const lit = `[${qv.join(",")}]`;
  const near = await db.execute(sql`select id from chunks where deal_id = ${dealId} and embedding is not null order by embedding <=> ${lit}::vector limit 24`);
  const vectorIds = (near.rows as { id: string }[]).map((r) => r.id).filter((id) => !opts.documentId || rows.some((r) => r.id === id));

  const rrf = new Map<string, number>();
  lexical.forEach((x, i) => rrf.set(x.id, (rrf.get(x.id) ?? 0) + 1 / (60 + i)));
  vectorIds.forEach((id, i) => rrf.set(id, (rrf.get(id) ?? 0) + 0.6 / (60 + i)));
  const idx = new Map(rows.map((r, i) => [r.id, i]));
  return [...rrf.entries()]
    .map(([id, s]) => {
      const i = idx.get(id)!;
      const r = rows[i];
      const d = docById.get(r.documentId)!;
      // Reclassement heuristique : la couverture des termes de la question départage les ex æquo de la fusion.
      return { chunkId: id, documentId: r.documentId, docName: d.filename, docKey: d.key, category: d.category, page: r.page, label: r.label, text: r.text, score: s + coverage[i] * 0.02, coverage: coverage[i] };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
