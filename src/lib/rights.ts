/**
 * Droits par rôle. Deux droits sont fixes (instruire un dossier ouvert, inviter et régler les droits) ;
 * quatre droits de décision se règlent par les partners et sont appliqués par le serveur.
 */
export const TEAM_ROLES = ["analyste", "associate", "partner", "impact"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export const DECISION_RIGHTS = [
  { key: "trier", label: "Trier les decks", hint: "Passer un deck reçu en phase 1, le rejeter, le reporter ou le mettre à suivre." },
  { key: "avancer", label: "Faire avancer un dossier", hint: "Phase 2, due diligence, report, rejet en cours d'instruction." },
  { key: "investir", label: "Décider d'investir", hint: "Faire entrer la société au portefeuille." },
  { key: "exporter", label: "Valider un export", hint: "Valider un mémo ou une synthèse avant qu'il sorte de Worms." },
] as const;
export type DecisionRight = (typeof DECISION_RIGHTS)[number]["key"];
export type Rights = Record<DecisionRight, TeamRole[]>;

/** Par défaut, toute l'équipe d'investissement a chaque droit ; les partners restreignent s'ils le veulent. */
export const DEFAULT_RIGHTS: Rights = { trier: [...TEAM_ROLES], avancer: [...TEAM_ROLES], investir: [...TEAM_ROLES], exporter: [...TEAM_ROLES] };

export const FIXED_RIGHTS: { label: string; hint: string; roles: TeamRole[] }[] = [
  { label: "Instruire un dossier", hint: "Lire, déposer des pièces, poser des questions, noter, discuter.", roles: [...TEAM_ROLES] },
  { label: "Inviter et régler les droits", hint: "Ajouter un membre, modifier ce tableau.", roles: ["partner"] },
];

/** Le droit qu'exige un changement d'étape. */
export function rightForMove(from: string, to: string): DecisionRight {
  if (to === "portfolio") return "investir";
  return from === "screening" || from === "passed" ? "trier" : "avancer";
}
