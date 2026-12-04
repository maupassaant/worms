import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, FileText, Orbit, SquareArrowOutUpRight } from "lucide-react";
import { loadDeal } from "@/app/(app)/deals/[slug]/data";
import { companyRecord, memoryCompanies } from "@/server/modules/memory";
import { Badge, CompanyLogo, RoundBadge, buttonClass } from "@/components/ui";
import { Sources } from "@/components/app/source";
import { ActivityList, AddPerson, DecisionCell, History, NoteForm, RecordTabs, Revisit, Tags } from "@/components/app/memory";
import { CATEGORY_LABEL, dateFr, themeLabel } from "@/lib/format";
import { FICHE_FIELDS, STAGES } from "@/lib/schemas";
import type { Source } from "@/lib/schemas";

export const metadata = { title: "Fiche société" };

const PROVENANCE: Record<string, string> = { startup: "Startup", fonds: "Fonds", ia: "Worms", tiers: "Tiers" };
const METRICS = ["arr", "growth", "gross_margin", "burn", "headcount", "customers"] as const;

function Field({ label, value, origin, sources }: { label: string; value: string; origin: string; sources?: Source[] }) {
  return (
    <div data-src className="border-t border-line py-3 first:border-t-0">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-ink-2">{label}</span>
        <span className="text-right text-sm text-ink">{value || <span className="text-ink-3">—</span>}</span>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
        <span className="size-1.5 shrink-0 rounded-full border border-ink-3" aria-hidden />
        <span>{origin}</span>
        {sources && sources.length > 0 && <Sources sources={sources} />}
      </div>
    </div>
  );
}

