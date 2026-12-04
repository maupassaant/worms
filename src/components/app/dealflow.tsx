"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { BoardCard } from "@/server/modules/dealflow";
import type { Trail } from "./worm";
import { Worm } from "./worm";
import { Avatar, Badge, Card, CompanyLogo, RoundBadge } from "@/components/ui";
import { BOARD_STAGES } from "@/lib/stages";
import { dateFr, spanFr, stageLabel, themeLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import { setStage } from "@/app/actions";
import { useAction } from "./buttons";
import { ContinueButton, RejectButton, ReopenButton } from "./triage";

type Row = BoardCard & { trail: Trail };
type View = "tableau" | "liste" | "rejets";

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-md border border-line bg-sunken p-0.5">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={cn("flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-sm transition-base", value === o.value ? "bg-raised font-strong text-ink shadow-1" : "text-ink-2 hover:text-ink")}>
          {o.label}
          {o.count !== undefined && o.count > 0 && <span className="tnum text-2xs text-ink-3">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

const Team = ({ people, size = 22 }: { people: BoardCard["staff"]; size?: number }) =>
  people.length === 0 ? null : (
    <span className="flex shrink-0 -space-x-1" title={people.map((p) => p.name).join(", ")}>
      {people.slice(0, 4).map((p) => <span key={p.id} className="rounded-full ring-2 ring-raised"><Avatar name={p.name} size={size} /></span>)}
    </span>
  );

/** Ce que le fonds a investi, rapporté au tour : une jauge fine et « 8 / 22 M€ ». */
function TicketGauge({ ticket, round, invested }: { ticket: number | null; round: number | null; invested?: boolean }) {
  const n = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  if (round === null && ticket === null) return <span className="text-xs text-ink-3">Tour non renseigné</span>;
  const pct = ticket !== null && round ? Math.min(100, (ticket / round) * 100) : 0;
  const title = ticket !== null && round ? `${invested ? "Investi" : "Ticket envisagé"} : ${n(ticket)} M€ sur un tour de ${n(round)} M€ (${Math.round(pct)} %)` : ticket === null ? `Ticket à définir · tour de ${n(round!)} M€` : `${invested ? "Investi" : "Ticket envisagé"} : ${n(ticket)} M€`;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5" title={title}>
      <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <span className={cn("block h-full rounded-full", invested ? "bg-green" : "bg-ink-2")} style={{ width: `${pct}%` }} />
      </span>
      <span className="tnum shrink-0 text-xs text-ink-2">
        {ticket !== null ? <span className="font-strong text-ink">{n(ticket)}</span> : <span className="text-ink-3">—</span>}
        {round !== null && <span className="text-ink-3"> / {n(round)} M€</span>}
        {round === null && ticket !== null && <span className="text-ink-3"> M€</span>}
      </span>
    </span>
  );
}

type DragProps = { dragging: boolean; onDragStart: () => void; onDragEnd: () => void };
const dragAttrs = (d: Row, { onDragStart, onDragEnd }: DragProps) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData("text/plain", d.slug); e.dataTransfer.effectAllowed = "move"; onDragStart(); },
  onDragEnd,
  "data-deal": d.slug,
});

/** Le tri d'un deck reçu, au survol de sa carte ou de sa ligne. */
const Triage = ({ slug, className }: { slug: string; className?: string }) => (
  <span className={cn("absolute z-10 flex gap-1 rounded-md bg-raised opacity-0 shadow-1 transition-base group-hover/card:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 [@media(hover:none)]:shadow-none", className)}>
    <RejectButton slug={slug} compact />
    <ContinueButton slug={slug} compact />
  </span>
);

function DealCard({ d, ...drag }: { d: Row } & DragProps) {
  const fresh = d.stage === "screening";
  return (
    <article {...dragAttrs(d, drag)} className={cn("group/card relative shrink-0 cursor-grab rounded-lg border border-line bg-raised px-3.5 py-3 shadow-1 transition-base hover:border-brand-line hover:shadow-2 active:cursor-grabbing", drag.dragging && "opacity-50")}>
      <div className="flex items-center gap-2.5">
        <CompanyLogo name={d.name} src={d.logoUrl} size={28} />
        <Link href={`/deals/${d.slug}`} draggable={false} className="min-w-0 flex-1 truncate text-sm font-strong text-ink after:absolute after:inset-0">{d.name}</Link>
        {fresh && <Triage slug={d.slug} className="top-2.5 right-2.5 [@media(hover:none)]:static" />}
      </div>
      <p className="mt-2.5 flex items-center justify-between gap-2"><span className="min-w-0 truncate text-xs text-ink-3">{themeLabel(d.theme) || "Secteur à préciser"}</span><RoundBadge name={d.roundName} /></p>
      {d.stage === "portfolio" && d.ticket !== null && <div className="mt-2.5 flex items-center"><TicketGauge ticket={d.ticket} round={d.roundAmount} invested /></div>}
    </article>
  );
}

