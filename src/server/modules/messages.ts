/**
 * Messagerie interne : le canal « Général » de la société de gestion, les messages privés et les
 * groupes. Le compte invité n'y a pas accès. Une mention (@Prénom Nom) est retrouvée parmi les
 * membres de la conversation, jamais devinée.
 */
import { and, asc, desc, eq, gt, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { storage } from "../storage";
import type { SessionUser } from "../auth";
import { newId, UserError } from "../util";
import { REF_RE, assertCitable, parseRefs, plainText, resolveRefs, type Ref } from "./refs";

export type ConvSummary = { id: string; kind: "general" | "direct" | "group"; title: string; members: { id: string; name: string; title: string; avatarUrl: string }[]; last: { text: string; author: string; at: string } | null; unread: number; mentioned: boolean };
export type Attachment = { index: number; name: string; size: number; format: string };
export type Reaction = { emoji: string; count: number; mine: boolean; who: string[] };
export type ChatMessage = { id: string; userId: string; author: string; text: string; mentions: string[]; at: string; refs: Record<string, Ref>; replyTo: { id: string; author: string; text: string; deleted: boolean } | null; attachments: Attachment[]; reactions: Reaction[]; editedAt: string | null; deleted: boolean };

/** Les réactions proposées : courtes, lisibles d'un coup d'œil. */
export const REACTIONS = ["👍", "❤️", "😄", "👀"] as const;
const MAX_FILES = 5;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED = /\.(pdf|xlsx|xls|csv|docx|doc|pptx|ppt|txt|md|png|jpe?g|gif|webp)$/i;

const guard = (user: SessionUser) => {
  if (user.role === "invite") throw new UserError("La messagerie est réservée à l'équipe du fonds.", 403);
};

/** Le canal « Général » existe toujours et réunit toute l'équipe. */
export async function ensureGeneral(): Promise<string> {
  const db = await getDb();
  let [g] = await db.select().from(schema.conversations).where(eq(schema.conversations.kind, "general"));
  if (!g) {
    const id = newId("conv");
    await db.insert(schema.conversations).values({ id, kind: "general", name: "Général" });
    [g] = await db.select().from(schema.conversations).where(eq(schema.conversations.id, id));
  }
  const team = await db.select({ id: schema.users.id }).from(schema.users).where(ne(schema.users.role, "invite"));
  const members = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.conversationId, g.id));
  const missing = team.filter((u) => !members.some((m) => m.userId === u.id));
  if (missing.length) await db.insert(schema.conversationMembers).values(missing.map((u) => ({ conversationId: g.id, userId: u.id })));
  return g.id;
}

export async function listConversations(user: SessionUser): Promise<ConvSummary[]> {
  guard(user);
  await ensureGeneral();
  const db = await getDb();
  const mine = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.userId, user.id));
  if (mine.length === 0) return [];
  const ids = mine.map((m) => m.conversationId);
  const [convs, members, users, msgs] = await Promise.all([
    db.select().from(schema.conversations).where(inArray(schema.conversations.id, ids)),
    db.select().from(schema.conversationMembers).where(inArray(schema.conversationMembers.conversationId, ids)),
    db.select().from(schema.users),
    db.select().from(schema.chatMessages).where(inArray(schema.chatMessages.conversationId, ids)).orderBy(desc(schema.chatMessages.createdAt)),
  ]);
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? "—";
  const lastOf = (cid: string) => msgs.find((m) => m.conversationId === cid);
  const refs = await resolveRefs(user, convs.map((c) => lastOf(c.id)?.text ?? ""));
  const out = convs.map((c) => {
    const people = members.filter((m) => m.conversationId === c.id).map((m) => users.find((u) => u.id === m.userId)!).filter(Boolean).map((u) => ({ id: u.id, name: u.name, title: u.title, avatarUrl: u.avatarUrl }));
    const read = mine.find((m) => m.conversationId === c.id)?.lastReadAt ?? null;
    // Un message supprimé ne compte ni comme non lu, ni comme aperçu de la conversation.
    const own = msgs.filter((m) => m.conversationId === c.id && !m.deletedAt);
    const fresh = own.filter((m) => m.userId !== user.id && (!read || m.createdAt > read));
    const kind = c.kind as ConvSummary["kind"];
    const title = kind === "direct" ? people.find((p) => p.id !== user.id)?.name ?? "Message privé" : c.name || people.filter((p) => p.id !== user.id).map((p) => p.name.split(" ")[0]).join(", ");
    return { id: c.id, kind, title, members: people, last: own[0] ? { text: plainText(own[0].text, refs) || (own[0].attachments.length ? `Pièce jointe : ${own[0].attachments[0].name}` : ""), author: name(own[0].userId), at: own[0].createdAt.toISOString() } : null, unread: fresh.length, mentioned: fresh.some((m) => m.mentions.includes(user.id)), updated: (own[0]?.createdAt ?? c.createdAt).getTime() };
  });
  // Le canal général d'abord, puis les conversations les plus récentes.
  return out.sort((a, b) => (a.kind === "general" ? -1 : b.kind === "general" ? 1 : b.updated - a.updated)).map(({ updated: _u, ...c }) => c);
}

