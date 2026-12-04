import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, MapPin, TriangleAlert } from "lucide-react";
import { eq } from "drizzle-orm";
import { isMember, requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { companyView, formatKpi, existingLpSynthesis, missingKpis, periodLabel, type Covenant } from "@/server/modules/portfolio";
import { approval } from "@/server/modules/workspace";
import { Badge, Card, EmptyState, Fold, SectionTitle, Sparkline } from "@/components/ui";
import { companyFeed } from "@/server/modules/news";
import { holdings, vehicleByKey } from "@/server/modules/vehicles";
import { AddEvent, RemoveEvent } from "@/components/app/news";
import { LogoButton } from "@/components/app/deal-header";
import { EVENT_KIND_LABEL, ago, dateFr, dayFr, inDaysFr, meur, themeLabel } from "@/lib/format";
import { MappingValidator } from "@/components/app/mapping";
import { Sources } from "@/components/app/source";
import { Blocks } from "@/components/app/memo-editor";
import { DropButton, ExportGate } from "@/components/app/buttons";
import { LpRegenerate } from "@/components/app/lp";
import { TrendChart } from "@/components/app/trend-chart";
import { KPI_CATALOG } from "@/lib/schemas";

export const metadata = { title: "Société" };

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser();
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, slug));
  if (!deal || !(await isMember(user.id, deal.id))) notFound();
  const v = await companyView(deal.id);
  if (!v) notFound();
  const period = v.periods[v.periods.length - 1];
  // Lecture seule : afficher la page ne génère rien (la synthèse se prépare au bouton).
  const lp = period ? await existingLpSynthesis(deal.id) : null;
  const subject = `${deal.id}:${period ?? ""}`;
  const [okLp, okReq] = await Promise.all([approval(deal.id, "lp_synthesis", subject), approval(deal.id, "data_request", subject)]);
  const kpiLabel = (k: string) => (k === "impact_primary" ? v.company.impactKpiLabel : KPI_CATALOG.find((x) => x.key === k)?.label ?? k);
  const shown = KPI_CATALOG.filter((k) => v.series[k.key]?.length);
  const charts = [...shown.filter((k) => ["arr", "cash"].includes(k.key)), ...shown.filter((k) => !["arr", "cash"].includes(k.key))].filter((k) => v.series[k.key].length >= 2).slice(0, 2);
  const missing = missingKpis(v);
  const covenants = (v.company.covenants ?? []) as Covenant[];
  const sampleSlug = deal.demoSlug ?? deal.slug;
  const feed = await companyFeed(deal.id);
  const facts = [themeLabel(deal.theme), deal.city, v.company.status === "participation" ? `Participation depuis ${v.company.investedAt ? dateFr(v.company.investedAt) : "—"}` : "Suivi des reportings", v.company.ticketMeur ? `ticket ${meur(v.company.ticketMeur)}` : null, v.company.ownershipPct ? `${v.company.ownershipPct.toLocaleString("fr-FR")} % du capital` : null].filter(Boolean);
  const reportingOpen = v.pending.length > 0 || v.alerts.length > 0;
  const held = await holdings([deal.id]);
  const vehs = await Promise.all(held.map((h) => vehicleByKey(h.vehicleKey)));
  return (
    <>
      <header className="mb-10 flex flex-wrap items-start gap-x-5 gap-y-4">
        <LogoButton slug={slug} name={deal.name} src={deal.logoUrl} size={60} hasSite={Boolean(deal.website)} justCreated={false} />
        <div className="min-w-[220px] flex-1">
          <h1 className="page-title text-xl text-ink">{deal.name}</h1>
          <p className="mt-5 max-w-[70ch] text-md text-ink-2">{deal.tagline}</p>
          <p className="tnum mt-1 text-sm text-ink-3">{facts.join(" · ")}</p>
          {held.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
              <span className="text-ink-3">Détenue via</span>
              {held.map((h, i) => { const veh = vehs[i]; return <Link key={h.vehicleKey} href={`/fund/vehicles/${h.vehicleKey}`} className="tnum inline-flex items-center gap-1.5 rounded-full border border-line bg-raised px-2.5 py-0.5 text-xs text-ink transition-base hover:border-brand-line">{veh?.name ?? h.vehicleKey}<span className="text-ink-3">{veh?.vintage ? `${veh.vintage} · ` : ""}{h.investedMeur.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M€</span></Link>; })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3"><Link href={`/memoire/societes/${slug}`} className="text-sm text-ink-2 hover:text-ink hover:underline">Fiche mémoire</Link><Link href={`/deals/${slug}`} className="text-sm text-ink-2 hover:text-ink hover:underline">Voir le dossier</Link><DropButton dealId={deal.id} dealName={deal.name} dealSlug={sampleSlug} label="Reporting" /></div>
      </header>
      <div className="space-y-10">
        {v.pending.map((p) => <MappingValidator key={p.reportId} slug={slug} report={p} period={periodLabel(p.period)} kpis={KPI_CATALOG.map((k) => ({ key: k.key, label: kpiLabel(k.key) }))} />)}

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.6fr]">
          <div>
            <SectionTitle action={<AddEvent slug={slug} kind="board" label="Board" variant="ghost" />}>Prochain board</SectionTitle>
            {feed.next ? (
              <Card className="overflow-hidden">
                <div className="border-l-[3px] border-brand p-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-strong text-ink first-letter:uppercase">{dayFr(feed.next.date)}</span>
                    <span className="tnum shrink-0 text-sm text-ink-3">{inDaysFr(feed.next.inDays)}</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-2">{feed.next.title}</p>
                  {feed.next.place && <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-2"><MapPin size={14} className="text-ink-3" />{feed.next.place}</p>}
                  {feed.next.body && (
                    <div className="mt-4 border-t border-line pt-3">
                      <div className="label mb-1.5">Ordre du jour</div>
                      <p className="text-sm leading-6 whitespace-pre-line text-ink">{feed.next.body}</p>
                    </div>
                  )}
                </div>
              </Card>
            ) : (
              <Card className="flex items-center gap-3 p-5 text-sm text-ink-3"><CalendarDays size={16} />Aucun board prévu</Card>
            )}
            {feed.boards.filter((b) => b.id !== feed.next?.id && b.inDays < 0).length > 0 && (
              <div className="mt-4">
                <div className="label mb-2">Boards précédents</div>
                <ul className="space-y-1.5">
                  {feed.boards.filter((b) => b.id !== feed.next?.id && b.inDays < 0).reverse().map((b) => (
                    <li key={b.id} data-src className="flex items-baseline gap-2 text-sm" title={b.body || undefined}>
                      <span className="tnum w-24 shrink-0 text-ink-3">{dateFr(b.date)}</span>
                      <span className="min-w-0 flex-1 truncate text-ink-2">{b.title}{b.place ? ` · ${b.place}` : ""}</span>
                      {b.manual && <RemoveEvent slug={slug} id={b.id} />}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <SectionTitle count={feed.items.filter((i) => i.kind !== "board").length} action={<AddEvent slug={slug} label="Nouvelle" />}>Nouvelles</SectionTitle>
            {feed.items.filter((i) => i.kind !== "board").length === 0 ? (
              <EmptyState title="Aucune nouvelle">Les reportings, notes de réunion et emails rattachés au dossier s&apos;affichent ici.</EmptyState>
            ) : (
              <Card>
                <ol className="divide-y divide-line">
                  {feed.items.filter((i) => i.kind !== "board").map((i) => (
                    <li key={i.id} data-src className="grid grid-cols-[92px_1fr_auto] gap-x-4 px-5 py-4">
                      <div className="pt-0.5">
                        <div className="label text-ink-2">{EVENT_KIND_LABEL[i.kind]}</div>
                        <div className="tnum mt-0.5 text-xs text-ink-3" title={dateFr(i.date)}>{ago(i.date)}</div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-strong text-ink">{i.title}</p>
                        {i.body && <p className="mt-1 text-sm leading-6 text-ink-2">{i.body}</p>}
                        {i.source.label && (
                          <p className="mt-1.5 text-xs text-ink-3">
                            {i.source.url ? <a href={i.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline">{i.source.label}<ArrowUpRight size={11} /></a> : i.source.href ? <Link href={i.source.href} className="hover:text-ink hover:underline">{i.source.label}</Link> : i.source.label}
                          </p>
                        )}
                      </div>
                      <div>{i.manual && <RemoveEvent slug={slug} id={i.id} />}</div>
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </div>
        </section>

        <Fold title="Reporting et indicateurs" count={v.reports.length} open={reportingOpen} aside={v.alerts.length ? <Badge tone={v.alerts.some((a) => a.level === "risk") ? "risk" : "warn"}><TriangleAlert size={11} /> {v.alerts.length}</Badge> : undefined}>
          <div className="space-y-10 p-5">
          {v.alerts.length > 0 && (
            <section>
              <SectionTitle count={v.alerts.length}>Alertes</SectionTitle>
              <Card className="divide-y divide-line">
                {v.alerts.map((a, i) => (
                  <div key={i} data-src className="flex items-start gap-3 px-5 py-3">
                    <TriangleAlert size={15} className={`mt-0.5 shrink-0 ${a.level === "risk" ? "text-risk" : "text-warn"}`} />
                    <p className="min-w-0 flex-1 text-sm leading-6 text-ink">{a.message} {a.source && <Sources sources={[a.source]} />}</p>
                    <Badge tone={a.kind === "covenant" ? "risk" : "neutral"}>{a.kind === "covenant" ? "Engagement d'impact" : "Budget"}</Badge>
                  </div>
                ))}
              </Card>
            </section>
          )}

          {charts.length > 0 && (
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {charts.map((k) => (
                <TrendChart key={k.key} title={kpiLabel(k.key)} lowerIsBetter={!k.higherIsBetter} points={v.series[k.key].map((p) => ({ label: periodLabel(p.period), value: p.value, valueText: formatKpi(k.key, p.value, v.company.impactKpiUnit), budget: p.budget, budgetText: p.budget === null ? null : formatKpi(k.key, p.budget, v.company.impactKpiUnit) }))} />
              ))}
            </section>
          )}

          {shown.length === 0 ? (
            <EmptyState title="Aucun indicateur intégré">Validez le mapping en attente ou déposez un reporting.</EmptyState>
          ) : (
            <section>
              <SectionTitle>Indicateurs normalisés</SectionTitle>
              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left">
                      <th className="label px-5 py-3 font-normal">Indicateur</th>
                      <th className="label px-3 py-3 font-normal">Tendance</th>
                      {v.periods.map((p) => <th key={p} className="label px-4 py-3 text-right font-normal">{periodLabel(p)}</th>)}
                      <th className="label px-4 py-3 text-right font-normal">Budget {period && periodLabel(period)}</th>
                      <th className="label px-5 py-3 font-normal">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((k) => {
                      const pts = v.series[k.key];
                      const last = pts[pts.length - 1];
                      const alert = v.alerts.find((a) => a.kpi === k.key);
                      return (
                        <tr key={k.key} data-src className="border-b border-line last:border-0">
                          <td className="px-5 py-3"><span className="font-strong text-ink">{kpiLabel(k.key)}</span><span className="block text-xs text-ink-3">« {last.sourceLabel} »</span></td>
                          <td className="px-3 py-1.5"><Sparkline values={pts.map((p) => p.value)} width={88} height={28} /></td>
                          {v.periods.map((p) => {
                            const pt = pts.find((x) => x.period === p);
                            return <td key={p} className={`tnum px-4 py-3 text-right ${p === period ? "font-strong text-ink" : "text-ink-2"}`}>{pt ? formatKpi(k.key, pt.value, v.company.impactKpiUnit) : <span className="text-ink-3">—</span>}</td>;
                          })}
                          <td className={`tnum px-4 py-3 text-right ${alert ? (alert.level === "risk" ? "text-risk" : "text-warn") : "text-ink-3"}`}>{last.budget !== null ? formatKpi(k.key, last.budget, v.company.impactKpiUnit) : "—"}</td>
                          <td className="px-5 py-3">{last.source && <Sources sources={[last.source]} />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </section>
          )}

          {covenants.length > 0 && (
            <section>
              <SectionTitle>Engagements d&apos;impact</SectionTitle>
              <Card className="divide-y divide-line">
                {covenants.map((c) => {
                  const pt = v.series[c.kpi]?.[v.series[c.kpi].length - 1];
                  const ok = pt ? (c.operator === ">=" ? pt.value >= c.threshold : pt.value <= c.threshold) : null;
                  return (
                    <div key={c.kpi} className="flex items-center justify-between gap-4 px-5 py-3">
                      <span className="text-sm text-ink">{c.label} : seuil {c.operator === ">=" ? "minimal" : "maximal"} de <span className="tnum font-strong">{c.threshold.toLocaleString("fr-FR")} {c.unit}</span></span>
                      {ok === null ? <Badge>Donnée non transmise</Badge> : ok ? <Badge tone="green" dot>Tenu · {pt!.value.toLocaleString("fr-FR")} {c.unit}</Badge> : <Badge tone="risk" dot>Non tenu · {pt!.value.toLocaleString("fr-FR")} {c.unit}</Badge>}
                    </div>
                  );
                })}
              </Card>
            </section>
          )}

          {!lp && period && (
            <section>
              <SectionTitle action={<LpRegenerate slug={slug} first />}>Synthèse LP</SectionTitle>
              <Card className="px-6 py-5 text-sm text-ink-3">Pas encore de synthèse pour ce trimestre.</Card>
            </section>
          )}
          {lp && (
            <section>
              <SectionTitle action={<div className="flex items-center gap-3"><LpRegenerate slug={slug} /><ExportGate slug={slug} kind="lp_synthesis" approved={okLp} what="la synthèse" exports={[{ label: "Synthèse DOCX", href: `/api/export/lp/${slug}` }]} /></div>}>Synthèse LP <span className="ml-1 text-xs font-normal text-ink-3">{lp.mode === "live" ? "modèle" : lp.mode === "demo" ? "précalculé" : "gabarit, sans modèle"}</span></SectionTitle>
              <Card className="p-6"><Blocks blocks={lp.blocks} /></Card>
            </section>
          )}

          <section>
            <SectionTitle count={missing.length} action={<ExportGate slug={slug} kind="data_request" approved={okReq} what="la demande" exports={[{ label: "Demande de données DOCX", href: `/api/export/data-request/${slug}` }]} />}>Données à demander</SectionTitle>
            <Card className="flex flex-wrap gap-1.5 p-5">{missing.length ? missing.map((m) => <Badge key={m.key}>{m.label}</Badge>) : <span className="text-sm text-ink-3">Tous les indicateurs du schéma sont couverts.</span>}</Card>
          </section>

          <section>
            <SectionTitle count={v.mappings.filter((m) => m.validatedAt).length}>Mapping mémorisé</SectionTitle>
            <Card className="overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line text-left">{["Libellé du reporting", "Indicateur normalisé", "Conversion", "Origine", "État"].map((h) => <th key={h} className="label px-5 py-2.5 font-normal">{h}</th>)}</tr></thead>
                <tbody>
                  {v.mappings.map((m) => (
                    <tr key={m.id} className="border-b border-line last:border-0">
                      <td className="px-5 py-2.5 text-ink">{m.sourceLabel}</td>
                      <td className="px-5 py-2.5 text-ink-2">{m.kpi === "ignore" ? "ignoré" : kpiLabel(m.kpi)}</td>
                      <td className="tnum px-5 py-2.5 text-ink-3">{m.multiplier === 1 ? "aucune" : `× ${m.multiplier.toLocaleString("fr-FR")}`}</td>
                      <td className="px-5 py-2.5 text-ink-3">{m.origin === "humain" ? "validé par un humain" : m.origin === "modele" ? "proposé par le modèle" : "proposé par règles"}</td>
                      <td className="px-5 py-2.5">{m.validatedAt ? <Badge tone="green" dot>Mémorisé</Badge> : <Badge tone="warn" dot>À valider</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </section>
          </div>
        </Fold>
      </div>
    </>
  );
}
