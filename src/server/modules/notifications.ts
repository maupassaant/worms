/**
 * Notifications : ce qui s'est passé pour une personne pendant son absence. Rien n'est stocké à part :
 * la liste se calcule depuis les messages, les tâches, les emails confiés et le journal des dossiers
 * qu'elle suit. Seule la date de dernière lecture est retenue, dans ses préférences.
 */
import { and, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { prefsOf } from "./account";
import { plainText, resolveRefs } from "./refs";
import { stageLabel } from "@/lib/format";

export type Notice = { id: string; kind: "mention" | "tache" | "dossier" | "email"; who: string; avatar: string; title: string; sub: string; href: string; at: string; unread: boolean };

const WINDOW_DAYS = 21;

/** Ce qu'une action du journal dit, en une phrase, pour les personnes qui suivent le dossier. */
function describe(action: string, detail: Record<string, unknown>): string | null {
  const s = (k: string) => String(detail[k] ?? "");
  switch (action) {
    case "deal.stade": return `a fait passer le dossier en ${stageLabel(s("vers")).toLowerCase()}`;
    case "deal.reouverture": return "a rouvert le dossier";
    case "deal.rejet": return `a rejeté le dossier${s("motif") ? ` · ${s("motif")}` : ""}`;
    case "deal.report": return `a reporté la décision au ${new Date(s("jusqu_au")).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
    case "deal.suivi": return "a mis le dossier à suivre";
    case "document.depot": return "a ajouté des documents";
    case "avis.donne": return "a donné son avis";
    default: return null;
  }
}
const DEAL_ACTIONS = ["deal.stade", "deal.reouverture", "deal.rejet", "deal.report", "deal.suivi", "document.depot", "avis.donne"];

/** `textless` : le compte des non lues seulement (bandeau de chaque page), sans résoudre le texte des messages. */
export async function notifications(user: SessionUser, opts: { textless?: boolean } = {}): Promise<{ items: Notice[]; unread: number }> {
  if (user.role === "invite") return { items: [], unread: 0 };
  const db = await getDb();
  const prefs = await prefsOf(user.id);
  const seen = prefs.seen ? new Date(prefs.seen) : new Date(0);
  const since = new Date(Date.now() - WINDOW_DAYS * 864e5);
  const users = await db.select({ id: schema.users.id, name: schema.users.name, avatarUrl: schema.users.avatarUrl }).from(schema.users);
  const who = (id: string | null) => users.find((u) => u.id === id);
  const items: Omit<Notice, "unread">[] = [];

  // Mentions dans les messages.
  if (prefs.today.mention !== false) {
    const convs = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.userId, user.id));
    if (convs.length) {
      const msgs = (await db.select().from(schema.chatMessages).where(and(inArray(schema.chatMessages.conversationId, convs.map((c) => c.conversationId)), gte(schema.chatMessages.createdAt, since), ne(schema.chatMessages.userId, user.id))).orderBy(desc(schema.chatMessages.createdAt)).limit(200))
        .filter((m) => !m.deletedAt && m.mentions.includes(user.id));
      const refs = opts.textless ? {} : await resolveRefs(user, msgs.map((m) => m.text));
      for (const m of msgs) {
        const u = who(m.userId);
        items.push({ id: `m-${m.id}`, kind: "mention", who: u?.name ?? "—", avatar: u?.avatarUrl ?? "", title: "vous a mentionné", sub: opts.textless ? "" : plainText(m.text, refs).replace(/\s+/g, " ").trim().slice(0, 140), href: `/messages/${m.conversationId}?m=${m.id}`, at: m.createdAt.toISOString() });
      }
    }
  }

  // Tâches confiées par quelqu'un d'autre.
  const deals = await db.select({ id: schema.deals.id, slug: schema.deals.slug, name: schema.deals.name, ownerId: schema.deals.ownerId }).from(schema.deals);
  if (prefs.today.tache !== false) {
    const tasks = await db.select().from(schema.tasks).where(and(eq(schema.tasks.assigneeId, user.id), gte(schema.tasks.createdAt, since)));
    for (const t of tasks.filter((x) => x.createdBy && x.createdBy !== user.id)) {
      const u = who(t.createdBy);
      const d = deals.find((x) => x.id === t.dealId);
      items.push({ id: `t-${t.id}`, kind: "tache", who: u?.name ?? "—", avatar: u?.avatarUrl ?? "", title: "vous confie une tâche", sub: [t.title, d?.name].filter(Boolean).join(" · "), href: d ? `/deals/${d.slug}/equipe` : "/today/priorites", at: t.createdAt.toISOString() });
    }
  }

  // Emails confiés.
  const confided = await db.select().from(schema.auditLog).where(and(eq(schema.auditLog.action, "email.confie"), gte(schema.auditLog.at, since)));
  for (const a of confided.filter((x) => x.userId !== user.id && x.detail.a === user.id)) {
    const u = who(a.userId);
    items.push({ id: `e-${a.id}`, kind: "email", who: u?.name ?? "—", avatar: u?.avatarUrl ?? "", title: "vous confie un email", sub: String(a.detail.objet ?? ""), href: `/inbox${a.detail.email ? `?id=${a.detail.email}` : ""}`, at: a.at.toISOString() });
  }

  // Ce qui bouge sur les dossiers qu'on porte ou sur lesquels on est staffé.
  const staffed = await db.select().from(schema.dealStaff).where(eq(schema.dealStaff.userId, user.id));
  const mine = new Set([...staffed.map((s) => s.dealId), ...deals.filter((d) => d.ownerId === user.id).map((d) => d.id)]);
  if (mine.size) {
    const logs = await db.select().from(schema.auditLog).where(and(inArray(schema.auditLog.dealId, [...mine]), inArray(schema.auditLog.action, DEAL_ACTIONS), gte(schema.auditLog.at, since))).orderBy(desc(schema.auditLog.at)).limit(120);
    for (const a of logs.filter((x) => x.userId && x.userId !== user.id)) {
      const text = describe(a.action, a.detail);
      const d = deals.find((x) => x.id === a.dealId);
      if (!text || !d) continue;
      const u = who(a.userId);
      items.push({ id: `a-${a.id}`, kind: "dossier", who: u?.name ?? "—", avatar: u?.avatarUrl ?? "", title: text, sub: d.name, href: `/deals/${d.slug}`, at: a.at.toISOString() });
    }
  }

  const sorted = items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40).map((n) => ({ ...n, unread: new Date(n.at) > seen }));
  return { items: sorted, unread: sorted.filter((n) => n.unread).length };
}

/** Tout est lu : la date de lecture avance. Sans entrée au journal, c'est une préférence d'affichage. */
export async function markSeen(user: SessionUser) {
  const db = await getDb();
  const prefs = await prefsOf(user.id);
  await db.update(schema.users).set({ prefs: { ...prefs, seen: new Date().toISOString() } }).where(eq(schema.users.id, user.id));
}
