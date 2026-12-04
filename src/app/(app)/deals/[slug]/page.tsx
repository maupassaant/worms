import Link from "next/link";
import { FileText, MessageSquare } from "lucide-react";
import { loadDeal } from "./data";
import { Badge, EmptyState, Fold, buttonClass } from "@/components/ui";
import { Sources } from "@/components/app/source";
import { DeepDiveButton, DropButton } from "@/components/app/buttons";
import { AnalysisLauncher } from "@/components/app/deal-header";
import { BriefView } from "@/components/app/brief-view";
import { DeckViewer } from "@/components/app/deck-viewer";
import { isLive } from "@/server/env";
import { ASKS, QaPanel } from "@/components/app/qa-panel";
import { FICHE_FIELDS, isWorked, type FicheKey } from "@/lib/schemas";
import { FLAG_CATEGORY_LABEL, SEVERITY_LABEL, dateFr } from "@/lib/format";
import { alreadySeen, VERDICT_LABEL } from "@/server/modules/memory";

/**
 * Aperçu : ce qu'il faut pour décider en une lecture. Ce que fait la société, sa thèse,
 * ses chiffres, son marché, son moat, ce qui la distingue. Puis de quoi creuser : le deck,
 * une question. Le reste se déplie.
 */
const KPIS: FicheKey[] = ["arr", "growth", "gross_margin", "nrr", "runway"];
const BRIEF: { key: FicheKey; label: string; wide?: boolean; also?: FicheKey }[] = [
  { key: "solution", label: "Activité", wide: true, also: "business_model" },
  { key: "thesis", label: "Thèse" },
  { key: "market", label: "Marché" },
  { key: "moat", label: "Technologie et moat" },
  { key: "edge", label: "Différenciation" },
];
const Chevron = () => <svg className="chev mt-1 shrink-0 text-ink-3" width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 3l4 4-4 4" /></svg>;
const TRIM = / (d'abonnements|sur 12 mois.*|sur les abonnements|pour les abonnements)$/;

export default async function OverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { deal, analysis, docs, user } = await loadDeal(slug);
  const s = analysis?.screening;
  const seen = await alreadySeen(user, deal);
  const deckDoc = docs.find((d) => d.category === "deck" && d.status === "indexed") ?? docs.find((d) => (d.format === "pdf" || d.format === "pptx") && d.status === "indexed");
  if (!s)
    return docs.length === 0 ? (
      <EmptyState icon={<FileText size={17} />} title="Deck non reçu" action={<DropButton dealId={deal.id} dealName={deal.name} dealSlug={deal.demoSlug ?? deal.slug} label="Déposer le deck" />}>Le deck s&apos;affichera ici, à lire sur place.</EmptyState>
    ) : (
      // Le deck d'abord : c'est ce qu'on vient lire. L'analyse se lance dessous.
      <div className="space-y-10">
        {deckDoc ? <DeckViewer slug={slug} doc={deckDoc} /> : <EmptyState icon={<FileText size={17} />} title="Deck non reçu" action={<DropButton dealId={deal.id} dealName={deal.name} dealSlug={deal.demoSlug ?? deal.slug} label="Déposer le deck" />}>{`${docs.length} autre${docs.length > 1 ? "s" : ""} pièce${docs.length > 1 ? "s" : ""} dans le dossier.`}</EmptyState>}
        <AnalysisLauncher slug={slug} docs={docs.filter((d) => d.status === "indexed").length} connected={isLive() || Boolean(deal.demoSlug)} website={deal.website} />
      </div>
    );
  const order = { critique: 0, majeur: 1, mineur: 2 } as const;
  const flags = [...s.red_flags].sort((a, b) => order[a.severity] - order[b.severity]);
  const critical = flags.filter((f) => f.severity === "critique").length;
  const groups = [...new Set(FICHE_FIELDS.map((f) => f.group))];
  const field = (k: FicheKey) => s.fiche.find((x) => x.key === k);
  const kpis = KPIS.map((k) => ({ key: k, label: FICHE_FIELDS.find((f) => f.key === k)!.label, f: field(k) })).filter((x) => x.f?.value);
  const docNames = [...new Set(s.fiche.flatMap((f) => f.sources.map((x) => x.docName)))];
  const cross = s.fiche.filter((f) => new Set(f.sources.map((x) => x.docName)).size > 1);
  const deck = docs.find((d) => d.category === "deck") ?? docs[0];
  const talk = isWorked(deal.stage);
  const Discuss = ({ k, label }: { k: string; label: string }) => talk ? <Link href={`/deals/${slug}/equipe?ref=fiche:${k}`} aria-label={`Discuter : ${label}`} title="En parler à l'équipe" className="on-hover text-ink-3 transition-base hover:text-ink"><MessageSquare size={13} /></Link> : null;

  return (
    <div className="space-y-11">
      {seen.length > 0 && (
        <section aria-label="Déjà vu par le fonds" className="rounded-lg border border-line bg-surface px-4 py-3">
          <div className="label mb-1.5">Déjà vu par le fonds</div>
          <ul className="space-y-1">
            {seen.map((x) => (
              <li key={x.personId + x.company.slug} className="text-sm leading-6 text-ink-2">
                <Link href={`/memoire/personnes/${x.personId}`} className="font-strong text-ink hover:underline">{x.person}</Link>
                {` ${x.role ? `(${x.role.toLowerCase()}) ` : ""}figure aussi chez `}
                <Link href={`/memoire/societes/${x.company.slug}`} className="text-ink hover:underline">{x.company.name}</Link>
                {x.decision ? `, ${VERDICT_LABEL[x.decision.verdict]?.toLowerCase() ?? x.decision.verdict} le ${dateFr(x.decision.at)}${x.decision.reason ? ` : ${x.decision.reason.toLowerCase()}` : ""}.` : ", dossier en cours."}
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.brief ? (
        <BriefView brief={s.brief} claims={analysis!.claims} flags={s.red_flags} questions={s.questions} oneLiner={s.one_liner} deckName={deck?.filename ?? null} slug={slug} />
      ) : (
        <>
      <section>
        {kpis.length > 0 && (
          <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-3 xl:grid-cols-5">
            {kpis.map(({ key, label, f }) => {
              // « 11,6 M€ d'abonnements (18,2 M€ affichés dans le deck) » : la valeur d'abord, la nuance dessous.
              const [main, aside] = f!.value.split(/\s*\((.+)\)\s*$/);
              const [head, rest] = main.split(" ; ");
              return (
                <div key={key} data-src className="min-w-0">
                  <dt className="label flex items-center gap-1.5">{label}<Discuss k={key} label={label} /></dt>
                  <dd className="tnum mt-1.5 text-xl font-strong whitespace-nowrap text-ink">{head.replace(TRIM, "")}</dd>
                  <dd className="mt-1 text-xs leading-5 text-ink-3">{aside ?? rest ?? head.match(TRIM)?.[1] ?? f!.detail} <Sources sources={f!.sources} required /></dd>
                </div>
              );
            })}
          </dl>
        )}
      </section>

      <section className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
        {BRIEF.map((b) => {
          const f = field(b.key);
          const also = b.also ? field(b.also) : undefined;
          return (
            <div key={b.key} data-src className={`min-w-0 bg-surface px-6 py-5 ${b.wide ? "md:col-span-2" : ""}`}>
              <div className="label flex items-center gap-1.5"><span className="whitespace-nowrap">{b.label}</span>{f?.value && <Sources sources={[...f.sources, ...(also?.sources ?? [])]} required />}<Discuss k={b.key} label={b.label} /></div>
              {f?.value ? <p className="mt-2 max-w-[62ch] text-md leading-7 text-ink">{f.value}</p> : <p className="mt-2 text-md text-ink-3">Absent des documents</p>}
              {(also?.value || f?.detail) && <p className="mt-1.5 max-w-[62ch] text-sm leading-6 text-ink-3">{[also?.value, f?.detail].filter(Boolean).join(" ")}</p>}
            </div>
          );
        })}
      </section>

        </>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {deck && <a href={`/api/documents/${deck.id}/file`} target="_blank" rel="noreferrer" className={buttonClass({ variant: "secondary" })}><FileText size={15} /> Ouvrir le deck <span className="tnum font-normal text-ink-3">{`${deck.pages} p.`}</span></a>}
          <DropButton dealId={deal.id} dealName={deal.name} dealSlug={deal.demoSlug ?? deal.slug} />
        </div>
        <QaPanel dealId={deal.id} suggestions={[]} history={[]} asks={ASKS} compact />
      </section>

      <section className="space-y-3">
        {s.brief && <h3 className="mb-1 text-lg text-ink">Pour aller plus loin</h3>}
        <Fold title="Points d'attention" count={flags.length} aside={critical > 0 ? <Badge tone="risk" dot>{`${critical} critique${critical > 1 ? "s" : ""}`}</Badge> : undefined}>
          <div className="divide-y divide-line">
            {flags.map((f) => (
              <details key={f.id} className="fold">
                <summary className="flex items-start gap-3 px-5 py-3.5 transition-base hover:bg-hover">
                  <Chevron />
                  <span className="min-w-0 flex-1 text-sm font-strong text-ink">{f.title}</span>
                  <Badge tone={f.severity === "critique" ? "risk" : f.severity === "majeur" ? "warn" : "neutral"} dot>{SEVERITY_LABEL[f.severity]}</Badge>
                </summary>
                <div className="show-src px-5 pt-1 pb-5 pl-11">
                  <p className="max-w-[68ch] text-sm leading-6 text-ink-2">{f.detail}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="text-xs text-ink-3">{FLAG_CATEGORY_LABEL[f.category]}</span>
                    <Sources sources={f.sources} required />
                    <span className="ml-auto flex items-center gap-1">
                      {talk && <Link href={`/deals/${slug}/equipe?ref=flag:${f.id}`} className={buttonClass({ variant: "ghost", size: "sm" })}><MessageSquare size={14} /> En parler</Link>}
                      <DeepDiveButton slug={slug} target={`flag:${f.id}`} />
                    </span>
                  </div>
                </div>
              </details>
            ))}
            {flags.length === 0 && <p className="px-5 py-6 text-center text-sm text-ink-3">Aucun point d&apos;attention relevé.</p>}
          </div>
        </Fold>

        <Fold title={s.brief ? "Analyse détaillée" : "Fiche complète"}>
          <div className="divide-y divide-line">
            {groups.map((g) => (
              <div key={g} className="px-5 py-5">
                <div className="label mb-4">{g}</div>
                <dl className="grid grid-cols-1 gap-x-12 gap-y-5 lg:grid-cols-2">
                  {FICHE_FIELDS.filter((f) => f.group === g).map((f) => {
                    const v = field(f.key);
                    return (
                      <div key={f.key} data-src className="min-w-0">
                        <dt className="flex items-center gap-1 text-xs text-ink-3">{f.label}{v?.value && <Sources sources={v.sources} required />}</dt>
                        <dd className="mt-1">
                          {v?.value ? <span className="tnum text-sm leading-6 text-ink">{v.value}</span> : <span className="text-sm text-ink-3">Non communiqué</span>}
                          {v?.detail && <span className="mt-0.5 block text-xs leading-5 text-ink-3">{v.detail}</span>}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            ))}
          </div>
        </Fold>

        {cross.length > 0 && (
          <Fold title="Ce que chaque document dit" count={cross.length}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="label px-5 py-3 font-normal">Champ</th>
                    {docNames.map((d) => <th key={d} className="label max-w-[220px] px-4 py-3 font-normal">{d.replace(/\.[a-z]+$/i, "").replace(/^\d+_/, "").replace(/_/g, " ")}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {cross.map((f) => (
                    <tr key={f.key} className="border-b border-line align-top last:border-0">
                      <td className="px-5 py-3 font-strong whitespace-nowrap text-ink">{FICHE_FIELDS.find((x) => x.key === f.key)?.label}</td>
                      {docNames.map((d) => {
                        const hits = f.sources.filter((x) => x.docName === d);
                        return (
                          <td key={d} className="max-w-[260px] px-4 py-3">
                            {hits.length ? hits.map((h, i) => <div key={i} data-src className="flex items-start gap-1"><span className="tnum text-xs leading-5 text-ink-2">{h.quote ? `« ${h.quote.length > 80 ? h.quote.slice(0, 80) + "…" : h.quote} »` : "lecture visuelle"}</span><Sources sources={[h]} /></div>) : <span className="text-ink-3">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Fold>
        )}

      </section>
      {deckDoc && <DeckViewer slug={slug} doc={deckDoc} />}
    </div>
  );
}
