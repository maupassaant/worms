"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { CalendarClock, Check, ChevronDown, Eye, Globe, Loader, RefreshCw, Sparkles, X } from "lucide-react";
import { Avatar, Badge, Button, CompanyLogo } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useAction } from "./buttons";
import { DecisionDialog, type DecisionKind } from "./triage";
import { followJob, Stepper, type Job } from "./upload";
import { fetchLogo, launchAnalysis, removeLogo, setStage, setTicket, setVehicle, staffDeal } from "@/app/actions";
import { stageLabel } from "@/lib/format";

const STAGES = ["screening", "phase1", "phase2", "dd", "portfolio"];
export const menu = "z-50 min-w-[220px] animate-pop-in rounded-lg border border-line bg-surface p-1.5 shadow-3";
export const item = "flex cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-hover";

/**
 * Menus de l'en-tête : ils s'ouvrent au survol de la souris et restent ouverts tant que le pointeur
 * est sur le bouton ou sur la liste ; au clic, au toucher et au clavier ils se comportent comme un menu.
 */
function useHoverMenu() {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const later = (v: boolean, ms: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(v), ms); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const mouse = (e: PointerEvent) => e.pointerType === "mouse";
  return {
    root: { open, onOpenChange: setOpen, modal: false },
    trigger: {
      onPointerEnter: (e: PointerEvent) => mouse(e) && later(true, 60),
      onPointerLeave: (e: PointerEvent) => mouse(e) && later(false, 200),
      // À la souris, le survol a déjà ouvert le menu : le clic ne doit pas le refermer.
      onPointerDown: (e: PointerEvent) => { if (mouse(e)) { e.preventDefault(); later(true, 0); } },
    },
    content: { onPointerEnter: () => clearTimeout(timer.current), onPointerLeave: (e: PointerEvent) => mouse(e) && later(false, 200) },
  };
}