async function member(user: SessionUser, conversationId: string) {
  guard(user);
  const db = await getDb();
  const [m] = await db.select().from(schema.conversationMembers).where(and(eq(schema.conversationMembers.conversationId, conversationId), eq(schema.conversationMembers.userId, user.id)));
  if (!m) throw new UserError("Cette conversation n'existe pas ou ne vous est pas ouverte.", 404);
}

/** Une conversation, ses messages complétés : citation du message auquel on répond, pièces jointes, réactions. */
export async function conversationMessages(user: SessionUser, conversationId: string, after?: string): Promise<ChatMessage[]> {
  await member(user, conversationId);
  const db = await getDb();
  const users = await db.select().from(schema.users);
  const where = after ? and(eq(schema.chatMessages.conversationId, conversationId), gt(schema.chatMessages.createdAt, new Date(after))) : eq(schema.chatMessages.conversationId, conversationId);
  const rows = await db.select().from(schema.chatMessages).where(where).orderBy(asc(schema.chatMessages.createdAt));
  return shape(user, rows, users);
}

type Row = typeof schema.chatMessages.$inferSelect;
async function shape(user: SessionUser, rows: Row[], users: (typeof schema.users.$inferSelect)[]): Promise<ChatMessage[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? "—";
  const parentIds = [...new Set(rows.map((r) => r.replyTo).filter((x): x is string => Boolean(x)))];
  const parents = parentIds.length ? await db.select().from(schema.chatMessages).where(inArray(schema.chatMessages.id, parentIds)) : [];
  const reactions = await db.select().from(schema.chatReactions).where(inArray(schema.chatReactions.messageId, rows.map((r) => r.id))).orderBy(asc(schema.chatReactions.createdAt));
  const refs = await resolveRefs(user, [...rows.map((r) => r.text), ...parents.map((p) => p.text)]);
  const pick = (text: string) => Object.fromEntries(parseRefs(text).map((r) => [r.token, refs[r.token]]));
  return rows.map((r) => {
    const p = parents.find((x) => x.id === r.replyTo);
    const mine = reactions.filter((x) => x.messageId === r.id);
    const emojis = [...new Set(mine.map((x) => x.emoji))];
    return {
      id: r.id, userId: r.userId, author: name(r.userId), text: r.text, mentions: r.mentions, at: r.createdAt.toISOString(), refs: { ...pick(r.text), ...(p ? pick(p.text) : {}) },
      replyTo: p ? { id: p.id, author: name(p.userId), text: p.deletedAt ? "" : p.text, deleted: Boolean(p.deletedAt) } : null,
      attachments: r.attachments.map((a, index) => ({ index, name: a.name, size: a.size, format: a.format })),
      reactions: emojis.map((emoji) => { const by = mine.filter((x) => x.emoji === emoji); return { emoji, count: by.length, mine: by.some((x) => x.userId === user.id), who: by.map((x) => name(x.userId)) }; }),
      editedAt: r.editedAt?.toISOString() ?? null,
      deleted: Boolean(r.deletedAt),
    };
  });
}

export async function markRead(user: SessionUser, conversationId: string) {
  await member(user, conversationId);
  const db = await getDb();
  await db.update(schema.conversationMembers).set({ lastReadAt: new Date() }).where(and(eq(schema.conversationMembers.conversationId, conversationId), eq(schema.conversationMembers.userId, user.id)));
}

