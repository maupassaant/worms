"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { Archive, ArrowRight, BarChart3, BellOff, Check, ChevronDown, ChevronLeft, ChevronUp, FileText, Handshake, Inbox, Newspaper, Paperclip, Presentation, RefreshCw, Reply, RotateCcw, Search, Sparkles, TriangleAlert, UserRound, X, type LucideIcon } from "lucide-react";
import { Avatar, Button, CompanyLogo, Select, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/text";
import { KIND_LABEL, KIND_ORDER, deckRequest, firstName, replyMailto, type EmailKind } from "@/lib/inbox";
import { useAction } from "./buttons";
import { assignEmailAction, dismissEmail, ignoreSenderAction, putEmailInLoop, reopenEmailAction, syncInbox } from "@/app/actions";
import { useApp } from "./providers";
import { followJob, Stepper, type Job } from "./upload";

export type InboxEmail = {
  id: string; kind: EmailKind; fromName: string; fromEmail: string; subject: string; date: string; receivedAt: string; body: string; status: string;
  attachments: { filename: string; supported: boolean; size: string }[]; usable: number;
  deal: { id: string; name: string; slug: string; logoUrl: string; stage: string } | null;
  linked: { name: string; slug: string; logoUrl: string } | null;
  assignedTo: string | null; assignedName: string | null; handledName: string | null;
  facts: { text: string; href?: string; tone: "ok" | "warn" | "neutral" }[];
};

const ICON: Record<EmailKind, LucideIcon> = { deck: Presentation, piece: FileText, reporting: BarChart3, retour: RotateCcw, intro: Handshake, info: Newspaper };

export function SyncButton({ compact }: { compact?: boolean }) {
  const { pending, run } = useAction();
  const { toast } = useApp();
  const sync = () => run(() => syncInbox(), undefined, (r) => toast(r?.imap === "erreur" ? r.error ?? "Relève impossible." : r?.added ? `${r.added} nouvel email${r.added > 1 ? "s" : ""}.` : "Boîte à jour.", r?.imap === "erreur" ? "error" : "ok"));
  if (compact) return <button type="button" onClick={sync} disabled={pending} aria-label="Relever" title="Relever la boîte" className="flex size-8 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-ink disabled:opacity-50"><RefreshCw size={15} className={pending ? "animate-spin" : ""} /></button>;
  return <Button loading={pending} onClick={sync}><RefreshCw size={14} /> Relever</Button>;
}

/** Heure pour un email du jour, date courte sinon. */
const when = (iso: string) => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
const excerpt = (s: string) => s.replace(/\s+/g, " ").replace(/^(bonjour|hello)[^,]*,\s*/i, "").slice(0, 140);

/**
 * Ce que Worms propose pour un email à traiter : une phrase et un geste. C'est la partie « augmentée »
 * de la boîte ; le reste suit les habitudes d'une messagerie.
 */
function proposal(e: InboxEmail): { title: string; action: string | null; tag: string } {
  const deal = e.deal?.name;
  switch (e.kind) {
    case "deck": return { title: "Nouveau deck : la société n'est pas encore dans le dealflow", action: "Créer le dossier", tag: "Nouveau deck" };
    case "piece": return { title: `Pièce pour le dossier ${deal}`, action: `Ranger dans ${deal}`, tag: `Pour ${deal}` };
    case "reporting": return { title: `Reporting de ${deal}`, action: `Ranger dans ${deal}`, tag: `Reporting ${deal}` };
    case "retour": return { title: `${deal} revient après un refus`, action: `Ranger dans ${deal}`, tag: `${deal} revient` };
    case "intro": return { title: "Présentation sans deck", action: "Demander le deck", tag: "Présentation" };
    default: return { title: "Information, rien à ranger", action: null, tag: "Information" };
  }
}

type Tab = "todo" | "done" | "all";

/**
 * Une boîte de réception comme les autres : la liste à gauche, l'email ouvert à droite, la barre
 * d'outils au-dessus. En plus : pour chaque email, ce que Worms propose d'en faire. Une action faite,
 * l'email suivant s'ouvre. Raccourcis : j et k pour passer d'un email à l'autre, e pour classer.
 */
export function InboxView({ rows, initial, hidden, address, me, team, deals }: { rows: InboxEmail[]; initial: string | null; hidden: number; address: string | null; me: { id: string; name: string }; team: { id: string; name: string }[]; deals: { id: string; name: string }[] }) {
  const [tab, setTab] = useState<Tab>(initial && rows.find((r) => r.id === initial)?.status !== "nouveau" ? "all" : "todo");
  const [kind, setKind] = useState<EmailKind | "">("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(initial ?? rows.find((r) => r.status === "nouveau")?.id ?? rows[0]?.id ?? null);
  const [mobileOpen, setMobileOpen] = useState(Boolean(initial));
  const inTab = (r: InboxEmail) => (tab === "all" ? true : tab === "todo" ? r.status === "nouveau" : r.status !== "nouveau");
  const shown = rows.filter((r) => inTab(r) && (!kind || r.kind === kind) && (!q.trim() || fold(`${r.subject} ${r.fromName} ${r.fromEmail} ${r.body} ${r.deal?.name ?? ""} ${r.attachments.map((a) => a.filename).join(" ")}`).includes(fold(q.trim()))));
  const kinds = useMemo(() => KIND_ORDER.filter((k) => rows.some((r) => inTab(r) && r.kind === k)), [rows, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = rows.find((r) => r.id === sel) ?? null;
  const todo = rows.filter((r) => r.status === "nouveau").length;
  const pick = (id: string) => { setSel(id); setMobileOpen(true); };
  const at = shown.findIndex((r) => r.id === sel);
  const step = (d: 1 | -1) => { const n = shown[at + d]; if (n) setSel(n.id); };
  // Après une action, l'email suivant de la liste s'ouvre, comme dans une messagerie.
  const advance = () => { const n = shown[at + 1] ?? shown[at - 1]; setSel(n && n.id !== sel ? n.id : null); };

  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }); }, [sel]);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (ev.metaKey || ev.ctrlKey || ev.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (ev.key === "j") step(1);
      else if (ev.key === "k") step(-1);
      else if (ev.key === "e") document.getElementById("inbox-archive")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="grid h-[calc(100dvh-44px)] min-h-[520px] grid-cols-1 overflow-hidden bg-surface lg:grid-cols-[minmax(320px,380px)_1fr]">
      <section aria-label="Emails" className={cn("flex min-h-0 min-w-0 flex-col border-line lg:border-r", mobileOpen && "max-lg:hidden")}>
        <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-1">
          <div className="min-w-0">
            <h1 className="text-lg text-ink">Boîte de réception {todo > 0 && <span className="tnum ml-0.5 font-normal text-ink-3">{todo}</span>}</h1>
            {address && <p className="truncate text-xs text-ink-3">{address}</p>}
          </div>
          <SyncButton compact />
        </div>
        <div className="space-y-2.5 border-b border-line px-3 py-3">
          <div className="flex h-8 items-center gap-2 rounded-md border border-line bg-raised px-2.5">
            <Search size={13} className="shrink-0 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Chercher dans la boîte" className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Effacer" className="text-ink-3 hover:text-ink"><X size={12} /></button>}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5" role="tablist" aria-label="Emails à traiter ou traités">
              {([["todo", "À traiter", todo], ["done", "Traités", rows.length - todo], ["all", "Tous", rows.length]] as const).map(([k, l, n]) => (
                <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => { setTab(k); setKind(""); }} className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-sm transition-base", tab === k ? "bg-sunken font-strong text-ink" : "text-ink-3 hover:text-ink")}>
                  {l}{k === "todo" && <span className="tnum text-xs font-normal text-ink-3">{n}</span>}
                </button>
              ))}
            </div>
            {kinds.length > 1 && (
              <Select value={kind} onChange={(e) => setKind(e.target.value as EmailKind | "")} aria-label="Type d'email" className="ml-auto h-7 w-auto max-w-[150px] text-xs">
                <option value="">Tous les types</option>
                {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </Select>
            )}
          </div>
        </div>
        <ul ref={list} className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
          {shown.map((r) => {
            const on = r.id === current?.id;
            const open = r.status === "nouveau";
            const p = proposal(r);
            const I = ICON[r.kind];
            return (
              <li key={r.id} className="group relative">
                <button type="button" onClick={() => pick(r.id)} aria-current={on || undefined} className={cn("relative flex w-full gap-3 py-3 pr-4 pl-4 text-left transition-base", on ? "bg-sunken" : "hover:bg-hover")}>
                  {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-brand" aria-hidden />}
                  <span className="mt-0.5 shrink-0"><Avatar name={r.fromName || r.fromEmail} size={30} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={cn("min-w-0 flex-1 truncate text-sm", open ? "font-strong text-ink" : "text-ink-2")}>{r.fromName || r.fromEmail}</span>
                      <span className="tnum shrink-0 text-2xs text-ink-3 group-hover:invisible">{when(r.receivedAt)}</span>
                    </span>
                    <span className={cn("block truncate text-sm", open ? "text-ink" : "text-ink-2")}>{r.subject}</span>
                    <span className="mt-0.5 block truncate text-xs text-ink-3">{excerpt(r.body)}</span>
                    <span className="mt-1.5 flex items-center gap-2 text-2xs">
                      {open ? (
                        <span className="inline-flex h-5 min-w-0 items-center gap-1 rounded-full border border-line bg-raised px-2 text-ink-2"><I size={11} className="shrink-0 text-ink-3" aria-hidden /><span className="truncate">{p.tag}</span></span>
                      ) : r.status === "integre" && r.linked ? (
                        <span className="inline-flex items-center gap-1 text-ink-3"><Check size={11} aria-hidden />Rangé dans {r.linked.name}</span>
                      ) : <span className="text-ink-3">Classé</span>}
                      {r.usable > 0 && <span className="inline-flex shrink-0 items-center gap-0.5 text-ink-3"><Paperclip size={10} aria-hidden />{r.usable}</span>}
                      {r.assignedName && open && <span className="ml-auto shrink-0 text-ink-3">Pour {r.assignedTo === me.id ? "moi" : firstName(r.assignedName)}</span>}
                    </span>
                  </span>
                </button>
                {open && <QuickArchive id={r.id} onDone={r.id === sel ? advance : undefined} />}
              </li>
            );
          })}
          {shown.length === 0 && (
            <li className="flex flex-col items-center px-4 py-14 text-center">
              {tab === "todo" && !kind && !q ? (
                <><span className="mb-3 flex size-9 items-center justify-center rounded-full border border-line bg-raised text-green"><Check size={16} /></span><span className="text-sm font-strong text-ink">Tout est traité</span></>
              ) : <span className="text-sm text-ink-3">Aucun email ne correspond.</span>}
            </li>
          )}
        </ul>
        {hidden > 0 && <p className="border-t border-line px-4 py-2.5 text-xs text-ink-3"><Link href="/settings/boite" className="underline-offset-2 hover:text-ink hover:underline">{`${hidden} email${hidden > 1 ? "s" : ""} d'expéditeurs ignorés`}</Link></p>}
      </section>

      <section aria-label="Email ouvert" className={cn("min-h-0 min-w-0", !mobileOpen && "max-lg:hidden")}>
        {current ? (
          <EmailDetail key={current.id} e={current} me={me} team={team} deals={deals} onBack={() => setMobileOpen(false)} onDone={advance} nav={{ prev: at > 0 ? () => step(-1) : null, next: at >= 0 && at < shown.length - 1 ? () => step(1) : null, pos: at >= 0 ? `${at + 1} sur ${shown.length}` : "" }} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
            <Inbox size={22} className="mb-3 text-ink-3" />
            <p className="text-sm text-ink-3">{todo === 0 ? "Boîte à jour." : "Aucun email ouvert."}</p>
          </div>
        )}
      </section>
    </div>
  );
}

/** Classer sans ouvrir, au survol de la ligne. */
function QuickArchive({ id, onDone }: { id: string; onDone?: () => void }) {
  const router = useRouter();
  const { pending, run } = useAction();
  return (
    <button type="button" disabled={pending} onClick={() => run(() => dismissEmail(id), "Email classé.", () => { onDone?.(); router.refresh(); })} aria-label="Classer" title="Classer" className="absolute top-2.5 right-3 hidden size-7 items-center justify-center rounded-sm border border-line bg-raised text-ink-3 shadow-1 transition-base group-hover:flex hover:text-ink">
      <Archive size={13} />
    </button>
  );
}

const tool = "inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm text-ink-2 transition-base hover:bg-hover hover:text-ink disabled:opacity-40";
const menuItem = "flex cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-hover";

function EmailDetail({ e, me, team, deals, onBack, onDone, nav }: { e: InboxEmail; me: { id: string; name: string }; team: { id: string; name: string }[]; deals: { id: string; name: string }[]; onBack: () => void; onDone: () => void; nav: { prev: (() => void) | null; next: (() => void) | null; pos: string } }) {
  const router = useRouter();
  const { toast } = useApp();
  const { pending, run } = useAction();
  const [job, setJob] = useState<Job | null>(null);
  const [other, setOther] = useState(false);
  const [target, setTarget] = useState(e.deal && e.deal.stage !== "passed" ? e.deal.id : e.deal?.id ?? "new");
  const open = e.status === "nouveau";
  const routable = e.usable > 0;
  const domain = e.fromEmail.split("@")[1] ?? "";
  const p = proposal(e);
  // Le rangement lance l'analyse en tâche de fond : ses étapes s'affichent, puis l'email suivant s'ouvre.
  const route = (dealId: string | null, name: string) =>
    run(() => putEmailInLoop(e.id, dealId), undefined, async (r) => {
      if (!r) return;
      try {
        const done = await followJob(r.jobId, setJob);
        if (done.status === "failed") return toast(done.error ?? "L'analyse a échoué.", "error");
        toast(dealId ? `Rangé dans ${name}.` : "Dossier créé.");
        onDone();
        router.refresh();
      } catch (err) {
        toast((err as Error).message, "error");
      }
    });
  const archive = () => run(() => dismissEmail(e.id), "Email classé.", () => { onDone(); router.refresh(); });
  const reply = replyMailto(e.fromEmail, e.subject, e.kind === "intro" ? deckRequest(e.fromName, me.name) : [`Bonjour${firstName(e.fromName) ? ` ${firstName(e.fromName)}` : ""},`, "", "", "Bien à vous,", me.name].join("\n"));
  const assign = (to: string | null) => run(() => assignEmailAction(e.id, to), to ? `Email confié à ${team.find((t) => t.id === to)?.name}.` : "Email repris.", () => router.refresh());

  return (
    <article className="flex h-full flex-col">
      {/* Barre d'outils : les gestes d'une messagerie, toujours au même endroit. */}
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-3">
        <button type="button" onClick={onBack} className={cn(tool, "lg:hidden")} aria-label="Retour à la liste"><ChevronLeft size={15} /></button>
        {open ? (
          <>
            <button id="inbox-archive" type="button" onClick={archive} disabled={pending} className={tool} title="Classer (e)"><Archive size={15} /><span className="max-sm:sr-only">Classer</span></button>
            <a href={reply} className={tool} title="Répondre dans votre messagerie"><Reply size={15} /><span className="max-sm:sr-only">Répondre</span></a>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger className={cn(tool, "data-[state=open]:bg-hover")} disabled={pending}>
                <UserRound size={15} /><span className="max-sm:sr-only">{e.assignedName ? `Pour ${e.assignedTo === me.id ? "moi" : firstName(e.assignedName)}` : "Confier"}</span><ChevronDown size={13} className="text-ink-3" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="start" sideOffset={6} className="z-50 min-w-[220px] animate-pop-in rounded-lg border border-line bg-surface p-1.5 shadow-3">
                  <DropdownMenu.Label className="label px-2.5 pt-1 pb-1.5">Confier à</DropdownMenu.Label>
                  {team.map((t) => (
                    <DropdownMenu.Item key={t.id} className={menuItem} onSelect={() => assign(t.id)}>
                      <Avatar name={t.name} size={20} /><span className="flex-1">{t.id === me.id ? `${t.name} (moi)` : t.name}</span>{e.assignedTo === t.id && <Check size={14} className="text-ink-2" />}
                    </DropdownMenu.Item>
                  ))}
                  {e.assignedTo && <><DropdownMenu.Separator className="my-1 h-px bg-line" /><DropdownMenu.Item className={menuItem} onSelect={() => assign(null)}>Ne plus confier</DropdownMenu.Item></>}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            <button type="button" disabled={pending} className={tool} aria-label={`Ignorer ${domain}`} title={`Ignorer ${domain} : ses emails quittent votre boîte, le reste de l'équipe les voit toujours.`} onClick={() => run(() => ignoreSenderAction(domain), `Les emails de ${domain} ne s'affichent plus pour vous.`, () => { onDone(); router.refresh(); })}><BellOff size={15} /></button>
          </>
        ) : (
          <a href={reply} className={tool}><Reply size={15} />Répondre</a>
        )}
        <span className="ml-auto flex items-center gap-0.5">
          {nav.pos && <span className="tnum mr-1 hidden text-xs text-ink-3 sm:inline">{nav.pos}</span>}
          <button type="button" onClick={() => nav.prev?.()} disabled={!nav.prev} className={tool} aria-label="Email précédent" title="Précédent (k)"><ChevronUp size={15} /></button>
          <button type="button" onClick={() => nav.next?.()} disabled={!nav.next} className={tool} aria-label="Email suivant" title="Suivant (j)"><ChevronDown size={15} /></button>
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <header className="px-6 pt-5 pb-4">
          <h2 className="text-lg leading-snug text-ink">{e.subject}</h2>
          <div className="mt-3 flex items-center gap-3">
            <Avatar name={e.fromName || e.fromEmail} size={34} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm"><span className="font-strong text-ink">{e.fromName || e.fromEmail}</span> <span className="text-ink-3">&lt;{e.fromEmail}&gt;</span></div>
              <div className="tnum truncate text-xs text-ink-3">{e.date}</div>
            </div>
          </div>
        </header>

        {/* La partie augmentée : ce que Worms propose, pourquoi, et le geste. */}
        <div className="px-6">
          {open ? (
            <section aria-label="Proposition de Worms" className="rounded-lg border border-line bg-raised shadow-1">
              <div className="flex items-start gap-3 px-4 pt-3.5">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-sunken text-ink-2"><Sparkles size={13} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-strong text-ink">{p.title}</p>
                  {e.facts.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {e.facts.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs leading-5 text-ink-2">
                          {f.tone === "ok" ? <Check size={12} className="mt-1 shrink-0 text-green" aria-hidden /> : f.tone === "warn" ? <TriangleAlert size={12} className="mt-1 shrink-0 text-warn" aria-hidden /> : <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" aria-hidden />}
                          {f.href ? <Link href={f.href} className="underline-offset-2 hover:text-ink hover:underline">{f.text}</Link> : <span>{f.text}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
                {job ? (
                  <div className="w-full max-w-[420px]"><Stepper steps={job.steps} /></div>
                ) : routable ? (
                  <>
                    <Button variant="primary" loading={pending} onClick={() => route(e.kind === "deck" ? null : e.deal?.id ?? null, e.deal?.name ?? "")}>{e.deal && e.kind !== "deck" ? <CompanyLogo name={e.deal.name} src={e.deal.logoUrl} size={16} /> : <ArrowRight size={14} />}{p.action}</Button>
                    {other ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <Select value={target} onChange={(ev) => setTarget(ev.target.value)} aria-label="Dossier de destination" className="h-8.5 w-[200px] text-sm">
                          <option value="new">Nouveau dossier</option>
                          {deals.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </Select>
                        <Button variant="secondary" disabled={pending} onClick={() => route(target === "new" ? null : target, deals.find((d) => d.id === target)?.name ?? "")}>Ranger ici</Button>
                      </span>
                    ) : (
                      <Button variant="ghost" onClick={() => setOther(true)}>Autre dossier</Button>
                    )}
                  </>
                ) : e.kind === "intro" ? (
                  <a href={reply} className={buttonClass({ variant: "primary" })}><Reply size={14} />{p.action}</a>
                ) : (
                  <Button variant="secondary" loading={pending} onClick={archive}><Archive size={14} />Classer</Button>
                )}
              </div>
            </section>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-sunken/50 px-4 py-3 text-sm">
              {e.status === "integre" && e.linked ? (
                <>
                  <Check size={14} className="shrink-0 text-green" aria-hidden />
                  <span className="text-ink-2">Rangé dans {e.linked.name}{e.handledName ? ` par ${e.handledName}` : ""}</span>
                  <Link href={`/deals/${e.linked.slug}`} className={cn(buttonClass({ size: "sm" }), "ml-auto")}><CompanyLogo name={e.linked.name} src={e.linked.logoUrl} size={16} />Ouvrir le dossier</Link>
                </>
              ) : (
                <>
                  <Archive size={14} className="shrink-0 text-ink-3" aria-hidden />
                  <span className="text-ink-3">{e.handledName ? `Classé par ${e.handledName}` : "Classé d'office : sans pièce jointe ni présentation"}</span>
                  <Button size="sm" variant="secondary" disabled={pending} className="ml-auto" onClick={() => run(() => reopenEmailAction(e.id), "Email remis à traiter.", () => router.refresh())}>Remettre à traiter</Button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="max-w-[72ch] px-6 py-6 text-sm leading-6 whitespace-pre-line text-ink-2">{e.body || "Message vide."}</div>

        {e.attachments.length > 0 && (
          <section className="border-t border-line px-6 py-4">
            <h3 className="label mb-2.5">{`${e.attachments.length} pièce${e.attachments.length > 1 ? "s" : ""} jointe${e.attachments.length > 1 ? "s" : ""}`}</h3>
            <ul className="flex flex-wrap gap-2">
              {e.attachments.map((a) => (
                <li key={a.filename} className="flex max-w-[280px] items-center gap-2.5 rounded-md border border-line bg-raised px-3 py-2 text-sm shadow-1" title={a.supported ? "Worms en lit le texte." : "Format que Worms ne lit pas."}>
                  <FileText size={15} className={cn("shrink-0", a.supported ? "text-ink-2" : "text-ink-3")} aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{a.filename}</span>
                    <span className="tnum block text-2xs text-ink-3">{a.size}{a.supported ? "" : " · non lue"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
