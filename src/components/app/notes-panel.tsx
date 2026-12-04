"use client";
import { useEffect, useMemo, useState } from "react";
import { Dialog } from "radix-ui";
import { CircleAlert, Folder, NotebookPen, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button, Input, Skeleton, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { dateFr } from "@/lib/format";
import { listDealNotes, removeDealNote, saveDealNote } from "@/app/actions";
import type { DealNote } from "@/server/modules/memory";

/** Dossiers proposés d'office ; l'équipe en crée d'autres en les nommant. */
const DEFAULT_FOLDERS = ["Appels", "Lectures", "Questions"];
const ALL = "__toutes";
const NONE = "";

/**
 * Notes du dossier : un panneau à droite, ouvert sans masquer la page. Les notes se rangent dans
 * des dossiers (Appels, Lectures, Questions, ou un nom libre).
 */
export function NotesButton({ slug, name, count }: { slug: string; name: string; count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-line-strong bg-raised px-2.5 text-sm text-ink shadow-1 transition-base hover:bg-hover">
        <NotebookPen size={14} className="text-ink-3" /> Notes{count > 0 && <span className="tnum text-xs text-ink-3">{count}</span>}
      </button>
      <NotesPanel slug={slug} name={name} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function NotesPanel({ slug, name, open, onClose }: { slug: string; name: string; open: boolean; onClose: () => void }) {
  const [notes, setNotes] = useState<DealNote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [folder, setFolder] = useState<string>(ALL);
  const [editing, setEditing] = useState<{ id?: string; text: string; folder: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setError(null);
    listDealNotes(slug).then((r) => { if (!live) return; if (r.ok) setNotes(r.data ?? []); else setError(r.error); });
    return () => { live = false; };
  }, [open, slug]);

  const folders = useMemo(() => {
    const used = [...new Set((notes ?? []).map((n) => n.folder).filter(Boolean))];
    return [...DEFAULT_FOLDERS.filter((f) => !used.includes(f)), ...used].sort((a, b) => a.localeCompare(b, "fr"));
  }, [notes]);
  const counts = (f: string) => (notes ?? []).filter((n) => n.folder === f).length;
  const shown = (notes ?? []).filter((n) => folder === ALL || n.folder === folder);

  const save = async () => {
    if (!editing?.text.trim()) return;
    setBusy(true);
    const r = await saveDealNote(slug, editing);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setNotes(r.data ?? []);
    setEditing(null);
    setError(null);
  };
  const remove = async (id: string) => {
    const r = await removeDealNote(slug, id);
    if (!r.ok) return setError(r.error);
    setNotes(r.data ?? []);
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()} modal={false}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed top-[52px] right-3 bottom-3 z-40 flex w-[min(420px,calc(100vw-24px))] animate-pop-in flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-3"
        >
          <header className="flex items-center gap-3 border-b border-line px-5 py-4">
            <NotebookPen size={16} className="text-ink-3" />
            <Dialog.Title className="min-w-0 flex-1 truncate text-md font-strong text-ink">Notes <span className="font-normal text-ink-3">· {name}</span></Dialog.Title>
            <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={17} /></Dialog.Close>
          </header>

          <nav aria-label="Dossiers de notes" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-4 py-2.5">
            <Chip active={folder === ALL} onClick={() => setFolder(ALL)} label="Toutes" count={notes?.length ?? 0} />
            {folders.map((f) => <Chip key={f} active={folder === f} onClick={() => setFolder(f)} label={f} count={counts(f)} />)}
            {counts(NONE) > 0 && <Chip active={folder === NONE} onClick={() => setFolder(NONE)} label="Sans dossier" count={counts(NONE)} />}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {editing ? (
              <form className="mb-5 rounded-lg border border-line bg-raised p-3 shadow-1" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                <Textarea autoFocus rows={6} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} placeholder="Appel avec la fondatrice, lecture du modèle financier…" aria-label="Texte de la note" maxLength={4000} className="w-full resize-y border-0 bg-transparent px-0 shadow-none focus:ring-0" />
                <div className="mt-2 flex items-center gap-2 border-t border-line pt-2.5">
                  <Folder size={14} className="shrink-0 text-ink-3" />
                  <Input list="note-folders" value={editing.folder} onChange={(e) => setEditing({ ...editing, folder: e.target.value })} placeholder="Dossier" aria-label="Dossier de la note" maxLength={40} className="h-7.5 min-w-0 flex-1 text-sm" />
                  <datalist id="note-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)} disabled={busy}>Annuler</Button>
                  <Button type="submit" size="sm" variant="primary" loading={busy} disabled={!editing.text.trim()}>Enregistrer</Button>
                </div>
              </form>
            ) : (
              <Button size="sm" className="mb-5" onClick={() => setEditing({ text: "", folder: folder === ALL ? "" : folder })}><Plus size={14} /> Nouvelle note</Button>
            )}

            {error && <p className="mb-4 flex items-start gap-2 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p>}

            {notes === null && !error ? (
              <div className="space-y-4" aria-label="Chargement des notes">{[0, 1, 2].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div>)}</div>
            ) : shown.length === 0 && !editing ? (
              <p className="py-10 text-center text-sm text-ink-3">{folder === ALL ? `Aucune note sur ${name}.` : `Aucune note dans « ${folder || "Sans dossier"} ».`}</p>
            ) : (
              <ul className="divide-y divide-line">
                {shown.filter((n) => n.id !== editing?.id).map((n) => {
                  const [first, ...rest] = n.text.split("\n");
                  return (
                    <li key={n.id} className="group py-3.5 first:pt-0">
                      <div className="flex items-start gap-2">
                        <p className="min-w-0 flex-1 text-sm font-strong text-ink">{first}</p>
                        {n.mine && (
                          <span className="flex shrink-0 gap-0.5 opacity-0 transition-base group-hover:opacity-100 focus-within:opacity-100">
                            <button type="button" onClick={() => setEditing({ id: n.id, text: n.text, folder: n.folder })} className="rounded-sm p-1 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Modifier la note"><Pencil size={13} /></button>
                            <button type="button" onClick={() => void remove(n.id)} className="rounded-sm p-1 text-ink-3 transition-base hover:bg-hover hover:text-risk" aria-label="Supprimer la note"><Trash2 size={13} /></button>
                          </span>
                        )}
                      </div>
                      {rest.join("\n").trim() && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-2">{rest.join("\n").trim()}</p>}
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-3">
                        <span>{n.by}</span><span aria-hidden>·</span><span title={n.edited ? "Modifiée" : undefined}>{dateFr(n.at)}</span>
                        {n.folder && folder === ALL && <><span aria-hidden>·</span><span className="inline-flex items-center gap-1"><Folder size={11} />{n.folder}</span></>}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Chip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-base", active ? "border-ink-3 bg-hover font-strong text-ink" : "border-line text-ink-2 hover:bg-hover hover:text-ink")}>
      {label}{count > 0 && <span className="tnum text-ink-3">{count}</span>}
    </button>
  );
}