/** Les mentions : « @Prénom Nom » ou « @Prénom », parmi les membres de la conversation. */
export function findMentions(text: string, people: { id: string; name: string }[]): string[] {
  const found = new Set<string>();
  const low = text.toLowerCase();
  for (const p of [...people].sort((a, b) => b.name.length - a.name.length)) {
    const full = `@${p.name.toLowerCase()}`;
    const first = `@${p.name.split(" ")[0].toLowerCase()}`;
    const hit = (needle: string) => { const i = low.indexOf(needle); return i >= 0 && !/[\p{L}\p{N}]/u.test(low[i + needle.length] ?? ""); };
    if (hit(full) || hit(first)) found.add(p.id);
  }
  return [...found];
}

export type UploadedFile = { name: string; buffer: Buffer };

/** Un message : du texte, ou seulement des pièces jointes ; éventuellement en réponse à un autre message de la conversation. */
export async function postChat(user: SessionUser, conversationId: string, text: string, opts: { replyTo?: string | null; files?: UploadedFile[] } = {}): Promise<ChatMessage> {
  await member(user, conversationId);
  const body = text.trim();
  const files = opts.files ?? [];
  if (!body && files.length === 0) throw new UserError("Le message est vide.");
  if (body.length > 4000) throw new UserError("Message trop long : 4 000 caractères au plus.");
  if (files.length > MAX_FILES) throw new UserError(`${MAX_FILES} fichiers au plus par message.`);
  for (const f of files) {
    if (!ALLOWED.test(f.name)) throw new UserError(`« ${f.name} » : format non accepté. PDF, Office, CSV, texte ou image.`);
    if (f.buffer.length > MAX_FILE_BYTES) throw new UserError(`« ${f.name} » dépasse 20 Mo.`);
  }
  await assertCitable(user, body);
  const db = await getDb();
  let replyTo: string | null = null;
  if (opts.replyTo) {
    const [p] = await db.select({ id: schema.chatMessages.id }).from(schema.chatMessages).where(and(eq(schema.chatMessages.id, opts.replyTo), eq(schema.chatMessages.conversationId, conversationId)));
    if (!p) throw new UserError("Le message auquel vous répondez n'existe plus.", 404);
    replyTo = p.id;
  }
  const ids = (await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.conversationId, conversationId))).map((m) => m.userId);
  const people = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(inArray(schema.users.id, ids));
  const id = newId("msg");
  const now = new Date();
  const attachments = [];
  for (const [i, f] of files.entries()) {
    const clean = f.name.replace(/[^\p{L}\p{N}._ -]+/gu, "_").slice(-120);
    attachments.push({ name: f.name.slice(0, 160), size: f.buffer.length, format: (f.name.split(".").pop() ?? "").toLowerCase(), path: await storage.put(`chat/${conversationId}/${id}/${i}-${clean}`, f.buffer) });
  }
  // Mentions : les personnes citées par référence, et « @Prénom » tapé à la main, parmi les membres.
  const tagged = parseRefs(body).filter((r) => r.kind === "person").map((r) => r.id);
  const mentions = [...new Set([...tagged.filter((x) => ids.includes(x)), ...findMentions(body, people)])].filter((x) => x !== user.id);
  await db.insert(schema.chatMessages).values({ id, conversationId, userId: user.id, text: body, mentions, replyTo, attachments, createdAt: now });
  await db.update(schema.conversations).set({ updatedAt: now }).where(eq(schema.conversations.id, conversationId));
  await db.update(schema.conversationMembers).set({ lastReadAt: now }).where(and(eq(schema.conversationMembers.conversationId, conversationId), eq(schema.conversationMembers.userId, user.id)));
  const [row] = await db.select().from(schema.chatMessages).where(eq(schema.chatMessages.id, id));
  return (await shape(user, [row], await db.select().from(schema.users)))[0];
}

async function messageFor(user: SessionUser, messageId: string) {
  const db = await getDb();
  const [m] = await db.select().from(schema.chatMessages).where(eq(schema.chatMessages.id, messageId));
  if (!m) throw new UserError("Ce message n'existe plus.", 404);
  await member(user, m.conversationId);
  return m;
}

/** Seul l'auteur modifie ou supprime son message ; un message supprimé ne se modifie plus. */
async function ownMessage(user: SessionUser, messageId: string) {
  const m = await messageFor(user, messageId);
  if (m.userId !== user.id) throw new UserError("Seul l'auteur peut modifier ou supprimer ce message.", 403);
  if (m.deletedAt) throw new UserError("Ce message a été supprimé.", 409);
  return m;
}

