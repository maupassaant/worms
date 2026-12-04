/**
 * Boîte du fonds : ce qu'est chaque email, d'après ses pièces jointes et l'expéditeur reconnu.
 * Règles simples et lisibles, sans modèle : Worms range, une personne décide.
 */

export type EmailKind = "deck" | "piece" | "reporting" | "retour" | "intro" | "info";

export const KIND_LABEL: Record<EmailKind, string> = {
  deck: "Nouveau deck",
  piece: "Pièce pour un dossier",
  reporting: "Reporting",
  retour: "Société refusée qui revient",
  intro: "Présentation",
  info: "Information",
};

/** L'ordre des filtres : ce qui ouvre un dossier d'abord, ce qui s'archive à la fin. */
export const KIND_ORDER: EmailKind[] = ["deck", "piece", "retour", "reporting", "intro", "info"];

type Input = { subject: string; body: string; attachments: { filename: string; supported: boolean }[]; deal: { stage: string } | null };

const REPORTING = /\breporting\b|\bkpi\b|\bT[1-4]\s?20\d\d\b|trimestriel/i;
const INTRO = /\bpr[ée]sent(e|er|ation)\b|\bintrodu|mise en relation|\bje vous pr[ée]sente\b/i;
const NEWSLETTER = /\blettre (hebdomadaire|d'information)\b|newsletter|se d[ée]sabonner|unsubscribe/i;

export function classifyEmail(e: Input): EmailKind {
  const usable = e.attachments.filter((a) => a.supported);
  if (usable.length) {
    if (!e.deal) return "deck";
    if (e.deal.stage === "passed") return "retour";
    if (REPORTING.test(`${e.subject} ${usable.map((a) => a.filename).join(" ")}`)) return "reporting";
    return "piece";
  }
  const text = `${e.subject}\n${e.body}`;
  if (!NEWSLETTER.test(text) && INTRO.test(text)) return "intro";
  return "info";
}

/** Un email reste à traiter s'il porte une pièce lisible ou une présentation ; le reste est classé d'office. */
export const needsHandling = (k: EmailKind) => k !== "info";

/** Prénom d'un expéditeur, pour une réponse : « Julien Marchal » donne « Julien ». */
export const firstName = (name: string) => (name.trim().split(/\s+/)[0] ?? "").replace(/[^\p{L}-]/gu, "");

/** Réponse courte à l'expéditeur, à ouvrir dans sa messagerie. Gabarit, rien d'inventé. */
export function replyMailto(to: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(/^re\s?:/i.test(subject) ? subject : `Re: ${subject}`)}&body=${encodeURIComponent(body)}`;
}

export function deckRequest(fromName: string, signer: string) {
  const f = firstName(fromName);
  return [`Bonjour${f ? ` ${f}` : ""},`, "", "Merci pour ce message. Pouvez-vous nous transmettre le deck et les derniers chiffres ?", "", "Bien à vous,", signer].join("\n");
}
