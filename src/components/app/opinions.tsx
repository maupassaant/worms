"use client";
import { useState } from "react";
import { ArrowUp } from "lucide-react";
import { Avatar } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ago } from "@/lib/format";
import { useAction } from "./buttons";
import { postOpinion } from "@/app/actions";
import type { Opinion } from "@/server/modules/dealflow";

/**
 * Avis de l'équipe sur la décision à prendre, sur la fiche du dossier. Une ligne repliée : qui a
 * donné son avis et le dernier. Dépliée : les avis, du plus récent, et de quoi écrire le sien.
 */
export function Opinions({ slug, items, canWrite }: { slug: string; items: Opinion[]; canWrite: boolean }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const send = () => { if (v.trim()) run(() => postOpinion(slug, v), undefined, () => setV("")); };
  const people = [...new Map(items.map((o) => [o.userId, o])).values()];
  const last = items[0];
  return (
    <div className="mt-4 rounded-lg border border-line bg-surface">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-left transition-base hover:bg-hover">
        <span className="shrink-0 text-sm text-ink-3">Avis sur la décision</span>
        {people.length > 0 && <span className="flex shrink-0 -space-x-1.5">{people.slice(0, 4).map((p) => <span key={p.userId} className="rounded-full ring-2 ring-surface"><Avatar name={p.userName} size={20} /></span>)}</span>}
        <span className="min-w-0 flex-1 truncate text-sm text-ink">{last ? <><span className="font-strong">{last.userName.split(" ")[0]}</span> · {last.text}</> : <span className="text-ink-3">Aucun avis</span>}</span>
        {items.length > 1 && <span className="tnum shrink-0 text-xs text-ink-3">{items.length}</span>}
        <svg className={cn("shrink-0 text-ink-3 transition-transform duration-200", open && "rotate-90")} width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 3l4 4-4 4" /></svg>
      </button>
      {open && (
        <div className="border-t border-line px-4 pt-3 pb-3.5">
          {items.length > 0 && (
            <ul className="mb-3 max-h-[240px] space-y-3 overflow-y-auto [scrollbar-width:thin]">
              {items.map((o) => (
                <li key={o.id} className="flex gap-2.5">
                  <Avatar name={o.userName} size={22} />
                  <div className="min-w-0">
                    <div className="text-xs text-ink-3"><span className="font-strong text-ink">{o.userName}</span>{o.title && ` · ${o.title}`} · {ago(o.at)}</div>
                    <p className="mt-0.5 text-sm leading-6 text-ink">{o.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {canWrite ? (
            <form className="flex items-center gap-2 rounded-md border border-line bg-raised pr-1 pl-3 focus-within:border-green" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <input value={v} onChange={(e) => setV(e.target.value)} maxLength={600} placeholder="Votre avis sur la décision" aria-label="Votre avis sur la décision" className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3" />
              <button type="submit" disabled={!v.trim() || pending} aria-label="Envoyer" className="flex size-7 items-center justify-center rounded-sm bg-ink text-ink-inverse transition-base disabled:opacity-30"><ArrowUp size={14} /></button>
            </form>
          ) : (
            <p className="text-xs text-ink-3">Les avis sont réservés à l&apos;équipe du dossier.</p>
          )}
        </div>
      )}
    </div>
  );
}
