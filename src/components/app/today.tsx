"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Check, FileCheck, FileSpreadsheet, FileText, Inbox, ListChecks, Mail, MessageSquareText, Plus, Presentation, RefreshCw, Search, TriangleAlert, UsersRound, X, type LucideIcon } from "lucide-react";
import { Avatar, Button, Card, CompanyLogo, EmptyState, Input, Select } from "@/components/ui";
import { dateFr } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useAction } from "./buttons";
import { addTask, toggleTask } from "@/app/actions";

function TaskCheck({ slug, taskId }: { slug: string; taskId: string }) {
  const { pending, run } = useAction();
  const [done, setDone] = useState(false);
  return (
    <button type="button" disabled={pending} aria-label="Marquer comme faite" aria-pressed={done} onClick={() => { setDone(true); run(() => toggleTask(slug, taskId)); }} className={cn("relative z-10 flex size-4.5 shrink-0 items-center justify-center rounded-xs border transition-base", done ? "border-green bg-green text-ink-inverse" : "border-line-strong bg-raised hover:border-ink-3")}>
      {done && <Check size={12} />}
    </button>
  );
}

export function NewTask({ deals, team, me, label = "Tâche", variant = "primary" }: { deals: { slug: string; name: string }[]; team: { id: string; name: string }[]; me: string; label?: string; variant?: "primary" | "brand" }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", slug: deals[0]?.slug ?? "", who: me, due: new Date().toISOString().slice(0, 10) });
  if (deals.length === 0) return null;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild><Button variant={variant}><Plus size={15} /> {label}</Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[14vh] left-1/2 z-50 w-[min(520px,92vw)] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface p-6 shadow-3" aria-describedby={undefined}>
          <div className="mb-5 flex items-center justify-between gap-4">
            <Dialog.Title className="text-lg text-ink">Nouvelle tâche</Dialog.Title>
            <Dialog.Close className="rounded-sm p-1.5 text-ink-3 hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => addTask(f.slug, { title: f.title, assigneeId: f.who, dueDate: f.due || null }), "Tâche créée.", () => { setOpen(false); setF({ ...f, title: "" }); router.refresh(); }); }}>
            <Input autoFocus placeholder="Intitulé" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Intitulé" required />
            <Select value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} aria-label="Dossier">{deals.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</Select>
            <div className="grid grid-cols-2 gap-3">
              <Select value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} aria-label="Responsable">{team.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
              <Input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Échéance" />
            </div>
            <div className="mt-1 flex justify-end gap-2"><Dialog.Close asChild><Button variant="ghost" type="button">Annuler</Button></Dialog.Close><Button variant="primary" type="submit" loading={pending} disabled={!f.title.trim()}>Créer</Button></div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type From = { name: string; avatar: string; via: string; group: boolean };
type Row = { id: string; kind: string; tag: string; title: string; deal: string | null; slug: string | null; logo?: string; href: string; due: string | null; late: boolean; who: string | null; taskId: string | null; from: From | null };

/** Échéance relative : « aujourd'hui », « dans 2 j », « 3 j de retard » ; la date au-delà de deux semaines. */
function dueFr(iso: string) {
  const n = Math.round((new Date(`${iso}T12:00:00`).getTime() - new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00`).getTime()) / 864e5);
  if (n < 0) return `${-n} j de retard`;
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  return n <= 14 ? `dans ${n} j` : dateFr(iso);
}

/** L'icône de chaque type de priorité, reprise dans l'étiquette. */
const TAG_ICON: Record<string, LucideIcon> = { Message: MessageSquareText, Deck: Presentation, Document: FileText, Email: Mail, Emails: Mail, Relance: RefreshCw, Reporting: FileSpreadsheet, Board: CalendarDays, "Tâche": ListChecks, "Mémo": FileCheck, Alerte: TriangleAlert };

function Tag({ label }: { label: string }) {
  const I = TAG_ICON[label] ?? Inbox;
  return (
    <span className={cn("inline-flex h-5.5 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-2xs", label === "Alerte" ? "border-risk-line bg-risk-tint text-risk" : "border-line bg-sunken text-ink-2")}>
      <I size={12} aria-hidden />{label}
    </span>
  );
}

/** Qui demande : la personne et le lieu de la demande, un groupe ou un échange direct. */
function Requester({ from, className }: { from: From; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <Avatar name={from.name} src={from.avatar} size={22} />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-xs text-ink">{from.name}</span>
        <span className="flex items-center gap-1 truncate text-2xs text-ink-3">{from.group && <UsersRound size={11} aria-hidden className="shrink-0" />}<span className="truncate">{from.via}</span></span>
      </span>
    </span>
  );
}

/**
 * Liste du jour, filtrable par dossier et par mot, sans recharger la page. Chaque ligne se lit dans
 * l'ordre : le type, la société, ce qu'il faut faire, qui le demande, l'échéance.
 */
export function TodayList({ rows, scope, team }: { rows: Row[]; scope: React.ReactNode; team: boolean }) {
  const [deal, setDeal] = useState("");
  const [q, setQ] = useState("");
  const deals = [...new Set(rows.map((r) => r.deal).filter(Boolean))] as string[];
  const words = q.trim().toLowerCase();
  const shown = rows.filter((r) => (!deal || r.deal === deal) && (!words || `${r.title} ${r.deal ?? ""} ${r.tag} ${r.who ?? ""} ${r.from?.name ?? ""} ${r.from?.via ?? ""}`.toLowerCase().includes(words)));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {scope}
        <div className="w-[200px]">
          <Select value={deal} onChange={(e) => setDeal(e.target.value)} aria-label="Dossier">
            <option value="">Tous les dossiers</option>
            {deals.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </div>
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une priorité" aria-label="Rechercher une priorité" className="pl-8.5" />
        </label>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<Inbox size={17} />} title="Aucune priorité dans cette vue" action={<Link href="/" className="inline-flex h-8.5 items-center rounded-sm border border-line-strong bg-raised px-3.5 text-sm font-strong text-ink shadow-1 transition-base hover:bg-hover">Ouvrir le dealflow</Link>} />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {shown.map((i) => (
              <li key={i.id} className="group relative flex items-start gap-3 px-5 py-3.5 transition-base hover:bg-hover sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                  <div className="mb-1.5 w-24 shrink-0 sm:mb-0"><Tag label={i.tag} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-1.5 text-sm">
                      {i.deal ? <><CompanyLogo name={i.deal} src={i.logo} size={18} /><span className="truncate font-strong text-ink">{i.deal}</span></> : <span className="truncate font-strong text-ink">Boîte du fonds</span>}
                      {team && i.who && <span className="shrink-0 truncate text-xs text-ink-3">· pour {i.who}</span>}
                    </p>
                    <Link href={i.href} title={i.title} className="mt-0.5 block text-sm text-ink-2 after:absolute after:inset-0 max-sm:line-clamp-2 sm:truncate">{i.title}</Link>
                    {i.from && <Requester from={i.from} className="mt-2 md:hidden" />}
                  </div>
                </div>
                {i.from ? <Requester from={i.from} className="hidden w-44 shrink-0 md:flex" /> : <span className="hidden w-44 shrink-0 md:block" aria-hidden />}
                <span title={i.due ? dateFr(i.due) : undefined} className={cn("tnum shrink-0 text-right text-xs max-sm:mt-0.5 sm:w-20", i.late ? "font-strong text-risk" : "text-ink-3")}>{i.due && dueFr(i.due)}</span>
                <span className={cn("flex w-4.5 shrink-0 justify-center max-sm:mt-0.5", !i.taskId && "max-sm:hidden")}>{i.taskId && i.slug ? <TaskCheck slug={i.slug} taskId={i.taskId} /> : <ArrowUpRight size={15} className="text-ink-3 opacity-0 transition-base group-hover:opacity-100" />}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
