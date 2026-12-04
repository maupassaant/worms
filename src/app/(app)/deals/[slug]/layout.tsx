import Link from "next/link";
import { loadDeal } from "./data";
import { DealTabs } from "@/components/app/deal-nav";
import { Decision } from "@/components/app/triage";
import { listVersions } from "@/server/modules/analysis";
import { collab } from "@/server/modules/workspace";
import { opinions, trail } from "@/server/modules/dealflow";
import { Opinions } from "@/components/app/opinions";
import { isWorked } from "@/lib/schemas";
import { getDb, schema } from "@/server/db/client";
import { desc, eq, ne } from "drizzle-orm";
import { POSTPONED } from "@/lib/schemas";
import { dateFr } from "@/lib/format";
import { meur, themeLabel } from "@/lib/format";
import { LogoButton, StageMenu, OwnersMenu, TicketField, VehicleMenu } from "@/components/app/deal-header";
import { eligibility, STATUS_LABEL, targetVehicles, vehicleByKey, verdict, type VehicleStatus } from "@/server/modules/vehicles";
import { ShareButton } from "@/components/app/share";
import { NotesButton } from "@/components/app/notes-panel";

const NEXT: Record<string, string> = { screening: "Trier le deck : phase 1 ou rejet", phase1: "Décider de la phase 2", phase2: "Décider de la due diligence", dd: "Décider en comité" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { deal } = await loadDeal((await params).slug);
  return { title: deal.name };
}