/** Une ligne de la colonne resserrée : logo et nom ; secteur et ticket en infobulle. */
function DealLine({ d, ...drag }: { d: Row } & DragProps) {
  const n = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const hint = [themeLabel(d.theme), d.stage === "portfolio" && d.ticket !== null ? `${n(d.ticket)}${d.roundAmount ? ` / ${n(d.roundAmount)}` : ""} M€ investis` : ""].filter(Boolean).join(" · ");
  return (
    <article {...dragAttrs(d, drag)} className={cn("group/card relative flex h-10 shrink-0 cursor-grab items-center gap-2.5 rounded-md border border-line bg-raised px-2.5 shadow-1 transition-base hover:border-brand-line active:cursor-grabbing", drag.dragging && "opacity-50")}>
      <CompanyLogo name={d.name} src={d.logoUrl} size={20} />
      <Link href={`/deals/${d.slug}`} draggable={false} title={hint || undefined} className="min-w-0 flex-1 truncate text-sm text-ink after:absolute after:inset-0">{d.name}</Link>
      <RoundBadge name={d.roundName} />
      {d.stage === "screening" && <Triage slug={d.slug} className="right-1.5" />}
    </article>
  );
}

/** Au-delà de DENSE dossiers, une colonne se resserre en liste ; la flèche la déplie en cartes. */
const DENSE = 4;
const PEEK = 8;

