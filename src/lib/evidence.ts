/**
 * Bilan de preuve d'une section : chaque paragraphe est classé selon ce qui le porte.
 *  - vérifié          : au moins une source retrouvée mot pour mot dans une pièce autre que le deck ;
 *  - déclaré seulement : ses seules sources sont le deck (ce que la société dit d'elle-même) ;
 *  - notre estimation  : un raisonnement de l'équipe, sans chiffre à sourcer ;
 *  - manquant          : un chiffre sans source.
 */
import type { MemoBlock } from "./schemas";
import { hasFigure } from "./stages";

export type Evidence = "verifie" | "declare" | "estimation" | "manquant";
export const EVIDENCE_LABEL: Record<Evidence, string> = { verifie: "Vérifié", declare: "Déclaré seulement", estimation: "Notre estimation", manquant: "Manquant" };

function blockEvidence(b: MemoBlock, deckIds: Set<string>): Evidence {
  const ok = b.sources.filter((s) => s.verified);
  if (ok.some((s) => !deckIds.has(s.documentId))) return "verifie";
  if (ok.length) return "declare";
  return hasFigure(b.text) ? "manquant" : "estimation";
}

export function sectionEvidence(blocks: MemoBlock[], deckIds: Set<string>) {
  const counts: Record<Evidence, number> = { verifie: 0, declare: 0, estimation: 0, manquant: 0 };
  for (const b of blocks) counts[blockEvidence(b, deckIds)]++;
  return counts;
}
