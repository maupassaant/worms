"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { ArrowDownAZ, Check, Download, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Avatar, Badge, Button, CompanyLogo, Input, Select, Textarea, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/text";
import { useAction } from "./buttons";
import { addCompanyNote, addCompanyPerson, addPersonNote, approveMemoryExport, setKnownByAction, setRevisitAction, setTagsAction } from "@/app/actions";
import { EMPTY_FILTERS, activeCount, decodeFilters, encodeFilters, filterMemory, type ListKey, type MemoryFilters } from "@/lib/memory-filter";
import { dateFr, followUpLabel, themeLabel } from "@/lib/format";
import { ACTION_LABEL } from "@/lib/activity";
import { STAGES } from "@/lib/stages";
import type { ActivityRow, CompanyRecord, HistoryItem, HistoryKind, MemoryCompany, MemoryPerson } from "@/server/modules/memory";

const VERDICT: Record<string, { label: string; tone: "green" | "risk" | "neutral" }> = { investir: { label: "Investi", tone: "green" }, refuser: { label: "Refusé", tone: "risk" }, suivre: { label: "À suivre", tone: "neutral" } };
const stageLabel = (k: string) => STAGES.find((s) => s.key === k)?.label ?? k;

export function DecisionCell({ decision, stage }: { decision: MemoryCompany["decision"]; stage: string }) {
  if (decision) {
    const v = VERDICT[decision.verdict] ?? { label: decision.verdict, tone: "neutral" as const };
    return <div><Badge tone={v.tone}>{v.label}</Badge>{decision.reason && <div className="mt-0.5 text-xs text-ink-3">{decision.reason}</div>}</div>;
  }
  return <span className="text-ink-2">{stage === "passed" ? "Rejeté" : stageLabel(stage)}</span>;
}

function FollowUp({ date }: { date: string | null }) {
  const f = followUpLabel(date);
  if (!f) return <span className="text-ink-3">—</span>;
  return <span className={cn("tnum whitespace-nowrap", f.tone === "risk" ? "font-strong text-risk" : f.tone === "warn" ? "font-strong text-ink" : "text-ink-2")}>{f.text}</span>;
}

function Toolbar({ q, setQ, sort, setSort, sorts, count, unit }: { q: string; setQ: (v: string) => void; sort: string; setSort: (v: string) => void; sorts: [string, string][]; count: number; unit: [string, string] }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="flex h-8.5 min-w-[220px] flex-1 items-center gap-2 rounded-md border border-line bg-raised px-3 sm:max-w-[320px]">
        <Search size={14} className="shrink-0 text-ink-3" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer" aria-label="Filtrer" className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3" />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Effacer" className="text-ink-3 hover:text-ink"><X size={13} /></button>}
      </div>
      <label className="flex items-center gap-1.5 text-sm text-ink-3">
        <ArrowDownAZ size={14} aria-hidden />
        <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier" className="h-8.5 w-auto">
          {sorts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
      </label>
      <span className="tnum ml-auto text-sm text-ink-3">{count} {count > 1 ? unit[1] : unit[0]}</span>
    </div>
  );
}

const th = "label px-4 py-3 font-normal whitespace-nowrap";

const RELANCE: [MemoryFilters["relance"], string][] = [["prevue", "Prévue"], ["echue", "En retard"], ["aucune", "Aucune"]];
const CONTACT: [MemoryFilters["contact"], string][] = [["30", "Moins de 30 jours"], ["90", "Moins de 3 mois"], ["365", "Moins d'un an"], ["plus", "Plus d'un an"]];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={cn("inline-flex h-6.5 items-center gap-1 rounded-full border px-2.5 text-xs transition-base", on ? "border-ink bg-ink text-ink-inverse" : "border-line text-ink-2 hover:border-line-strong hover:text-ink")}>{on && <Check size={11} aria-hidden />}{children}</button>;
}

