/** Data room : ranger les pièces par dossier thématique, les mettre en quarantaine ou les relâcher. */
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { UserError } from "../util";
import { audit } from "../ai/client";
import { FOLDERS } from "@/lib/folders";

export async function moveDocuments(user: SessionUser, dealId: string, ids: string[], folder: string) {
  if (!FOLDERS.some((f) => f.key === folder)) throw new UserError("Dossier inconnu.");
  const db = await getDb();
  await db.update(schema.documents).set({ folder }).where(and(eq(schema.documents.dealId, dealId), inArray(schema.documents.id, ids)));
  await audit("document.range", { dossier: folder, pieces: ids.length }, { dealId, userId: user.id });
}

/** Une pièce en quarantaine sort de l'analyse et des réponses ; `reason` vide la relâche. */
export async function setQuarantine(user: SessionUser, dealId: string, ids: string[], reason: string | null) {
  const db = await getDb();
  await db.update(schema.documents).set({ quarantine: reason ? reason.slice(0, 120) : "" }).where(and(eq(schema.documents.dealId, dealId), inArray(schema.documents.id, ids)));
  await audit(reason ? "document.quarantaine" : "document.relache", { pieces: ids.length, motif: reason ?? "" }, { dealId, userId: user.id });
}
