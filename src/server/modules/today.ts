/**
 * Aujourd'hui : ce qui attend une action, tiré de l'état réel des dossiers.
 * Rien n'est saisi à part : chaque ligne est calculée (tâche ouverte, email en attente, demande
 * en message, mémo à valider) et renvoie à l'endroit où agir.
 *
 * « Moi » filtre selon le compte : ses tâches, ses demandes, et ce qui relève de son rôle.
 */
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { listDeals } from "./deals";
import { getAnalysis } from "./analysis";
import { POSTPONED } from "@/lib/schemas";
import { approval } from "./workspace";
import { companyView, periodLabel } from "./portfolio";
import { companyFeed } from "./news";
import { countNewEmails } from "../connectors/email";
import { pendingRequests } from "./messages";
import { prefsOf } from "./account";

export type TodayKind = "tache" | "email" | "memo" | "mention" | "relance" | "mapping" | "alerte" | "board";
/** Qui demande : une personne, et d'où vient la demande (un groupe, un message privé, un email, une tâche confiée). */
export type TodayFrom = { name: string; avatar: string; via: string; group: boolean };
/**
 * Une priorité se lit en trois temps : son type (`tag`), la société (`deal`), ce qu'il faut faire
 * (`title`, sans le nom de la société). `from` dit qui la demande, quand elle vient de quelqu'un.
 */
export type TodayItem = { id: string; kind: TodayKind; tag: string; title: string; deal: string | null; slug: string | null; logo?: string; href: string; due: string | null; late: boolean; mine: boolean; who: string | null; taskId: string | null; rank: number; from: TodayFrom | null };

const TAG: Record<TodayKind, string> = { tache: "Tâche", email: "Email", memo: "Mémo", mention: "Message", relance: "Relance", mapping: "Reporting", alerte: "Alerte", board: "Board" };
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const ROLE: Record<TodayKind, string[] | null> = { mention: null, tache: null, relance: null, email: ["analyste", "associate"], memo: ["partner"], mapping: ["analyste", "associate"], alerte: ["analyste", "associate", "partner"], board: ["associate", "partner"] };

