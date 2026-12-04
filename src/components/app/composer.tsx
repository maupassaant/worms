"use client";
import { fold } from "@/lib/text";
/**
 * Saisie d'un message avec références : « @ » propose les personnes, les dossiers et les documents
 * (decks en tête). Un élément choisi s'écrit « @Libellé » dans le texte ; à l'envoi il devient une
 * référence (`@[d:…]`, `@[f:…:page]`, `@[p:…]`). « p. 7 » tapé juste après un document cite la page.
 * Avant l'envoi, la saisie signale les membres qui n'ont pas accès à un dossier cité.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AtSign, CornerUpLeft, FileSpreadsheet, FileText, Lock, Paperclip, Presentation, SendHorizontal, X } from "lucide-react";
import { Avatar, Button, CompanyLogo } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useApp } from "./providers";

export type Item =
  | { kind: "person"; id: string; label: string; sub: string }
  | { kind: "deal"; id: string; label: string; sub: string; logoUrl: string; access: string[] }
  | { kind: "doc"; id: string; label: string; sub: string; logoUrl: string; dealId: string; category: string; pages: number; format: string; access: string[] };
export type ConvLite = { id: string; kind: "general" | "direct" | "group"; title: string; members: string[] };
export type Ref = { token: string; kind: Item["kind"]; id: string; page: number | null; label: string; sub: string; href: string | null; logoUrl: string; format: string; restricted: boolean };
type Data = { me: string; items: Item[]; conversations: ConvLite[] };

let cache: Promise<Data> | null = null;
/** Chargé une fois par session de page, filtré ensuite sans aller-retour : la liste s'affiche à la frappe. */
export function useMentionables(): Data | null {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    cache ??= fetch("/api/mentions").then((r) => (r.ok ? r.json() : { me: "", items: [], conversations: [] })).catch(() => ({ me: "", items: [], conversations: [] }));
    let live = true;
    void cache.then((x) => live && setD(x));
    return () => { live = false; };
  }, []);
  return d;
}
export const refreshMentionables = () => { cache = null; };

const norm = fold;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tokenOf = (it: Item, page?: number | null) => `@[${it.kind === "person" ? "p" : it.kind === "deal" ? "d" : "f"}:${it.id}${page ? `:${page}` : ""}]`;
export const REF_RE = /@\[(p|d|f):([A-Za-z0-9_-]+)(?::(\d{1,4}))?\]/g;

