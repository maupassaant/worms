/**
 * Constantes du dealflow, sans dépendance : les écrans du navigateur les importent d'ici, ce qui
 * évite d'embarquer Zod (src/lib/schemas.ts les réexporte pour le serveur).
 */
/** Étapes du dealflow, dans l'ordre. « passed » est la base des rejets, hors du tableau. */
export const STAGES = [
  { key: "screening", label: "Deck reçu" },
  { key: "phase1", label: "Phase 1" },
  { key: "phase2", label: "Phase 2" },
  { key: "dd", label: "Due diligence" },
  { key: "portfolio", label: "Portefeuille" },
  { key: "passed", label: "Rejeté" },
] as const;
export const BOARD_STAGES = STAGES.filter((s) => s.key !== "passed");
/** Motifs d'un rejet ou d'un report ; « Autre motif » s'écrit en clair. */
export const REJECT_REASONS = ["Trop tôt", "Hors thèse", "Hors périmètre (ticket)", "Équipe", "Traction", "Marché", "Valorisation", "Tour bouclé sans nous", "Absence de réponse", "Retrait du fondateur", "Doublon"] as const;
/** Une décision reportée se reconnaît à sa note de relance. */
export const POSTPONED = "Décision reportée";
/** La discussion et le staffing s'ouvrent en phase 1, pas avant. */
export const isWorked = (stage: string) => stage !== "screening" && stage !== "passed";

/**
 * Un bloc « contient un chiffre » s'il porte une donnée chiffrée, références réglementaires
 * et noms de tour exclus (« Article 9 », « article 2(17) », « activité 8.2 », « Série B »).
 * Sert à mesurer la traçabilité : tout bloc chiffré doit avoir une source.
 */
export function hasFigure(text: string): boolean {
  return /\d/.test(
    text
      .replace(/articles?\s+\d+(\(\d+\))?/gi, "")
      .replace(/activit[ée]s?\s+\d+\.\d+/gi, "")
      .replace(/\(UE\)\s*\d+\/\d+/gi, "")
      .replace(/[A-Z]{2,4}-\d+(\.\d+)?/g, ""),
  );
}
