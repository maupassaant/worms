/** Formats d'affichage partagés (interface). */
import { THEMES } from "./thesis";
export const SEVERITY_LABEL = { critique: "Critique", majeur: "Majeur", mineur: "Mineur" } as const;
export const VERDICT_LABEL = { conforme: "Conforme", partiel: "Partiel", non_conforme: "Non conforme", inconnu: "Inconnu" } as const;
export const STATUS_LABEL = { documente: "Documenté", declaratif: "Déclaratif", manquant: "Manquant", non_applicable: "Non applicable" } as const;
export const CONFIDENCE_LABEL = { elevee: "Confiance élevée", moyenne: "Confiance moyenne", faible: "Confiance faible" } as const;
export const CLAIM_LABEL = { confirmee: "Confirmée", contredite: "Contredite", non_verifiable: "Non vérifiable" } as const;
export const CATEGORY_LABEL: Record<string, string> = { deck: "Deck", finance: "Finance", juridique: "Juridique", commercial: "Commercial", impact: "Impact", rh: "RH", produit: "Produit", reporting: "Reporting", reunion: "Réunion", autre: "Autre" };
export const FLAG_CATEGORY_LABEL: Record<string, string> = { incoherence_chiffres: "Incohérence de chiffres", metrique_manquante: "Métrique manquante", impact_declaratif: "Impact déclaratif", gouvernance: "Gouvernance", marche: "Marché", juridique: "Juridique" };

export const stageLabel = (k: string) => ({ screening: "Deck reçu", phase1: "Phase 1", phase2: "Phase 2", dd: "Due diligence", portfolio: "Portefeuille", passed: "Rejeté" })[k] ?? k;
export const themeLabel = (k: string) => THEMES.find((t) => t.key === k)?.label ?? (k || "—");

export function dateFr(iso: string | Date, withTime = false): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) });
}
export function ago(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const days = Math.round((Date.now() - d.getTime()) / 864e5);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 30) return `il y a ${days} jours`;
  return dateFr(d);
}
export const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
export const meur = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M€`);
/** « lundi 25 novembre » pour une date AAAA-MM-JJ. */
export const dayFr = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
/** « aujourd'hui », « demain », « dans 6 jours ». */
export const inDaysFr = (n: number) => (n <= 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`);
/** Types d'entrée du fil d'une société. Les quatre derniers sont tirés du dossier, pas saisis. */
export const EVENT_KIND_LABEL = { board: "Board", financement: "Financement", equipe: "Équipe", commercial: "Clients", produit: "Produit", reglementaire: "Réglementaire", presse: "Presse", autre: "Autre", reporting: "Reporting", reunion: "Réunion", email: "Email" } as const;
export const ENTRY_KINDS = ["board", "financement", "equipe", "commercial", "produit", "reglementaire", "presse", "autre"] as const;
/** Durée courte : « 12 j », « 5 mois », « 2 ans ». */
export const spanFr = (days: number) => (days < 60 ? `${days} j` : days < 365 ? `${Math.round(days / 30.4)} mois` : `${Math.floor(days / 365)} an${days >= 730 ? "s" : ""}`);

/** Montant en millions dans la devise du véhicule ; « Non renseigné » s'il manque. */
export function amountM(n: number | null | undefined, currency = "EUR"): string {
  if (n === null || n === undefined) return "Non renseigné";
  const sym = ({ EUR: "€", USD: "$", GBP: "£" } as Record<string, string>)[currency];
  const v = n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return sym ? `${v} M${sym}` : `${v} M ${currency}`;
}
/** « 19 novembre 2026 à 11:56 » */
export type DateOpts = { locale?: string; tz?: string };
export const dateTimeLong = (iso: string | Date, o: DateOpts = {}) => {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const loc = o.locale ?? "fr-FR", timeZone = o.tz ?? "Europe/Paris";
  return `${d.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric", timeZone })} ${loc.startsWith("fr") ? "à" : "at"} ${d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", timeZone })}`;
};

/** Libellé d'un rôle, partout le même. */
export const ROLE_LABEL: Record<string, string> = { analyste: "Analyste", associate: "Associate", partner: "Partner", impact: "Responsable impact", invite: "Invité" };

/** Date de relance lue d'un coup d'œil : « Aujourd'hui », « En retard, 4 j », ou la date. */
export function followUpLabel(date: string | null, now = new Date()): { text: string; tone: "risk" | "warn" | "neutral" } | null {
  if (!date) return null;
  const today = now.toISOString().slice(0, 10);
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 864e5);
  if (days === 0) return { text: "Aujourd'hui", tone: "warn" };
  if (days < 0) return { text: `En retard, ${-days} j`, tone: "risk" };
  return { text: dateFr(date), tone: "neutral" };
}
