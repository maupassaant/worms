import { Clock, Hash, TriangleAlert } from "lucide-react";
import { Avatar, Badge, Card } from "@/components/ui";
import { Sources } from "./source";
import { RerunButton } from "./deal-header";
import { cn } from "@/lib/cn";
import { monthsAgo } from "@/lib/brief";
import { type Brief, type Claim, type ExternalRef, type RedFlag, type FounderQuestion, type Source } from "@/lib/schemas";

/**
 * Analyse initiale : ce qu'un associate lit avant l'appel. Les faits sourcés, sans avis ni note :
 * les chiffres clés, puis les écarts entre le deck et les sources, l'équipe, le modèle, la traction, l'equity
 * story, la concurrence, le marché et le capital, les risques et les questions pour l'appel.
 * Chaque chiffre porte ses sources : un passage des documents, ou une source publique numérotée.
 */
type Numbered = Map<string, { n: number; ref: ExternalRef }>;

/** Les sources publiques, numérotées dans l'ordre où elles apparaissent. */
function numberExternal(b: Brief, claims: Claim[]): Numbered {
  const map: Numbered = new Map();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k === "external" && Array.isArray(x)) for (const r of x as ExternalRef[]) { if (!map.has(r.url + r.excerpt)) map.set(r.url + r.excerpt, { n: map.size + 1, ref: r }); } else walk(x);
  };
  walk(claims);
  walk(b);
  return map;
}

function Ext({ refs, map }: { refs: ExternalRef[]; map: Numbered }) {
  if (!refs.length) return null;
  return (
    <>
      {refs.map((r) => {
        const n = map.get(r.url + r.excerpt)?.n;
        const internal = r.url.startsWith("/");
        return (
          <a key={r.url + r.excerpt} href={r.url} {...(internal ? {} : { target: "_blank", rel: "noreferrer" })} title={`${r.title} · ${r.publisher}${r.date ? ` · ${r.date}` : ""}\n« ${r.excerpt} »`} className="ml-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-xs border border-line bg-raised px-1 align-[1px] text-2xs font-strong text-ink-2 no-underline transition-base hover:border-brand-line hover:text-brand-ink">
            {n}
          </a>
        );
      })}
    </>
  );
}
const Traced = ({ sources, external, map }: { sources: Source[]; external: ExternalRef[]; map: Numbered }) => (
  <>
    {sources.length > 0 && <Sources sources={sources} />}
    <Ext refs={external} map={map} />
  </>
);

function Title({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <h3 className="mb-4 flex items-center gap-2 text-lg text-ink">
      {children}
      {hint && <span title={hint} className="flex size-4.5 cursor-help items-center justify-center rounded-full border border-line text-2xs text-ink-3">?</span>}
    </h3>
  );
}


