"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, X } from "lucide-react";
import type { Message, Person } from "@/server/modules/dealflow";
import { Avatar, Button, Card, CardHeader, Select } from "@/components/ui";
import { postMessage, staffDeal } from "@/app/actions";
import { ago } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useAction } from "./buttons";

export type Ref = { value: string; label: string; href: string };

/** Qui travaille sur le dossier. Seules ces personnes écrivent dans la discussion. */
export function Staffing({ slug, staff, team, me }: { slug: string; staff: Person[]; team: Person[]; me: string }) {
  const { pending, run } = useAction();
  const free = team.filter((p) => !staff.some((s) => s.id === p.id));
  return (
    <Card>
      <CardHeader title={<>Équipe <span className="tnum ml-1 text-sm font-normal text-ink-3">{staff.length}</span></>} />
      <ul className="divide-y divide-line border-t border-line">
        {staff.map((p) => (
          <li key={p.id} className="group/p flex items-center gap-3 px-5 py-2.5">
            <Avatar name={p.name} size={28} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-sm font-strong text-ink">{p.name}{p.id === me && <span className="ml-1.5 font-normal text-ink-3">vous</span>}</div>
              <div className="truncate text-xs text-ink-3">{p.title}</div>
            </div>
            <button type="button" disabled={pending} onClick={() => run(() => staffDeal(slug, p.id, false))} aria-label={`Retirer ${p.name} du dossier`} title="Retirer du dossier" className="rounded-sm p-1 text-ink-3 opacity-0 transition-base hover:bg-hover hover:text-ink group-hover/p:opacity-100 focus-visible:opacity-100"><X size={14} /></button>
          </li>
        ))}
        {staff.length === 0 && <li className="px-5 py-6 text-center text-sm text-ink-3">Personne sur ce dossier.</li>}
      </ul>
      {free.length > 0 && (
        <div className="border-t border-line px-5 py-3.5">
          <Select value="" disabled={pending} aria-label="Staffer une personne" onChange={(e) => { const id = e.target.value; if (id) run(() => staffDeal(slug, id, true)); }}>
            <option value="">Staffer une personne</option>
            {free.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}
          </Select>
        </div>
      )}
    </Card>
  );
}

/** La discussion du dossier, entre personnes staffées. Un message peut viser un chiffre, un point d'attention, une ligne. */
export function Chat({ slug, me, staffed, messages, refs, initialRef }: { slug: string; me: string; staffed: boolean; messages: Message[]; refs: Ref[]; initialRef?: string }) {
  const { pending, run } = useAction();
  const router = useRouter();
  const [text, setText] = useState("");
  const [ref, setRef] = useState(refs.some((r) => r.value === initialRef) ? initialRef! : "deal");
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const refOf = (v: string) => refs.find((r) => r.value === v);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages.length]);
  useEffect(() => { if (initialRef && staffed) box.current?.focus(); }, [initialRef, staffed]);
  // Les messages des autres arrivent sans recharger : relève légère tant que l'onglet est visible.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 12000);
    return () => clearInterval(t);
  }, [router]);

  const send = () => { if (text.trim() && !pending) run(() => postMessage(slug, text, ref), undefined, () => { setText(""); setRef("deal"); }); };

  return (
    <Card className="flex flex-col">
      <CardHeader title="Discussion" />
      <ol className="max-h-[560px] min-h-[220px] flex-1 space-y-5 overflow-y-auto border-t border-line px-5 py-5" aria-live="polite">
        {messages.map((m) => {
          const r = m.ref !== "deal" ? refOf(m.ref) : undefined;
          return (
            <li key={m.id} className="flex items-start gap-3">
              <Avatar name={m.userName} size={28} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2"><span className="text-sm font-strong text-ink">{m.userName}</span><span className="text-xs text-ink-3">{ago(m.at)}</span></div>
                {r && <Link href={r.href} className="mt-1 inline-block max-w-full truncate rounded-sm border border-line bg-sunken px-2 py-0.5 text-xs text-ink-2 transition-base hover:border-line-strong hover:text-ink">{r.label}</Link>}
                <p className={cn("mt-1 max-w-[72ch] text-sm leading-6 whitespace-pre-wrap text-ink", m.userId === me && "text-ink")}>{m.text}</p>
              </div>
            </li>
          );
        })}
        {messages.length === 0 && <li className="py-8 text-center text-sm text-ink-3">Aucun message.</li>}
        <div ref={end} />
      </ol>
      {staffed ? (
        <form className="border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="rounded-lg border border-line-strong bg-raised shadow-1 transition-base focus-within:border-green">
            {ref !== "deal" && (
              <div className="flex items-center gap-1.5 px-3 pt-2.5">
                <span className="min-w-0 truncate rounded-sm border border-line bg-sunken px-2 py-0.5 text-xs text-ink-2">{refOf(ref)?.label}</span>
                <button type="button" onClick={() => setRef("deal")} aria-label="Retirer la référence" className="rounded-sm p-0.5 text-ink-3 transition-base hover:text-ink"><X size={13} /></button>
              </div>
            )}
            <textarea ref={box} rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Écrire à l'équipe" aria-label="Message" maxLength={2000} className="block w-full resize-none bg-transparent px-3 pt-2.5 text-sm leading-6 text-ink outline-none placeholder:text-ink-3" />
            <div className="flex items-center gap-2 px-2 pb-2">
              <select value={ref} onChange={(e) => setRef(e.target.value)} aria-label="À propos de" className="h-7 max-w-[60%] min-w-0 truncate rounded-sm bg-transparent px-1 text-xs text-ink-2 transition-base outline-none hover:bg-hover">
                <option value="deal">À propos du dossier</option>
                {refs.filter((r) => r.value !== "deal").map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              <button type="submit" disabled={!text.trim() || pending} aria-label="Envoyer" className="ml-auto flex size-7 items-center justify-center rounded-md bg-ink text-ink-inverse transition-base hover:opacity-90 disabled:opacity-30"><ArrowUp size={15} /></button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
          <span className="text-sm text-ink-3">Discussion réservée à l&apos;équipe du dossier.</span>
          <Button size="sm" loading={pending} onClick={() => run(() => staffDeal(slug, me, true), "Vous êtes sur le dossier.")}>Rejoindre</Button>
        </div>
      )}
    </Card>
  );
}
