/**
 * Connecteur email : c'est par la boîte du fonds que les decks arrivent.
 *
 * Trois origines, une seule file :
 *   - emails d'exemple (demo/emails/*.eml), pour la démonstration ;
 *   - emails déposés au format .eml dans materials/emails/ ;
 *   - relève IMAP de la boîte, si WORMS_IMAP_HOST, WORMS_IMAP_USER et WORMS_IMAP_PASSWORD sont définis.
 *
 * Pour chaque email, Worms garde les pièces jointes lisibles (PDF, XLSX, DOCX, PPTX), propose un
 * rattachement (deal existant ou nouveau dossier) et attend qu'un membre de l'équipe le mette
 * dans la boucle. Un email sans pièce jointe exploitable est classé sans suite.
 */
import fs from "node:fs";
import path from "node:path";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { ROOT } from "../env";
import { storage } from "../storage";
import { newId, sha256, UserError } from "../util";
import { formatOf } from "../ingest/parse";
import { findDemoDoc } from "../demo/cache";
import { fold } from "../search/text";
import { audit } from "../ai/client";
import type { SessionUser } from "../auth";
import { isIgnored, prefsOf } from "../modules/account";
import { classifyEmail, needsHandling } from "@/lib/inbox";

export type EmailRow = typeof schema.inboundEmails.$inferSelect;
type Parsed = { messageId: string; fromName: string; fromEmail: string; subject: string; date: Date; text: string; attachments: { filename: string; content: Buffer }[] };

export const imapConfig = () => {
  const host = process.env.WORMS_IMAP_HOST?.trim();
  const user = process.env.WORMS_IMAP_USER?.trim();
  const pass = process.env.WORMS_IMAP_PASSWORD;
  return host && user && pass ? { host, user, pass, port: Number(process.env.WORMS_IMAP_PORT || 993), mailbox: process.env.WORMS_IMAP_MAILBOX || "INBOX" } : null;
};

export async function parseEml(raw: Buffer): Promise<Parsed> {
  const { simpleParser } = await import("mailparser");
  const m = await simpleParser(raw);
  const from = m.from?.value[0];
  return {
    messageId: m.messageId ?? `sans-id-${sha256(raw).slice(0, 24)}`,
    fromName: from?.name ?? "",
    fromEmail: from?.address ?? "",
    subject: m.subject ?? "(sans objet)",
    date: m.date ?? new Date(),
    text: (m.text ?? "").trim(),
    attachments: m.attachments.filter((a) => a.filename && a.contentDisposition !== "inline").map((a) => ({ filename: a.filename!, content: a.content })),
  };
}

/** Propose le deal auquel rattacher l'email : fichier d'exemple reconnu, nom de société cité, sinon nouveau dossier. */
async function suggest(p: Parsed, shas: string[]): Promise<{ dealId: string | null; text: string }> {
  const db = await getDb();
  const deals = await db.select().from(schema.deals);
  for (const sha of shas) {
    const demo = findDemoDoc(sha);
    const deal = demo && deals.find((d) => d.demoSlug === demo.company.slug);
    if (deal) return { dealId: deal.id, text: `${deal.name} : pièce reconnue (${demo!.doc.title})` };
  }
  const hay = fold(`${p.subject} ${p.text} ${p.attachments.map((a) => a.filename).join(" ")}`);
  const named = deals.find((d) => hay.includes(fold(d.name)) || hay.includes(fold(d.name.split(" ")[0])));
  if (named) return { dealId: named.id, text: `${named.name} : société citée dans l'email` };
  return { dealId: null, text: "Nouveau dossier" };
}

async function store(p: Parsed, source: string): Promise<boolean> {
  const db = await getDb();
  const [seen] = await db.select({ id: schema.inboundEmails.id }).from(schema.inboundEmails).where(eq(schema.inboundEmails.messageId, p.messageId));
  if (seen) return false;
  const id = newId("eml");
  const attachments = [];
  for (const a of p.attachments) {
    const supported = ["pdf", "xlsx", "docx", "pptx"].includes(formatOf(a.filename) ?? "") && a.content.length <= 32 * 1024 * 1024;
    const storagePath = supported ? await storage.put(`emails/${id}/${a.filename.replace(/[^\w.\- ]+/g, "_")}`, a.content) : "";
    attachments.push({ filename: a.filename, sizeBytes: a.content.length, sha256: sha256(a.content), storagePath, supported });
  }
  const usable = attachments.filter((a) => a.supported);
  const s = usable.length ? await suggest(p, usable.map((a) => a.sha256)) : { dealId: null, text: "Sans pièce jointe" };
  await db.insert(schema.inboundEmails).values({ id, messageId: p.messageId, source, fromName: p.fromName, fromEmail: p.fromEmail, subject: p.subject, receivedAt: p.date, body: p.text.slice(0, 6000), attachments, status: usable.length || needsHandling(classifyEmail({ subject: p.subject, body: p.text, attachments, deal: null })) ? "nouveau" : "ignore", suggestedDealId: s.dealId, suggestion: s.text });
  return true;
}

function emlFiles(dir: string): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".eml")).sort().map((f) => path.join(dir, f)) : [];
}

