import Link from "next/link";
import { notFound } from "next/navigation";
import { ne } from "drizzle-orm";
import { Lock } from "lucide-react";
import { requireUser } from "@/server/auth";
import { LOCALE, prefsOf } from "@/server/modules/account";
import { getDb, schema } from "@/server/db/client";
import { vehicleDashboard, STATUS_LABEL, type VehicleStatus } from "@/server/modules/vehicles";
import { Avatar, Badge, buttonClass, CompanyLogo } from "@/components/ui";
import { ThesisForm, VehicleActions } from "@/components/app/fund";
import { thesisRows } from "@/lib/vehicles";
import { cn } from "@/lib/cn";
import { amountM, ago, dateTimeLong, ROLE_LABEL, stageLabel } from "@/lib/format";
import { THEMES } from "@/lib/thesis";

export const dynamic = "force-dynamic";
const TABS = [["", "Vue d'ensemble"], ["portefeuille", "Portefeuille"], ["these", "Thèse"], ["analyses", "Analyses"], ["equipe", "Équipe et droits"]] as const;
const sectorLabel = (k: string) => THEMES.find((t) => t.key === k)?.label ?? k;
const VERDICT: Record<string, [string, "green" | "warn" | "risk" | "neutral"]> = { dans: ["Dans la thèse", "green"], a_verifier: ["À clarifier", "warn"], hors: ["Hors thèse", "risk"], non_evalue: ["Non évalué", "neutral"] };
const ROLE_RIGHTS: Record<string, string> = { partner: "Décide en comité, valide les mémos et les exports.", associate: "Instruit les dossiers et prépare les mémos.", analyste: "Analyse les dossiers et prépare les pièces.", impact: "Revoit la mesure d'impact des dossiers." };

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  return { title: (await params).key };
}

function Section({ title, hint, action, children, className }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-lg text-ink">{title}</h2>{hint && <p className="mt-0.5 text-sm text-ink-3">{hint}</p>}</div>{action}</div>
      {children}
    </section>
  );
}
const Box = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cn("rounded-lg border border-line bg-surface shadow-1", className)}>{children}</div>;
const Empty = ({ children }: { children: React.ReactNode }) => <Box className="px-5 py-5 text-sm text-ink-3">{children}</Box>;