export function Dealflow({ rows, canAdd }: { rows: Row[]; canAdd: boolean }) {
  const { run } = useAction();
  const [view, setView] = useState<View>("tableau");
  const hasMine = rows.some((r) => r.mine && r.stage !== "passed");
  const [who, setWho] = useState<"moi" | "tous">(hasMine ? "moi" : "tous");
  // Déplacement optimiste : la carte change de colonne tout de suite, le serveur confirme.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [unfolded, setUnfolded] = useState<Record<string, boolean>>({});
  useEffect(() => setMoved({}), [rows]);
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("vue");
    if (v === "liste" || v === "rejets") setView(v);
  }, []);

  const all = useMemo(() => rows.map((r) => (moved[r.slug] ? { ...r, stage: moved[r.slug] } : r)), [rows, moved]);
  const scope = who === "moi" ? all.filter((r) => r.mine) : all;
  const active = scope.filter((r) => r.stage !== "passed");
  const rejected = scope.filter((r) => r.stage === "passed").sort((a, b) => b.since.localeCompare(a.since));

  const drop = (stage: string) => {
    const slug = drag;
    setDrag(null);
    setOver(null);
    const card = all.find((r) => r.slug === slug);
    if (!slug || !card || card.stage === stage) return;
    setMoved((m) => ({ ...m, [slug]: stage }));
    run(() => setStage(slug, stage), `${card.name} : ${stageLabel(stage)}.`);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Seg label="Vue" value={view} onChange={setView} options={[{ value: "tableau", label: "Tableau" }, { value: "liste", label: "Liste" }, { value: "rejets", label: "Rejets", count: rejected.length }]} />
        <Seg label="Périmètre" value={who} onChange={setWho} options={[{ value: "moi", label: "Mes dossiers" }, { value: "tous", label: "Tous" }]} />
      </div>

      {view === "tableau" && (
        <div className="-mx-2 flex gap-3 overflow-x-auto px-2 pb-4">
          {BOARD_STAGES.map((s) => {
            const cards = active.filter((r) => r.stage === s.key);
            const dense = cards.length > DENSE;
            const full = !dense || unfolded[s.key];
            const props = (d: Row): DragProps => ({ dragging: drag === d.slug, onDragStart: () => setDrag(d.slug), onDragEnd: () => { setDrag(null); setOver(null); } });
            const toggle = () => setUnfolded((u) => ({ ...u, [s.key]: !u[s.key] }));
            return (
              <section key={s.key} data-stage={s.key} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(s.key); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === s.key ? null : o)); }} onDrop={(e) => { e.preventDefault(); drop(s.key); }} className={cn("flex max-h-[calc(100dvh-12rem)] min-h-[420px] w-[264px] shrink-0 flex-col rounded-xl p-2 transition-base xl:w-auto xl:min-w-0 xl:flex-1", over === s.key ? "bg-hover" : "bg-sunken/60")} aria-label={s.label}>
                <h2 className="flex h-8 shrink-0 items-center gap-2 pr-0.5 pl-2 mb-1.5 text-sm font-strong text-ink">
                  {s.label}<span className="tnum text-xs font-normal text-ink-3">{cards.length}</span>
                  {dense && (
                    <button type="button" onClick={toggle} aria-expanded={full} aria-label={full ? `Resserrer ${s.label}` : `Déplier ${s.label}`} title={full ? "Resserrer" : "Déplier"} className="ml-auto flex size-7 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-ink">
                      <ChevronDown size={15} className={cn("transition-transform duration-200", full && "rotate-180")} />
                    </button>
                  )}
                </h2>
                <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 pb-1 [scrollbar-width:thin]">
                  {full ? (
                    cards.map((d) => <DealCard key={d.id} d={d} {...props(d)} />)
                  ) : (
                    <div className="flex shrink-0 flex-col gap-1.5">
                      {cards.slice(0, PEEK).map((d) => <DealLine key={d.id} d={d} {...props(d)} />)}
                      {cards.length > PEEK && (
                        <button type="button" onClick={toggle} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-xs text-ink-3 transition-base hover:bg-hover hover:text-ink">
                          <span className="tnum">{cards.length - PEEK} de plus</span><ChevronDown size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {view === "liste" && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left">{["Société", "Secteur", "Étape", "Tour", "Responsables"].map((h, i) => <th key={h} className={cn("label px-4 py-3 font-normal", i === 0 && "pl-5")}>{h}</th>)}</tr></thead>
            <tbody>
              {[...active].sort((a, b) => a.name.localeCompare(b.name)).map((d) => (
                <tr key={d.id} className="relative border-b border-line transition-base last:border-0 hover:bg-hover">
                  <td className="py-3 pr-4 pl-5">
                    <div className="flex items-center gap-3">
                      <CompanyLogo name={d.name} src={d.logoUrl} size={32} />
                      <div className="min-w-0">
                        <Link href={`/deals/${d.slug}`} className="font-strong text-ink after:absolute after:inset-0">{d.name}</Link>
                        <div className="mt-0.5 max-w-[40ch] truncate text-xs text-ink-2">{d.tagline || "Analyse en attente"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Worm trail={d.trail} size="sm" /><span className="text-ink-2">{stageLabel(d.stage)}</span><span className="tnum whitespace-nowrap text-xs text-ink-3">{spanFr(d.days)}</span></div></td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink-2">{themeLabel(d.theme) || "—"}</td>
                  <td className="w-[180px] px-4 py-3">{d.stage === "portfolio" && d.ticket !== null ? <div className="flex items-center gap-2.5"><RoundBadge name={d.roundName} /><TicketGauge ticket={d.ticket} round={d.roundAmount} invested /></div> : <RoundBadge name={d.roundName} />}</td>
                  <td className="px-4 py-3"><Team people={d.staff} size={24} /></td>
                </tr>
              ))}
              {active.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-ink-3">Aucun dossier en cours.</td></tr>}
            </tbody>
          </table>
        </Card>
      )}

      {view === "rejets" && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left">{["Société", "Motif", "Parcours", "Rejeté par", "Le", ""].map((h) => <th key={h} className="label px-5 py-3 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {rejected.map((d) => (
                <tr key={d.id} className="border-b border-line transition-base last:border-0 hover:bg-hover">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <CompanyLogo name={d.name} src={d.logoUrl} size={32} />
                      <div className="min-w-0">
                        <Link href={`/deals/${d.slug}`} className="font-strong text-ink underline-offset-2 hover:underline">{d.name}</Link>
                        <div className="mt-0.5 max-w-[44ch] truncate text-xs text-ink-2">{d.tagline}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3"><Badge>{d.rejectReason || "Sans motif"}</Badge></td>
                  <td className="px-5 py-3"><Worm trail={d.trail} size="sm" /></td>
                  <td className="px-5 py-3 text-ink-2">{d.rejectedBy ?? "—"}</td>
                  <td className="tnum px-5 py-3 text-ink-3">{dateFr(d.since)}</td>
                  <td className="px-5 py-3 text-right">{canAdd && <ReopenButton slug={d.slug} size="sm" />}</td>
                </tr>
              ))}
              {rejected.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-ink-3">Aucun dossier rejeté.</td></tr>}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
