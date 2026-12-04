"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { CircleAlert, FileText, Loader, Plus, X } from "lucide-react";
import { Badge, Button, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { followJob } from "./upload";
import { SERIES, THEME_GROUPS, THEMES } from "@/lib/thesis";
import type { DeckFacts, Found } from "@/lib/intake";

type Field = "name" | "website" | "origin" | "tagline" | "theme" | "city" | "round" | "amount" | "vehicle";
type Peek = { files: { name: string; deck: boolean; supported: boolean; pages: number }[]; facts: DeckFacts };
const ORIGINS = ["Email entrant", "Réseau", "Recommandation d'un fondateur", "Co-investisseur", "Banque d'affaires", "Salon professionnel", "Accélérateur"];
const MAX_FILES = 20;
const MAX_TOTAL = 50 * 1024 * 1024;
const empty: Record<Field, string> = { name: "", website: "", origin: "", tagline: "", theme: "", city: "", round: "", amount: "", vehicle: "" };

/** D'où vient une valeur pré-remplie : la page du deck, le nom du fichier, ou le jeu d'exemple. */
const origin = (f: Found) => (f.from === "exemple" ? "jeu d'exemple" : f.from === "fichier" ? "nom du fichier" : f.page ? `deck, p. ${f.page}` : "deck");

/**
 * Ajouter une startup : les pièces d'abord, la fiche se remplit avec ce que le deck contient,
 * la personne corrige et crée le dossier. L'analyse se lance ensuite depuis la page du dossier.
 */
export function StartupDialog({ open, onClose, vehicles }: { open: boolean; onClose: () => void; vehicles: { key: string; name: string; strategy: string }[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [reading, setReading] = useState(false);
  const [f, setF] = useState(empty);
  const [auto, setAuto] = useState<Partial<Record<Field, Found>>>({});
  const [touched, setTouched] = useState<Set<Field>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFiles([]); setPeek(null); setF({ ...empty, vehicle: vehicles[0]?.key ?? "" }); setAuto({}); setTouched(new Set()); setBusy(null); setError(null);
  }, [open]);

  // Chaque changement de pièces relance la lecture ; un champ déjà saisi n'est jamais écrasé.
  useEffect(() => {
    if (files.length === 0) { setPeek(null); return; }
    let live = true;
    const body = new FormData();
    files.forEach((x) => body.append("files", x));
    setReading(true);
    fetch("/api/upload/peek", { method: "POST", body })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j as Peek; })
      .then((p) => {
        if (!live) return;
        setPeek(p);
        const found: Partial<Record<Field, Found>> = {};
        const map: [Field, keyof DeckFacts][] = [["name", "name"], ["website", "website"], ["tagline", "tagline"], ["theme", "theme"], ["city", "city"], ["round", "round"], ["amount", "amount"]];
        for (const [field, k] of map) if (p.facts[k] && !touched.has(field)) found[field] = p.facts[k];
        setAuto(found);
        setF((cur) => ({ ...cur, ...Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v!.value])) }));
      })
      .catch((e) => live && setError((e as Error).message || "Lecture des pièces impossible."))
      .finally(() => live && setReading(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const add = (list: FileList | File[]) => {
    const next = [...files, ...[...list].filter((x) => !files.some((y) => y.name === x.name && y.size === x.size))];
    if (next.length > MAX_FILES) return setError(`Vingt fichiers au plus.`);
    if (next.reduce((a, x) => a + x.size, 0) > MAX_TOTAL) return setError("Les pièces dépassent 50 Mo au total.");
    setError(null);
    setFiles(next);
  };
  const remove = (name: string) => setFiles(files.filter((x) => x.name !== name));
  const set = (k: Field) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setTouched(new Set(touched).add(k)); setAuto((a) => { const next = { ...a }; delete next[k]; return next; }); };

  const submit = async () => {
    setError(null);
    setBusy("Création du dossier…");
    try {
      const body = new FormData();
      files.forEach((x) => body.append("files", x));
      (Object.keys(f) as Field[]).forEach((k) => body.set(k, f[k]));
      const res = await fetch("/api/startups", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (json.jobId) {
        setBusy("Lecture des documents…");
        const job = await followJob(json.jobId, () => {});
        if (job.status === "failed") throw new Error(job.error ?? "La lecture des documents a échoué.");
      }
      onClose();
      router.push(`/deals/${json.slug}`);
      router.refresh();
    } catch (e) {
      setError((e as Error).message || "La création a échoué. Réessayez.");
      setBusy(null);
    }
  };

  const Label = ({ k, children, htmlFor }: { k?: Field; children: React.ReactNode; htmlFor: string }) => (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-strong text-ink-2">
      <span>{children}</span>
      {k && auto[k] && <span className="flex items-center gap-1 text-2xs font-normal text-ink-3" title="Valeur lue dans les pièces, à vérifier"><span className="size-1.5 rounded-full bg-brand" aria-hidden />{origin(auto[k]!)}</span>}
    </label>
  );
  const valid = f.name.trim().length > 0;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content
          className="fixed top-[6vh] left-1/2 z-50 flex max-h-[88vh] w-[min(620px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in flex-col rounded-xl border border-line bg-surface shadow-3"
          aria-describedby={undefined}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        >
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <Dialog.Title className="text-lg text-ink">Ajouter une startup</Dialog.Title>
            <Dialog.Close disabled={Boolean(busy)} className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink disabled:opacity-40" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>

          <form id="startup-form" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 pb-6" onSubmit={(e) => { e.preventDefault(); if (valid && !busy) void submit(); }}>
            <section>
              <div className="mb-2 text-sm font-strong text-ink-2">Deck et documents</div>
              <div className={cn("rounded-lg border transition-base", over ? "border-brand-line bg-brand-tint/40" : "border-line")}>
                {files.length > 0 && (
                  <ul className="divide-y divide-line">
                    {files.map((x) => {
                      const meta = peek?.files.find((p) => p.name === x.name);
                      return (
                        <li key={x.name} className="flex items-center gap-3 px-3.5 py-2.5">
                          <FileText size={16} className="shrink-0 text-ink-3" />
                          <span className="min-w-0 flex-1 truncate text-sm text-ink">{x.name}</span>
                          {reading && !meta ? <Loader size={13} className="animate-spin text-ink-3" /> : meta?.deck ? <span className="rounded-full border border-brand-line bg-brand-tint px-2 py-0.5 text-2xs font-strong text-brand-ink">Deck détecté{meta.pages ? ` · ${meta.pages} p.` : ""}</span> : meta && !meta.supported ? <span className="text-2xs text-risk">Format non lu</span> : null}
                          <button type="button" onClick={() => remove(x.name)} disabled={Boolean(busy)} className="rounded-sm px-2 py-1 text-xs font-strong text-ink-2 transition-base hover:bg-hover hover:text-ink">Retirer</button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className={cn("flex flex-wrap items-center gap-3 px-3.5 py-3", files.length > 0 && "border-t border-line")}>
                  <Button type="button" size="sm" onClick={() => input.current?.click()} disabled={Boolean(busy)}><Plus size={14} /> Ajouter des documents</Button>
                  <span className="text-xs text-ink-3">PDF, PowerPoint, Word, Excel · 20 fichiers, 50 Mo au total</span>
                </div>
              </div>
              <input ref={input} type="file" multiple accept=".pdf,.pptx,.docx,.xlsx,.txt" className="hidden" onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
            </section>

            <div>
              <Label k="name" htmlFor="st-name">Nom de la société</Label>
              <Input id="st-name" value={f.name} onChange={set("name")} placeholder="Acme Robotique" autoComplete="off" required />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label k="website" htmlFor="st-site">Site web</Label>
                <Input id="st-site" value={f.website} onChange={set("website")} placeholder="exemple.com" autoComplete="off" />
                {files.length === 0 && f.website.trim() && <p className="mt-1.5 flex items-center gap-1.5 text-2xs text-ink-3" title="Sans deck, Worms lira le site et l'analysera."><Badge>À venir</Badge>Analyse depuis le site seul</p>}
              </div>
              <div>
                <Label htmlFor="st-origin">Source du dossier</Label>
                <Input id="st-origin" list="st-origins" value={f.origin} onChange={set("origin")} placeholder="Email entrant, réseau…" autoComplete="off" />
                <datalist id="st-origins">{ORIGINS.map((o) => <option key={o} value={o} />)}</datalist>
              </div>
            </div>
            <div><Label k="tagline" htmlFor="st-tag">Activité</Label><Input id="st-tag" value={f.tagline} onChange={set("tagline")} placeholder="Ce que fait la société, en une phrase" autoComplete="off" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label k="theme" htmlFor="st-theme">Secteur</Label>
                <Select id="st-theme" value={f.theme} onChange={set("theme")}><option value="">—</option>{THEME_GROUPS.map((g) => <optgroup key={g} label={g}>{THEMES.filter((t) => t.group === g).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</optgroup>)}</Select>
              </div>
              <div><Label k="city" htmlFor="st-city">Ville</Label><Input id="st-city" value={f.city} onChange={set("city")} placeholder="Lyon" autoComplete="off" /></div>
              <div>
                <Label k="round" htmlFor="st-round">Tour</Label>
                <Select id="st-round" value={f.round} onChange={set("round")}><option value="">—</option>{SERIES.map((s) => <option key={s.key} value={s.key === "Seed" ? "Seed" : `Série ${s.key}`}>{s.key === "E" ? "Série E" : s.label}</option>)}</Select>
              </div>
              <div><Label k="amount" htmlFor="st-amount">Montant du tour (M€)</Label><Input id="st-amount" inputMode="decimal" value={f.amount} onChange={set("amount")} placeholder="20" autoComplete="off" /></div>
            </div>
            <div>
              <Label htmlFor="st-fund">Fonds</Label>
              <Select id="st-fund" value={f.vehicle} onChange={set("vehicle")}><option value="">Non attribué</option>{vehicles.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}</Select>
            </div>
            {error && <p className="flex items-start gap-2 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p>}
          </form>

          <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
            <span className="flex items-center gap-2 text-xs text-ink-3">{busy ? <><Loader size={13} className="animate-spin" />{busy}</> : reading ? <><Loader size={13} className="animate-spin" />Lecture du deck…</> : !valid ? "Nom de la société manquant" : files.length === 0 ? "Aucune pièce jointe" : `${files.length} pièce${files.length > 1 ? "s" : ""} jointe${files.length > 1 ? "s" : ""}`}</span>
            <div className="flex gap-2">
              <Button variant="secondary" type="button" onClick={onClose} disabled={Boolean(busy)}>Annuler</Button>
              <Button variant="brand" type="submit" form="startup-form" disabled={!valid || Boolean(busy) || reading} loading={Boolean(busy)}>Créer le dossier</Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
