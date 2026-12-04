"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Dialog, Popover } from "radix-ui";
import { Check, CornerUpLeft, Ellipsis, Hash, Inbox, Pencil, Plus, RefreshCw, SmilePlus, Trash2, User, Users, X } from "lucide-react";
import { Avatar, Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useApp } from "./providers";
import { openChat } from "@/app/actions";
import { Composer, DocIcon, fileSize, MessageBody, REF_RE, type Ref } from "./composer";

type Person = { id: string; name: string; title: string; avatarUrl?: string };
type Reaction = { emoji: string; count: number; mine: boolean; who: string[] };
type Msg = { id: string; userId: string; author: string; text: string; mentions: string[]; at: string; refs: Record<string, Ref>; replyTo: { id: string; author: string; text: string; deleted: boolean } | null; attachments: { index: number; name: string; size: number; format: string }[]; reactions: Reaction[]; editedAt: string | null; deleted: boolean };
const REACTIONS = ["👍", "❤️", "😄", "👀"];
const IMAGE = /^(png|jpe?g|gif|webp)$/;
/** Un message en une ligne de texte : chaque référence devient son libellé. */
/**
 * Un message à modifier : chaque référence s'écrit « @Libellé » dans la saisie, et redevient la même
 * référence à l'enregistrement si le libellé est resté tel quel.
 */
const editable = (text: string, refs: Record<string, Ref>) => {
  const back: [string, string][] = [];
  const shown = text.replace(REF_RE, (t) => { const r = refs[t]; if (!r) return t; const l = `@${r.label}`; back.push([l, t]); return l; });
  return { shown, encode: (v: string) => back.sort((a, b) => b[0].length - a[0].length).reduce((out, [l, t]) => out.split(l).join(t), v) };
};
const plain = (text: string, refs: Record<string, Ref>) => text.replace(REF_RE, (t) => (refs[t] ? `${refs[t].kind === "person" ? "@" : ""}${refs[t].label}` : "…"));
type Conv = { id: string; kind: "general" | "direct" | "group"; title: string; members: Person[] };

let DATES = { locale: "fr-FR", tz: "Europe/Paris" };
const time = (iso: string) => new Date(iso).toLocaleTimeString(DATES.locale, { hour: "2-digit", minute: "2-digit", timeZone: DATES.tz });
const day = (iso: string) => {
  const d = new Date(iso), t = new Date();
  const key = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: DATES.tz });
  const same = (a: Date, b: Date) => key(a) === key(b);
  if (same(d, t)) return "Aujourd'hui";
  if (same(d, new Date(t.getTime() - 864e5))) return "Hier";
  return d.toLocaleDateString(DATES.locale, { weekday: "long", day: "numeric", month: "long", timeZone: DATES.tz });
};

