import { desc, inArray } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { listDeals } from "@/server/modules/deals";
import { listEmails } from "@/server/connectors/email";
import { isIgnored, prefsOf } from "@/server/modules/account";
import { mailbox } from "@/server/modules/mailbox";
import { EmptyState, PageHeader } from "@/components/ui";
import { InboxView, SyncButton, type InboxEmail } from "@/components/app/inbox";
import { classifyEmail } from "@/lib/inbox";
import { dateFr } from "@/lib/format";
import { STAGES } from "@/lib/schemas";

export const metadata = { title: "Boîte de réception" };
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo` : `${Math.max(1, Math.round(b / 1e3))} ko`);
const domainOf = (email: string) => email.split("@")[1]?.toLowerCase() ?? "";
const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase();
const stageLabel = (k: string) => STAGES.find((s) => s.key === k)?.label ?? k;

/**
 * La boîte du fonds : ce qui arrive (decks, pièces de dossier, reportings, présentations), ce que
 * Worms en a reconnu, et le geste proposé. Une personne range, confie ou classe ; rien ne part seul.
 */
export default async function InboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const user = await requireUser();
  const { id } = await searchParams;
  const [deals, { ignored }, mb] = await Promise.all([listDeals(user), prefsOf(user.id), mailbox()]);
  const all = user.role === "invite" ? [] : await listEmails();
  // Les expéditeurs ignorés dans les Paramètres du compte ne s'affichent pas ici.
  const emails = all.filter((e) => !isIgnored(e.fromEmail, ignored));
  const hidden = all.length - emails.length;
  const db = await getDb();
  const [users, people, links, memory, decisions] = await Promise.all([
    db.select().from(schema.users),
    db.select().from(schema.people),
    db.select().from(schema.companyPeople),
    deals.length ? db.select().from(schema.companyMemory).where(inArray(schema.companyMemory.dealId, deals.map((d) => d.id))) : [],
    deals.length ? db.select().from(schema.decisions).where(inArray(schema.decisions.dealId, deals.map((d) => d.id))).orderBy(desc(schema.decisions.at)) : [],
  ]);
  const name = (uid: string | null) => users.find((u) => u.id === uid)?.name ?? null;

  const rows: InboxEmail[] = emails.map((e) => {
    const deal = deals.find((d) => d.id === (e.dealId ?? e.suggestedDealId)) ?? null;
    const usable = e.attachments.filter((a) => a.supported);
    const kind = classifyEmail({ subject: e.subject, body: e.body, attachments: e.attachments, deal });
    const domain = domainOf(e.fromEmail);
    const person = people.find((p) => p.email && p.email.toLowerCase() === e.fromEmail.toLowerCase());
    const link = person && links.find((l) => l.personId === person.id);
    const personDeal = link && deals.find((d) => d.id === link.dealId);
    const facts: InboxEmail["facts"] = [];
    if (person) facts.push({ text: `${person.name}${link?.role || person.role ? `, ${(link?.role || person.role).toLowerCase()}` : ""}${personDeal ? ` de ${personDeal.name}` : ""} : déjà dans la mémoire du fonds`, href: `/memoire/personnes/${person.id}`, tone: "ok" });
    else if (deal && deal.website && hostOf(deal.website) === domain) facts.push({ text: `Écrit depuis le domaine de ${deal.name}`, tone: "ok" });
    if (deal && !e.dealId && personDeal?.id !== deal.id) facts.push({ text: e.suggestion, tone: "ok" });
    if (deal?.stage === "passed") {
      const dec = decisions.find((d) => d.dealId === deal.id);
      const m = memory.find((x) => x.dealId === deal.id);
      facts.push({ text: `Refusée${dec ? ` le ${dateFr(dec.at)}` : ""}${dec?.reason || deal.rejectReason ? ` : ${(dec?.reason || deal.rejectReason).toLowerCase()}` : ""}`, href: `/memoire/societes/${deal.slug}`, tone: "warn" });
      if (m?.revisitCondition) facts.push({ text: `Condition pour revoir : ${m.revisitCondition}`, tone: "warn" });
    } else if (deal) facts.push({ text: `Dossier en ${stageLabel(deal.stage).toLowerCase()}${deal.ownerId ? `, suivi par ${name(deal.ownerId)}` : ""}`, href: `/deals/${deal.slug}`, tone: "neutral" });
    if (kind === "deck") facts.push({ text: "Société inconnue du fonds : le deck ouvre un nouveau dossier, analysé à la réception.", tone: "neutral" });
    if (kind === "intro") facts.push({ text: "Sans deck : une réponse au présentateur suffit pour le demander.", tone: "neutral" });
    const before = emails.filter((x) => x.id !== e.id && domainOf(x.fromEmail) === domain && x.receivedAt < e.receivedAt).length;
    if (before) facts.push({ text: `${before} email${before > 1 ? "s" : ""} déjà reçu${before > 1 ? "s" : ""} de ${domain}`, tone: "neutral" });
    const linked = deals.find((d) => d.id === e.dealId);
    return {
      id: e.id, kind, fromName: e.fromName, fromEmail: e.fromEmail, subject: e.subject, date: dateFr(e.receivedAt, true), receivedAt: e.receivedAt.toISOString(), body: e.body, status: e.status,
      attachments: e.attachments.map((a) => ({ filename: a.filename, supported: a.supported, size: size(a.sizeBytes) })), usable: usable.length,
      deal: deal ? { id: deal.id, name: deal.name, slug: deal.slug, logoUrl: deal.logoUrl, stage: deal.stage } : null,
      linked: linked ? { name: linked.name, slug: linked.slug, logoUrl: linked.logoUrl } : null,
      assignedTo: e.assignedTo, assignedName: name(e.assignedTo), handledName: name(e.handledBy), facts,
    };
  });
  return rows.length === 0 ? (
    <div className="px-5 pt-10 sm:px-8 lg:px-10">
      <PageHeader title="Boîte de réception" description={mb.address || undefined} actions={<SyncButton />} />
      <EmptyState title="Aucun email pour l'instant">Branchez la boîte du fonds dans Paramètres, Connecteurs, puis relevez-la.</EmptyState>
    </div>
  ) : (
    <InboxView rows={rows} initial={id ?? null} hidden={hidden} address={mb.address || null} me={{ id: user.id, name: user.name }} team={users.filter((u) => u.role !== "invite").map((u) => ({ id: u.id, name: u.name }))} deals={deals.filter((d) => d.stage !== "passed").map((d) => ({ id: d.id, name: d.name }))} />
  );
}
