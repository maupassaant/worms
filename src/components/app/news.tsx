"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Plus, X } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { useAction } from "./buttons";
import { deleteCompanyEvent, saveCompanyEvent } from "@/app/actions";
import { ENTRY_KINDS, EVENT_KIND_LABEL } from "@/lib/format";

type Kind = (typeof ENTRY_KINDS)[number];
const empty = (kind: Kind) => ({ kind, date: new Date().toISOString().slice(0, 10), title: kind === "board" ? "Board" : "", body: "", place: "", sourceLabel: "", sourceUrl: "" });

/** Saisie d'une nouvelle ou d'un board. Une nouvelle dit d'où elle vient (email, compte rendu, article). */
export function AddEvent({ slug, kind = "financement", label, variant = "secondary" }: { slug: string; kind?: Kind; label: string; variant?: "primary" | "secondary" | "ghost" }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [e, setE] = useState(empty(kind));
  const board = e.kind === "board";
  const set = (k: keyof typeof e) => (ev: { target: { value: string } }) => setE({ ...e, [k]: ev.target.value });
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setE(empty(kind)); }}>
      <Dialog.Trigger asChild><Button variant={variant} size="sm"><Plus size={13} /> {label}</Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[10vh] left-1/2 z-50 w-[min(560px,92vw)] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface p-6 shadow-3" aria-describedby={undefined}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg text-ink">{board ? "Board" : "Nouvelle"}</Dialog.Title>
            <Dialog.Close className="rounded-sm p-1.5 text-ink-3 hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>
          <form className="grid gap-3" onSubmit={(ev) => { ev.preventDefault(); run(() => saveCompanyEvent(slug, e), board ? "Board ajouté." : "Nouvelle ajoutée.", () => setOpen(false)); }}>
            <div className="grid grid-cols-[1fr_160px] gap-3">
              <Select value={e.kind} onChange={set("kind")} aria-label="Type">{ENTRY_KINDS.map((k) => <option key={k} value={k}>{EVENT_KIND_LABEL[k]}</option>)}</Select>
              <Input type="date" value={e.date} onChange={set("date")} aria-label="Date" required />
            </div>
            <Input placeholder={board ? "Board du T4" : "Titre"} value={e.title} onChange={set("title")} aria-label="Titre" required />
            {board && <Input placeholder="Lieu" value={e.place} onChange={set("place")} aria-label="Lieu" />}
            <Textarea rows={4} placeholder={board ? "Ordre du jour" : "Détail"} value={e.body} onChange={set("body")} aria-label={board ? "Ordre du jour" : "Détail"} />
            {!board && (
              <div className="grid grid-cols-2 gap-3">
                <Input placeholder="Source : email, compte rendu…" value={e.sourceLabel} onChange={set("sourceLabel")} aria-label="Source" />
                <Input type="url" placeholder="Lien (https://…)" value={e.sourceUrl} onChange={set("sourceUrl")} aria-label="Lien de la source" />
              </div>
            )}
            <div className="mt-1 flex justify-end gap-2"><Dialog.Close asChild><Button variant="ghost" type="button">Annuler</Button></Dialog.Close><Button variant="primary" type="submit" loading={pending}>Ajouter</Button></div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function RemoveEvent({ slug, id }: { slug: string; id: string }) {
  const { pending, run } = useAction();
  return (
    <button type="button" disabled={pending} onClick={() => run(() => deleteCompanyEvent(slug, id), "Entrée retirée.")} className="on-hover rounded-xs p-1 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Retirer" title="Retirer">
      <X size={13} />
    </button>
  );
}
