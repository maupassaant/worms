"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { Check, CircleAlert, FileText, Globe, Loader, Plus, X } from "lucide-react";
import { Badge, Button, Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { DeckFacts } from "@/lib/intake";

const MAX_DECKS = 30;
const MAX_BYTES = 32 * 1024 * 1024;

type Row = {
  id: string;
  file: File;
  name: string;
  facts: DeckFacts;
  state: "lecture" | "pret" | "creation" | "cree" | "existe" | "erreur";
  error?: string;
  slug?: string;
};

const value = (f: DeckFacts, k: keyof DeckFacts) => f[k]?.value ?? "";

/** Lit chaque deck pour en tirer le nom et le site, trois à la fois. */
async function peekAll(rows: Row[], update: (id: string, patch: Partial<Row>) => void) {
  const queue = [...rows];
  const worker = async () => {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const body = new FormData();
      body.append("files", r.file);
      try {
        const res = await fetch("/api/upload/peek", { method: "POST", body });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        const facts = (j.facts ?? {}) as DeckFacts;
        update(r.id, { facts, name: value(facts, "name") || r.name, state: "pret" });
      } catch (e) {
        update(r.id, { state: "erreur", error: (e as Error).message || "Deck illisible." });
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

const fromFile = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\b(deck|pitch|s[ée]rie [a-e]|seed|20\d\d.*)\b/gi, "").replace(/\s+/g, " ").trim();

/**
 * Import en masse : un deck par startup. Chaque deck est lu pour le nom et le site, la personne
 * vérifie, puis un dossier est créé par deck et son analyse lancée. Les sites seuls : à venir.
 */
export function BulkImportDialog({ open, onClose, vehicles }: { open: boolean; onClose: () => void; vehicles: { key: string; name: string }[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [vehicle, setVehicle] = useState("");
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRows([]); setVehicle(vehicles[0]?.key ?? ""); setRunning(false); setDone(false); setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const update = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const add = (list: FileList | File[]) => {
    if (running || done) return;
    const decks = [...list].filter((f) => /\.(pdf|pptx)$/i.test(f.name));
    if (decks.length < list.length) setError("Seuls les decks PDF ou PowerPoint sont importés.");
    else setError(null);
    const fresh = decks.filter((f) => !rows.some((r) => r.file.name === f.name && r.file.size === f.size));
    const big = fresh.find((f) => f.size > MAX_BYTES);
    if (big) return setError(`« ${big.name} » dépasse 32 Mo.`);
    if (rows.length + fresh.length > MAX_DECKS) return setError(`${MAX_DECKS} decks au plus par import.`);
    const added: Row[] = fresh.map((file) => ({ id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`, file, name: fromFile(file.name), facts: {}, state: "lecture" }));
    setRows((rs) => [...rs, ...added]);
    void peekAll(added, update);
  };

  const create = async () => {
    setRunning(true);
    setError(null);
    for (const r of rows) {
      if (r.state !== "pret" || !r.name.trim()) continue;
      update(r.id, { state: "creation" });
      const body = new FormData();
      body.append("files", r.file);
      body.set("name", r.name.trim());
      body.set("website", value(r.facts, "website"));
      body.set("tagline", value(r.facts, "tagline"));
      body.set("theme", value(r.facts, "theme"));
      body.set("city", value(r.facts, "city"));
      body.set("round", value(r.facts, "round"));
      body.set("amount", value(r.facts, "amount"));
      body.set("origin", "Import en masse");
      body.set("vehicle", vehicle);
      body.set("analyze", "1");
      try {
        const res = await fetch("/api/startups", { method: "POST", body });
        const j = await res.json();
        if (res.status === 409) update(r.id, { state: "existe", error: j.error });
        else if (!res.ok) update(r.id, { state: "erreur", error: j.error || "Création impossible." });
        else update(r.id, { state: "cree", slug: j.slug });
      } catch {
        update(r.id, { state: "erreur", error: "Serveur injoignable." });
      }
    }
    setRunning(false);
    setDone(true);
    router.refresh();
  };

  const ready = rows.filter((r) => r.state === "pret" && r.name.trim()).length;
  const reading = rows.some((r) => r.state === "lecture");
  const created = rows.filter((r) => r.state === "cree").length;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && !running && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content
          className="fixed top-[6vh] left-1/2 z-50 flex max-h-[88vh] w-[min(680px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in flex-col rounded-xl border border-line bg-surface shadow-3"
          aria-describedby={undefined}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        >
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <Dialog.Title className="text-lg text-ink">Importer des startups</Dialog.Title>
            <Dialog.Close disabled={running} className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink disabled:opacity-40" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pb-6">
            <section>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="text-sm font-strong text-ink-2">Decks</span>
                <span className="tnum text-xs text-ink-3">{rows.length} / {MAX_DECKS}</span>
              </div>
              <div className={cn("rounded-lg border transition-base", over ? "border-brand-line bg-brand-tint/40" : "border-line")}>
                {rows.length > 0 && (
                  <ul className="max-h-[42vh] divide-y divide-line overflow-y-auto">
                    {rows.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 px-3.5 py-2">
                        <FileText size={15} className="shrink-0 text-ink-3" />
                        <div className="min-w-0 flex-1">
                          {r.state === "pret" || r.state === "lecture" ? (
                            <Input aria-label={`Nom de la société pour ${r.file.name}`} value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} disabled={running || r.state === "lecture"} className="h-7.5" />
                          ) : r.slug ? (
                            <Link href={`/deals/${r.slug}`} className="block truncate text-sm font-strong text-ink underline-offset-2 hover:underline">{r.name}</Link>
                          ) : (
                            <span className="block truncate text-sm text-ink">{r.name || r.file.name}</span>
                          )}
                          <span className="mt-0.5 flex items-center gap-1.5 truncate text-2xs text-ink-3" title={r.error ?? r.file.name}>
                            {value(r.facts, "website") ? <><Globe size={11} className="shrink-0" />{value(r.facts, "website").replace(/^https?:\/\//, "")}</> : r.file.name}
                          </span>
                        </div>
                        <RowState row={r} />
                        {!running && !done && <button type="button" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} className="rounded-sm p-1 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label={`Retirer ${r.file.name}`}><X size={14} /></button>}
                      </li>
                    ))}
                  </ul>
                )}
                <div className={cn("flex flex-wrap items-center gap-3 px-3.5 py-3", rows.length > 0 && "border-t border-line")}>
                  <Button type="button" size="sm" onClick={() => input.current?.click()} disabled={running || done || rows.length >= MAX_DECKS}><Plus size={14} /> Ajouter des decks</Button>
                  <span className="text-xs text-ink-3">PDF ou PowerPoint · un deck par startup · 32 Mo chacun</span>
                </div>
              </div>
              <input ref={input} type="file" multiple accept=".pdf,.pptx" className="hidden" onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
            </section>

            <section aria-disabled="true">
              <label htmlFor="bulk-sites" className="mb-2 flex items-center gap-2 text-sm font-strong text-ink-2">Sites, sans deck <Badge>À venir</Badge></label>
              <Textarea id="bulk-sites" rows={3} disabled placeholder={"startup-une.com\nstartup-deux.fr"} className="w-full resize-none opacity-60" title="Worms lira le site et l'analysera, comme un deck." />
            </section>

            <div className="max-w-xs">
              <label htmlFor="bulk-fund" className="mb-1.5 block text-sm font-strong text-ink-2">Fonds</label>
              <Select id="bulk-fund" value={vehicle} onChange={(e) => setVehicle(e.target.value)} disabled={running || done}><option value="">Non attribué</option>{vehicles.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}</Select>
            </div>

            {error && <p className="flex items-start gap-2 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p>}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
            <span className="flex items-center gap-2 text-xs text-ink-3">
              {running ? <><Loader size={13} className="animate-spin" />Création des dossiers…</> : done ? `${created} dossier${created > 1 ? "s" : ""} créé${created > 1 ? "s" : ""}, analyses en cours` : reading ? <><Loader size={13} className="animate-spin" />Lecture des decks…</> : rows.length === 0 ? "Aucun deck" : `${ready} prêt${ready > 1 ? "s" : ""}`}
            </span>
            <div className="flex gap-2">
              {done ? (
                <Button variant="primary" onClick={onClose}>Fermer</Button>
              ) : (
                <>
                  <Button variant="secondary" onClick={onClose} disabled={running}>Annuler</Button>
                  <Button variant="brand" onClick={() => void create()} disabled={ready === 0 || reading || running} loading={running}>{ready > 1 ? `Créer ${ready} dossiers` : "Créer le dossier"}</Button>
                </>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RowState({ row }: { row: Row }) {
  switch (row.state) {
    case "lecture": return <Loader size={13} className="shrink-0 animate-spin text-ink-3" aria-label="Lecture du deck" />;
    case "creation": return <span className="flex shrink-0 items-center gap-1.5 text-2xs text-ink-3"><Loader size={12} className="animate-spin" />Création</span>;
    case "cree": return <Badge tone="green"><Check size={11} /> Créé</Badge>;
    case "existe": return <span title={row.error}><Badge tone="warn">Déjà présent</Badge></span>;
    case "erreur": return <span title={row.error}><Badge tone="risk"><CircleAlert size={11} /> Échec</Badge></span>;
    default: return null;
  }
}