export async function todayItems(user: SessionUser): Promise<{ items: TodayItem[]; activeDeals: number }> {
  const db = await getDb();
  const deals = await listDeals(user);
  if (deals.length === 0) return { items: [], activeDeals: 0 };
  const ids = deals.map((d) => d.id);
  const today = new Date().toISOString().slice(0, 10);
  const users = await db.select().from(schema.users);
  const name = (id: string | null) => users.find((u) => u.id === id)?.name ?? null;
  // Une personne de l'équipe à l'origine d'une demande ; soi-même ne compte pas.
  const person = (id: string | null, via: string): TodayFrom | null => {
    const u = users.find((x) => x.id === id);
    return u && u.id !== user.id ? { name: u.name, avatar: u.avatarUrl, via, group: false } : null;
  };
  const items: TodayItem[] = [];
  const mineByRole = (k: TodayKind) => ROLE[k]?.includes(user.role) ?? false;
  const push = (i: Omit<TodayItem, "late" | "mine" | "who" | "taskId" | "due" | "tag" | "from"> & Partial<TodayItem>) => items.push({ due: null, late: false, mine: mineByRole(i.kind), who: null, taskId: null, tag: TAG[i.kind], from: null, ...i });

  const tasks = await db.select().from(schema.tasks).where(inArray(schema.tasks.dealId, ids));
  for (const t of tasks.filter((x) => !x.done)) {
    const d = deals.find((x) => x.id === t.dealId)!;
    const late = Boolean(t.dueDate && t.dueDate < today);
    push({ id: `t-${t.id}`, kind: "tache", title: t.title, deal: d.name, slug: d.slug, href: `/deals/${d.slug}/equipe`, due: t.dueDate, late, mine: t.assigneeId === user.id, who: name(t.assigneeId), taskId: t.id, from: t.createdBy !== t.assigneeId ? person(t.createdBy, "Tâche confiée") : null, rank: late ? 0 : t.dueDate === today ? 1 : 3 });
  }

  // Chaque message non lu qui me mentionne est une demande : sur quoi (le deck, un document, le message),
  // quelle société, ce qui est demandé, qui le demande et dans quel groupe.
  for (const r of await pendingRequests(user)) {
    push({
      id: `mention-${r.messageId}`, kind: "mention", tag: r.topic === "deck" ? "Deck" : r.topic === "document" ? "Document" : "Message", title: r.ask,
      deal: r.deal?.name ?? null, slug: null, logo: r.deal?.logoUrl, href: `/messages/${r.conversationId}?m=${r.messageId}`, mine: true, rank: 0,
      from: { name: r.author, avatar: r.authorAvatar, via: r.group ?? "Message privé", group: Boolean(r.group) },
    });
  }

  // Relances arrivées à échéance : la société, la condition posée, et le lien vers sa fiche.
  const follow = await db.select().from(schema.companyMemory).where(inArray(schema.companyMemory.dealId, ids));
  for (const m of follow.filter((x) => x.followUpAt && x.followUpAt <= today)) {
    const d = deals.find((x) => x.id === m.dealId)!;
    const postponed = m.followUpNote.startsWith(POSTPONED);
    push({ id: `r-${d.id}`, kind: "relance", title: postponed ? `Revoir le dossier${m.followUpNote.length > POSTPONED.length ? ` · ${lowerFirst(m.followUpNote.slice(POSTPONED.length + 3))}` : ""}` : `Relancer la société${m.revisitCondition ? ` · ${lowerFirst(m.revisitCondition)}` : ""}`, from: person(m.revisitBy, postponed ? "Décision reportée" : "Relance fixée"), deal: d.name, slug: d.slug, href: postponed ? `/deals/${d.slug}` : `/memoire/societes/${d.slug}`, due: m.followUpAt, late: m.followUpAt! < today, mine: m.revisitBy === user.id || d.ownerId === user.id, who: name(m.revisitBy), rank: m.followUpAt! < today ? 0 : 1 });
  }

  // Un email confié à une personne entre dans ses priorités, avec son objet.
  const confided = await db.select().from(schema.inboundEmails).where(and(eq(schema.inboundEmails.status, "nouveau"), eq(schema.inboundEmails.assignedTo, user.id)));
  for (const e of confided) push({ id: `e-${e.id}`, kind: "email", title: e.subject || "Email sans objet", deal: null, slug: null, href: `/inbox?id=${e.id}`, mine: true, rank: 1, from: { name: e.fromName || e.fromEmail, avatar: "", via: "Email confié", group: false } });

  const emails = await countNewEmails(user);
  if (emails) push({ id: "emails", kind: "email", tag: emails > 1 ? "Emails" : "Email", title: `${emails} email${emails > 1 ? "s" : ""} à traiter`, deal: null, slug: null, href: "/inbox", rank: 1 });

  for (const d of deals.filter((x) => x.stage === "dd")) {
    const a = await getAnalysis(d.id);
    if (a?.memo && !(await approval(d.id, "memo", a.version.id))) push({ id: `m-${d.id}`, kind: "memo", title: "Relire et valider le mémo", deal: d.name, slug: d.slug, href: `/deals/${d.slug}/memo`, rank: 2 });
  }

  // Portefeuille : reportings à rapprocher, alertes critiques, boards dans les deux semaines.
  for (const d of deals.filter((x) => x.stage !== "passed")) {
    const view = await companyView(d.id);
    if (!view) continue;
    for (const p of view.pending) push({ id: `p-${p.reportId}`, kind: "mapping", title: `Valider le mapping du reporting ${periodLabel(p.period)}`, deal: d.name, slug: d.slug, href: `/portfolio/${d.slug}`, rank: 2 });
    for (const al of view.alerts.filter((x) => x.level === "risk")) push({ id: `a-${d.id}-${al.kpi}`, kind: "alerte", title: al.message, deal: d.name, slug: d.slug, href: `/portfolio/${d.slug}`, rank: 1 });
    const next = (await companyFeed(d.id)).next;
    if (next && next.inDays <= 14) push({ id: `b-${next.id}`, kind: "board", title: `Préparer le ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}${next.place ? ` · ${next.place}` : ""}`, deal: d.name, slug: d.slug, href: `/portfolio/${d.slug}`, due: next.date, rank: 2 });
  }

  for (const i of items) i.logo ||= deals.find((d) => d.slug === i.slug)?.logoUrl ?? "";
  // Paramètres du compte : un type décoché sort de « Mes priorités » (il reste visible dans « Équipe »).
  const { today: wanted } = await prefsOf(user.id);
  for (const i of items) if (wanted[i.kind as keyof typeof wanted] === false) i.mine = false;
  items.sort((a, b) => a.rank - b.rank || (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  return { items, activeDeals: deals.filter((d) => d.stage !== "passed" && d.stage !== "portfolio").length };
}

/** Récapitulatif hebdomadaire (Paramètres du compte) : les sept derniers jours sur les dossiers ouverts, et les sept prochains. */
export async function weeklyDigest(user: SessionUser) {
  const db = await getDb();
  const deals = await listDeals(user);
  const ids = deals.map((d) => d.id);
  const since = new Date(Date.now() - 7 * 864e5), until = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const [moves, tasks] = ids.length
    ? await Promise.all([
        db.select().from(schema.auditLog).where(inArray(schema.auditLog.dealId, ids)),
        db.select().from(schema.tasks).where(inArray(schema.tasks.dealId, ids)),
      ])
    : [[], []];
  const recent = moves.filter((m) => m.at >= since && (m.action === "deal.stade" || m.action === "deal.rejet"));
  return {
    from: since.toISOString(),
    received: deals.filter((d) => d.createdAt >= since).length,
    moved: new Set(recent.map((m) => m.dealId)).size,
    rejected: recent.filter((m) => m.action === "deal.rejet").length,
    myTasks: tasks.filter((t) => !t.done && t.assigneeId === user.id && t.dueDate && t.dueDate <= until).length,
    movedDeals: [...new Set(recent.map((m) => m.dealId))].slice(0, 4).map((id) => deals.find((d) => d.id === id)!).filter(Boolean).map((d) => ({ slug: d.slug, name: d.name, logoUrl: d.logoUrl, stage: d.stage })),
  };
}
