import Link from "next/link";
import { ne } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { listDeals } from "@/server/modules/deals";
import { todayItems, weeklyDigest } from "@/server/modules/today";
import { LOCALE, prefsOf } from "@/server/modules/account";
import { CompanyLogo, PageHeader } from "@/components/ui";
import { stageLabel } from "@/lib/format";
import { Segmented } from "@/components/ui";
import { NewTask, TodayList } from "@/components/app/today";

export const metadata = { title: "Priorités" };

/** Ce qui attend une action : mes priorités, ou celles de toute l'équipe. */
export default async function PrioritiesPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const user = await requireUser();
  const team = (await searchParams).vue === "equipe";
  const [{ items }, deals, db] = await Promise.all([todayItems(user), listDeals(user), getDb()]);
  const users = await db.select().from(schema.users).where(ne(schema.users.role, "invite"));
  const shown = team ? items : items.filter((i) => i.mine);
  const prefs = await prefsOf(user.id);
  const week = prefs.weekly ? await weeklyDigest(user) : null;
  return (
    <>
      <PageHeader title="Priorités" actions={<NewTask label="Ajouter une tâche" variant="primary" deals={deals.map((d) => ({ slug: d.slug, name: d.name }))} team={users.map((u) => ({ id: u.id, name: u.name }))} me={user.id} />} />
      {week && (
        <section aria-label="Récapitulatif hebdomadaire" className="mb-8 rounded-lg border border-line bg-surface shadow-1">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-3.5">
            <h2 className="text-md font-strong text-ink">Votre semaine</h2>
            <span className="tnum text-xs text-ink-3">depuis le {new Date(week.from).toLocaleDateString(LOCALE[prefs.lang], { day: "numeric", month: "long", timeZone: prefs.tz })}</span>
          </header>
          <div className="grid grid-cols-2 md:grid-cols-4">
            {([["Decks reçus", week.received], ["Dossiers qui ont avancé", week.moved], ["Rejets", week.rejected], ["Mes tâches sous 7 jours", week.myTasks]] as [string, number][]).map(([k, n], i) => (
              <div key={k} className={`border-line px-5 py-3.5 ${i % 2 ? "border-l" : ""} ${i >= 2 ? "max-md:border-t md:border-l" : ""}`}><div className="text-xs text-ink-3">{k}</div><div className="tnum mt-0.5 text-lg text-ink">{n}</div></div>
            ))}
          </div>
          {week.movedDeals.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
              {week.movedDeals.map((d) => <Link key={d.slug} href={`/deals/${d.slug}`} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-raised pr-2.5 pl-1 text-xs text-ink-2 transition-base hover:border-brand-line hover:text-ink"><CompanyLogo name={d.name} src={d.logoUrl} size={18} className="rounded-full" />{d.name}<span className="text-ink-3">· {stageLabel(d.stage)}</span></Link>)}
            </div>
          )}
        </section>
      )}
      <TodayList
        team={team}
        scope={<Segmented label="Périmètre" items={[{ href: "/today/priorites", label: "Mes priorités", count: items.filter((i) => i.mine).length, active: !team }, { href: "/today/priorites?vue=equipe", label: "Équipe", count: items.length, active: team }]} />}
        rows={shown.map((i) => ({ id: i.id, kind: i.kind, tag: i.tag, title: i.title, deal: i.deal, slug: i.slug, logo: i.logo, href: i.href, due: i.due, late: i.late, who: i.who, taskId: i.taskId, from: i.from }))}
      />
    </>
  );
}