/** Classement : le libellé qui commence par la frappe, puis un mot du libellé, puis le reste du texte. */
function search(items: Item[], q: string, members: string[], near: string[]): Item[] {
  const n = norm(q);
  const score = (it: Item) => {
    const l = norm(it.label);
    let s = !n ? 1 : l.startsWith(n) ? 4 : l.split(/[\s-]+/).some((w) => w.startsWith(n)) ? 3 : norm(`${it.label} ${it.sub}`).includes(n) ? 1 : 0;
    if (!s) return 0;
    if (it.kind === "person" && members.includes(it.id)) s += 0.5;
    if (it.kind === "doc" && near.includes(it.dealId)) s += 0.6;
    if (it.kind === "doc" && it.category === "deck") s += 0.3;
    return s;
  };
  const ranked = items.map((it) => ({ it, s: score(it) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const take = (k: Item["kind"], max: number) => ranked.filter((x) => x.it.kind === k).slice(0, max).map((x) => x.it);
  return [...take("person", n ? 4 : 3), ...take("deal", 4), ...take("doc", n ? 6 : 3)];
}

/** Taille lisible d'un fichier. */
export const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} ko` : `${(n / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`);

export const DocIcon = ({ format, size = 14, className }: { format: string; size?: number; className?: string }) => {
  const I = format === "xlsx" ? FileSpreadsheet : format === "pptx" ? Presentation : FileText;
  return <I size={size} className={className} />;
};

/** Une référence dans un message : la personne, le dossier ou le document, ouvrables d'un clic. */
function RefChip({ r, me }: { r: Ref; me?: string }) {
  if (r.kind === "person") {
    const cls = cn("rounded-xs px-0.5 font-strong", r.id === me ? "bg-brand-tint text-brand-ink" : "text-brand-ink");
    return r.href ? <Link href={r.href} title={r.sub} className={cn(cls, "hover:underline")}>@{r.label}</Link> : <span className={cls}>@{r.label}</span>;
  }
  const inner = (
    <>
      {r.restricted ? <Lock size={11} className="shrink-0 text-ink-3" /> : <CompanyLogo name={r.kind === "deal" ? r.label : r.sub.split(" · ")[0]} src={r.logoUrl} size={15} />}
      {r.kind === "doc" && !r.restricted && <DocIcon format={r.format} size={12} className="shrink-0 text-ink-3" />}
      <span className="truncate">{r.label}</span>
    </>
  );
  const cls = "mx-0.5 inline-flex max-w-[320px] translate-y-[3px] items-center gap-1.5 rounded-sm border border-line bg-raised py-px pr-1.5 pl-1 align-baseline text-[0.92em] leading-5 shadow-1 transition-base";
  if (r.restricted || !r.href) return <span className={cn(cls, "text-ink-3")} title="Ce dossier ne vous est pas ouvert.">{inner}</span>;
  return r.kind === "doc"
    ? <DocRef r={r} className={cn(cls, "cursor-pointer text-ink hover:border-brand-line")}>{inner}</DocRef>
    : <Link href={r.href} title={r.sub} className={cn(cls, "text-ink hover:border-brand-line")}>{inner}</Link>;
}

/** Un document cité s'ouvre dans le tiroir de source : résumé de la page, aperçu, deck complet, page de l'entreprise. */
function DocRef({ r, className, children }: { r: Ref; className: string; children: React.ReactNode }) {
  const { openSource } = useApp();
  return (
    <button type="button" title={r.sub} className={className} onClick={() => openSource({ documentId: r.id, docName: r.label.replace(/ · p\. \d+$/, ""), page: r.page ?? 1, quote: "", kind: "text", verified: false })}>
      {children}
    </button>
  );
}

/** Le texte d'un message : références en pastilles, « @Prénom » tapés à la main mis en valeur. */
export function MessageBody({ text, refs, people, me }: { text: string; refs: Record<string, Ref>; people: { id: string; name: string }[]; me: string }) {
  const names = [...people].sort((a, b) => b.name.length - a.name.length).flatMap((p) => [p.name, p.name.split(" ")[0]]);
  const re = names.length ? new RegExp(`(@(?:${names.map(esc).join("|")}))(?![\\p{L}\\p{N}])`, "gu") : null;
  const plain = (s: string, k: string) =>
    !re ? <span key={k}>{s}</span> : s.split(re).map((part, i) => {
      const who = part.startsWith("@") ? people.find((p) => `@${p.name}` === part || `@${p.name.split(" ")[0]}` === part) : null;
      return who ? <span key={`${k}-${i}`} className={cn("rounded-xs px-0.5 font-strong", who.id === me ? "bg-brand-tint text-brand-ink" : "text-brand-ink")}>{part}</span> : <span key={`${k}-${i}`}>{part}</span>;
    });
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(REF_RE)) {
    out.push(plain(text.slice(at, m.index), `t${at}`));
    const r = refs[m[0]];
    out.push(r ? <RefChip key={`r${m.index}`} r={r} me={me} /> : null);
    at = m.index! + m[0].length;
  }
  out.push(plain(text.slice(at), `t${at}`));
  return <>{out}</>;
}

type Picked = { item: Item; label: string };

export function Composer({ members, me, placeholder, initial, onSend, autoFocus, rows = 2, submitLabel = "Envoyer", attach = false, reply, onCancelReply }: {
  members: { id: string; name: string }[]; me: string; placeholder: string; initial?: Item; onSend: (text: string, files: File[]) => Promise<boolean>; autoFocus?: boolean; rows?: number; submitLabel?: string;
  /** Pièces jointes depuis l'ordinateur (messagerie). */
  attach?: boolean;
  /** Le message auquel on répond, montré au-dessus de la saisie. */
  reply?: { author: string; text: string } | null;
  onCancelReply?: () => void;
}) {
  const data = useMentionables();
  const [text, setText] = useState(initial ? `@${initial.label} ` : "");
  const [picked, setPicked] = useState<Picked[]>(initial ? [{ item: initial, label: initial.label }] : []);
  const [menu, setMenu] = useState<{ q: string; start: number; index: number } | null>(null);
  const [sending, setSending] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { if (reply) area.current?.focus(); }, [reply]);
  // Position du curseur après une insertion : appliquée dès que le texte est rendu, pas une image plus tard
  // (sinon une frappe rapide s'intercale et le curseur revient en arrière).
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = area.current;
    if (caret.current === null || !el) return;
    el.focus(); el.setSelectionRange(caret.current, caret.current); caret.current = null;
  }, [text]);
  useEffect(() => {
    if (!autoFocus) return;
    const el = area.current; if (!el) return;
    el.focus(); el.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  const live = picked.filter((p) => text.includes(`@${p.label}`));
  const near = live.flatMap((p) => (p.item.kind === "deal" ? [p.item.id] : p.item.kind === "doc" ? [p.item.dealId] : []));
  const memberIds = members.map((m) => m.id);
  const results = useMemo(() => (menu && data ? search(data.items, menu.q, memberIds, near) : []), [menu, data, memberIds.join(), near.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const onType = (v: string, caret: number) => {
    setText(v);
    const m = /(^|\s)@([^\s@[\]]{0,30})$/u.exec(v.slice(0, caret));
    setMenu(m ? { q: m[2], start: caret - m[2].length - 1, index: 0 } : null);
  };
  const pick = (it: Item) => {
    if (!menu) return;
    const end = menu.start + 1 + menu.q.length;
    const v = `${text.slice(0, menu.start)}@${it.label} ${text.slice(end)}`;
    setText(v);
    setPicked((p) => [...p.filter((x) => x.label !== it.label), { item: it, label: it.label }]);
    setMenu(null);
    caret.current = menu.start + it.label.length + 2;
  };
  /** Le texte envoyé : chaque élément choisi devient une référence ; « p. 7 » qui suit un document cite sa page. */
  const encode = () => {
    let out = text;
    for (const p of [...live].sort((a, b) => b.label.length - a.label.length)) {
      out = out.replace(new RegExp(`@${esc(p.label)}(?:\\s*(?:p\\.|page)\\s*(\\d{1,4}))?`, "g"), (_all, page) => tokenOf(p.item, p.item.kind === "doc" && page ? Number(page) : null));
    }
    return out;
  };
  const send = async () => {
    if ((!text.trim() && files.length === 0) || sending) return;
    setSending(true);
    const ok = await onSend(encode(), files);
    setSending(false);
    if (ok) { setText(""); setPicked([]); setFiles([]); }
  };
  const addFiles = (list: FileList | null) => { if (list?.length) setFiles((f) => [...f, ...Array.from(list)].slice(0, 5)); };

  // Qui, parmi les membres, ne pourra pas ouvrir un dossier cité.
  const blind = live.flatMap((p) => (p.item.kind === "person" ? [] : members.filter((m) => m.id !== me && !(p.item as { access: string[] }).access.includes(m.id)).map((m) => ({ who: m.name, what: p.item.kind === "doc" ? p.item.sub.split(" · ")[0] : p.item.label }))));
  const blindBy = [...new Set(blind.map((b) => b.what))].map((what) => ({ what, who: [...new Set(blind.filter((b) => b.what === what).map((b) => b.who))] }));

  const groups: { title: string; kind: Item["kind"] }[] = [{ title: "Personnes", kind: "person" }, { title: "Dossiers", kind: "deal" }, { title: "Documents", kind: "doc" }];
  return (
    <div className="relative rounded-lg border border-line-strong bg-raised shadow-1 transition-base focus-within:border-green" onDragOver={(e) => { if (attach) e.preventDefault(); }} onDrop={(e) => { if (!attach) return; e.preventDefault(); addFiles(e.dataTransfer.files); }}>
      {reply && (
        <div className="flex items-start gap-2 border-b border-line px-3.5 py-2">
          <CornerUpLeft size={13} className="mt-0.5 shrink-0 text-ink-3" />
          <p className="min-w-0 flex-1 truncate text-xs text-ink-2"><span className="font-strong text-ink">Réponse à {reply.author}</span> · {reply.text || "pièce jointe"}</p>
          <button type="button" onClick={onCancelReply} aria-label="Ne plus répondre à ce message" className="shrink-0 rounded-xs p-0.5 text-ink-3 hover:bg-hover hover:text-ink"><X size={13} /></button>
        </div>
      )}
      {menu && results.length > 0 && (
        <div role="listbox" aria-label="Citer" className="absolute bottom-full left-2 z-30 mb-2 max-h-[340px] w-[min(380px,calc(100vw-48px))] overflow-y-auto rounded-lg border border-line bg-surface p-1.5 shadow-3">
          {groups.map((g) => {
            const rows = results.filter((r) => r.kind === g.kind);
            if (!rows.length) return null;
            return (
              <div key={g.kind} className="mb-1 last:mb-0">
                <div className="label px-2 pt-1.5 pb-1">{g.title}</div>
                {rows.map((it) => {
                  const i = results.indexOf(it);
                  return (
                    <button key={`${it.kind}-${it.id}`} type="button" role="option" aria-selected={i === menu.index} onMouseDown={(e) => { e.preventDefault(); pick(it); }} onMouseEnter={() => setMenu({ ...menu, index: i })} className={cn("flex w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left", i === menu.index ? "bg-hover" : "")}>
                      {it.kind === "person" ? <Avatar name={it.label} size={22} /> : <span className="relative"><CompanyLogo name={it.kind === "deal" ? it.label : it.sub.split(" · ")[0]} src={it.logoUrl} size={22} />{it.kind === "doc" && <span className="absolute -right-1 -bottom-1 flex size-3.5 items-center justify-center rounded-xs border border-line bg-surface"><DocIcon format={it.format} size={9} className="text-ink-2" /></span>}</span>}
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink">{it.label}</span><span className="block truncate text-xs text-ink-3">{it.sub}</span></span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
      <textarea
        ref={area}
        value={text}
        rows={rows}
        maxLength={4000}
        onChange={(e) => onType(e.target.value, e.target.selectionStart ?? e.target.value.length)}
        onKeyDown={(e) => {
          if (menu && results.length) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setMenu({ ...menu, index: (menu.index + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length }); return; }
            if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(results[menu.index]); return; }
            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setMenu(null); return; }
          }
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
        }}
        placeholder={placeholder}
        aria-label="Message"
        className="block w-full resize-none rounded-t-lg bg-transparent px-4 pt-3 text-sm leading-6 text-ink placeholder:text-ink-3 focus:outline-none"
      />
      {(live.some((p) => p.item.kind !== "person") || blindBy.length > 0) && (
        <div className="space-y-1.5 px-3 pb-1">
          {live.some((p) => p.item.kind !== "person") && (
            <div className="flex flex-wrap gap-1.5">
              {live.filter((p) => p.item.kind !== "person").map((p) => (
                <span key={p.label} className="inline-flex max-w-[260px] items-center gap-1.5 rounded-sm border border-line bg-surface py-0.5 pr-2 pl-1 text-xs text-ink-2">
                  <CompanyLogo name={p.item.kind === "deal" ? p.item.label : p.item.sub.split(" · ")[0]} src={(p.item as { logoUrl: string }).logoUrl} size={14} />
                  <span className="truncate">{p.item.label}</span>
                  {p.item.kind === "doc" && p.item.pages > 1 && <span className="tnum shrink-0 text-ink-3" title="Citer une page : écrire « p. 7 » après le document">{p.item.pages} p.</span>}
                </span>
              ))}
            </div>
          )}
          {blindBy.map((b) => <p key={b.what} className="flex items-center gap-1.5 text-xs text-ink-3"><Lock size={11} className="shrink-0" />{b.who.join(", ")} {b.who.length > 1 ? "n'ont" : "n'a"} pas accès à {b.what} et {b.who.length > 1 ? "verront" : "verra"} « dossier restreint ».</p>)}
        </div>
      )}
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 px-3 pb-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex max-w-[240px] items-center gap-1.5 rounded-sm border border-line bg-surface py-0.5 pr-1 pl-1.5 text-xs text-ink-2">
              <DocIcon format={f.name.split(".").pop() ?? ""} size={12} className="shrink-0 text-ink-3" />
              <span className="truncate">{f.name}</span>
              <span className="tnum shrink-0 text-ink-3">{fileSize(f.size)}</span>
              <button type="button" onClick={() => setFiles((x) => x.filter((_, k) => k !== i))} aria-label={`Retirer ${f.name}`} className="shrink-0 rounded-xs p-0.5 text-ink-3 hover:bg-hover hover:text-ink"><X size={11} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-3 px-3 pb-2.5">
        <div className="flex items-center gap-0.5">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { const el = area.current; if (!el) return; const at = el.selectionStart ?? text.length; const pre = text.slice(0, at); const ins = `${pre && !/\s$/.test(pre) ? " " : ""}@`; const v = pre + ins + text.slice(at); caret.current = at + ins.length; onType(v, at + ins.length); }} aria-label="Citer" title="Citer une personne, un dossier ou un document (@)" className="flex size-7 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-brand"><AtSign size={15} /></button>
        {attach && (
          <>
            <button type="button" onClick={() => picker.current?.click()} aria-label="Joindre un fichier" title="Joindre un fichier" className="flex size-7 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-brand"><Paperclip size={15} /></button>
            <input ref={picker} type="file" multiple hidden accept=".pdf,.xlsx,.xls,.csv,.docx,.doc,.pptx,.ppt,.txt,.md,.png,.jpg,.jpeg,.gif,.webp" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </>
        )}
        </div>
        <Button type="button" variant="brand" size="sm" disabled={!text.trim() && files.length === 0} loading={sending} onClick={() => void send()}><SendHorizontal size={13} /> {submitLabel}</Button>
      </div>
    </div>
  );
}