/** Les filtres, repliés dans un menu : secteur, tour, étape, motif, étiquettes, responsable, origine, relance, dernier contact. */
function FilterMenu({ rows, f, set }: { rows: MemoryCompany[]; f: MemoryFilters; set: (f: MemoryFilters) => void }) {
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const groups: { key: ListKey; label: string; options: [string, string][] }[] = [
    { key: "stages", label: "Étape", options: STAGES.filter((st) => rows.some((r) => r.stage === st.key)).map((st) => [st.key, st.label]) },
    { key: "themes", label: "Secteur", options: uniq(rows.map((r) => r.theme)).map((k) => [k, themeLabel(k)]) },
    { key: "rounds", label: "Tour", options: uniq(rows.map((r) => r.roundName)).map((k) => [k, k]) },
    { key: "reasons", label: "Motif de la décision", options: uniq(rows.map((r) => r.decision?.reason ?? "")).map((k) => [k, k]) },
    { key: "tags", label: "Étiquettes", options: uniq(rows.flatMap((r) => r.tags)).map((k) => [k, k]) },
    { key: "owners", label: "Responsable", options: uniq(rows.map((r) => r.ownerName ?? "")).map((k) => [k, k]) },
    { key: "origins", label: "Origine", options: uniq(rows.map((r) => r.origin)).map((k) => [k, k]) },
  ];
  const toggle = (k: ListKey, v: string) => set({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const n = activeCount(f);
  return (
    <Popover.Root>
      <Popover.Trigger className={cn("inline-flex h-8.5 items-center gap-1.5 rounded-md border px-3 text-sm transition-base", n ? "border-ink text-ink" : "border-line-strong bg-raised text-ink-2 hover:text-ink")}>
        <SlidersHorizontal size={14} aria-hidden />Filtres{n > 0 && <span className="tnum ml-0.5 inline-flex size-4.5 items-center justify-center rounded-full bg-ink text-2xs text-ink-inverse">{n}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className="z-50 max-h-[min(560px,70vh)] w-[min(420px,calc(100vw-24px))] animate-pop-in overflow-y-auto rounded-lg border border-line bg-surface p-4 shadow-3">
          <div className="space-y-4">
            {groups.filter((g) => g.options.length > 0).map((g) => (
              <fieldset key={g.key}>
                <legend className="label mb-2">{g.label}</legend>
                <div className="flex flex-wrap gap-1.5">{g.options.map(([v, l]) => <Chip key={v} on={f[g.key].includes(v)} onClick={() => toggle(g.key, v)}>{l}</Chip>)}</div>
              </fieldset>
            ))}
            <fieldset>
              <legend className="label mb-2">Relance</legend>
              <div className="flex flex-wrap gap-1.5">{RELANCE.map(([v, l]) => <Chip key={v} on={f.relance === v} onClick={() => set({ ...f, relance: f.relance === v ? "" : v })}>{l}</Chip>)}</div>
            </fieldset>
            <fieldset>
              <legend className="label mb-2">Dernier contact</legend>
              <div className="flex flex-wrap gap-1.5">{CONTACT.map(([v, l]) => <Chip key={v} on={f.contact === v} onClick={() => set({ ...f, contact: f.contact === v ? "" : v })}>{l}</Chip>)}</div>
            </fieldset>
          </div>
          {n > 0 && <div className="mt-4 border-t border-line pt-3"><button type="button" onClick={() => set({ ...EMPTY_FILTERS, q: f.q })} className="text-sm text-ink-3 hover:text-ink">Effacer les filtres</button></div>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Export validé : la personne voit combien de sociétés sortent, choisit le format, valide. */
function ExportMenu({ params, filtered, total }: { params: string; filtered: number; total: number }) {
  const { pending, run } = useAction();
  const [scope, setScope] = useState<"filtre" | "tout">("filtre");
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const f = scope === "filtre" ? params : "";
  const n = scope === "filtre" ? filtered : total;
  const go = () => run(() => approveMemoryExport(f), undefined, () => { window.location.href = `/api/memoire/export?f=${encodeURIComponent(f)}&format=${format}`; });
  const Opt = ({ on, onClick, title, sub }: { on: boolean; onClick: () => void; title: string; sub: string }) => (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("flex w-full items-start gap-2.5 rounded-md border px-3 py-2 text-left transition-base", on ? "border-ink bg-sunken" : "border-line hover:border-line-strong")}>
      <span className={cn("mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border", on ? "border-ink" : "border-line-strong")}>{on && <span className="size-1.5 rounded-full bg-ink" />}</span>
      <span><span className="block text-sm text-ink">{title}</span><span className="block text-xs text-ink-3">{sub}</span></span>
    </button>
  );
  return (
    <Popover.Root onOpenChange={(o) => { if (o) setScope(params ? "filtre" : "tout"); }}>
      <Popover.Trigger className={buttonClass({ variant: "secondary" })}><Download size={14} aria-hidden />Exporter</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 w-[min(340px,calc(100vw-24px))] animate-pop-in rounded-lg border border-line bg-surface p-4 shadow-3">
          <div role="radiogroup" aria-label="Sociétés à exporter" className="space-y-1.5">
            <div className="label mb-1.5">Sociétés</div>
            <Opt on={scope === "filtre"} onClick={() => setScope("filtre")} title={`Les ${filtered} sociétés affichées`} sub={params ? "Avec les filtres en cours" : "Aucun filtre en cours"} />
            <Opt on={scope === "tout"} onClick={() => setScope("tout")} title={`Toutes les ${total} sociétés`} sub="Sans filtre" />
          </div>
          <div role="radiogroup" aria-label="Format" className="mt-4 grid grid-cols-2 gap-1.5">
            <div className="label col-span-2 mb-0.5">Format</div>
            <Opt on={format === "xlsx"} onClick={() => setFormat("xlsx")} title="Excel" sub=".xlsx" />
            <Opt on={format === "csv"} onClick={() => setFormat("csv")} title="CSV" sub="Séparateur ;" />
          </div>
          <Button variant="primary" className="mt-4 w-full" loading={pending} disabled={n === 0} onClick={go}>Valider et exporter {n} société{n > 1 ? "s" : ""}</Button>
          <p className="mt-2 text-xs leading-5 text-ink-3">La sortie est consignée au journal, avec qui l&apos;a validée.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Les sociétés connues du fonds, avec leur dernière décision et leur relance. Filtres dans l'adresse. */
export function CompanyTable({ rows, initial }: { rows: MemoryCompany[]; initial?: string }) {
  const [f, setF] = useState<MemoryFilters>(() => decodeFilters(initial ?? ""));
  const [sort, setSort] = useState("recent");
  const params = encodeFilters(f);
  const set = (next: MemoryFilters) => {
    setF(next);
    const p = encodeFilters(next);
    window.history.replaceState(null, "", p ? `?${p}` : window.location.pathname);
  };
  const shown = useMemo(() => {
    const by: Record<string, (a: MemoryCompany, b: MemoryCompany) => number> = {
      recent: (a, b) => b.lastContact.localeCompare(a.lastContact),
      old: (a, b) => a.lastContact.localeCompare(b.lastContact),
      az: (a, b) => a.name.localeCompare(b.name, "fr"),
      relance: (a, b) => (a.followUpAt ?? "9999").localeCompare(b.followUpAt ?? "9999"),
    };
    return [...(filterMemory(rows, f) as MemoryCompany[])].sort(by[sort]);
  }, [rows, f, sort]);
  const chips: { label: string; clear: () => void }[] = [
    ...(["stages", "themes", "rounds", "reasons", "tags", "owners", "origins"] as ListKey[]).flatMap((k) => f[k].map((v) => ({ label: k === "stages" ? stageLabel(v) : k === "themes" ? themeLabel(v) : v, clear: () => set({ ...f, [k]: f[k].filter((x) => x !== v) }) }))),
    ...(f.relance ? [{ label: `Relance : ${RELANCE.find((r) => r[0] === f.relance)![1].toLowerCase()}`, clear: () => set({ ...f, relance: "" }) }] : []),
    ...(f.contact ? [{ label: `Contact : ${CONTACT.find((c) => c[0] === f.contact)![1].toLowerCase()}`, clear: () => set({ ...f, contact: "" }) }] : []),
  ];
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex h-8.5 min-w-[220px] flex-1 items-center gap-2 rounded-md border border-line bg-raised px-3 sm:max-w-[300px]">
          <Search size={14} className="shrink-0 text-ink-3" />
          <input value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} placeholder="Société, ville, motif, étiquette" aria-label="Filtrer" className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3" />
          {f.q && <button type="button" onClick={() => set({ ...f, q: "" })} aria-label="Effacer" className="text-ink-3 hover:text-ink"><X size={13} /></button>}
        </div>
        <FilterMenu rows={rows} f={f} set={set} />
        <label className="flex items-center gap-1.5 text-sm text-ink-3">
          <ArrowDownAZ size={14} aria-hidden />
          <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier" className="h-8.5 w-auto">
            {[["recent", "Plus récentes"], ["old", "Plus anciennes"], ["az", "De A à Z"], ["relance", "Prochaine relance"]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
        </label>
        <span className="tnum ml-auto text-sm text-ink-3">{shown.length === rows.length ? `${rows.length} sociétés` : `${shown.length} sur ${rows.length}`}</span>
        <ExportMenu params={params} filtered={shown.length} total={rows.length} />
      </div>
      {chips.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {chips.map((c) => <button key={c.label} type="button" onClick={c.clear} aria-label={`Retirer le filtre ${c.label}`} className="inline-flex h-6.5 items-center gap-1 rounded-full border border-line bg-sunken px-2.5 text-xs text-ink-2 transition-base hover:text-ink">{c.label}<X size={11} aria-hidden /></button>)}
          <button type="button" onClick={() => set({ ...EMPTY_FILTERS, q: f.q })} className="ml-1 text-xs text-ink-3 hover:text-ink">Tout effacer</button>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-1">
        <table className="w-full min-w-[880px] text-sm">
          <thead><tr className="border-b border-line text-left">{["Société", "Secteur", "Stade", "Dernier contact", "Dernière décision", "Étiquettes", "Relance"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="relative border-b border-line transition-base last:border-0 hover:bg-hover/60">
                <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><CompanyLogo name={r.name} src={r.logoUrl} size={26} /><Link href={`/memoire/societes/${r.slug}`} className="font-strong text-ink after:absolute after:inset-0">{r.name}</Link></div></td>
                <td className="px-4 py-2.5 whitespace-nowrap text-ink-2">{themeLabel(r.theme)}</td>
                <td className="px-4 py-2.5 whitespace-nowrap text-ink-2">{r.roundName || "—"}</td>
                <td className="tnum px-4 py-2.5 whitespace-nowrap text-ink-2">{dateFr(r.lastContact)}</td>
                <td className="px-4 py-2.5"><DecisionCell decision={r.decision} stage={r.stage} /></td>
                <td className="px-4 py-2.5"><div className="flex flex-wrap gap-1">{r.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div></td>
                <td className="px-4 py-2.5"><FollowUp date={r.followUpAt} /></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-3">Aucune société ne correspond.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function PeopleTable({ rows }: { rows: MemoryPerson[] }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("az");
  const shown = useMemo(() => {
    const f = rows.filter((r) => !q.trim() || fold([r.name, r.role, ...r.companies.map((c) => c.name), ...r.tags].join(" ")).includes(fold(q.trim())));
    return sort === "az" ? [...f].sort((a, b) => a.name.localeCompare(b.name, "fr")) : [...f].sort((a, b) => b.knownBy.length - a.knownBy.length);
  }, [rows, q, sort]);
  return (
    <>
      <Toolbar q={q} setQ={setQ} sort={sort} setSort={setSort} sorts={[["az", "De A à Z"], ["known", "Connues de l'équipe"]]} count={shown.length} unit={["personne", "personnes"]} />
      <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-1">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="border-b border-line text-left">{["Personne", "Fonction", "Sociétés", "Qui la connaît", "Étiquettes"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id} className="relative border-b border-line transition-base last:border-0 hover:bg-hover/60">
                <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><Avatar name={p.name} size={26} /><Link href={`/memoire/personnes/${p.id}`} className="font-strong text-ink after:absolute after:inset-0">{p.name}</Link></div></td>
                <td className="px-4 py-2.5 text-ink-2">{p.role || p.companies[0]?.role || "—"}</td>
                <td className="px-4 py-2.5 text-ink-2">{p.companies.map((c) => c.name).join(", ")}</td>
                <td className="px-4 py-2.5 text-ink-2">{p.knownBy.map((k) => k.name).join(", ") || <span className="text-ink-3">—</span>}</td>
                <td className="px-4 py-2.5"><div className="flex flex-wrap gap-1">{p.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-3">Aucune personne ne correspond.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* --------------------------- Fiche société --------------------------- */

export function Tags({ slug, tags }: { slug: string; tags: string[] }) {
  const { run } = useAction();
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState("");
  const save = (next: string[]) => run(() => setTagsAction(slug, next), undefined);
  const add = () => { const t = v.trim(); setV(""); setAdding(false); if (t.length > 1 && !tags.includes(t)) save([...tags, t]); };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => (
        <span key={t} className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-sunken pr-1 pl-2.5 text-xs text-ink-2">
          {t}<button type="button" onClick={() => save(tags.filter((x) => x !== t))} aria-label={`Retirer ${t}`} className="flex size-4 items-center justify-center rounded-full text-ink-3 hover:bg-hover hover:text-ink"><X size={10} /></button>
        </span>
      ))}
      {adding ? (
        <form onSubmit={(e) => { e.preventDefault(); add(); }}><input autoFocus value={v} maxLength={30} onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === "Escape" && (setV(""), setAdding(false))} aria-label="Nouvelle étiquette" placeholder="Étiquette" className="h-6 w-[130px] rounded-full border border-green bg-raised px-2.5 text-xs text-ink outline-none" /></form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs text-ink-3 transition-base hover:bg-hover hover:text-ink"><Plus size={11} />Étiquette</button>
      )}
    </div>
  );
}

/** Condition pour revoir et date de relance : modifiables sur place. */
export function Revisit({ slug, revisit, followUp }: { slug: string; revisit: CompanyRecord["revisit"]; followUp: CompanyRecord["followUp"] }) {
  const { pending, run } = useAction();
  const [edit, setEdit] = useState(false);
  const [c, setC] = useState(revisit?.text ?? "");
  const [d, setD] = useState(followUp?.date ?? "");
  if (edit) {
    return (
      <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); run(() => setRevisitAction(slug, { condition: c, followUpAt: d || null }), "Mémoire mise à jour.", () => setEdit(false)); }}>
        <Input value={c} onChange={(e) => setC(e.target.value)} placeholder="À 50 k€ de revenu mensuel" aria-label="Condition pour revoir" maxLength={200} className="text-sm" />
        <div className="flex items-center gap-2">
          <Input type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Date de relance" className="w-auto text-sm" />
          <Button type="submit" size="sm" variant="primary" loading={pending}>Enregistrer</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(false)}>Annuler</Button>
        </div>
      </form>
    );
  }
  return (
    <button type="button" onClick={() => setEdit(true)} className="-mx-2 block w-[calc(100%+16px)] rounded-md px-2 py-1 text-left transition-base hover:bg-hover" title="Modifier">
      <div className="text-sm text-ink">{revisit?.text || <span className="text-ink-3">Aucune condition</span>}</div>
      <div className="mt-0.5 text-xs text-ink-3">{[revisit?.by, followUp ? `relance ${followUpLabel(followUp.date)?.text.toLowerCase()}` : "pas de relance"].filter(Boolean).join(" · ")}</div>
    </button>
  );
}

export function NoteForm({ slug, personId }: { slug?: string; personId?: string }) {
  const { pending, run } = useAction();
  const [v, setV] = useState("");
  return (
    <form className="flex items-start gap-2" onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; run(() => (slug ? addCompanyNote(slug, v) : addPersonNote(personId!, v)), "Note ajoutée.", () => setV("")); }}>
      <Textarea value={v} onChange={(e) => setV(e.target.value)} rows={1} placeholder="Une note" aria-label="Nouvelle note" className="field-sizing min-h-8.5 flex-1 resize-none text-sm" />
      <Button type="submit" size="sm" loading={pending} disabled={!v.trim()} className="h-8.5">Ajouter</Button>
    </form>
  );
}

export function AddPerson({ slug }: { slug: string }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [founder, setFounder] = useState(true);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-sm text-ink-3 transition-base hover:text-ink"><Plus size={13} />Ajouter une personne</button>;
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => addCompanyPerson(slug, { name, role, founder }), "Personne ajoutée.", () => { setOpen(false); setName(""); setRole(""); }); }}>
      <div className="flex gap-2"><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom" aria-label="Nom" className="text-sm" /><Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Fonction" aria-label="Fonction" className="text-sm" /></div>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 text-sm text-ink-2"><input type="checkbox" checked={founder} onChange={(e) => setFounder(e.target.checked)} className="accent-[var(--green)]" />Fondateur</label>
        <div className="ml-auto flex gap-1.5"><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Annuler</Button><Button type="submit" size="sm" variant="primary" loading={pending} disabled={name.trim().length < 2}>Ajouter</Button></div>
      </div>
    </form>
  );
}

export function KnownBy({ personId, me, known }: { personId: string; me: string; known: MemoryPerson["knownBy"] }) {
  const { pending, run } = useAction();
  const mine = known.find((k) => k.userId === me);
  const [how, setHow] = useState("");
  return (
    <div className="space-y-2.5">
      {known.length === 0 && <p className="text-sm text-ink-3">Personne dans l&apos;équipe.</p>}
      {known.map((k) => (
        <div key={k.userId} className="flex items-center gap-2.5">
          <Avatar name={k.name} size={24} />
          <div className="min-w-0 flex-1"><div className="text-sm text-ink">{k.name}</div>{k.how && <div className="text-xs text-ink-3">{k.how}</div>}</div>
          {k.userId === me && <button type="button" onClick={() => run(() => setKnownByAction(personId, "", false), undefined)} className="text-xs text-ink-3 hover:text-ink">Retirer</button>}
        </div>
      ))}
      {!mine && (
        <form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); run(() => setKnownByAction(personId, how, true), "C'est noté.", () => setHow("")); }}>
          <Input value={how} onChange={(e) => setHow(e.target.value)} placeholder="Comment vous la connaissez" aria-label="Comment vous la connaissez" maxLength={120} className="text-sm" />
          <Button type="submit" size="sm" loading={pending}>Je la connais</Button>
        </form>
      )}
    </div>
  );
}

