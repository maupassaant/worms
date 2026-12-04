import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, MessageSquare } from "lucide-react";
import { requireUser } from "@/server/auth";
import { fundTeam, type TeamDeal } from "@/server/modules/fund";
import { listTeams } from "@/server/modules/teams";
import { Avatar, buttonClass, CompanyLogo, RoundBadge } from "@/components/ui";
import { stageLabel, themeLabel } from "@/lib/format";

export const metadata = { title: "Équipe du fonds" };

/** Fiche d'une personne : ses équipes, ses dossiers en cours et ses participations, parmi ceux ouverts à qui regarde. */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [people, teams] = await Promise.all([fundTeam(user), listTeams()]);
  const p = people.find((x) => x.id === id);
  if (!p) notFound();
  const mine = teams.filter((t) => p.teams.includes(t.id));
  return (
    <>
      <header className="mb-10 flex flex-wrap items-center gap-5">
        <Avatar name={p.name} size={72} src={p.avatarUrl || null} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl text-ink">{p.name}{p.id === user.id && <span className="ml-2 text-md font-normal text-ink-3">vous</span>}</h1>
          <p className="mt-1 text-sm text-ink-2">{p.title}<span className="text-ink-3"> · {p.email}</span></p>
          {mine.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{mine.map((t) => <span key={t.id} className="inline-flex h-6 items-center rounded-full bg-sunken px-2.5 text-xs text-ink-2">{t.name}</span>)}</div>}
        </div>
        {p.id !== user.id && <Link href={`/messages/to/${p.id}`} className={buttonClass({ variant: "secondary" })}><MessageSquare size={14} /> Écrire</Link>}
      </header>
      <div className="space-y-10">
        <Block title="Dossiers en cours" rows={p.active} empty="Aucun dossier en cours." />
        <Block title="Portefeuille" rows={p.portfolio} empty="Aucune participation suivie." />
      </div>
    </>
  );
}

function Block({ title, rows, empty }: { title: string; rows: TeamDeal[]; empty: string }) {
  return (
    <section>
      <h2 className="mb-3 flex items-baseline gap-2 text-md font-strong text-ink">{title}<span className="tnum text-sm font-normal text-ink-3">{rows.length}</span></h2>
      {rows.length ? (
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-1">
          {rows.map((d, i) => (
            <Link key={d.slug} href={d.href} className={`group flex items-center gap-3.5 px-5 py-3 transition-base hover:bg-hover/60 ${i > 0 ? "border-t border-line" : ""}`}>
              <CompanyLogo name={d.name} src={d.logoUrl} size={30} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-strong text-ink">{d.name}</span><span className="block truncate text-xs text-ink-3">{themeLabel(d.theme) || "Secteur à préciser"}</span></span>
              <RoundBadge name={d.roundName} />
              <span className="hidden w-[110px] shrink-0 text-right text-sm text-ink-2 sm:block">{stageLabel(d.stage)}</span>
              <ChevronRight size={16} className="shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong px-5 py-6 text-center text-sm text-ink-3">{empty}</p>
      )}
    </section>
  );
}