/** L'étape du dossier, à côté de son nom : une jauge à cinq crans, et le parcours complet au survol. */
export function StageMenu({ slug, stage, name, mark }: { slug: string; stage: string; name: string; mark?: { label: string; title: string } | null }) {
  const { pending, run } = useAction();
  const h = useHoverMenu();
  const [decide, setDecide] = useState<DecisionKind | null>(null);
  if (stage === "passed") return <span className="rounded-full border border-line bg-sunken px-2.5 py-0.5 text-xs font-strong text-ink-2">Rejeté</span>;
  const at = STAGES.indexOf(stage);
  return (
    <>
    <DropdownMenu.Root {...h.root}>
      <DropdownMenu.Trigger {...h.trigger} disabled={pending} aria-label={`Étape : ${stageLabel(stage)}`} className="inline-flex h-7 items-center gap-2 rounded-full border border-line-strong bg-raised pr-2 pl-2.5 text-xs font-strong text-ink shadow-1 transition-base hover:border-ink-3 data-[state=open]:border-ink-3">
        <span className="flex items-center gap-0.5" aria-hidden>{STAGES.map((s, i) => <span key={s} className={cn("h-1.5 w-2 rounded-full", i < at ? "bg-ink-2" : i === at ? "bg-brand" : "bg-line-strong")} />)}</span>
        {stageLabel(stage)}{pending ? <Loader size={12} className="animate-spin text-ink-3" /> : <ChevronDown size={13} className="text-ink-3" />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content {...h.content} align="start" sideOffset={6} className={cn(menu, "min-w-[240px]")}>
          <DropdownMenu.Label className="label px-2.5 pt-1 pb-1.5">Parcours du dossier</DropdownMenu.Label>
          {STAGES.map((s, i) => (
            <DropdownMenu.Item key={s} className={cn(item, "relative py-2.5")} onSelect={() => s !== stage && run(() => setStage(slug, s), `Dossier passé en « ${stageLabel(s)} ».`)}>
              {i < STAGES.length - 1 && <span className={cn("absolute top-[26px] left-[17.5px] h-[26px] w-px", i < at ? "bg-ink-3" : "bg-line-strong")} aria-hidden />}
              <span className={cn("relative z-10 flex size-3 shrink-0 items-center justify-center rounded-full border-2", i < at ? "border-ink-2 bg-ink-2" : i === at ? "border-brand bg-surface" : "border-line-strong bg-surface")} aria-hidden />
              <span className={cn("flex-1", i === at ? "font-strong text-ink" : i < at ? "text-ink-2" : "text-ink")}>{stageLabel(s)}</span>
              {i === at && <span className="text-2xs text-ink-3">actuelle</span>}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item className={item} onSelect={() => setDecide("suivre")}><Eye size={15} className="text-ink-3" />À suivre…</DropdownMenu.Item>
          <DropdownMenu.Item className={item} onSelect={() => setDecide("reporter")}><CalendarClock size={15} className="text-ink-3" />Reporter…</DropdownMenu.Item>
          <DropdownMenu.Item className={item} onSelect={() => setDecide("rejeter")}><X size={15} className="text-ink-3" />Rejeter…</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    {mark && <span title={mark.title} className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line bg-sunken px-2.5 text-2xs font-strong text-ink-2">{mark.label}</span>}
    <DecisionDialog slug={slug} name={name} kind={decide} onClose={() => setDecide(null)} />
    </>
  );
}

type Person = { id: string; name: string; title: string };

/** Qui porte le dossier. Être staffé ouvre la discussion du dossier. */
export function OwnersMenu({ slug, team, staff, owner }: { slug: string; team: Person[]; staff: string[]; owner: string | null }) {
  const { pending, run } = useAction();
  const on = team.filter((p) => staff.includes(p.id));
  // Personne de staffé : le propriétaire du dossier en reste responsable.
  const ownerP = on.length === 0 ? team.find((p) => p.id === owner) : undefined;
  const h = useHoverMenu();
  return (
    <DropdownMenu.Root {...h.root}>
      <DropdownMenu.Trigger {...h.trigger} disabled={pending} className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-line-strong bg-raised pr-2 pl-1.5 text-sm text-ink shadow-1 transition-base hover:bg-hover data-[state=open]:border-ink-3">
        {on.length ? (
          <>
            <span className="flex -space-x-1">{on.slice(0, 3).map((p) => <span key={p.id} className="rounded-full ring-2 ring-raised"><Avatar name={p.name} size={20} /></span>)}</span>
            <span className="max-w-[180px] truncate">{on.length === 1 ? on[0].name : `${on.length} personnes`}</span>
          </>
        ) : ownerP ? (
          <><Avatar name={ownerP.name} size={20} /><span className="max-w-[180px] truncate" title="Propriétaire du dossier">{ownerP.name}</span></>
        ) : <span className="px-1 text-ink-2">Non attribué</span>}
        {pending ? <Loader size={12} className="animate-spin text-ink-3" /> : <ChevronDown size={13} className="text-ink-3" />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content {...h.content} align="start" sideOffset={6} className={menu}>
          <DropdownMenu.Label className="label px-2.5 pt-1 pb-1.5">Responsables</DropdownMenu.Label>
          {team.map((p) => {
            const checked = staff.includes(p.id);
            return (
              <DropdownMenu.CheckboxItem key={p.id} checked={checked} className={item} onSelect={(e) => { e.preventDefault(); run(() => staffDeal(slug, p.id, !checked)); }}>
                <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-xs border transition-base", checked ? "border-brand-solid bg-brand-solid text-ink-inverse" : "border-line-strong bg-raised")}>{checked && <Check size={11} strokeWidth={3} />}</span>
                <span className="min-w-0">
                  <span className="block truncate">{p.name}</span>
                  <span className="block text-xs text-ink-3">{p.id === owner ? "Propriétaire du dossier" : p.title}</span>
                </span>
              </DropdownMenu.CheckboxItem>
            );
          })}
          {on.length > 0 && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-line" />
              <DropdownMenu.Item className={item} onSelect={() => run(async () => { for (const p of on) { const r = await staffDeal(slug, p.id, false); if (!r.ok) return r; } return { ok: true as const }; })}>Retirer toutes les attributions</DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Analyse initiale à lancer : toutes les pièces du dossier, en tâche de fond, étape par étape. */
export function AnalysisLauncher({ slug, docs, connected, website = "" }: { slug: string; docs: number; connected: boolean; website?: string }) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    setError(null);
    const r = await launchAnalysis(slug);
    if (!r.ok) { setError(r.error); setBusy(false); return; }
    const done = await followJob(r.data!.jobId, setJob).catch((e) => { setError((e as Error).message); return null; });
    setBusy(false);
    if (done?.status === "done" && done.result?.mode !== "pending") router.refresh();
  };
  const waiting = job?.status === "done" && job.result?.mode === "pending";
  return (
    <section className="flex flex-col items-center rounded-lg border border-dashed border-line-strong bg-sunken/40 px-8 py-10 text-center">
      <div className="mb-4 flex size-10 items-center justify-center rounded-md border border-line bg-raised text-brand shadow-1"><Sparkles size={17} /></div>
      <p className="text-md font-strong text-ink">{waiting ? "Analyse en attente d'un modèle" : "Analyse initiale en attente"}</p>
      <p className="mt-1.5 max-w-[56ch] text-sm text-ink-2">
        {waiting
          ? "Aucun modèle n'est connecté. Les pièces restent indexées et interrogeables ; l'analyse se fera dès qu'une clé sera configurée."
          : docs ? `${docs} document${docs > 1 ? "s" : ""} indexé${docs > 1 ? "s" : ""}. Fiche, points d'attention, questions et mémo, chacun avec ses sources.` : "Aucune pièce dans le dossier."}
      </p>
      {job && !waiting && <div className="mt-5 w-full max-w-[420px] text-left"><Stepper steps={job.steps} /></div>}
      {error && <p className="mt-4 text-sm text-risk">{error}</p>}
      {!waiting && (
        <div className="mt-5 flex flex-col items-center gap-2">
          {docs === 0 && website ? (
            <span className="flex items-center gap-2" title="Sans deck, Worms lira le site et l'analysera.">
              <Button variant="secondary" disabled><Globe size={14} /> Analyser le site</Button>
              <Badge>À venir</Badge>
            </span>
          ) : (
            <Button variant="brand" onClick={() => void start()} loading={busy} disabled={busy || docs === 0}><Sparkles size={14} /> Lancer l&apos;analyse</Button>
          )}
          {!connected && <span className="text-xs text-ink-3">Modèle non connecté</span>}
        </div>
      )}
    </section>
  );
}

/** Relancer l'analyse : sur des pièces inchangées, le résultat est le même et l'écran le dit. */
export function RerunButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setNote(null);
    const r = await launchAnalysis(slug);
    if (!r.ok) { setNote(r.error); setBusy(false); return; }
    const job = await followJob(r.data!.jobId, () => {}).catch(() => null);
    setBusy(false);
    if (job?.result?.created) router.refresh();
    else setNote(job?.result?.mode === "pending" ? "Aucun modèle connecté." : "Analyse déjà à jour pour ces pièces.");
  };
  return (
    <span className="flex items-center gap-2">
      {note && <span className="text-xs text-ink-3">{note}</span>}
      <Button variant="secondary" size="sm" onClick={() => void go()} loading={busy}><RefreshCw size={13} /> Relancer l&apos;analyse</Button>
    </span>
  );
}

type V = { key: string; name: string; sub: string; fit: "dans" | "hors" | "a_verifier" | null };
const FIT: Record<string, [string, string]> = { dans: ["Dans la thèse", "border-green-line bg-green-tint text-green-ink"], hors: ["Hors thèse", "border-risk-line bg-risk-tint text-risk"], a_verifier: ["À clarifier", "border-warn-line bg-warn-tint text-warn"] };

/** Le véhicule pressenti pour le dossier, et ce que son mandat en dit. */
export function VehicleMenu({ slug, current, vehicles, checks, verdict }: { slug: string; current: string; vehicles: V[]; checks: { ok: boolean | null; label: string; info?: boolean }[]; verdict: "dans" | "hors" | "a_verifier" | null }) {
  const { pending, run } = useAction();
  const cur = vehicles.find((v) => v.key === current);
  const h = useHoverMenu();
  return (
    <span className="inline-flex items-center gap-2">
      <DropdownMenu.Root {...h.root}>
        <DropdownMenu.Trigger {...h.trigger} disabled={pending} className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-line-strong bg-raised px-2.5 text-sm text-ink shadow-1 transition-base hover:bg-hover data-[state=open]:border-ink-3">
          {cur ? cur.name : <span className="text-ink-2">Non attribué</span>}
          {pending ? <Loader size={12} className="animate-spin text-ink-3" /> : <ChevronDown size={13} className="text-ink-3" />}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content {...h.content} align="start" sideOffset={6} className={cn(menu, "min-w-[300px]")}>
            <DropdownMenu.Label className="label px-2.5 pt-2 pb-1">Véhicule pressenti</DropdownMenu.Label>
            {vehicles.map((v) => (
              <DropdownMenu.Item key={v.key} className={item} onSelect={() => v.key !== current && run(() => setVehicle(slug, v.key), `Véhicule pressenti : ${v.name}.`)}>
                <span className="flex size-4 items-center justify-center">{v.key === current && <Check size={14} className="text-brand" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate">{v.name}</span><span className="block text-xs text-ink-3">{v.sub}</span></span>
                {v.fit && <span className={cn("shrink-0 rounded-full border px-1.5 text-2xs font-strong", FIT[v.fit][1])} title="Ce dossier au regard de la thèse de ce véhicule">{FIT[v.fit][0]}</span>}
              </DropdownMenu.Item>
            ))}
            {current && (
              <>
                <DropdownMenu.Separator className="my-1 h-px bg-line" />
                <DropdownMenu.Item className={item} onSelect={() => run(() => setVehicle(slug, ""), "Véhicule retiré.")}>Retirer le véhicule</DropdownMenu.Item>
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {verdict && (
        <span title={checks.map((c) => `${c.info ? "·" : c.ok === true ? "✓" : c.ok === false ? "✗" : "?"} ${c.label}`).join("\n")} className={cn("inline-flex h-6 cursor-help items-center gap-1 rounded-full border px-2 text-2xs font-strong", verdict === "dans" ? "border-green-line bg-green-tint text-green-ink" : verdict === "hors" ? "border-warn-line bg-warn-tint text-warn" : "border-line bg-sunken text-ink-2")}>
          {verdict === "dans" ? "Dans la thèse" : verdict === "hors" ? "Hors thèse" : "À clarifier"}
        </span>
      )}
    </span>
  );
}

/**
 * Le logo du dossier : un clic pour le chercher sur le site de la société ou le retirer.
 * Juste après la création, la recherche tourne en fond : la page se rafraîchit une fois.
 */
export function LogoButton({ slug, name, src, size, hasSite, justCreated }: { slug: string; name: string; src: string; size: number; hasSite: boolean; justCreated: boolean }) {
  const router = useRouter();
  const { pending, run } = useAction();
  useEffect(() => {
    if (!justCreated || src) return;
    const t = setTimeout(() => router.refresh(), 4000);
    return () => clearTimeout(t);
  }, [justCreated, src, router]);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={`Logo de ${name}`} title="Logo" className="relative shrink-0 rounded-sm transition-base hover:opacity-80 data-[state=open]:ring-2 data-[state=open]:ring-brand-line">
        <CompanyLogo name={name} src={src} size={size} />
        {pending && <span className="absolute inset-0 flex items-center justify-center rounded-sm bg-surface/70"><Loader size={14} className="animate-spin text-ink-2" /></span>}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={6} className={menu}>
          <DropdownMenu.Item disabled={!hasSite} className={cn(item, "data-[disabled]:opacity-45")} onSelect={() => run(() => fetchLogo(slug), "Logo récupéré sur le site.", () => router.refresh())}>
            <Globe size={14} className="text-ink-3" />{hasSite ? "Chercher le logo sur le site" : "Aucun site renseigné"}
          </DropdownMenu.Item>
          {src && <DropdownMenu.Item className={item} onSelect={() => run(() => removeLogo(slug), "Logo retiré.", () => router.refresh())}><X size={14} className="text-ink-3" />Retirer le logo</DropdownMenu.Item>}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Le ticket du fonds dans le tour : jauge et montants ; un clic pour le saisir. */
export function TicketField({ slug, ticket, round }: { slug: string; ticket: number | null; round: number | null }) {
  const { pending, run } = useAction();
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(ticket !== null ? String(ticket) : "");
  const n = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const save = () => {
    const t = v.trim().replace(",", ".");
    const val = t === "" ? null : Number(t);
    if (val === ticket || (val !== null && Number.isNaN(val))) return setEdit(false);
    run(() => setTicket(slug, val), val === null ? "Ticket retiré." : "Ticket enregistré.", () => setEdit(false));
  };
  if (edit) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") { setV(ticket !== null ? String(ticket) : ""); setEdit(false); } }} inputMode="decimal" aria-label="Ticket envisagé, en M€" placeholder="8" className="tnum h-7 w-16 rounded-sm border border-green bg-raised px-2 text-sm text-ink outline-none" />
        <span className="tnum text-sm text-ink-3">M€{round !== null ? ` / ${n(round)} M€` : ""}</span>
        {pending && <Loader size={12} className="animate-spin text-ink-3" />}
      </span>
    );
  }
  const pct = ticket !== null && round ? Math.min(100, (ticket / round) * 100) : 0;
  return (
    <button type="button" onClick={() => setEdit(true)} title={ticket !== null && round ? `${n(ticket)} M€ sur un tour de ${n(round)} M€ (${Math.round(pct)} %)` : "Saisir le ticket envisagé"} className="group inline-flex h-7 items-center gap-2 rounded-sm px-1.5 text-sm transition-base hover:bg-hover">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-sunken" aria-hidden><span className="block h-full rounded-full bg-ink-2" style={{ width: `${pct}%` }} /></span>
      <span className="tnum">{ticket !== null ? <span className="font-strong text-ink">{n(ticket)} M€</span> : <span className="text-ink-3">À définir</span>}{round !== null && <span className="text-ink-3"> / {n(round)} M€</span>}</span>
    </button>
  );
}
