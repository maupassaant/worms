import Link from "next/link";
import { CalendarDays, TriangleAlert } from "lucide-react";
import { requireUser } from "@/server/auth";
import { listDeals } from "@/server/modules/deals";
import { companyView } from "@/server/modules/portfolio";
import { EVENT_KINDS, portfolioCards } from "@/server/modules/news";
import { holdings } from "@/server/modules/vehicles";
import { CompanyLogo, EmptyState, PageHeader, RoundBadge } from "@/components/ui";
import { currentScope } from "@/server/scope";
import { ago, dayFr, inDaysFr, themeLabel } from "@/lib/format";

export const metadata = { title: "Portefeuille" };

const m = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const pill = "inline-flex h-5 shrink-0 items-center rounded-full border border-line px-2 text-2xs whitespace-nowrap text-ink-2";

/** Le portefeuille du périmètre choisi sous le logo : le fonds entier, ou un véhicule avec ce qu'il y a investi. */
export default async function PortfolioPage() {
  const user = await requireUser();
  const deals = await listDeals(user);
  const all = await portfolioCards(deals.map((d) => d.id), async (id) => (await companyView(id))?.alerts.filter((a) => a.level === "risk").length ?? 0);
  const held = await holdings(all.map((c) => c.dealId));
  const current = await currentScope();
  const cards = current ? all.filter((c) => held.some((h) => h.dealId === c.dealId && h.vehicleKey === current)) : all;
  // Investi : par le véhicule choisi, sinon par l'ensemble des véhicules (à défaut, le ticket du dossier).
  const invested = (dealId: string, fallback: number | null) => {
    const hs = held.filter((h) => h.dealId === dealId && (!current || h.vehicleKey === current));
    return hs.length ? hs.reduce((a, h) => a + h.investedMeur, 0) : current ? null : fallback;
  };
  return (
    <>
      <PageHeader title="Portefeuille" />
      {cards.length === 0 ? (
        <EmptyState title={current ? "Aucune participation dans ce véhicule" : "Aucune société en portefeuille"}>{current ? "Les participations de ce véhicule apparaîtront ici dès le premier investissement." : "Une société entre ici quand son dossier passe en portefeuille ou qu'un reporting y est déposé."}</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 min-[1680px]:grid-cols-4">
          {cards.map((c) => {
            const inv = c.status === "participation" ? invested(c.dealId, c.ticket) : null;
            return (
              <Link key={c.slug} href={`/portfolio/${c.slug}`} className="group flex flex-col rounded-lg border border-line bg-surface shadow-1 transition-base hover:border-brand-line hover:shadow-2">
                <div className="p-5 pb-4">
                  <div className="flex items-center gap-3">
                    <CompanyLogo name={c.name} src={c.logoUrl} size={40} />
                    <h3 className="min-w-0 flex-1 truncate text-md text-ink">{c.name}</h3>
                    {c.alerts > 0 && <span className="inline-flex shrink-0 items-center gap-1 text-xs font-strong text-risk" title={`${c.alerts} alerte${c.alerts > 1 ? "s" : ""} au dernier reporting`}><TriangleAlert size={12} />{c.alerts}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <RoundBadge name={c.roundName} />
                    {inv !== null ? (
                      <span className={`${pill} tnum`} title={c.roundAmount ? `${m(inv)} M€ investis sur un tour de ${m(c.roundAmount)} M€` : `${m(inv)} M€ investis`}>
                        <span className="font-strong text-ink">{m(inv)}</span>{c.roundAmount ? <>&nbsp;/ {m(c.roundAmount)} M€</> : <>&nbsp;M€</>}
                      </span>
                    ) : c.status !== "participation" ? <span className={pill}>Suivi des reportings</span> : null}
                    {themeLabel(c.theme) && <span className={pill}>{themeLabel(c.theme)}</span>}
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-ink-2">{c.tagline}</p>
                </div>
                <div className="mt-auto grid gap-3 border-t border-line px-5 py-4">
                  <div className="flex items-start gap-2.5">
                    <CalendarDays size={15} className={c.next ? "mt-0.5 shrink-0 text-brand" : "mt-0.5 shrink-0 text-ink-3"} />
                    {c.next ? (
                      <div className="min-w-0 text-sm">
                        <span className="font-strong text-ink">Board {dayFr(c.next.date)}</span> <span className="tnum text-ink-3">· {inDaysFr(c.next.inDays)}</span>
                        {c.next.place && <div className="truncate text-xs text-ink-3">{c.next.place}</div>}
                      </div>
                    ) : (
                      <span className="text-sm text-ink-3">Aucun board prévu</span>
                    )}
                  </div>
                  {c.latest && (
                    <div className="min-w-0 border-l-2 border-line pl-3 transition-base group-hover:border-brand-line">
                      <div className="label">{EVENT_KINDS[c.latest.kind]} · {ago(c.latest.date)}</div>
                      <p className="mt-0.5 line-clamp-2 text-sm text-ink">{c.latest.title}</p>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
