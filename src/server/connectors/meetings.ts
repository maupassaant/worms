/**
 * Connecteur de réunions — CARAPACE.
 *
 * Ce qui fonctionne aujourd'hui : une note de réunion saisie ou collée dans un dossier est
 * indexée comme un document, donc interrogeable dans le Q&A et citée comme les autres sources.
 *
 * Ce qui reste à brancher : la relève automatique des comptes rendus depuis un outil de prise
 * de notes ou de visioconférence. Le contrat est posé ci-dessous ; aucun fournisseur n'est implémenté.
 */
import type { SessionUser } from "../auth";
import { UserError } from "../util";

export type MeetingNote = { title: string; date: string; attendees: string; text: string };

/** Ce qu'un fournisseur de comptes rendus devra implémenter pour entrer dans la boucle. */
export interface MeetingProvider {
  id: string;
  name: string;
  /** Vrai si les identifiants du fournisseur sont configurés. */
  configured(): boolean;
  /** Comptes rendus des réunions tenues depuis une date, avec leurs participants. */
  list(since: Date): Promise<(MeetingNote & { externalId: string })[]>;
}

/** Fournisseurs prévus. Aucun n'est branché : la liste sert à l'écran des connecteurs. */
export const MEETING_PROVIDERS: { id: string; name: string; status: "a_brancher" }[] = [
  { id: "calendar", name: "Agenda (Google, Outlook) : réunions et participants", status: "a_brancher" },
  { id: "notetaker", name: "Outil de prise de notes (transcriptions et résumés)", status: "a_brancher" },
  { id: "visio", name: "Visioconférence (comptes rendus natifs)", status: "a_brancher" },
];

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

/** Ajoute une note de réunion à un dossier : elle suit le même chemin qu'un document déposé. */
export async function addMeetingNote(user: SessionUser, dealId: string, note: MeetingNote) {
  if (!note.text.trim()) throw new UserError("La note est vide.");
  if (!note.title.trim()) throw new UserError("Donnez un titre à la réunion.");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(note.date) ? note.date : new Date().toISOString().slice(0, 10);
  const body = [`Réunion : ${note.title.trim()}`, `Date : ${date}`, note.attendees.trim() ? `Participants : ${note.attendees.trim()}` : "", `Saisie par : ${user.name}`, "", note.text.trim()].filter((l, i) => l !== "" || i === 4).join("\n");
  const { startUpload } = await import("../modules/deals");
  const { getJob } = await import("../jobs");
  const r = await startUpload(user, dealId, [{ name: `Reunion_${date}_${slug(note.title)}.txt`, buffer: Buffer.from(body, "utf8") }]);
  // On rend la main une fois la note indexée (quelques dixièmes de seconde) ; l'analyse, elle, se poursuit en fond.
  for (let i = 0; i < 100; i++) {
    const job = await getJob(r.jobId);
    if (!job || job.status !== "running" || job.steps.find((s) => s.key === "ingest")?.status === "done") break;
    await new Promise((x) => setTimeout(x, 100));
  }
  return r;
}