export default async function DealLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { deal, analysis, docs, user } = await loadDeal(slug);
  const [versions, c, path, avis] = await Promise.all([listVersions(deal.id), collab(deal.id), trail(deal), opinions(deal.id)]);
  const rejecter = deal.rejectedBy ? (await (await getDb()).select().from(schema.users).where(eq(schema.users.id, deal.rejectedBy)))[0]?.name ?? null : null;
  const meta = [themeLabel(deal.theme), [deal.city, deal.country].filter(Boolean).join(", "), deal.foundedYear ? `créée en ${deal.foundedYear}` : "", deal.roundName ? `${deal.roundName}${deal.roundAmountMeur ? ` de ${meur(deal.roundAmountMeur)}` : ""}` : "", deal.preMoneyMeur ? `pré-money ${meur(deal.preMoneyMeur)}` : ""].filter((x) => x && x !== "—");
  const db = await getDb();
  const [team, staffRows] = await Promise.all([db.select().from(schema.users).where(ne(schema.users.role, "invite")), db.select().from(schema.dealStaff).where(eq(schema.dealStaff.dealId, deal.id))]);
  const next = NEXT[deal.stage] ?? null;
  const fresh = Date.now() - deal.createdAt.getTime() < 2 * 60e3;
  const [vehicle, targets] = await Promise.all([vehicleByKey(deal.vehicleKey), targetVehicles()]);
  const checks = vehicle ? eligibility(deal, vehicle) : [];
  // À suivre ou reportée : une pastille à côté de l'étape, le détail en infobulle.
  const [[lastDecision], [mem], noteRows] = await Promise.all([
    db.select().from(schema.decisions).where(eq(schema.decisions.dealId, deal.id)).orderBy(desc(schema.decisions.at)).limit(1),
    db.select().from(schema.companyMemory).where(eq(schema.companyMemory.dealId, deal.id)),
    db.select({ id: schema.notes.id }).from(schema.notes).where(eq(schema.notes.dealId, deal.id)),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const mark = mem?.followUpAt && mem.followUpAt >= today && mem.followUpNote.startsWith(POSTPONED)
    ? { label: `Reporté au ${dateFr(mem.followUpAt)}`, title: mem.followUpNote }
    : lastDecision?.verdict === "suivre" && lastDecision.at >= deal.stageSince
      ? { label: "À suivre", title: [lastDecision.reason, mem?.revisitCondition, mem?.followUpAt ? `relance le ${dateFr(mem.followUpAt)}` : ""].filter(Boolean).join(" · ") || "À suivre" }
      : null;
  const site = deal.website.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <>
      <header className="mb-7">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <LogoButton slug={slug} name={deal.name} src={deal.logoUrl} size={60} hasSite={Boolean(deal.website)} justCreated={fresh} />
        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="flex items-center gap-3 text-xl text-ink">{deal.name}</h1>
            <StageMenu slug={slug} stage={deal.stage} name={deal.name} mark={mark} />
          </div>
          <p className="mt-1 max-w-[70ch] text-md text-ink-2">{analysis?.screening?.one_liner || deal.tagline || "Dossier indexé, en attente d'analyse."}</p>
          <p className="tnum mt-1.5 text-sm text-ink-3">
            {meta.join(" · ")}
            {versions.length > 1 && <> · <Link href={`/deals/${slug}/versions`} className="underline-offset-2 transition-base hover:text-ink hover:underline">{`version ${versions[0].number}`}</Link></>}
          </p>
        </div>
        <Decision slug={slug} stage={deal.stage} trail={path} reject={deal.stage === "passed" ? { reason: deal.rejectReason, by: rejecter, days: path[path.length - 1]?.days ?? 0 } : null} />
      </div>
      <dl className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-line pt-4 text-sm">
        <div className="flex items-center gap-2"><dt className="text-ink-3">Responsables</dt><dd><OwnersMenu slug={slug} team={team.map((u) => ({ id: u.id, name: u.name, title: u.title }))} staff={staffRows.map((r) => r.userId)} owner={deal.ownerId} /></dd></div>
        <div className="flex items-center gap-2"><dt className="text-ink-3">Source</dt><dd className="text-ink">{deal.origin || "—"}</dd></div>
        {site && <div className="flex min-w-0 items-center gap-2"><dt className="text-ink-3">Site</dt><dd className="min-w-0 truncate"><a href={deal.website} target="_blank" rel="noreferrer" className="text-ink hover:underline">{site}</a></dd></div>}
        <div className="flex items-center gap-2"><dt className="text-ink-3">Fonds</dt><dd><VehicleMenu slug={slug} current={deal.vehicleKey} vehicles={targets.map((v) => ({ key: v.key, name: v.name, sub: [STATUS_LABEL[v.status as VehicleStatus], v.vintage ? `millésime ${v.vintage}` : "", v.thesisPublished ? "thèse publiée" : "thèse en préparation"].filter(Boolean).join(" · "), fit: deal.stage === "portfolio" ? null : verdict(eligibility(deal, v)) }))} checks={checks} verdict={vehicle && deal.stage !== "portfolio" ? verdict(checks) : null} /></dd></div>
        <div className="flex items-center gap-2"><dt className="text-ink-3">{deal.stage === "portfolio" ? "Investi" : "Ticket"}</dt><dd><TicketField slug={slug} ticket={deal.ticketMeur} round={deal.roundAmountMeur} /></dd></div>
        {/* Au tri du deck, les boutons Rejeter et Continuer disent déjà la prochaine décision. */}
        {next && deal.stage !== "screening" && <div className="flex items-center gap-2"><dt className="text-ink-3">Prochaine décision</dt><dd className="font-strong text-ink">{next}</dd></div>}
        <div className="ml-auto flex items-center gap-2"><NotesButton slug={slug} name={deal.name} count={noteRows.length} /><ShareButton kind="deal" id={deal.id} /></div>
      </dl>
      {/* Les avis s'ouvrent avec la discussion, en phase 1 ; un dossier refusé garde les siens, en lecture. */}
      {(isWorked(deal.stage) || avis.length > 0) && <Opinions slug={slug} items={avis} canWrite={isWorked(deal.stage) && staffRows.some((r) => r.userId === user.id)} />}
      </header>
      <DealTabs slug={slug} stage={deal.stage} counts={{ claims: analysis?.claims.filter((x) => x.status === "contredite").length, equipe: c.tasks.filter((t) => !t.done).length, docs: docs.length }} />
      {children}
    </>
  );
}
