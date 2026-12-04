"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Dialog } from "radix-ui";
import { Check, ChevronRight, MessageSquare, Plus, X } from "lucide-react";
import { Avatar, Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { deleteTeamAction, saveTeamAction } from "@/app/actions";
import { useApp } from "./providers";
import type { Person } from "@/server/modules/fund";
import type { Team } from "@/server/modules/teams";

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** L'équipe du fonds : un filtre par équipe, une ligne par personne, le détail sur sa fiche. */
export function TeamView({ people, teams, me, canEdit }: { people: Person[]; teams: Team[]; me: string; canEdit: boolean }) {
  const [sel, setSel] = useState<string>("");
  const [dialog, setDialog] = useState<{ open: boolean; edit?: Team }>({ open: false });
  const team = teams.find((t) => t.id === sel);
  const shown = useMemo(() => (team ? people.filter((p) => team.members.includes(p.id)) : people), [people, team]);
  const name = (id: string) => teams.find((t) => t.id === id)?.name ?? "";
  const tab = (active: boolean) => cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-base", active ? "bg-ink font-strong text-ink-inverse" : "text-ink-2 hover:bg-hover hover:text-ink");

  return (
    <>
      <div className="mb-5 flex items-center gap-3">
        <nav aria-label="Équipes" className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 py-0.5">
          <button type="button" aria-pressed={!team} onClick={() => setSel("")} className={tab(!team)}>
            Tout le monde<span className={cn("tnum text-xs", !team ? "text-ink-inverse/70" : "text-ink-3")}>{people.length}</span>
          </button>
          {teams.map((t) => (
            <button key={t.id} type="button" aria-pressed={sel === t.id} onClick={() => setSel(t.id)} className={tab(sel === t.id)}>
              {t.name}<span className={cn("tnum text-xs", sel === t.id ? "text-ink-inverse/70" : "text-ink-3")}>{t.members.length}</span>
            </button>
          ))}
          {canEdit && (
            <button type="button" onClick={() => setDialog({ open: true })} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3.5 text-sm text-ink-3 transition-base hover:border-ink-3 hover:text-ink">
              <Plus size={13} />Nouvelle équipe
            </button>
          )}
        </nav>
        {team && canEdit && <Button size="sm" variant="ghost" onClick={() => setDialog({ open: true, edit: team })}>Modifier</Button>}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-1">
        {shown.map((p, i) => {
          const n = p.active.length + p.portfolio.length;
          return (
            <div key={p.id} className={cn("group relative flex items-center gap-4 px-5 py-4 transition-base hover:bg-hover/60", i > 0 && "border-t border-line")}>
              <Avatar name={p.name} size={40} src={p.avatarUrl || null} />
              <div className="min-w-0 flex-1">
                <Link href={`/fund/team/${p.id}`} className="block truncate text-[15px] font-strong text-ink after:absolute after:inset-0">
                  {p.name}{p.id === me && <span className="ml-1.5 font-normal text-ink-3">vous</span>}
                </Link>
                <p className="truncate text-sm text-ink-3">{[p.title, ...p.teams.map(name)].filter(Boolean).join(" · ")}</p>
              </div>
              <dl className="tnum hidden shrink-0 items-baseline gap-6 text-right sm:flex">
                <div><dt className="sr-only">Dossiers en cours</dt><dd className="text-sm text-ink">{p.active.length}<span className="ml-1 text-xs text-ink-3">{p.active.length > 1 ? "dossiers" : "dossier"}</span></dd></div>
                <div><dt className="sr-only">Participations</dt><dd className="text-sm text-ink">{p.portfolio.length}<span className="ml-1 text-xs text-ink-3">{p.portfolio.length > 1 ? "participations" : "participation"}</span></dd></div>
              </dl>
              {p.id !== me && (
                <Link href={`/messages/to/${p.id}`} aria-label={`Écrire à ${p.name}`} title={`Écrire à ${p.name.split(" ")[0]}`} className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-ink-3 opacity-0 transition-base group-hover:opacity-100 hover:bg-raised hover:text-ink focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
                  <MessageSquare size={15} />
                </Link>
              )}
              <ChevronRight size={16} className="shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              <span className="sr-only">{plural(n, "dossier", "dossiers")}</span>
            </div>
          );
        })}
        {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-ink-3">Personne dans cette équipe.</p>}
      </div>

      {canEdit && <TeamDialog key={dialog.edit?.id ?? "new"} open={dialog.open} edit={dialog.edit} people={people} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} onSaved={(id) => setSel(id)} />}
    </>
  );
}

function TeamDialog({ open, edit, people, onOpenChange, onSaved }: { open: boolean; edit?: Team; people: Person[]; onOpenChange: (o: boolean) => void; onSaved: (id: string) => void }) {
  const router = useRouter();
  const { toast } = useApp();
  const [name, setName] = useState(edit?.name ?? "");
  const [members, setMembers] = useState<string[]>(edit?.members ?? []);
  const [pending, start] = useTransition();
  const toggle = (id: string) => setMembers((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const done = (msg: string, id: string) => { toast(msg); onOpenChange(false); onSaved(id); router.refresh(); };
  const save = () => start(async () => {
    const r = await saveTeamAction({ id: edit?.id, name, members });
    if (!r.ok) return toast(r.error ?? "L'équipe n'a pas été enregistrée.", "error");
    done(edit ? "Équipe enregistrée." : `Équipe « ${name.trim()} » créée.`, (r.data as { id: string }).id);
  });
  const remove = () => start(async () => {
    const r = await deleteTeamAction(edit!.id);
    if (!r.ok) return toast(r.error ?? "L'équipe n'a pas été supprimée.", "error");
    done("Équipe supprimée.", "");
  });
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[14vh] left-1/2 z-50 w-[min(440px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface shadow-3">
          <form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-4">
              <Dialog.Title className="text-lg text-ink">{edit ? "Modifier l'équipe" : "Nouvelle équipe"}</Dialog.Title>
              <Dialog.Description className="sr-only">Nom de l&apos;équipe et ses membres.</Dialog.Description>
              <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={17} /></Dialog.Close>
            </div>
            <div className="px-5">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Space & Defense" maxLength={40} autoFocus aria-label="Nom de l'équipe" className="h-10 text-md" />
              <div className="mt-5 mb-2 flex items-baseline justify-between"><span className="label">Membres</span><span className="tnum text-xs text-ink-3">{members.length} sur {people.length}</span></div>
              <ul className="-mx-2 max-h-[300px] overflow-y-auto pb-2">
                {people.map((p) => {
                  const on = members.includes(p.id);
                  return (
                    <li key={p.id}>
                      <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(p.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-base hover:bg-hover">
                        <Avatar name={p.name} size={30} src={p.avatarUrl || null} />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink">{p.name}</span><span className="block truncate text-xs text-ink-3">{p.title}</span></span>
                        <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border transition-base", on ? "border-ink bg-ink text-ink-inverse" : "border-line-strong")}>{on && <Check size={12} strokeWidth={3} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="flex items-center gap-2 border-t border-line px-5 py-3.5">
              {edit && <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={pending} className="text-risk">Supprimer</Button>}
              <span className="flex-1" />
              <Dialog.Close asChild><Button type="button" variant="secondary" size="sm">Annuler</Button></Dialog.Close>
              <Button type="submit" variant="brand" size="sm" loading={pending} disabled={name.trim().length < 2}>{edit ? "Enregistrer" : "Créer l'équipe"}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