/** Nouveau texte d'un message ; les mentions sont recalculées, les pièces jointes restent. */
export async function editChat(user: SessionUser, messageId: string, text: string): Promise<ChatMessage> {
  const m = await ownMessage(user, messageId);
  const body = text.trim();
  if (!body && m.attachments.length === 0) throw new UserError("Le message est vide. Supprimez-le plutôt.");
  if (body.length > 4000) throw new UserError("Message trop long : 4 000 caractères au plus.");
  if (body === m.text) return (await shape(user, [m], await (await getDb()).select().from(schema.users)))[0];
  await assertCitable(user, body);
  const db = await getDb();
  const ids = (await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.conversationId, m.conversationId))).map((x) => x.userId);
  const people = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(inArray(schema.users.id, ids));
  const tagged = parseRefs(body).filter((r) => r.kind === "person").map((r) => r.id);
  const mentions = [...new Set([...tagged.filter((x) => ids.includes(x)), ...findMentions(body, people)])].filter((x) => x !== user.id);
  await db.update(schema.chatMessages).set({ text: body, mentions, editedAt: new Date() }).where(eq(schema.chatMessages.id, m.id));
  const [row] = await db.select().from(schema.chatMessages).where(eq(schema.chatMessages.id, m.id));
  return (await shape(user, [row], await db.select().from(schema.users)))[0];
}

/** Supprime un message : sa place reste (« Message supprimé »), son texte, ses pièces jointes et ses réactions partent. */
export async function deleteChat(user: SessionUser, messageId: string) {
  const m = await ownMessage(user, messageId);
  const db = await getDb();
  await db.delete(schema.chatReactions).where(eq(schema.chatReactions.messageId, m.id));
  await db.update(schema.chatMessages).set({ text: "", mentions: [], attachments: [], deletedAt: new Date() }).where(eq(schema.chatMessages.id, m.id));
}

/** Ajoute ou retire une réaction de la personne ; rend les réactions du message à jour. */
export async function toggleReaction(user: SessionUser, messageId: string, emoji: string): Promise<Reaction[]> {
  if (!(REACTIONS as readonly string[]).includes(emoji)) throw new UserError("Réaction inconnue.");
  const m = await messageFor(user, messageId);
  if (m.deletedAt) throw new UserError("Ce message a été supprimé.", 409);
  const db = await getDb();
  const key = and(eq(schema.chatReactions.messageId, m.id), eq(schema.chatReactions.userId, user.id), eq(schema.chatReactions.emoji, emoji));
  const [had] = await db.select().from(schema.chatReactions).where(key);
  if (had) await db.delete(schema.chatReactions).where(key);
  else await db.insert(schema.chatReactions).values({ messageId: m.id, userId: user.id, emoji });
  return (await shape(user, [m], await db.select().from(schema.users)))[0].reactions;
}

/** Une pièce jointe, pour un membre de la conversation seulement. */
export async function chatFile(user: SessionUser, messageId: string, index: number): Promise<{ name: string; format: string; data: Buffer }> {
  const m = await messageFor(user, messageId);
  const a = m.deletedAt ? undefined : m.attachments[index];
  if (!a) throw new UserError("Pièce jointe introuvable.", 404);
  return { name: a.name, format: a.format, data: await storage.get(a.path) };
}

/** Ouvre un message privé (le même si la paire existe déjà) ou crée un groupe. */
export async function openConversation(user: SessionUser, kind: "direct" | "group", userIds: string[], name = ""): Promise<string> {
  guard(user);
  const db = await getDb();
  const team = await db.select().from(schema.users).where(ne(schema.users.role, "invite"));
  const others = [...new Set(userIds)].filter((id) => id !== user.id && team.some((u) => u.id === id));
  if (kind === "direct" && others.length !== 1) throw new UserError("Choisissez une personne.");
  if (kind === "group" && others.length < 2) throw new UserError("Un groupe réunit au moins deux autres personnes.");
  if (kind === "direct") {
    const mine = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.userId, user.id));
    const theirs = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.userId, others[0]));
    const shared = mine.map((m) => m.conversationId).filter((id) => theirs.some((t) => t.conversationId === id));
    if (shared.length) {
      const [dm] = await db.select().from(schema.conversations).where(and(inArray(schema.conversations.id, shared), eq(schema.conversations.kind, "direct")));
      if (dm) return dm.id;
    }
  }
  const id = newId("conv");
  await db.insert(schema.conversations).values({ id, kind, name: kind === "group" ? name.trim().slice(0, 80) : "", createdBy: user.id });
  await db.insert(schema.conversationMembers).values([user.id, ...others].map((u) => ({ conversationId: id, userId: u })));
  return id;
}

