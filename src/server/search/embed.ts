/**
 * Vecteurs de recherche (512 dimensions).
 *
 * Par défaut : vecteurs locaux par hachage de mots, de paires de mots et de
 * fragments de mots. Ils rapprochent les formulations voisines (« trésorerie »,
 * « trésoreries », fautes de frappe) sans réseau ni modèle à télécharger, ce qui
 * garantit la démo hors ligne. Ce n'est pas de la sémantique profonde : c'est le
 * BM25 qui porte l'essentiel de la précision, les vecteurs complètent le rappel.
 *
 * Avec VOYAGE_API_KEY : embeddings sémantiques voyage-3.5 (512 dimensions).
 */
import { EMBEDDING_DIMS } from "../db/schema";
import { fold, tokenize } from "./text";

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function embedLocal(text: string): number[] {
  const v = new Array<number>(EMBEDDING_DIMS).fill(0);
  const add = (feature: string, w: number) => {
    const h = fnv(feature);
    v[h % EMBEDDING_DIMS] += (h & 0x80000000 ? -1 : 1) * w;
  };
  const toks = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
  for (const [t, n] of tf) add("w:" + t, 1 + Math.log(n));
  for (let i = 0; i + 1 < toks.length; i++) add("b:" + toks[i] + " " + toks[i + 1], 0.5);
  for (const w of new Set(fold(text).split(/[^a-z0-9]+/).filter((x) => x.length >= 5))) for (let i = 0; i + 4 <= w.length; i++) add("c:" + w.slice(i, i + 4), 0.25);
  const norm = Math.sqrt(v.reduce((a, b) => a + b * b, 0)) || 1;
  return v.map((x) => +(x / norm).toFixed(6));
}

export async function embed(texts: string[], kind: "document" | "query"): Promise<number[][]> {
  const key = process.env.VOYAGE_API_KEY?.trim();
  if (!key || texts.length === 0) return texts.map(embedLocal);
  try {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 64) {
      const res = await fetch("https://api.voyageai.com/v1/embeddings", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({ input: texts.slice(i, i + 64), model: "voyage-3.5", input_type: kind, output_dimension: EMBEDDING_DIMS }),
      });
      if (!res.ok) throw new Error(`Voyage ${res.status}`);
      const json = (await res.json()) as { data: { embedding: number[] }[] };
      out.push(...json.data.map((d) => d.embedding));
    }
    return out;
  } catch (e) {
    console.warn("[worms] embeddings Voyage indisponibles, repli sur les vecteurs locaux :", (e as Error).message);
    return texts.map(embedLocal);
  }
}
