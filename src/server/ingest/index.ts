/** Ingestion d'un document : stockage, lecture, découpage, vecteurs, indexation. */
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { storage } from "../storage";
import { newId, sha256, slugify, UserError } from "../util";
import { formatOf, parseDocument } from "./parse";
import { chunkDocument } from "./chunk";
import { embed } from "../search/embed";
import { findDemoDoc } from "../demo/cache";
import { audit } from "../ai/client";

export const MAX_UPLOAD_BYTES = 32 * 1024 * 1024;

export function guessCategory(filename: string): string {
  const n = filename.toLowerCase();
  if (/(deck|pitch|teaser)/.test(n)) return "deck";
  if (/(reunion|réunion|meeting|compte[_ -]?rendu|call[_ -]notes)/.test(n)) return "reunion";
  if (/(reporting|report_|_t[1-4][_ .-]|q[1-4][_ .-]?20|trimestr)/.test(n) && !/kpi/.test(n)) return "reporting";
  if (/(impact|esg|rse|ges|carbone|climat|durab)/.test(n)) return "impact";
  if (/(compte|bilan|kpi|plan|budget|p&l|finance|tresor)/.test(n)) return "finance";
  if (/(contrat|pv|statut|pacte|capital|juridi|legal)/.test(n)) return "juridique";
  if (/(client|commercial|pipeline|vente)/.test(n)) return "commercial";
  if (/(produit|product|roadmap|tech)/.test(n)) return "produit";
  if (/(rh|equipe|team|organigramme|social)/.test(n)) return "rh";
  return "autre";
}

export function guessPeriod(filename: string): string | null {
  const m = filename.match(/[TQ]([1-4])[ _.-]?(20\d{2})/i) ?? filename.match(/(20\d{2})[ _.-]?[TQ]([1-4])/i);
  if (!m) return null;
  const [q, y] = m[1].length === 1 ? [m[1], m[2]] : [m[2], m[1]];
  return `${y}-T${q}`;
}

export type IngestInput = { dealId: string; buffer: Buffer; filename: string; userId?: string | null; key?: string; title?: string; category?: string; period?: string | null; provenance?: "startup" | "fonds" | "ia" | "tiers"; folder?: string };

export async function ingestDocument(input: IngestInput): Promise<{ id: string; key: string; duplicate: boolean; category: string }> {
  const db = await getDb();
  const format = formatOf(input.filename);
  if (!format) throw new UserError(`Le format de « ${input.filename} » n'est pas pris en charge. Formats acceptés : PDF, XLSX, DOCX, PPTX.`);
  if (input.buffer.length > MAX_UPLOAD_BYTES) throw new UserError(`« ${input.filename} » dépasse 32 Mo. Scindez le fichier ou compressez-le.`);
  const hash = sha256(input.buffer);
  const [existing] = await db.select().from(schema.documents).where(and(eq(schema.documents.dealId, input.dealId), eq(schema.documents.sha256, hash)));
  if (existing) return { id: existing.id, key: existing.key, duplicate: true, category: existing.category };

  const demo = findDemoDoc(hash);
  const id = newId("doc");
  let key = input.key ?? demo?.doc.key ?? slugify(path.basename(input.filename, path.extname(input.filename)));
  const taken = await db.select({ key: schema.documents.key }).from(schema.documents).where(eq(schema.documents.dealId, input.dealId));
  if (taken.some((t) => t.key === key)) key = `${key}-${id.slice(-4)}`;
  const category = input.category ?? demo?.doc.category ?? guessCategory(input.filename);
  const storagePath = await storage.put(`${input.dealId}/${id}${path.extname(input.filename).toLowerCase()}`, input.buffer);

  let parsed;
  try {
    parsed = await parseDocument(input.buffer, input.filename);
  } catch (e) {
    await db.insert(schema.documents).values({ id, dealId: input.dealId, key, filename: input.filename, title: input.title ?? input.filename, category, format, period: input.period ?? null, sha256: hash, sizeBytes: input.buffer.length, storagePath, status: "failed", error: String((e as Error).message).slice(0, 300), uploadedBy: input.userId ?? null });
    throw new UserError(`« ${input.filename} » n'a pas pu être lu. Le fichier est peut-être protégé ou endommagé.`);
  }
  const chunks = chunkDocument(parsed);
  const vectors = await embed(chunks.map((c) => c.text), "document");
  await db.insert(schema.documents).values({ id, dealId: input.dealId, key, filename: input.filename, title: input.title ?? demo?.doc.title ?? input.filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), category, format, period: input.period ?? demo?.doc.period ?? guessPeriod(input.filename), sha256: hash, pages: parsed.pages.length, sizeBytes: input.buffer.length, storagePath, status: "indexed", uploadedBy: input.userId ?? null, provenance: input.provenance ?? (category === "reunion" ? "fonds" : "startup"), folder: input.folder ?? "" });
  for (let i = 0; i < chunks.length; i += 50) {
    await db.insert(schema.chunks).values(chunks.slice(i, i + 50).map((c, j) => ({ id: newId("chk"), documentId: id, dealId: input.dealId, page: c.page, ord: c.ord, label: c.label, text: c.text, embedding: vectors[i + j] })));
  }
  await audit("document.indexe", { fichier: input.filename, pages: parsed.pages.length, passages: chunks.length }, { dealId: input.dealId, userId: input.userId });
  // La pièce est relue contre les questions ouvertes : un passage qui semble répondre devient un candidat sur la question.
  await (await import("../modules/questions")).scanDocument(input.dealId, id).catch((e) => console.warn("[worms] questions :", (e as Error).message));
  return { id, key, duplicate: false, category };
}

/** Texte complet des pages d'un document, reconstitué depuis l'index (pour l'aperçu et le contrôle des citations). */
export async function pageTexts(documentId: string): Promise<Map<number, { label: string; text: string }>> {
  const db = await getDb();
  const rows = await db.select().from(schema.chunks).where(eq(schema.chunks.documentId, documentId));
  const out = new Map<number, { label: string; text: string }>();
  for (const r of rows.sort((a, b) => a.ord - b.ord)) {
    const cur = out.get(r.page);
    out.set(r.page, { label: r.label, text: cur ? cur.text + "\n" + r.text : r.text });
  }
  return out;
}