export async function unreadCount(user: SessionUser): Promise<number> {
  if (user.role === "invite") return 0;
  // Paramètres du compte : la pastille peut ne compter que les messages qui me mentionnent.
  const { prefsOf } = await import("./account");
  if ((await prefsOf(user.id)).badge === "mentions") return (await pendingRequests(user)).length;
  return (await listConversations(user)).reduce((a, c) => a + c.unread, 0);
}

export type Request = {
  conversationId: string; messageId: string; where: string; author: string; text: string; at: string; deal: { name: string; href: string; logoUrl: string } | null;
  /** Qui demande : la personne, son portrait, et le lieu de la demande (un groupe, ou en privé). */
  authorAvatar: string; group: string | null;
  /** La demande elle-même, lue par la personne citée : sans sa propre mention, le dossier sous-entendu. */
  ask: string;
  /** Ce sur quoi porte la demande : le deck, un autre document, ou le message seul. */
  topic: "deck" | "document" | "message";
};

/**
 * Texte d'une demande, tel que la personne citée le lit dans ses priorités : sa propre mention
 * retirée, le deck du dossier concerné dit « le deck », les autres pièces entre guillemets, première lettre
 * en capitale.
 */
export function askText(text: string, refs: Record<string, Ref>, me: string, deal: string | null = null): string {
  const out = text.replace(REF_RE, (t) => {
    const r = refs[t];
    if (!r) return "";
    if (r.kind === "person") return r.id === me ? "" : `@${r.label.split(" ")[0]}`;
    if (r.kind === "doc" && !r.restricted) {
      const page = r.page ? ` (p.\u00a0${r.page})` : "";
      return r.category === "deck" && deal && r.sub.startsWith(`${deal} · `) ? `le deck${page}` : `« ${r.label.replace(/ · p\. \d+$/, "")} »${page}`;
    }
    return r.label;
  }).replace(/[^\S\u00a0]+/g, " ").replace(/^[\s,.;:–-]+/, "").trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** Les messages non lus qui me mentionnent : chacun est une demande, avec le dossier qu'il cite. */
export async function pendingRequests(user: SessionUser): Promise<Request[]> {
  if (user.role === "invite") return [];
  const convs = (await listConversations(user)).filter((c) => c.mentioned);
  if (!convs.length) return [];
  const db = await getDb();
  const mine = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.userId, user.id));
  const users = await db.select().from(schema.users);
  const rows = (await db.select().from(schema.chatMessages).where(inArray(schema.chatMessages.conversationId, convs.map((c) => c.id)))).filter((m) => {
    const read = mine.find((x) => x.conversationId === m.conversationId)?.lastReadAt;
    return m.userId !== user.id && m.mentions.includes(user.id) && (!read || m.createdAt > read);
  });
  const refs = await resolveRefs(user, rows.map((r) => r.text));
  return rows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((m) => {
      const c = convs.find((x) => x.id === m.conversationId)!;
      const first = parseRefs(m.text).map((r) => refs[r.token]).find((r) => r && !r.restricted && r.kind !== "person");
      const dealName = first?.kind === "deal" ? first.label : first?.sub.split(" · ")[0];
      const author = users.find((u) => u.id === m.userId);
      const doc = parseRefs(m.text).map((r) => refs[r.token]).find((r) => r && !r.restricted && r.kind === "doc");
      return {
        conversationId: c.id, messageId: m.id, where: c.kind === "direct" ? "Message privé" : c.title, author: author?.name ?? "—",
        text: plainText(m.text, refs).replace(/\s+/g, " ").trim(), at: m.createdAt.toISOString(),
        deal: first && dealName ? { name: dealName, href: first.href!, logoUrl: first.logoUrl } : null,
        authorAvatar: author?.avatarUrl ?? "", group: c.kind === "direct" ? null : c.title,
        ask: askText(m.text, refs, user.id, dealName ?? null), topic: doc ? (doc.category === "deck" ? "deck" : "document") : "message",
      };
    });
}