export function ChatView({ conversation: c, me, initial, others, dates }: { conversation: Conv; me: { id: string; name: string }; initial: Msg[]; others: { id: string; title: string; unread: number }[]; dates?: { locale: string; tz: string } }) {
  if (dates) DATES = dates;
  const router = useRouter();
  const { toast } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const list = useRef<HTMLOListElement>(null);
  const last = msgs[msgs.length - 1]?.at;
  // ?m=<message> : on arrive depuis Aujourd'hui ou un lien, le message visé est mis en avant.
  const target = useSearchParams().get("m");
  const [flash, setFlash] = useState<string | null>(target);

  // Relève périodique : les nouveaux messages arrivent sans recharger la page.
  // La relève reprend toute la conversation : les réactions des autres arrivent aussi sur les anciens messages.
  const pull = async () => {
    const r = await fetch(`/api/conversations/${c.id}`);
    if (!r.ok) return;
    const { messages } = (await r.json()) as { messages: Msg[] };
    setMsgs(messages);
  };
  const [reply, setReply] = useState<Msg | null>(null);
  const react = async (m: Msg, emoji: string) => {
    // Réponse immédiate à l'écran, confirmée par le serveur.
    setMsgs((all) => all.map((x) => (x.id !== m.id ? x : { ...x, reactions: toggle(x.reactions, emoji, me.name) })));
    const r = await fetch(`/api/messages/${m.id}/reactions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ emoji }) });
    const j = await r.json();
    if (!r.ok) { toast(j.error ?? "Réaction impossible.", "error"); void pull(); return; }
    setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, reactions: j.reactions } : x)));
  };
  useEffect(() => {
    const t = setInterval(() => void pull(), 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);
  useEffect(() => {
    const el = flash ? document.getElementById(`msg-${flash}`) : null;
    if (el) el.scrollIntoView({ block: "center" });
    else list.current?.scrollTo({ top: list.current.scrollHeight });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs.length]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2400); return () => clearTimeout(t); }, [flash]);

  const send = async (text: string, files: File[]) => {
    let r: Response;
    if (files.length) {
      const form = new FormData();
      form.set("text", text);
      if (reply) form.set("replyTo", reply.id);
      for (const f of files) form.append("files", f);
      r = await fetch(`/api/conversations/${c.id}`, { method: "POST", body: form });
    } else {
      r = await fetch(`/api/conversations/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, replyTo: reply?.id ?? null }) });
    }
    const j = await r.json();
    if (!r.ok) { toast(j.error ?? "Envoi impossible.", "error"); return false; }
    setMsgs((m) => [...m, j.message]);
    setReply(null);
    router.refresh();
    return true;
  };
  const [editing, setEditing] = useState<{ id: string; text: string; encode: (v: string) => string } | null>(null);
  const save = async () => {
    if (!editing) return;
    const r = await fetch(`/api/messages/${editing.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: editing.encode(editing.text) }) });
    const j = await r.json();
    if (!r.ok) { toast(j.error ?? "Modification impossible.", "error"); return; }
    setMsgs((all) => all.map((x) => (x.id === j.message.id ? j.message : x)));
    setEditing(null);
  };
  const remove = async (m: Msg) => {
    const r = await fetch(`/api/messages/${m.id}`, { method: "DELETE" });
    if (!r.ok) { toast((await r.json()).error ?? "Suppression impossible.", "error"); return; }
    setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, text: "", attachments: [], reactions: [], deleted: true } : x.replyTo?.id === m.id ? { ...x, replyTo: { ...x.replyTo, text: "", deleted: true } } : x)));
    if (reply?.id === m.id) setReply(null);
    router.refresh();
  };
  const jump = (id: string) => { setFlash(id); document.getElementById(`msg-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); };

  const groups: { day: string; items: Msg[] }[] = [];
  for (const m of msgs) {
    const d = day(m.at);
    if (groups[groups.length - 1]?.day !== d) groups.push({ day: d, items: [] });
    groups[groups.length - 1].items.push(m);
  }
  const unread = others.reduce((a, o) => a + o.unread, 0);

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-md text-ink">{c.kind === "general" ? <Hash size={15} className="text-ink-3" /> : c.kind === "group" ? <Users size={15} className="text-ink-3" /> : null}<span className="truncate">{c.title}</span></h2>
          <p className="text-xs text-ink-3">{`${c.members.length} participant${c.members.length > 1 ? "s" : ""}`}</p>
        </div>
        <select aria-label="Autres conversations" className="h-8 max-w-[160px] rounded-sm border border-line-strong bg-raised px-2 text-sm text-ink md:hidden" value="" onChange={(e) => e.target.value && router.push(`/messages/${e.target.value}`)}>
          <option value="">Conversations{unread ? ` (${unread})` : ""}</option>
          {others.map((o) => <option key={o.id} value={o.id}>{o.title}{o.unread ? ` · ${o.unread}` : ""}</option>)}
        </select>
        <Popover.Root>
          <Popover.Trigger className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-sm text-ink-2 transition-base hover:bg-hover hover:text-ink"><Users size={14} /> Membres</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={6} className="z-50 w-64 animate-pop-in rounded-lg border border-line bg-surface p-2 shadow-3">
              <div className="label px-2 pt-1 pb-2">{`${c.members.length} membre${c.members.length > 1 ? "s" : ""}`}</div>
              <ul className="space-y-0.5">{c.members.map((p) => <li key={p.id} className="flex items-center gap-2.5 rounded-sm px-2 py-1.5"><Avatar name={p.name} size={24} /><span className="min-w-0"><span className="block truncate text-sm text-ink">{p.name}{p.id === me.id ? " · vous" : ""}</span><span className="block truncate text-xs text-ink-3">{p.title}</span></span></li>)}</ul>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <button type="button" onClick={() => void pull()} className="rounded-sm p-2 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Actualiser" title="Actualiser"><RefreshCw size={14} /></button>
      </header>

      <ol ref={list} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pt-5 pb-8">
        {msgs.length === 0 ? (
          <li className="mx-auto mt-6 flex max-w-[560px] flex-col items-center rounded-lg border border-dashed border-line-strong bg-sunken/40 px-8 py-10 text-center">
            <span className="mb-4 flex size-10 items-center justify-center rounded-md border border-line bg-raised text-ink-2 shadow-1"><Inbox size={17} /></span>
            <p className="text-md font-strong text-ink">Aucun message</p>
          </li>
        ) : (
          groups.map((g) => (
            <li key={g.day}>
              <div className="mb-3 flex items-center gap-3"><span className="h-px flex-1 bg-line" /><span className="text-2xs font-strong tracking-wide text-ink-3 uppercase">{g.day}</span><span className="h-px flex-1 bg-line" /></div>
              <ol className="space-y-3">
                {g.items.map((m, i) => {
                  const prev = g.items[i - 1];
                  const cont = Boolean(prev) && prev.userId === m.userId && !m.replyTo && new Date(m.at).getTime() - new Date(prev.at).getTime() < 5 * 60e3;
                  const mine = m.userId === me.id;
                  const forMe = m.mentions.includes(me.id);
                  return (
                    <li key={m.id} id={`msg-${m.id}`} className={cn("group/msg flex gap-3", mine && "flex-row-reverse", cont && "-mt-2")}>
                      {!mine && <span className="w-8 shrink-0">{!cont && <Avatar name={m.author} size={32} src={c.members.find((p) => p.id === m.userId)?.avatarUrl} />}</span>}
                      <div className={cn("flex min-w-0 max-w-[min(640px,80%)] flex-col", mine ? "items-end" : "items-start")}>
                        {!cont && <p className="mb-1 flex items-baseline gap-2 px-1 text-xs text-ink-3">{!mine && <span className="font-strong text-ink-2">{m.author}</span>}<span className="tnum">{time(m.at)}</span></p>}
                        {m.deleted ? (
                          <p className="rounded-lg border border-dashed border-line-strong px-3.5 py-2 text-sm text-ink-3 italic">Message supprimé</p>
                        ) : editing?.id === m.id ? (
                          <form className="w-[min(560px,70vw)] rounded-lg border border-green bg-raised p-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                            <textarea autoFocus value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void save(); } }} rows={Math.min(8, editing.text.split("\n").length + 1)} aria-label="Modifier le message" maxLength={4000} className="block w-full resize-none bg-transparent px-1.5 text-sm leading-6 text-ink focus:outline-none" />
                            <div className="mt-1.5 flex justify-end gap-1.5"><Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>Annuler</Button><Button type="submit" size="sm" variant="primary">Enregistrer</Button></div>
                          </form>
                        ) : (<>
                        <div className={cn("relative flex items-center gap-1", mine && "flex-row-reverse")}>
                          <div className={cn("min-w-0 rounded-lg px-3.5 py-2 transition-base", mine ? "bg-info-tint" : "bg-sunken", forMe && !mine && "ring-1 ring-brand-line", flash === m.id && "ring-2 ring-brand-line")}>
                            {m.replyTo && (
                              <button type="button" onClick={() => jump(m.replyTo!.id)} className="mb-1.5 block w-full max-w-[520px] rounded-sm border-l-2 border-line-strong bg-surface/60 px-2.5 py-1 text-left text-xs text-ink-3 transition-base hover:text-ink">
                                <span className="font-strong text-ink-2">{m.replyTo.author}</span>
                                <span className={cn("block truncate", m.replyTo.deleted && "italic")}>{m.replyTo.deleted ? "Message supprimé" : plain(m.replyTo.text, m.refs) || "Pièce jointe"}</span>
                              </button>
                            )}
                            {m.text && <p className="text-sm leading-6 whitespace-pre-wrap text-ink"><MessageBody text={m.text} refs={m.refs ?? {}} people={c.members} me={me.id} /></p>}
                            {m.attachments.length > 0 && (
                              <ul className={cn("flex flex-col gap-1.5", m.text && "mt-2")}>
                                {m.attachments.map((a) => {
                                  const href = `/api/messages/${m.id}/files/${a.index}`;
                                  return IMAGE.test(a.format) ? (
                                    <li key={a.index}><a href={href} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-line"><img src={href} alt={a.name} className="max-h-[220px] max-w-[320px] object-cover" /></a></li>
                                  ) : (
                                    <li key={a.index}>
                                      <a href={href} target="_blank" rel="noreferrer" className="flex max-w-[320px] items-center gap-2.5 rounded-md border border-line bg-surface px-2.5 py-2 transition-base hover:border-line-strong">
                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-sunken text-ink-2"><DocIcon format={a.format} size={15} /></span>
                                        <span className="min-w-0"><span className="block truncate text-sm text-ink">{a.name}</span><span className="tnum block text-xs text-ink-3">{a.format.toUpperCase()} · {fileSize(a.size)}</span></span>
                                      </a>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                          <MessageActions onReact={(e) => void react(m, e)} onReply={() => setReply(m)} onEdit={mine ? () => { const e = editable(m.text, m.refs); setEditing({ id: m.id, text: e.shown, encode: e.encode }); } : undefined} onDelete={mine ? () => void remove(m) : undefined} />
                        </div>
                        {m.editedAt && <span className="mt-0.5 px-1 text-2xs text-ink-3" title={`Modifié le ${new Date(m.editedAt).toLocaleString(DATES.locale, { timeZone: DATES.tz })}`}>modifié</span>}
                        </>)}
                        {!m.deleted && m.reactions.length > 0 && (
                          <div className={cn("mt-1 flex flex-wrap gap-1", mine && "justify-end")}>
                            {m.reactions.map((r) => (
                              <button key={r.emoji} type="button" onClick={() => void react(m, r.emoji)} aria-pressed={r.mine} aria-label={`${r.emoji} ${r.count}, ${r.who.join(", ")}`} title={r.who.join(", ")} className={cn("inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs transition-base", r.mine ? "border-info bg-info-tint text-ink" : "border-line bg-surface text-ink-2 hover:border-line-strong")}>
                                <span aria-hidden>{r.emoji}</span><span className="tnum">{r.count}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))
        )}
      </ol>

      <div className="border-t border-line px-5 py-4">
        <Composer attach reply={reply ? { author: reply.author, text: plain(reply.text, reply.refs) } : null} onCancelReply={() => setReply(null)} members={c.members} me={me.id} onSend={send} placeholder={`Message ${c.kind === "direct" ? `à ${c.title}` : `dans ${c.title}`}`} />
      </div>
    </section>
  );
}

const toggle = (list: Reaction[], emoji: string, me: string): Reaction[] => {
  const r = list.find((x) => x.emoji === emoji);
  if (!r) return [...list, { emoji, count: 1, mine: true, who: [me] }];
  if (r.mine) return list.map((x) => (x.emoji === emoji ? { ...x, count: x.count - 1, mine: false, who: x.who.filter((w) => w !== me) } : x)).filter((x) => x.count > 0);
  return list.map((x) => (x.emoji === emoji ? { ...x, count: x.count + 1, mine: true, who: [...x.who, me] } : x));
};

/** Au survol d'un message : les réactions rapides, « Répondre », et pour l'auteur, modifier ou supprimer. */
function MessageActions({ onReact, onReply, onEdit, onDelete }: { onReact: (emoji: string) => void; onReply: () => void; onEdit?: () => void; onDelete?: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-line bg-surface p-0.5 opacity-0 shadow-1 transition-base group-hover/msg:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
      <Popover.Root>
        <Popover.Trigger aria-label="Réagir" title="Réagir" className="flex size-6 items-center justify-center rounded-sm text-ink-3 hover:bg-hover hover:text-ink"><SmilePlus size={14} /></Popover.Trigger>
        <Popover.Portal>
          <Popover.Content side="top" sideOffset={4} className="z-50 flex animate-pop-in gap-0.5 rounded-full border border-line bg-surface p-1 shadow-3">
            {REACTIONS.map((e) => <Popover.Close key={e} onClick={() => onReact(e)} aria-label={`Réagir ${e}`} className="flex size-8 items-center justify-center rounded-full text-lg transition-base hover:bg-hover">{e}</Popover.Close>)}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <button type="button" onClick={() => onReact("👍")} aria-label="Pouce levé" title="Pouce levé" className="flex size-6 items-center justify-center rounded-sm text-sm hover:bg-hover">👍</button>
      <button type="button" onClick={onReply} aria-label="Répondre" title="Répondre" className="flex size-6 items-center justify-center rounded-sm text-ink-3 hover:bg-hover hover:text-ink"><CornerUpLeft size={14} /></button>
      {onEdit && onDelete && (
        <Popover.Root onOpenChange={(o) => !o && setConfirm(false)}>
          <Popover.Trigger aria-label="Plus d'actions" title="Plus d'actions" className="flex size-6 items-center justify-center rounded-sm text-ink-3 hover:bg-hover hover:text-ink"><Ellipsis size={14} /></Popover.Trigger>
          <Popover.Portal>
            <Popover.Content side="top" align="end" sideOffset={4} className="z-50 w-[200px] animate-pop-in rounded-lg border border-line bg-surface p-1 shadow-3">
              {confirm ? (
                <div className="p-1.5">
                  <p className="mb-2 text-sm text-ink">Supprimer ce message ?</p>
                  <div className="flex justify-end gap-1.5"><Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Annuler</Button><Popover.Close asChild><Button size="sm" variant="secondary" onClick={onDelete} className="text-risk">Supprimer</Button></Popover.Close></div>
                </div>
              ) : (
                <>
                  <Popover.Close onClick={onEdit} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-ink hover:bg-hover"><Pencil size={13} className="text-ink-3" />Modifier</Popover.Close>
                  <button type="button" onClick={() => setConfirm(true)} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-risk hover:bg-hover"><Trash2 size={13} />Supprimer</button>
                </>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}

/** Nouvelle conversation : un message privé avec une personne, ou un groupe. */
export function NewConversation({ team }: { team: Person[] }) {
  const router = useRouter();
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"direct" | "group">("direct");
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = kind === "direct" ? picked.length === 1 : picked.length >= 2;
  const toggle = (id: string) => setPicked(kind === "direct" ? [id] : picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const go = async () => {
    setBusy(true);
    const r = await openChat(kind, picked, name);
    setBusy(false);
    if (!r.ok) return toast(r.error, "error");
    setOpen(false);
    router.push(`/messages/${r.data!.id}`);
    router.refresh();
  };
  const Option = ({ k, icon, title, sub }: { k: "direct" | "group"; icon: React.ReactNode; title: string; sub: string }) => (
    <button type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setPicked([]); }} className={cn("flex items-start gap-3 rounded-lg border p-3.5 text-left transition-base", kind === k ? "border-brand-line bg-brand-tint/60 ring-1 ring-brand-line" : "border-line bg-raised hover:border-line-strong")}>
      <span className={cn("mt-0.5", kind === k ? "text-brand-ink" : "text-ink-3")}>{icon}</span>
      <span><span className="block text-sm font-strong text-ink">{title}</span><span className="block text-xs text-ink-3">{sub}</span></span>
    </button>
  );
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) { setKind("direct"); setPicked([]); setName(""); } }}>
      <Dialog.Trigger asChild><Button variant="brand" size="sm"><Plus size={13} /> Nouveau</Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[12vh] left-1/2 z-50 w-[min(560px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface shadow-3" aria-describedby={undefined}>
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <Dialog.Title className="text-lg text-ink">Nouvelle conversation</Dialog.Title>
            <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>
          <div className="space-y-5 px-6 pb-6">
            <div role="radiogroup" aria-label="Type de conversation" className="grid grid-cols-2 gap-3">
              <Option k="direct" icon={<User size={16} />} title="Message privé" sub="Entre deux personnes" />
              <Option k="group" icon={<Users size={16} />} title="Groupe" sub="Plusieurs membres" />
            </div>
            {kind === "group" && (
              <div>
                <label htmlFor="grp-name" className="mb-1.5 block text-sm font-strong text-ink-2">Nom du groupe</label>
                <Input id="grp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Comité, sourcing climat…" maxLength={80} />
              </div>
            )}
            <div>
              <div className="mb-1.5 text-sm font-strong text-ink-2">{kind === "direct" ? "Personne" : "Membres"}</div>
              {team.length === 0 ? (
                <p className="rounded-lg border border-line px-4 py-5 text-center text-sm text-ink-3">Aucun autre membre dans l&apos;équipe.</p>
              ) : (
                <ul className="max-h-[280px] divide-y divide-line overflow-y-auto rounded-lg border border-line">
                  {team.map((p) => {
                    const on = picked.includes(p.id);
                    return (
                      <li key={p.id}>
                        <button type="button" role={kind === "direct" ? "radio" : "checkbox"} aria-checked={on} onClick={() => toggle(p.id)} className={cn("flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-base", on ? "bg-brand-tint/40" : "hover:bg-hover")}>
                          <Avatar name={p.name} size={28} />
                          <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink">{p.name}</span><span className="block truncate text-xs text-ink-3">{p.title}</span></span>
                          <span className={cn("flex size-4.5 items-center justify-center border transition-base", kind === "direct" ? "rounded-full" : "rounded-xs", on ? "border-brand-solid bg-brand-solid text-ink-inverse" : "border-line-strong bg-raised")}>{on && <Check size={11} strokeWidth={3} />}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
            <Dialog.Close asChild><Button variant="secondary">Annuler</Button></Dialog.Close>
            <Button variant="brand" disabled={!valid} loading={busy} onClick={() => void go()}>Ouvrir la discussion</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