/** La fiche d'une société dans la mémoire du fonds : ce qu'on sait, d'où on le sait, et ce qui a été décidé. */
export default async function CompanyRecordPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, deal, analysis } = await loadDeal(slug);
  const [rec, all] = await Promise.all([companyRecord(deal), memoryCompanies(user)]);
  const i = all.findIndex((c) => c.slug === slug);
  const prev = all[i - 1], next = all[i + 1];
  const created = dateFr(deal.createdAt);
  const fiche = analysis?.screening?.fiche ?? [];
  const metric = (k: string) => fiche.find((f) => f.key === k && f.value);
  const src = (s: Source[]) => (s[0] ? `déclaré · ${s[0].docName}, p. ${s[0].page}` : "déclaré");
  const stage = STAGES.find((s) => s.key === deal.stage)?.label ?? deal.stage;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 text-sm">
        <Link href="/memoire" className="inline-flex items-center gap-1 text-ink-3 transition-base hover:text-ink"><ChevronLeft size={14} />Toutes les sociétés</Link>
        {i >= 0 && (
          <div className="flex items-center gap-1 text-ink-3">
            <span className="tnum mr-1">{`${i + 1} sur ${all.length}`}</span>
            {prev ? <Link href={`/memoire/societes/${prev.slug}`} aria-label="Société précédente" className="flex size-7 items-center justify-center rounded-sm hover:bg-hover hover:text-ink"><ChevronLeft size={15} /></Link> : <span className="size-7" />}
            {next ? <Link href={`/memoire/societes/${next.slug}`} aria-label="Société suivante" className="flex size-7 items-center justify-center rounded-sm hover:bg-hover hover:text-ink"><ChevronRight size={15} /></Link> : <span className="size-7" />}
          </div>
        )}
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <CompanyLogo name={deal.name} src={deal.logoUrl} size={48} />
          <div className="min-w-0">
            <h1 className="text-2xl font-strong text-ink">{deal.name}</h1>
            {deal.tagline && <p className="mt-1 max-w-[62ch] text-[15px] text-ink-2">{deal.tagline}</p>}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {deal.theme && <Badge>{themeLabel(deal.theme)}</Badge>}
              {deal.roundName && <RoundBadge name={deal.roundName} />}
              <Badge>{stage}</Badge>
              {deal.website && <a href={deal.website} target="_blank" rel="noreferrer" className="inline-flex h-5 items-center rounded-full border border-line px-2 text-2xs text-ink-2 hover:text-ink">{deal.website.replace(/^https?:\/\/(www\.)?/, "")}</a>}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/memoire/constellation?focus=${slug}`} className={buttonClass({ variant: "ghost", size: "sm" })}><Orbit size={14} />Constellation</Link>
          {deal.stage === "portfolio" && <Link href={`/portfolio/${slug}`} className={buttonClass({ variant: "ghost", size: "sm" })}>Suivi de portefeuille</Link>}
          <Link href={`/deals/${slug}`} className={buttonClass({ size: "sm" })}><SquareArrowOutUpRight size={14} />Ouvrir le dossier</Link>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(300px,380px)_1fr]">
        <aside className="space-y-4">
          <section className="rounded-xl border border-line bg-surface px-5 py-4">
            <div className="grid grid-cols-[96px_1fr] items-start gap-x-3 gap-y-4">
              <span className="pt-0.5 text-sm text-ink-2">Étiquettes</span>
              <Tags slug={slug} tags={rec.tags} />
              <span className="pt-0.5 text-sm text-ink-2">Décisions</span>
              <div className="space-y-2">
                {rec.decisions.length === 0 && <DecisionCell decision={null} stage={deal.stage} />}
                {rec.decisions.map((d) => (
                  <div key={d.id}>
                    <DecisionCell decision={{ verdict: d.verdict, reason: "", at: d.at }} stage={deal.stage} />
                    <div className="mt-0.5 text-xs text-ink-3">{[d.reason, d.by, dateFr(d.at)].filter(Boolean).join(" · ")}</div>
                  </div>
                ))}
              </div>
              <span className="pt-1 text-sm text-ink-2">Pour revoir</span>
              <Revisit slug={slug} revisit={rec.revisit} followUp={rec.followUp} />
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface px-5 py-2">
            <Field label="Nom" value={deal.legalName || deal.name} origin={`déclaré · Dossier · ${created}`} />
            <Field label="Site" value={deal.website.replace(/^https?:\/\/(www\.)?/, "")} origin={`déclaré · Dossier · ${created}`} />
            <Field label="Création" value={deal.foundedYear ? String(deal.foundedYear) : ""} origin="déclaré · Dossier" />
            <Field label="Ville" value={[deal.city, deal.country].filter(Boolean).join(", ")} origin="déclaré · Dossier" />
            <Field label="Secteur" value={themeLabel(deal.theme)} origin="équipe · Dossier" />
            <Field label="Tour en cours" value={[deal.roundName, deal.roundAmountMeur ? `${deal.roundAmountMeur.toLocaleString("fr-FR")} M€` : ""].filter(Boolean).join(" · ")} origin="déclaré · Dossier" />
            {METRICS.map((k) => { const f = metric(k); return f ? <Field key={k} label={FICHE_FIELDS.find((x) => x.key === k)!.label} value={f.value} origin={src(f.sources)} sources={f.sources} /> : null; })}
          </section>

          <section className="rounded-xl border border-line bg-surface px-5 py-4">
            <h2 className="label mb-3">Personnes</h2>
            <ul className="mb-3 space-y-2.5">
              {rec.people.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3">
                  <Link href={`/memoire/personnes/${p.id}`} className="min-w-0 text-sm text-ink hover:underline">{p.name}<span className="block text-xs text-ink-3">{p.companies.find((c) => c.slug === slug)?.role || p.role}</span></Link>
                  {p.companies.find((c) => c.slug === slug)?.founder && <Badge>Fondateur</Badge>}
                </li>
              ))}
            </ul>
            <AddPerson slug={slug} />
          </section>
        </aside>

        <RecordTabs
          tabs={[
            { key: "historique", label: "Historique", count: rec.history.length, content: <History items={rec.history} /> },
            {
              key: "reunions", label: "Réunions", count: rec.meetings.length,
              content: (
                <div className="space-y-4 p-4">
                  {rec.meetings.length > 0 && (
                    <ul className="divide-y divide-line rounded-lg border border-line">{rec.meetings.map((m) => <li key={m.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><CalendarDays size={14} className="shrink-0 text-ink-3" /><Link href={`/deals/${slug}/documents`} className="min-w-0 truncate text-ink hover:underline">{m.title}</Link><span className="tnum ml-auto shrink-0 text-xs text-ink-3">{dateFr(m.date)}</span></li>)}</ul>
                  )}
                  <div className="rounded-lg border border-dashed border-line-strong px-4 py-4">
                    <div className="flex items-center gap-2"><span className="text-sm font-strong text-ink">Notes de réunion connectées</span><Badge>Bientôt</Badge></div>
                    <p className="mt-1.5 max-w-[68ch] text-sm leading-6 text-ink-2">Les comptes rendus des appels avec {deal.name} arriveront ici depuis l&apos;agenda et l&apos;outil de prise de notes : date, participants, ce qui a été dit et ce qui a été promis, cités comme les autres sources.</p>
                    <p className="mt-2 text-sm text-ink-3">{rec.meetings.length ? "En attendant, les notes saisies à la main sont listées ci-dessus." : "En attendant, une note saisie à la main entre par les documents du dossier."} <Link href={`/deals/${slug}/documents`} className="text-ink-2 underline-offset-2 hover:text-ink hover:underline">Documents du dossier</Link></p>
                  </div>
                </div>
              ),
            },
            { key: "activite", label: "Journal", content: <ActivityList rows={rec.activity} /> },
            {
              key: "notes", label: "Notes", count: rec.notes.length,
              content: (
                <div className="space-y-4 p-4">
                  <NoteForm slug={slug} />
                  {rec.notes.length === 0 ? <p className="py-4 text-center text-sm text-ink-3">Aucune note.</p> : (
                    <ul className="divide-y divide-line">{rec.notes.map((n) => <li key={n.id} className="py-3"><p className="text-sm leading-6 whitespace-pre-line text-ink">{n.text}</p><div className="mt-1 text-xs text-ink-3">{n.by} · {dateFr(n.at)}</div></li>)}</ul>
                  )}
                </div>
              ),
            },
            {
              key: "taches", label: "Tâches", count: rec.tasks.filter((t) => !t.done).length,
              content: rec.tasks.length === 0 ? <p className="px-4 py-8 text-center text-sm text-ink-3">Aucune tâche.</p> : (
                <ul className="divide-y divide-line">{rec.tasks.map((t) => <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className={t.done ? "text-ink-3 line-through" : "text-ink"}>{t.title}</span><span className="ml-auto shrink-0 text-xs text-ink-3">{[t.who, t.due ? dateFr(t.due) : ""].filter(Boolean).join(" · ")}</span></li>)}</ul>
              ),
            },
            {
              key: "fichiers", label: "Fichiers", count: rec.files.length,
              content: rec.files.length === 0 ? <p className="px-4 py-8 text-center text-sm text-ink-3">Aucune pièce.</p> : (
                <ul className="divide-y divide-line">{rec.files.map((f) => <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><FileText size={14} className="shrink-0 text-ink-3" /><Link href={`/deals/${slug}/documents`} className="min-w-0 truncate text-ink hover:underline">{f.title}</Link><span className="ml-auto shrink-0 text-xs text-ink-3">{[CATEGORY_LABEL[f.category] ?? f.category, PROVENANCE[f.provenance] ?? f.provenance, dateFr(f.at)].join(" · ")}</span></li>)}</ul>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
