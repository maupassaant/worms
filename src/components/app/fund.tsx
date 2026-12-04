"use client";
/** Fonds : liste des véhicules, vue rapide, création et modification, thèse d'un véhicule. */
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog, DropdownMenu } from "radix-ui";
import { Archive, Check, MoreHorizontal, Pencil, Plus, RotateCcw, Search, X } from "lucide-react";
import { Badge, Button, buttonClass, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { amountM, dateTimeLong } from "@/lib/format";
import { SERIES, STATUS, statusTone, thesisRows, type ThesisV, type VehicleRow } from "@/lib/vehicles";
export type { VehicleRow } from "@/lib/vehicles";
import { createVehicleAction, saveVehicleThesis, setVehicleStatusAction, updateVehicleAction } from "@/app/actions";
import { useApp } from "./providers";

const nr = (s: string, f = "Non renseigné") => s || f;

/* --------------------------- Modale : ajouter ou modifier un véhicule --------------------------- */
type Form = { name: string; vintage: string; currency: string; status: string; committedM: string; period: string };
function VehicleDialog({ open, onOpenChange, edit }: { open: boolean; onOpenChange: (o: boolean) => void; edit?: VehicleRow }) {
  const router = useRouter();
  const { toast } = useApp();
  const [pending, start] = useTransition();
  const blank: Form = edit
    ? { name: edit.name, vintage: edit.vintage ? String(edit.vintage) : "", currency: edit.currency, status: edit.status, committedM: edit.committedM !== null ? String(edit.committedM) : "", period: edit.period }
    : { name: "", vintage: "", currency: "EUR", status: "actif", committedM: "", period: "" };
  const [f, setF] = useState<Form>(blank);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = () =>
    start(async () => {
      const input = { name: f.name, vintage: f.vintage.trim() ? Number(f.vintage) : null, currency: f.currency, status: f.status, committedM: f.committedM.trim() ? Number(f.committedM.replace(",", ".")) : null, period: f.period };
      const r = edit ? await updateVehicleAction(edit.key, input) : await createVehicleAction(input);
      if (!r.ok) return toast(r.error, "error");
      onOpenChange(false);
      toast(edit ? "Véhicule modifié." : "Véhicule créé.");
      if (!edit && r.data && "key" in r.data) router.push(`/fund/vehicles/${(r.data as { key: string }).key}`);
      router.refresh();
    });
  const lab = (id: string, t: string) => <label htmlFor={id} className="mb-1.5 block text-sm font-strong text-ink-2">{t}</label>;
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { onOpenChange(o); if (o) setF(blank); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[12vh] left-1/2 z-50 w-[min(600px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface shadow-3">
          <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-5">
              <div>
                <Dialog.Title className="text-lg text-ink">{edit ? "Modifier le véhicule" : "Ajouter un véhicule"}</Dialog.Title>
                <Dialog.Description className="sr-only">Identité, statut et capital du véhicule.</Dialog.Description>
              </div>
              <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
            </div>
            <div className="grid grid-cols-1 gap-x-4 gap-y-4 px-6 pb-6 sm:grid-cols-2">
              <div>{lab("vh-name", "Nom du véhicule")}<Input id="vh-name" value={f.name} onChange={set("name")} placeholder="Impact II" maxLength={80} autoFocus /></div>
              <div>{lab("vh-vintage", "Millésime, facultatif")}<Input id="vh-vintage" value={f.vintage} onChange={set("vintage")} inputMode="numeric" placeholder="2027" maxLength={4} /></div>
              <div>{lab("vh-cur", "Devise")}<Select id="vh-cur" value={f.currency} onChange={set("currency")}>{["EUR", "USD", "GBP", "CHF"].map((c) => <option key={c}>{c}</option>)}</Select></div>
              <div>{lab("vh-status", "Statut")}<Select id="vh-status" value={f.status} onChange={set("status")}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
              <div>{lab("vh-cap", `Capital engagé, facultatif`)}<div className="relative"><Input id="vh-cap" value={f.committedM} onChange={set("committedM")} inputMode="decimal" placeholder="300" className="pr-14" /><span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-ink-3">M {f.currency}</span></div></div>
              <div>{lab("vh-period", "Période d'investissement, facultative")}<Input id="vh-period" value={f.period} onChange={set("period")} placeholder="2027 – 2032" maxLength={40} /></div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
              <Dialog.Close asChild><Button type="button" variant="secondary">Annuler</Button></Dialog.Close>
              <Button type="submit" variant="brand" disabled={f.name.trim().length < 2} loading={pending}>{edit ? "Enregistrer" : "Créer le véhicule"}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AddVehicleButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}><Plus size={14} /> Ajouter un véhicule</Button>
      <VehicleDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/* --------------------------------- Liste du fonds --------------------------------- */
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 border-b border-line py-2.5 text-sm last:border-0"><dt className="text-xs text-ink-3">{k}</dt><dd className="min-w-0 text-ink">{v}</dd></div>;

export function FundView({ rows, sectors, dates }: { rows: VehicleRow[]; sectors: Record<string, string>; dates: { locale: string; tz: string } }) {
  const [tab, setTab] = useState<"tous" | "actifs" | "historiques">("tous");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const counts = { tous: rows.length, actifs: rows.filter((r) => r.status !== "historique").length, historiques: rows.filter((r) => r.status === "historique").length };
  const shown = useMemo(() => rows.filter((r) => (tab === "tous" ? true : tab === "actifs" ? r.status !== "historique" : r.status === "historique")).filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase())), [rows, tab, q]);
  const v = rows.find((r) => r.key === sel) ?? null;
  return (
    <div className={cn("grid grid-cols-1 gap-6", v && "xl:grid-cols-[minmax(0,1fr)_280px]")}>
      <div className="min-w-0">
        <div role="tablist" aria-label="Véhicules" className="mb-4 flex gap-1">
          {(["tous", "actifs", "historiques"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-sm transition-base", tab === t ? "bg-hover font-strong text-ink" : "text-ink-2 hover:bg-hover hover:text-ink")}>
              {t === "tous" ? "Tous" : t === "actifs" ? "Actifs" : "Historiques"}<span className="tnum text-2xs text-ink-3">{counts[t]}</span>
            </button>
          ))}
        </div>
        <div className="relative mb-4 max-w-[360px]">
          <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un véhicule" aria-label="Rechercher un véhicule" className="pl-8.5" />
        </div>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface shadow-1">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-line bg-sunken/50 text-left">{["Véhicule", "Statut", "Engagé", "Investi", "Participations", "Thèse", "Dernière activité"].map((h) => <th key={h} className="px-4 py-3 text-xs font-normal text-ink-3">{h}</th>)}</tr></thead>
            <tbody>
              {shown.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-3">{rows.length ? "Aucun véhicule ne correspond." : "Aucun véhicule."}</td></tr>
              ) : shown.map((r) => (
                <tr key={r.key} aria-selected={sel === r.key} onClick={() => setSel(sel === r.key ? null : r.key)} className={cn("relative cursor-pointer border-b border-line transition-base last:border-0", sel === r.key ? "bg-brand-tint/40" : "hover:bg-hover")}>
                  <td className="px-4 py-3">
                    {sel === r.key && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-brand" aria-hidden />}
                    <button type="button" className="whitespace-nowrap text-left font-strong text-ink">{r.name}</button>
                    <div className="mt-0.5 text-xs text-ink-3">{r.vintage ?? "Non renseigné"} · {r.currency}</div>
                  </td>
                  <td className="px-4 py-3"><Badge tone={statusTone(r.status)}>{STATUS[r.status] ?? r.status}</Badge></td>
                  <td className="tnum px-4 py-3 whitespace-nowrap text-ink">{amountM(r.committedM, r.currency)}</td>
                  <td className="tnum px-4 py-3 whitespace-nowrap text-ink">{amountM(r.invested, r.currency)}</td>
                  <td className="tnum px-4 py-3 text-ink">{r.participations}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink">{r.thesisPublished ? "Publiée" : "Non publiée"}</td>
                  <td className="tnum px-4 py-3 whitespace-nowrap text-ink-2">{dateTimeLong(r.lastActivity, dates)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {v && (
        <aside aria-label={`Vue rapide : ${v.name}`} className="animate-fade-in rounded-lg border border-line bg-sunken/40 p-5 xl:sticky xl:top-16 xl:self-start">
          <div className="mb-5 flex items-start justify-between gap-3">
            <h2 className="text-lg text-ink">{v.name}</h2>
            <button type="button" onClick={() => setSel(null)} aria-label="Fermer la vue rapide" className="rounded-sm p-1 text-ink-3 transition-base hover:bg-hover hover:text-ink"><X size={16} /></button>
          </div>
          <div className="label mb-1">Vue rapide</div>
          <dl className="mb-6">
            <Row k="Année de lancement" v={v.vintage ?? "Non renseigné"} />
            <Row k="Devise" v={v.currency} />
            <Row k="Période" v={nr(v.period, "Non renseignée")} />
            <Row k="Engagé" v={amountM(v.committedM, v.currency)} />
            <Row k="Investi" v={amountM(v.invested, v.currency)} />
            <Row k="Portefeuille" v={`${v.participations} participation${v.participations > 1 ? "s" : ""}`} />
            {v.sourceUrl && <Row k="Source" v={<a href={v.sourceUrl} target="_blank" rel="noreferrer" className="text-ink-2 underline-offset-2 hover:text-ink hover:underline" title={v.sourceLabel}>Communiqué public</a>} />}
          </dl>
          <div className="label mb-1">Thèse · {v.thesisPublished ? "publiée" : "en préparation"}</div>
          <dl className="mb-6">{thesisRows(v.thesis, v.currency, (k) => sectors[k] ?? k).map(([k, x]) => <Row key={k} k={k} v={nr(x, k === "Géographies" || k === "Secteurs" ? "Non renseignés" : "Non renseigné")} />)}</dl>
          <div className="label mb-2">Actions</div>
          <div className="flex flex-col gap-2">
            <Link href={`/fund/vehicles/${v.key}`} className={buttonClass({ variant: "brand" })}>Ouvrir le véhicule</Link>
            <Link href={`/fund/vehicles/${v.key}/these`} className={buttonClass({ variant: "secondary" })}>Modifier la thèse</Link>
          </div>
        </aside>
      )}
    </div>
  );
}

/* ------------------------------ En-tête d'un véhicule ------------------------------ */
export function VehicleActions({ vehicle }: { vehicle: VehicleRow }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { toast } = useApp();
  const archived = vehicle.status === "historique";
  const toggle = async () => {
    const r = await setVehicleStatusAction(vehicle.key, archived ? "actif" : "historique");
    if (!r.ok) return toast(r.error, "error");
    toast(archived ? "Véhicule réactivé." : "Véhicule passé en historique.");
    router.refresh();
  };
  const item = "flex cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-hover";
  return (
    <div className="flex items-center gap-2">
      <Button variant="secondary" onClick={() => setOpen(true)}><Pencil size={13} /> Modifier</Button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="flex size-8.5 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-ink data-[state=open]:bg-hover" aria-label="Autres actions"><MoreHorizontal size={16} /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={6} className="z-50 min-w-[220px] animate-pop-in rounded-lg border border-line bg-surface p-1.5 shadow-3">
            <DropdownMenu.Item asChild className={item}><Link href={`/fund/vehicles/${vehicle.key}/these`}><Pencil size={14} className="text-ink-3" />Modifier la thèse</Link></DropdownMenu.Item>
            <DropdownMenu.Item className={item} onSelect={() => void toggle()}>{archived ? <RotateCcw size={14} className="text-ink-3" /> : <Archive size={14} className="text-ink-3" />}{archived ? "Réactiver le véhicule" : "Passer en historique"}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <VehicleDialog open={open} onOpenChange={setOpen} edit={vehicle} />
    </div>
  );
}

/* --------------------------------- Thèse d'un véhicule --------------------------------- */
function Q({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <section className="border-b border-line px-5 py-5 last:border-0"><h3 className="text-sm font-strong text-ink">{title}</h3>{hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}<div className="mt-3">{children}</div></section>;
}
const GEOS = ["Europe", "France", "Allemagne", "Royaume-Uni", "Europe du Nord", "États-Unis", "Afrique"];
export function ThesisForm({ vehicleKey, thesis, published, currency, sectors }: { vehicleKey: string; thesis: ThesisV; published: boolean; currency: string; sectors: { key: string; label: string }[] }) {
  const router = useRouter();
  const { toast } = useApp();
  const [pending, start] = useTransition();
  const [t, setT] = useState(thesis);
  const [lo, setLo] = useState(thesis.ticketMin !== null ? String(thesis.ticketMin) : "");
  const [hi, setHi] = useState(thesis.ticketMax !== null ? String(thesis.ticketMax) : "");
  const [geo, setGeo] = useState("");
  const toggle = (k: "stages" | "geographies" | "sectors", v: string) => setT({ ...t, [k]: t[k].includes(v) ? t[k].filter((x) => x !== v) : [...t[k], v] });
  const save = (publish: boolean) =>
    start(async () => {
      const r = await saveVehicleThesis(vehicleKey, { ...t, ticketMin: lo.trim() ? Number(lo.replace(",", ".")) : null, ticketMax: hi.trim() ? Number(hi.replace(",", ".")) : null }, publish);
      if (!r.ok) return toast(r.error, "error");
      toast(publish ? "Thèse publiée." : published ? "Thèse repassée en préparation." : "Brouillon enregistré.");
      router.refresh();
    });
  const chip = (on: boolean) => cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-base", on ? "border-brand-line bg-brand-tint text-brand-ink" : "border-line bg-raised text-ink-2 hover:border-line-strong hover:text-ink");
  return (
    <div className="rounded-lg border border-line bg-surface shadow-1">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div><h2 className="text-md font-strong text-ink">Thèse du véhicule</h2></div>
        <Badge tone={published ? "green" : "neutral"} dot>{published ? "Publiée" : "En préparation"}</Badge>
      </header>
      <Q title="Stades">
        <div className="flex flex-wrap gap-2">{Object.entries(SERIES).map(([k, l]) => <button key={k} type="button" aria-pressed={t.stages.includes(k)} onClick={() => toggle("stages", k)} className={chip(t.stages.includes(k))}>{t.stages.includes(k) && <Check size={13} />}{l}</button>)}</div>
      </Q>
      <Q title="Tickets" hint={`Par société, en millions (${currency}).`}>
        <div className="flex max-w-[360px] items-center gap-3"><Input value={lo} onChange={(e) => setLo(e.target.value)} inputMode="decimal" placeholder="5" aria-label="Ticket minimal" /><span className="text-sm text-ink-3">à</span><Input value={hi} onChange={(e) => setHi(e.target.value)} inputMode="decimal" placeholder="30" aria-label="Ticket maximal" /></div>
      </Q>
      <Q title="Géographies">
        <div className="flex flex-wrap gap-2">
          {[...new Set([...GEOS, ...t.geographies])].map((g) => <button key={g} type="button" aria-pressed={t.geographies.includes(g)} onClick={() => toggle("geographies", g)} className={chip(t.geographies.includes(g))}>{t.geographies.includes(g) && <Check size={13} />}{g}</button>)}
          <form className="inline-flex" onSubmit={(e) => { e.preventDefault(); const g = geo.trim(); if (g && !t.geographies.includes(g)) setT({ ...t, geographies: [...t.geographies, g] }); setGeo(""); }}>
            <Input value={geo} onChange={(e) => setGeo(e.target.value)} placeholder="Autre pays ou région" aria-label="Ajouter une géographie" className="h-8 w-[200px]" />
          </form>
        </div>
      </Q>
      <Q title="Secteurs">
        <div className="flex flex-wrap gap-2">{sectors.map((s) => <button key={s.key} type="button" aria-pressed={t.sectors.includes(s.key)} onClick={() => toggle("sectors", s.key)} className={chip(t.sectors.includes(s.key))}>{t.sectors.includes(s.key) && <Check size={13} />}{s.label}</button>)}</div>
      </Q>
      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-sunken/40 px-5 py-3">
        <Button variant="secondary" loading={pending} onClick={() => save(false)}>{published ? "Repasser en préparation" : "Enregistrer le brouillon"}</Button>
        <Button variant="brand" loading={pending} onClick={() => save(true)}>{published ? "Enregistrer et garder publiée" : "Publier la thèse"}</Button>
      </footer>
    </div>
  );
}