async function fetchImap(): Promise<Parsed[]> {
  const cfg = imapConfig();
  if (!cfg) return [];
  const { ImapFlow } = await import("imapflow");
  const client = new ImapFlow({ host: cfg.host, port: cfg.port, secure: cfg.port === 993, auth: { user: cfg.user, pass: cfg.pass }, logger: false });
  const out: Parsed[] = [];
  await client.connect();
  const lock = await client.getMailboxLock(cfg.mailbox);
  try {
    // Les 14 derniers jours suffisent : la relève est faite à chaque ouverture de la boîte de réception.
    const since = new Date(Date.now() - 14 * 864e5);
    for await (const msg of client.fetch({ since }, { source: true })) {
      if (!msg.source) continue;
      const p = await parseEml(msg.source);
      if (p.attachments.length) out.push(p);
      if (out.length >= 50) break;
    }
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
  return out;
}

export async function syncEmails(): Promise<{ added: number; imap: "connecte" | "non_configure" | "erreur"; error?: string }> {
  let added = 0;
  for (const [dir, source] of [[path.join(ROOT, "demo/emails"), "exemple"], [path.join(ROOT, "materials/emails"), "depot"]] as const) {
    for (const file of emlFiles(dir)) if (await store(await parseEml(fs.readFileSync(file)), source)) added++;
  }
  if (!imapConfig()) {
    if (added) await audit("email.releve", { nouveaux: added, source: "exemple" }, {});
    return { added, imap: "non_configure" };
  }
  try {
    for (const p of await fetchImap()) if (await store(p, "imap")) added++;
    await audit("email.releve", { nouveaux: added, source: "imap" }, {});
    return { added, imap: "connecte" };
  } catch (e) {
    console.error("[worms] relève IMAP en échec :", e);
    return { added, imap: "erreur", error: "La boîte n'a pas pu être relevée. Vérifiez l'hôte, l'identifiant et le mot de passe d'application." };
  }
}

export async function listEmails(): Promise<EmailRow[]> {
  const db = await getDb();
  return db.select().from(schema.inboundEmails).orderBy(desc(schema.inboundEmails.receivedAt)).limit(100);
}

/** Emails à trier ; pour une personne, sans les expéditeurs qu'elle a choisi d'ignorer (Paramètres du compte). */
export async function countNewEmails(user?: SessionUser): Promise<number> {
  const db = await getDb();
  const rows = await db.select({ id: schema.inboundEmails.id, fromEmail: schema.inboundEmails.fromEmail }).from(schema.inboundEmails).where(eq(schema.inboundEmails.status, "nouveau"));
  if (!user) return rows.length;
  const { ignored } = await prefsOf(user.id);
  return rows.filter((r) => !isIgnored(r.fromEmail, ignored)).length;
}

/** Met l'email dans la boucle : ses pièces jointes rejoignent un deal (existant ou créé) et l'analyse démarre. */
export async function routeEmail(emailId: string, user: SessionUser, target: string | null): Promise<{ dealId: string; jobId: string; slug: string }> {
  const db = await getDb();
  const [e] = await db.select().from(schema.inboundEmails).where(eq(schema.inboundEmails.id, emailId));
  if (!e) throw new UserError("Cet email n'existe plus.", 404);
  if (e.status === "integre") throw new UserError("Cet email est déjà dans la boucle.");
  const files = [];
  for (const a of e.attachments.filter((x) => x.supported)) files.push({ name: a.filename, buffer: await storage.get(a.storagePath) });
  if (files.length === 0) throw new UserError("Cet email n'a aucune pièce jointe exploitable.");
  const { startUpload } = await import("../modules/deals");
  const note = `Reçu par email de ${e.fromName || e.fromEmail} le ${e.receivedAt.toLocaleDateString("fr-FR")} — « ${e.subject} ».\n${e.body}`.slice(0, 3000);
  // Une pièce envoyée depuis le domaine de la société vient d'elle ; sinon, d'un tiers (co-investisseur, auditeur, presse).
  const from = e.fromEmail.split("@")[1]?.toLowerCase() ?? "";
  const r = await startUpload(user, target, files, { notes: note, origin: "Email entrant", provenance: (domain) => (domain && from.endsWith(domain.toLowerCase()) ? "startup" : "tiers") });
  await db.update(schema.inboundEmails).set({ status: "integre", dealId: r.dealId, handledBy: user.id }).where(eq(schema.inboundEmails.id, emailId));
  await audit("email.mis_dans_la_boucle", { objet: e.subject, expediteur: e.fromEmail, pieces: files.map((f) => f.name) }, { dealId: r.dealId, userId: user.id });
  return r;
}

export async function ignoreEmail(emailId: string, user: SessionUser) {
  const db = await getDb();
  await db.update(schema.inboundEmails).set({ status: "ignore", handledBy: user.id }).where(eq(schema.inboundEmails.id, emailId));
  await audit("email.ignore", { email: emailId }, { userId: user.id });
}

/** Confie un email à une personne de l'équipe (ou le reprend) : il entre dans ses priorités. */
export async function assignEmail(emailId: string, user: SessionUser, to: string | null) {
  const db = await getDb();
  const [e] = await db.select().from(schema.inboundEmails).where(eq(schema.inboundEmails.id, emailId));
  if (!e) throw new UserError("Cet email n'existe plus.", 404);
  if (to) {
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, to));
    if (!u || u.role === "invite") throw new UserError("Cette personne ne fait pas partie de l'équipe.");
  }
  await db.update(schema.inboundEmails).set({ assignedTo: to }).where(eq(schema.inboundEmails.id, emailId));
  await audit("email.confie", { objet: e.subject, a: to ?? "", email: e.id }, { userId: user.id });
}

/** Remet un email classé dans la file à traiter. */
export async function reopenEmail(emailId: string) {
  const db = await getDb();
  await db.update(schema.inboundEmails).set({ status: "nouveau", handledBy: null }).where(and(eq(schema.inboundEmails.id, emailId), eq(schema.inboundEmails.status, "ignore")));
}