/* ------------------------------ Activité ------------------------------ */

const KIND: Record<string, string> = { deal: "Dossier", document: "Document", ia: "Analyse", analyse: "Analyse", avis: "Avis", question: "Question", memoire: "Mémoire", agent: "Agent", email: "Email", memo: "Mémo", validation: "Export", export: "Export", comite: "Comité" };

function detailLine(r: ActivityRow): string {
  const d = r.detail;
  if (r.action === "deal.stade" || r.action === "deal.reouverture") return `${stageLabel(String(d.de ?? ""))} → ${stageLabel(String(d.vers ?? ""))}`;
  if (r.action === "deal.rejet") return String(d.motif ?? "");
  if (r.action === "memoire.relance") return [d.date ? `le ${dateFr(String(d.date))}` : "", String(d.condition ?? "")].filter(Boolean).join(" · ");
  if (r.action === "document.depot" && Array.isArray(d.fichiers)) return (d.fichiers as string[]).join(", ");
  for (const k of ["note", "avis", "titre", "question", "nom"]) if (typeof d[k] === "string") return String(d[k]);
  return "";
}

export function ActivityList({ rows, empty = "Rien pour l'instant." }: { rows: ActivityRow[]; empty?: string }) {
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-sm text-ink-3">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="grid grid-cols-[96px_84px_1fr] gap-x-3 px-4 py-2.5 text-sm">
          <span className="tnum text-ink-3">{dateFr(r.at)}</span>
          <span className="text-ink-3">{KIND[r.action.split(".")[0]] ?? "Activité"}</span>
          <div className="min-w-0">
            <div className="text-ink">{ACTION_LABEL[r.action] ?? r.action}{r.company && <span className="text-ink-3"> · {r.company}</span>}</div>
            <div className="truncate text-xs text-ink-3">{[detailLine(r), r.userName].filter(Boolean).join(" · ")}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const HK: Record<HistoryKind, { label: string; dot: string }> = {
  echange: { label: "Échanges", dot: "border border-ink-2 bg-surface" },
  decision: { label: "Décisions", dot: "bg-ink" },
  avancee: { label: "Avancées", dot: "bg-green" },
  piece: { label: "Pièces", dot: "bg-ink-3" },
  note: { label: "Notes", dot: "bg-line-strong" },
};
const monthFr = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

/** L'histoire de la société avec le fonds, mois par mois : échanges, décisions et motifs, avancées. */
export function History({ items }: { items: HistoryItem[] }) {
  const [k, setK] = useState<HistoryKind | null>(null);
  const kinds = (Object.keys(HK) as HistoryKind[]).filter((x) => items.some((i) => i.kind === x));
  const shown = items.filter((i) => !k || i.kind === k);
  const months: [string, HistoryItem[]][] = [];
  for (const i of shown) { const m = monthFr(i.at); const last = months[months.length - 1]; if (last?.[0] === m) last[1].push(i); else months.push([m, [i]]); }
  if (items.length === 0) return <p className="px-4 py-8 text-center text-sm text-ink-3">Rien pour l&apos;instant.</p>;
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-3" role="group" aria-label="Type d'évènement">
        <Chip on={k === null} onClick={() => setK(null)}>Tout <span className="tnum opacity-70">{items.length}</span></Chip>
        {kinds.map((x) => <Chip key={x} on={k === x} onClick={() => setK(k === x ? null : x)}>{HK[x].label} <span className="tnum opacity-70">{items.filter((i) => i.kind === x).length}</span></Chip>)}
      </div>
      <div className="px-4 py-3">
        {months.map(([m, list]) => (
          <section key={m} className="mb-2">
            <h4 className="label py-2 first-letter:uppercase">{m}</h4>
            <ol className="relative ml-1.5 border-l border-line">
              {list.map((i) => (
                <li key={i.id} className="relative pb-3.5 pl-5 last:pb-1">
                  <span className={cn("absolute top-1.5 -left-[4.5px] size-2 rounded-full ring-2 ring-surface", HK[i.kind].dot)} aria-hidden />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className={cn("text-sm", i.kind === "decision" ? "font-strong text-ink" : "text-ink")}>{i.title}</span>
                    <span className="tnum text-xs text-ink-3">{dateFr(i.at)}{i.by ? ` · ${i.by}` : ""}</span>
                  </div>
                  {i.detail && <p className="mt-0.5 max-w-[70ch] text-sm leading-5 text-ink-2">{i.detail}</p>}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Activité, notes, tâches, pièces : un onglet à la fois. */
export function RecordTabs({ tabs }: { tabs: { key: string; label: string; count?: number; content: ReactNode }[] }) {
  const [on, setOn] = useState(tabs[0].key);
  return (
    <div>
      <div role="tablist" className="mb-3 flex gap-5 border-b border-line">
        {tabs.map((t) => (
          <button key={t.key} role="tab" type="button" aria-selected={on === t.key} onClick={() => setOn(t.key)} className={cn("-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-sm transition-base", on === t.key ? "border-brand font-strong text-ink" : "border-transparent text-ink-3 hover:text-ink")}>
            {t.label}{t.count !== undefined && t.count > 0 && <span className="tnum text-xs font-normal text-ink-3">{t.count}</span>}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">{tabs.find((t) => t.key === on)?.content}</div>
    </div>
  );
}