export default async function VehiclePage({ params }: { params: Promise<{ key: string; tab?: string[] }> }) {
  const user = await requireUser();
  const { key, tab: t } = await params;
  const tab = t?.[0] ?? "";
  if (!TABS.some(([k]) => k === tab) || (t?.length ?? 0) > 1 || tab === "analyses") notFound();
  const d = await vehicleDashboard(user, key).catch(() => null);
  const prefs = await prefsOf(user.id);
  const dates = { locale: LOCALE[prefs.lang], tz: prefs.tz };
  if (!d) notFound();
  const v = d.vehicle;
  const initials = v.name.split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const row = { ...v, invested: d.capital.invested, participations: d.capital.participations, lastActivity: v.updatedAt.toISOString() };
  const m = d.metrics;

  let body: React.ReactNode = null;
  if (tab === "") {
    const max = Math.max(1, ...d.funnel.map((f) => f.n));
    const mmax = Math.max(1, ...d.months.map((x) => x.received));
    const fitTotal = Object.values(d.fit).reduce((a, b) => a + b, 0);
    const stats: [string, string, string?][] = [
      ["Decks reçus", String(m.received), `dont ${m.recent} sur 30 jours`],
      ["Analysés par Worms", String(m.analysed)],
      ["Taux de passage", m.passRate === null ? "Non disponible" : `${m.passRate} %`, "passés en instruction"],
      ["Dans la thèse", m.inThesis === null ? "Non disponible" : `${m.inThesis} %`, "des dossiers analysés"],
      ["En due diligence", String(m.dd)],
      ["Questions ouvertes", String(m.questions), "aux fondateurs"],
    ];
    body = (
      <div className="space-y-10">
        <div className="-mt-4 flex justify-end"><Link href="/" className={buttonClass({ variant: "secondary", size: "sm" })}>Voir les dossiers</Link></div>
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface shadow-1 md:grid-cols-3 xl:grid-cols-6">
          {stats.map(([k, val, sub], i) => (
            <div key={k} className={cn("border-line px-5 py-4", i % 2 && "border-l", i >= 2 && "border-t", "md:border-t-0 md:border-l-0", i % 3 && "md:border-l", i >= 3 && "md:border-t", "xl:border-t-0", i && "xl:border-l")}>
              <div className="text-xs text-ink-3">{k}</div>
              <div className={cn("tnum mt-1 text-ink", /^\d/.test(val) ? "text-xl" : "pt-1.5 text-md font-strong")}>{val}</div>
              {sub && <div className="mt-0.5 text-2xs text-ink-3">{sub}</div>}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Section title="Entonnoir">
            <Box className="space-y-4 px-5 py-5">
              {d.funnel.map((f) => (
                <div key={f.label} className="grid grid-cols-[minmax(140px,200px)_1fr_32px] items-center gap-4 text-sm">
                  <span className="text-ink-2">{f.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-ink-2 transition-base" style={{ width: `${(f.n / max) * 100}%` }} /></span>
                  <span className="tnum text-right font-strong text-ink">{f.n}</span>
                </div>
              ))}
            </Box>
          </Section>
          <Section title="Flux mensuel">
            <Box className="px-5 pt-5 pb-4">
              <div className="flex h-[150px] items-end justify-between gap-3">
                {d.months.map((x) => (
                  <div key={x.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${x.received} reçu${x.received > 1 ? "s" : ""}, ${x.instruction} en instruction`}>
                    <span className="relative flex w-full max-w-[28px] flex-1 items-end overflow-hidden rounded-sm bg-sunken">
                      <span className="absolute inset-x-0 bottom-0 rounded-sm bg-line-strong" style={{ height: `${(x.received / mmax) * 100}%` }} />
                      <span className="absolute inset-x-0 bottom-0 rounded-sm bg-ink-2" style={{ height: `${(Math.min(x.instruction, x.received || x.instruction) / mmax) * 100}%` }} />
                    </span>
                    <span className="tnum text-xs font-strong text-ink">{x.received}</span>
                    <span className="text-2xs text-ink-3">{x.label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-4 text-xs text-ink-3"><span className="flex items-center gap-1.5"><span className="size-2 rounded-xs bg-line-strong" />Reçus</span><span className="flex items-center gap-1.5"><span className="size-2 rounded-xs bg-ink-2" />En instruction</span></div>
            </Box>
          </Section>
        </div>
        <Section title="Par secteur">
          <Box className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-line bg-sunken/50 text-left">{["Secteur", "Reçus", "En instruction", "En due diligence", "Dans la thèse"].map((h, i) => <th key={h} className={cn("px-4 py-3 text-xs font-normal text-ink-3", i && "text-right")}>{h}</th>)}</tr></thead>
              <tbody>{d.sectors.length === 0 ? <tr><td colSpan={5} className="px-4 py-5 text-ink-3">Aucun dossier pour ce véhicule.</td></tr> : d.sectors.map((s) => <tr key={s.key} className="border-b border-line last:border-0"><td className="px-4 py-3 text-ink">{s.label}</td>{[s.received, s.instruction, s.dd, s.inThesis].map((n, i) => <td key={i} className="tnum px-4 py-3 text-right text-ink">{n}</td>)}</tr>)}</tbody>
            </table>
          </Box>
        </Section>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Section title="Adéquation à la thèse">
            <Box className="px-5 py-5">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken">
                {fitTotal > 0 && (["dans", "a_verifier", "hors", "non_evalue"] as const).map((k) => <span key={k} style={{ width: `${(d.fit[k] / fitTotal) * 100}%` }} className={cn("h-full", k === "dans" ? "bg-green" : k === "a_verifier" ? "bg-warn" : k === "hors" ? "bg-risk" : "bg-line-strong")} />)}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {(["dans", "a_verifier", "hors", "non_evalue"] as const).map((k) => (
                  <div key={k}><div className="flex items-center gap-1.5 text-xs text-ink-3"><span className={cn("size-2 rounded-xs", k === "dans" ? "bg-green" : k === "a_verifier" ? "bg-warn" : k === "hors" ? "bg-risk" : "bg-line-strong")} />{VERDICT[k][0]}</div><div className="tnum mt-1 text-md font-strong text-ink">{d.fit[k]}</div></div>
                ))}
              </div>
            </Box>
          </Section>
          <Section title={v.thesisPublished ? "Thèse publiée" : "Thèse en préparation"} action={<Link href={`/fund/vehicles/${v.key}/these`} className="text-sm text-ink-2 underline-offset-2 hover:text-ink hover:underline">Modifier</Link>}>
            <Box>{thesisRows(v.thesis, v.currency, sectorLabel).map(([k, x]) => <div key={k} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 border-b border-line px-5 py-3 text-sm last:border-0"><span className="text-xs text-ink-3">{k}</span><span className="text-ink">{x || (k === "Géographies" || k === "Secteurs" ? "Non renseignés" : "Non renseigné")}</span></div>)}</Box>
          </Section>
        </div>
        <Section title="À traiter">
          {d.todo.length === 0 ? <Empty>Rien en attente.</Empty> : (
            <Box className="divide-y divide-line">
              {d.todo.map((x) => (
                <Link key={x.slug} href={`/deals/${x.slug}`} className="flex items-center gap-3 px-5 py-3 text-sm transition-base hover:bg-hover">
                  <CompanyLogo name={x.name} src={x.logoUrl} size={24} />
                  <span className="min-w-0 flex-1 truncate font-strong text-ink">{x.name}</span>
                  <span className="text-xs text-ink-3">{stageLabel(x.stage)} · depuis {ago(x.since).replace(/^il y a /, "")}</span>
                  {x.verdict !== "dans" && <Badge tone={VERDICT[x.verdict][1]}>{VERDICT[x.verdict][0]}</Badge>}
                </Link>
              ))}
            </Box>
          )}
        </Section>
        <Section title="Capital">
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface shadow-1 md:grid-cols-4">
            {([["Capital engagé", amountM(d.capital.committed, v.currency)], ["Investi", amountM(d.capital.invested, v.currency)], ["Participations", String(d.capital.participations)], ["Ticket médian", amountM(d.capital.median, v.currency), d.capital.median === null ? "données insuffisantes" : ""]] as [string, string, string?][]).map(([k, val, sub], i) => (
              <div key={k} className={cn("border-line px-5 py-4", i % 2 && "border-l", i >= 2 && "max-md:border-t", i === 2 && "md:border-l")}><div className="text-xs text-ink-3">{k}</div><div className={cn("tnum mt-1 text-ink", /^\d/.test(val) ? "text-xl" : "pt-1.5 text-md font-strong")}>{val}</div>{sub && <div className="mt-0.5 text-2xs text-ink-3">{sub}</div>}</div>
            ))}
          </div>
        </Section>
        <Section title="Activité récente">
          {d.activity.length === 0 ? <Empty>Aucune activité importante récente.</Empty> : (
            <Box className="divide-y divide-line">{d.activity.slice(0, 8).map((a) => <div key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm"><span className="text-ink">{a.label}{a.n > 1 && <span className="tnum text-ink-3"> × {a.n}</span>}</span>{a.deal && <span className="truncate text-ink-2">{a.deal}</span>}<span className="tnum ml-auto shrink-0 text-xs text-ink-3">{dateTimeLong(a.at, dates)}</span></div>)}</Box>
          )}
        </Section>
      </div>
    );
  }
  if (tab === "portefeuille") {
    body = (
      <div className="space-y-10">
        <Section title="Participations">
          {d.holdings.length === 0 ? <Empty>Aucune participation pour ce véhicule.</Empty> : (
            <Box className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="border-b border-line bg-sunken/50 text-left">{["Société", "Investi", "Détention", "Depuis"].map((h) => <th key={h} className="px-4 py-3 text-xs font-normal text-ink-3">{h}</th>)}</tr></thead>
                <tbody>{d.holdings.map((h) => <tr key={h.dealId} className="relative border-b border-line transition-base last:border-0 hover:bg-hover"><td className="px-4 py-3"><Link href={`/portfolio/${h.slug}`} className="flex items-center gap-2.5 font-strong text-ink after:absolute after:inset-0"><CompanyLogo name={h.name} src={h.logoUrl} size={24} />{h.name}</Link></td><td className="tnum px-4 py-3 text-ink">{amountM(h.investedMeur, v.currency)}</td><td className="tnum px-4 py-3 text-ink-2">{h.ownershipPct !== null ? `${h.ownershipPct.toLocaleString("fr-FR")} %` : "—"}</td><td className="tnum px-4 py-3 text-ink-2">{new Date(h.date).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</td></tr>)}</tbody>
              </table>
            </Box>
          )}
        </Section>
        <Section title="Dossiers pressentis">
          {d.pipeline.length === 0 ? <Empty>Aucun dossier en cours n&apos;est proposé à ce véhicule.</Empty> : (
            <Box className="divide-y divide-line">{d.pipeline.map((x) => <Link key={x.slug} href={`/deals/${x.slug}`} className="flex items-center gap-3 px-5 py-3 text-sm transition-base hover:bg-hover"><CompanyLogo name={x.name} src={x.logoUrl} size={24} /><span className="min-w-0 flex-1 truncate font-strong text-ink">{x.name}</span><span className="text-xs text-ink-3">{stageLabel(x.stage)}</span>{x.verdict !== "dans" && <Badge tone={VERDICT[x.verdict][1]}>{VERDICT[x.verdict][0]}</Badge>}</Link>)}</Box>
          )}
        </Section>
      </div>
    );
  }
  if (tab === "these") {
    body = (
      <div className="space-y-6">
        <ThesisForm vehicleKey={v.key} thesis={v.thesis} published={v.thesisPublished} currency={v.currency} sectors={THEMES.map((x) => ({ key: x.key, label: x.label }))} />
        <p className="text-sm text-ink-3">Les critères de notation et le questionnaire communs aux dossiers sont dans <Link href="/fund/thesis" className="text-ink-2 underline-offset-2 hover:text-ink hover:underline">Thèse du fonds</Link>.</p>
      </div>
    );
  }
  if (tab === "equipe") {
    const db = await getDb();
    const team = await db.select().from(schema.users).where(ne(schema.users.role, "invite"));
    body = (
      <Section title="Équipe et droits">
        <Box className="divide-y divide-line">
          {team.map((p) => (
            <div key={p.id} className="grid grid-cols-1 gap-2 px-5 py-4 md:grid-cols-[minmax(220px,1fr)_2fr] md:items-center">
              <div className="flex items-center gap-3"><Avatar name={p.name} size={32} src={p.avatarUrl || undefined} /><div className="min-w-0"><p className="truncate text-sm font-strong text-ink">{p.name}{p.id === user.id ? <span className="font-normal text-ink-3"> · vous</span> : null}</p><p className="truncate text-xs text-ink-3">{p.title}</p></div></div>
              <p className="text-sm text-ink-2"><span className="text-ink">{ROLE_LABEL[p.role] ?? p.role}</span> · {ROLE_RIGHTS[p.role] ?? "Lecture."}</p>
            </div>
          ))}
        </Box>
        <p className="mt-3 text-sm"><Link href="/fund/team#droits" className="text-ink-2 underline-offset-2 hover:text-ink hover:underline">Droits par rôle</Link></p>
      </Section>
    );
  }

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-solid text-sm font-strong text-ink-inverse" aria-hidden>{initials}</span>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xl text-ink">{v.name}<span className={cn("inline-flex items-center gap-1.5 text-xs font-normal", v.status === "actif" ? "text-green-ink" : "text-ink-3")}><span className={cn("size-1.5 rounded-full", v.status === "actif" ? "bg-green" : "bg-ink-3")} />{STATUS_LABEL[v.status as VehicleStatus] ?? v.status}</span></h1>
          <p className="tnum mt-0.5 text-sm text-ink-3">{[v.currency, v.vintage ? `millésime ${v.vintage}` : "", v.period || "Période non renseignée"].filter(Boolean).join(" · ")}</p>
        </div>
        <VehicleActions vehicle={{ ...row, createdAt: undefined, updatedAt: undefined, createdBy: undefined } as never} />
      </header>
      <nav aria-label="Sections du véhicule" className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([k, l]) => k === "analyses" ? (
          <span key={k} aria-disabled="true" title="Pas encore disponible" className="flex h-10 cursor-default items-center gap-1.5 px-3 text-sm whitespace-nowrap text-ink-3/70">{l}<Lock size={11} /></span>
        ) : (
          <Link key={k} href={`/fund/vehicles/${v.key}${k ? `/${k}` : ""}`} aria-current={tab === k ? "page" : undefined} className={cn("relative flex h-10 items-center px-3 text-sm whitespace-nowrap transition-base", tab === k ? "font-strong text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand" : "text-ink-2 hover:text-ink")}>{l}</Link>
        ))}
      </nav>
      {body}
      {tab === "" && v.sourceUrl ? <p className="mt-10 text-xs text-ink-3">Engagement et millésime : <a href={v.sourceUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-ink hover:underline">{v.sourceLabel}</a>. Le reste de la fiche est une donnée de démonstration.</p> : null}
    </>
  );
}
