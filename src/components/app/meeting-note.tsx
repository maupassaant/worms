"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { NotebookPen, X } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { useAction } from "./buttons";
import { saveMeetingNote } from "@/app/actions";

/** Note de réunion saisie à la main, en attendant le connecteur : elle est indexée comme un document du dossier. */
export function MeetingNoteButton({ slug }: { slug: string }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState({ title: "", date: new Date().toISOString().slice(0, 10), attendees: "", text: "" });
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild><Button><NotebookPen size={14} /> Note de réunion</Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[10vh] left-1/2 z-50 w-[min(600px,92vw)] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface p-6 shadow-3" aria-describedby={undefined}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg text-ink">Note de réunion</Dialog.Title>
            </div>
            <Dialog.Close className="rounded-sm p-1.5 text-ink-3 hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => saveMeetingNote(slug, note), "Note ajoutée au dossier et indexée.", () => { setOpen(false); setNote((n) => ({ ...n, title: "", attendees: "", text: "" })); }); }}>
            <div className="grid grid-cols-[1fr_160px] gap-3">
              <Input placeholder="Objet de la réunion" value={note.title} onChange={(e) => setNote({ ...note, title: e.target.value })} aria-label="Objet de la réunion" required />
              <Input type="date" value={note.date} onChange={(e) => setNote({ ...note, date: e.target.value })} aria-label="Date" />
            </div>
            <Input placeholder="Participants" value={note.attendees} onChange={(e) => setNote({ ...note, attendees: e.target.value })} aria-label="Participants" />
            <Textarea rows={9} placeholder="Notes" value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} aria-label="Notes" required />
            <div className="mt-1 flex justify-end gap-2"><Dialog.Close asChild><Button variant="ghost" type="button">Annuler</Button></Dialog.Close><Button variant="primary" type="submit" loading={pending}>Ajouter au dossier</Button></div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