export function BriefView({ brief: b, claims, flags, questions, oneLiner, deckName, slug }: { brief: Brief; claims: Claim[]; flags: RedFlag[]; questions: FounderQuestion[]; oneLiner: string; deckName: string | null; slug: string }) {
  const map = numberExternal(b, claims);
  const age = monthsAgo(b.as_of.period);
  const gaps = [...claims].sort((x, y) => (x.status === "contredite" ? -1 : 0) - (y.status === "contredite" ? -1 : 0));
  const order = { critique: 0, majeur: 1, mineur: 2 } as const;
  const risks = [...flags].sort((x, y) => order[x.severity] - order[y.severity]).slice(0, 4);
  const Figure = ({ f }: { f: Brief["key_figures"][number] }) => (
    <div data-src className="min-w-0">
      <dt className="label">{f.label}</dt>
      <dd className="tnum mt-1.5 text-xl font-strong whitespace-nowrap text-ink">{f.value}</dd>
      <dd className="mt-1 text-xs leading-5 text-ink-3">{f.detail} <Traced sources={f.sources} external={f.external} map={map} /></dd>
    </div>
  );

  return (
    <div className="space-y-12">
      {/* La synthèse */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg text-ink">Analyse initiale</h2>
          </div>
          <RerunButton slug={slug} />
        </div>
        <Card className="overflow-hidden">
          <div className="border-l-[3px] border-brand p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="label text-brand-ink">Synthèse des documents</span>
              <span className="text-xs text-ink-3">· screening à partir {deckName ? "du deck et des pièces" : "des pièces"}</span>
              <span className="ml-auto flex flex-wrap gap-1.5"><Badge>{b.stage}</Badge>{b.sectors.map((s) => <Badge key={s}>{s}</Badge>)}</span>
            </div>
            <p className="max-w-[72ch] text-md leading-7 text-ink-2">{oneLiner}</p>
            <p className={cn("mt-4 flex items-center gap-1.5 text-xs", age !== null && age >= 6 ? "text-warn" : "text-ink-3")}><Clock size={12} />{b.as_of.what}{age !== null && age > 0 ? `, il y a ${age} mois` : ""}.</p>
          </div>
        </Card>
      </section>

      {/* Les chiffres clés */}
      {b.key_figures.length > 0 && <dl className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">{b.key_figures.map((f) => <Figure key={f.label} f={f} />)}</dl>}

      {/* Le deck face aux sources */}
      {gaps.length > 0 && (
        <section>
          <Title>Ce que dit le deck, ce que disent les sources</Title>
          <Card className="divide-y divide-line">
            {gaps.map((c) => (
              <div key={c.id} data-src className="grid grid-cols-1 gap-x-8 gap-y-3 px-5 py-4 md:grid-cols-[140px_1fr_1fr]">
                <div className="flex flex-wrap items-start gap-1.5 md:flex-col">
                  <Badge tone={c.status === "contredite" ? "risk" : c.status === "confirmee" ? "green" : "neutral"} dot>{c.status === "contredite" ? "Écart" : c.status === "confirmee" ? "Confirmé" : "Non vérifiable"}</Badge>
                  <span className="text-xs text-ink-3">{{ finance: "Finance", clients: "Clients", equipe: "Équipe", impact: "Impact", marche: "Marché" }[c.category]}</span>
                </div>
                <div><div className="label mb-1">Le deck</div><p className="text-sm leading-6 text-ink">{c.claim} {c.deck_source && <Sources sources={[c.deck_source]} />}</p></div>
                <div><div className="label mb-1">Les sources</div><p className="text-sm leading-6 text-ink-2">{c.explanation}<Ext refs={c.external} map={map} /></p></div>
              </div>
            ))}
          </Card>
        </section>
      )}

      {/* L'équipe */}
      {b.founders.length > 0 && (
        <section>
          <Title>Les fondateurs</Title>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {b.founders.map((f) => (
              <Card key={f.name} data-src className="flex gap-4 p-5">
                <Avatar name={f.name} size={40} />
                <div className="min-w-0">
                  <p className="text-sm font-strong text-ink">{f.name}</p>
                  <p className="text-xs text-ink-3">{f.role}</p>
                  <p className="mt-2 text-sm leading-6 text-ink-2">{f.background} <Traced sources={f.sources} external={f.external} map={map} /></p>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Modèle économique */}
      <section>
        <Title>Modèle économique</Title>
        <p className="mb-4 max-w-[72ch] text-md leading-7 text-ink">{b.model.summary}</p>
        <Card className="divide-y divide-line">
          {b.model.segments.map((x) => (
            <div key={x.buyer} data-src className="px-5 py-4">
              <p className="text-sm text-ink"><span className="font-strong">{x.buyer}</span> : {x.offer} <Traced sources={x.sources} external={x.external} map={map} /></p>
              {x.note && <p className="mt-1 text-xs leading-5 text-ink-3">{x.note}</p>}
            </div>
          ))}
        </Card>
      </section>

      {/* Traction */}
      <section>
        <Title hint="Le réalisé, pas le prévu.">Traction</Title>
        {b.traction.figures.length > 0 && <dl className="mb-4 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">{b.traction.figures.map((f) => <Figure key={f.label} f={f} />)}</dl>}
        <p className="max-w-[72ch] text-sm leading-6 text-ink-2">{b.traction.summary}</p>
      </section>

      {/* Equity story */}
      <section>
        <Title>Equity story</Title>
        {b.equity.figures.length > 0 && <dl className="mb-4 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">{b.equity.figures.map((f) => <Figure key={f.label} f={f} />)}</dl>}
        {b.equity.rounds.length > 0 && (
          <Card className="divide-y divide-line">
            {b.equity.rounds.map((r) => (
              <div key={r.date + r.round} data-src className="grid grid-cols-[110px_1fr] gap-4 px-5 py-3.5 text-sm">
                <span className="tnum text-ink-3">{r.date}</span>
                <span className="text-ink"><span className="font-strong">{r.amount}</span> · {r.round}{r.investors && <span className="text-ink-2"> · {r.investors}</span>} <Traced sources={r.sources} external={r.external} map={map} /></span>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* Concurrence */}
      <section>
        <Title>Concurrence</Title>
        {b.competitors.items.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {b.competitors.items.map((x) => (
              <Card key={x.name} data-src className="p-5">
                <p className="text-sm font-strong text-ink">{x.name}</p>
                {x.website && <p className="text-xs text-ink-3">{x.website}</p>}
                <p className="mt-2 text-sm leading-6 text-ink-2">{x.offer} <Traced sources={x.sources} external={x.external} map={map} /></p>
              </Card>
            ))}
          </div>
        )}
        {b.competitors.note && <p className="mt-3 text-sm text-ink-3">{b.competitors.note}</p>}
      </section>

      {/* Marché et capital */}
      <section>
        <Title>Marché et capital</Title>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card data-src className="p-5">
            <div className="label mb-2">Segment de l&apos;acheteur</div>
            <p className="tnum text-md font-strong text-ink">{b.market.size}{b.market.growth && <span className="font-normal text-ink-2"> · {b.market.growth}</span>}</p>
            <p className="mt-1 text-sm text-ink">{b.market.segment}</p>
            <p className="mt-3 text-sm leading-6 text-ink-2">{b.market.scope}</p>
            <p className="mt-2 text-xs leading-5 text-ink-3">{b.market.method} <Traced sources={b.market.sources} external={b.market.external} map={map} /></p>
          </Card>
          <Card className="p-5">
            <div className="label mb-2 flex items-center gap-2">Levées du secteur <Badge>{{ hausse: "en hausse", baisse: "en baisse", stable: "stable", inconnue: "tendance inconnue" }[b.capital.trend]}</Badge></div>
            <p className="text-sm leading-6 text-ink-2">{b.capital.summary}</p>
            {b.capital.rounds.length > 0 && (
              <ul className="mt-3 space-y-2">
                {b.capital.rounds.map((r) => (
                  <li key={r.company + r.date} data-src className="text-sm text-ink"><span className="font-strong">{r.company}</span> : {r.amount}, {r.round} ; {r.place}, {r.date}{r.investors && <span className="text-ink-3">, avec {r.investors}</span>} <Traced sources={r.sources} external={r.external} map={map} /></li>
                ))}
              </ul>
            )}
            <div className="mt-4 rounded-md border border-line bg-sunken/60 px-4 py-3">
              <p className="text-sm font-strong text-ink">{b.capital.window.title}</p>
              <p className="mt-1 text-sm leading-6 text-ink-2">{b.capital.window.text}</p>
            </div>
          </Card>
        </div>
      </section>

      {/* Risques */}
      {risks.length > 0 && (
        <section>
          <Title>Risques</Title>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {risks.map((f) => (
              <Card key={f.id} data-src className="p-5">
                <p className="flex items-start gap-2 text-sm font-strong text-ink"><TriangleAlert size={14} className={cn("mt-0.5 shrink-0", f.severity === "critique" ? "text-risk" : f.severity === "majeur" ? "text-warn" : "text-ink-3")} />{f.title}</p>
                <p className="mt-1.5 text-sm leading-6 text-ink-2">{f.detail} <Sources sources={f.sources} required /></p>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Questions pour l'appel */}
      {questions.length > 0 && (
        <section>
          <Title>Questions pour l&apos;appel</Title>
          <Card>
            <ol className="divide-y divide-line">
              {questions.slice(0, 5).map((q, i) => (
                <li key={q.rank} className="grid grid-cols-[28px_1fr] gap-x-3 px-5 py-3.5">
                  <span className="tnum pt-0.5 text-sm text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  <p className="text-sm text-ink">{q.question}</p>
                </li>
              ))}
            </ol>
          </Card>
        </section>
      )}

      {map.size > 0 && (
        <details className="fold rounded-lg border border-line bg-surface">
          <summary className="flex items-center gap-3 rounded-lg px-5 py-4 transition-base hover:bg-hover">
            <Hash size={14} className="chev text-ink-3" />
            <span className="text-base font-strong text-ink">Sources publiques <span className="tnum font-normal text-ink-3">{map.size}</span></span>
          </summary>
          <ol className="divide-y divide-line border-t border-line">
            {[...map.values()].map(({ n, ref }) => (
              <li key={n} className="grid grid-cols-[28px_1fr] gap-x-3 px-5 py-3">
                <span className="tnum text-sm text-ink-3">{n}</span>
                <div className="min-w-0">
                  <a href={ref.url} {...(ref.url.startsWith("/") ? {} : { target: "_blank", rel: "noreferrer" })} className="text-sm font-strong text-ink hover:underline">{ref.title}</a>
                  <p className="text-xs text-ink-3">{ref.publisher}{ref.date ? ` · ${ref.date}` : ""}</p>
                  <p className="mt-1 text-sm leading-6 text-ink-2">« {ref.excerpt} »</p>
                </div>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
