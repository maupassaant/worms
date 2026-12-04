/**
 * Boîte mail du fonds : la configuration de la relève (fournisseur, adresse, ce que Worms lit).
 * La connexion OAuth à Gmail et Outlook viendra plus tard ; aujourd'hui, la relève passe par
 * IMAP (WORMS_IMAP_*) ou par les emails d'exemple. La configuration est gardée pour ce jour-là.
 * Les expéditeurs à ignorer se règlent par personne, dans Paramètres › Boîte de réception.
 */
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { UserError } from "../util";
import { audit } from "../ai/client";

export const PROVIDERS = [
  { key: "gmail", label: "Gmail", ready: false },
  { key: "outlook", label: "Outlook", ready: false },
  { key: "imap", label: "IMAP", ready: true },
] as const;

export type Mailbox = { provider: string; address: string; folder: string; read: { decks: boolean; links: boolean; body: boolean }; savedAt: string | null };
const DEFAULT: Mailbox = { provider: "gmail", address: "", folder: "Deals", read: { decks: true, links: true, body: false }, savedAt: null };

export async function mailbox(): Promise<Mailbox> {
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, "mailbox"));
  const v = (row?.value ?? {}) as Partial<Mailbox>;
  return { ...DEFAULT, ...v, read: { ...DEFAULT.read, ...v.read } };
}

export async function saveMailbox(user: SessionUser, input: Partial<Mailbox>) {
  const next = { ...(await mailbox()), ...input, savedAt: new Date().toISOString() };
  if (!PROVIDERS.some((p) => p.key === next.provider)) throw new UserError("Fournisseur inconnu.");
  next.address = next.address.trim().toLowerCase();
  if (next.address && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next.address)) throw new UserError("L'adresse de la boîte ne semble pas valide.");
  next.folder = next.folder.trim().slice(0, 60) || "Deals";
  const db = await getDb();
  await db.insert(schema.settings).values({ key: "mailbox", value: next }).onConflictDoUpdate({ target: schema.settings.key, set: { value: next, updatedAt: new Date() } });
  await audit("boite.configuree", { fournisseur: PROVIDERS.find((p) => p.key === next.provider)!.label, adresse: next.address || "à préciser" }, { userId: user.id });
}
