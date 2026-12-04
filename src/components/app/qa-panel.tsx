"use client";
import { useRef, useState } from "react";
import { ArrowUp, CircleSlash } from "lucide-react";
import type { QaResult } from "@/server/modules/qa";
import { Badge, Card, Skeleton } from "@/components/ui";
import { Sources } from "./source";
import { cn } from "@/lib/cn";
import { useLocale } from "./i18n";

const MODE = { cache: "précalculé", live: "modèle", extractive: "extractif" } as const;

function Answer({ r, streaming }: { r: Pick<QaResult, "question" | "answer" | "answerable" | "sources" | "mode" | "latencyMs">; streaming?: boolean }) {
  // En anglais, la réponse s'affiche entière, une fois traduite : un début de phrase n'a pas de traduction.
  const answer = useLocale() === "en" && streaming ? "" : r.answer;
  return (
    <Card className="show-src animate-fade-up p-5">
      <p className="text-sm font-strong text-ink">{r.question}</p>
      {!answer && streaming ? (
        <div className="mt-3 space-y-2"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div>
      ) : (
        <p className={cn("mt-2.5 max-w-[80ch] text-[15px] leading-[26px] text-ink", streaming && "caret")}>{answer}</p>
      )}
      {!streaming && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!r.answerable && <Badge tone="warn"><CircleSlash size={11} /> Absent de la data room</Badge>}
          <Sources sources={r.sources} />
          <span className="tnum ml-auto text-2xs text-ink-3">{MODE[r.mode]} · {(r.latencyMs / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s</span>
        </div>
      )}
    </Card>
  );
}

/** Les questions qu'on se pose après une première lecture : un mot suffit à les lancer. */
export const ASKS = [
  { label: "Équipe", question: "Qui compose l'équipe et quel est le parcours des cofondateurs ?" },
  { label: "Clients", question: "Combien de clients paient un abonnement et quel est le poids du premier client ?" },
  { label: "Concurrents", question: "Qui sont les concurrents et qu'est-ce qui distingue la société ?" },
  { label: "Levées", question: "Quel est l'historique des levées et à quoi servira le tour ?" },
];

export function QaPanel({ dealId, suggestions, history, asks, compact }: { dealId: string; suggestions: string[]; history: QaResult[]; asks?: { label: string; question: string }[]; compact?: boolean }) {
  const [items, setItems] = useState(history);
  const [q, setQ] = useState("");
  const [live, setLive] = useState<{ question: string; answer: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function ask(question: string) {
    if (!question.trim() || live) return;
    setError(null);
    setQ("");
    setLive({ question, answer: "" });
    try {
      const res = await fetch("/api/qa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dealId, question }) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? "La question n'a pas pu être envoyée.");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const ev = JSON.parse(line);
          if (ev.type === "text") setLive((l) => (l ? { ...l, answer: l.answer + ev.delta } : l));
          if (ev.type === "done") setItems((it) => [ev.result, ...it]);
          if (ev.type === "error") setError(ev.error);
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLive(null);
      input.current?.focus();
    }
  }

  return (
    <div className={compact ? "" : "max-w-[860px]"}>
      <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="relative">
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={compact ? "Une question sur ce dossier" : "Une question sur la data room"} aria-label="Question" maxLength={600} className="h-12 w-full rounded-lg border border-line-strong bg-raised pr-12 pl-4 text-md text-ink shadow-1 transition-base placeholder:text-ink-3 focus:border-green focus:ring-2 focus:ring-green/25 focus:outline-none" />
        <button type="submit" disabled={!q.trim() || Boolean(live)} aria-label="Envoyer" className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-md bg-ink text-ink-inverse transition-base hover:opacity-90 disabled:opacity-30"><ArrowUp size={16} /></button>
      </form>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {asks?.map((a) => <button key={a.label} type="button" onClick={() => void ask(a.question)} disabled={Boolean(live)} title={a.question} className="rounded-full border border-line-strong bg-raised px-3 py-1 text-xs font-strong text-ink shadow-1 transition-base hover:bg-hover disabled:opacity-50">{a.label}</button>)}
        {suggestions.map((s) => <button key={s} type="button" onClick={() => void ask(s)} disabled={Boolean(live)} className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2 transition-base hover:border-line-strong hover:text-ink disabled:opacity-50">{s}</button>)}
      </div>
      {error && <p className="mt-4 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk" role="alert">{error}</p>}
      <div className={compact ? "mt-4 space-y-3" : "mt-8 space-y-3"}>
        {live && <Answer r={{ question: live.question, answer: live.answer, answerable: true, sources: [], mode: "cache", latencyMs: 0 }} streaming />}
        {items.map((r) => <Answer key={r.id} r={r} />)}
      </div>
    </div>
  );
}
