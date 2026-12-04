"use client";
import { useMemo, useState } from "react";
import { Check, Copy, GripVertical, Mail, Plus, RotateCcw } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { dateFr } from "@/lib/format";
import { useAction } from "./buttons";
import { useApp } from "./providers";
import { addQuestionAction, archiveQuestionAction, composeQuestionsAction, reopenQuestionAction, reorderQuestionsAction, updateQuestionAction } from "@/app/actions";

export type QuestionView = {
  id: string; text: string; origin: string; reason: string; importance: string; kind: string; status: string; sentAt: string | null; createdAt: string;
  candidates: { docId: string; page: number; passage: string }[]; answer: string; answerSource: { docId: string; page: number; passage: string } | null; archivedAt: string | null;
};

const ORIGIN: Record<string, string> = { analyse: "Analyse", equipe: "Équipe", appel: "Appel", document: "Pièce" };
const KIND: Record<string, string> = { fondateur: "Fondateur", interne: "Interne", expert: "Expert" };
const IMPORTANCE: Record<string, { label: string; dot: string }> = { haute: { label: "Haute", dot: "bg-ink" }, moyenne: { label: "Moyenne", dot: "bg-ink-3" }, basse: { label: "Basse", dot: "border border-ink-3" } };
const NEXT_IMP: Record<string, string> = { haute: "moyenne", moyenne: "basse", basse: "haute" };

/**
 * Questions du dossier : ouvertes, envoyées, archivées. On les classe en les glissant, on en coche
 * plusieurs pour écrire un seul message, on archive avec un passage cité ou une réponse écrite.
 */
export function Questions({ slug, items, docs, aside }: { slug: string; items: QuestionView[]; docs: Record<string, string>; aside?: React.ReactNode }) {
  const { pending, run } = useAction();
  const { openSource } = useApp();
  const [view, setView] = useState<"ouverte" | "envoyee" | "archivee">("ouverte");
  const [order, setOrder] = useState(items.map((q) => q.id));
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ subject: string; body: string; to: string } | null>(null);
  const [answering, setAnswering] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [add, setAdd] = useState({ text: "", kind: "fondateur", importance: "moyenne" });
  const [copied, setCopied] = useState(false);
  const byId = useMemo(() => new Map(items.map((q) => [q.id, q])), [items]);
  const ids = [...order.filter((id) => byId.has(id)), ...items.filter((q) => !order.includes(q.id)).map((q) => q.id)];
  const rows = ids.map((id) => byId.get(id)!).filter((q) => q.status === view);
  const count = (s: string) => items.filter((q) => q.status === s).length;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const drop = (target: string) => {
    if (!drag || drag === target) return;
    const next = ids.filter((x) => x !== drag);
    next.splice(next.indexOf(target), 0, drag);
    setOrder(next);
    setDrag(null);
    run(() => reorderQuestionsAction(slug, next));
  };
  const source = (s: { docId: string; page: number; passage: string }) => openSource({ documentId: s.docId, docName: docs[s.docId] ?? "Pièce", page: s.page, quote: s.passage, kind: "text", verified: true });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="inline-flex gap-0.5 rounded-md border border-line bg-sunken p-0.5" aria-label="État des questions">
          {([["ouverte", "Ouvertes"], ["envoyee", "Envoyées"], ["archivee", "Archivées"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setView(k); setSel(new Set()); }} aria-pressed={view === k} className={cn("flex h-7.5 items-center gap-1.5 rounded-sm px-3 text-sm transition-base", view === k ? "bg-raised font-strong text-ink shadow-1" : "text-ink-2 hover:text-ink")}>
              {l}<span className="tnum text-xs font-normal text-ink-3">{count(k)}</span>
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
        {aside}
        {view !== "archivee" && (
          <Button size="sm" variant={sel.size ? "primary" : "secondary"} disabled={sel.size === 0} loading={pending} onClick={() => run(() => composeQuestionsAction(slug, [...sel]), undefined, (m) => { if (m) setDraft(m); setSel(new Set()); })}>
            <Mail size={14} />Écrire un message{sel.size > 0 && ` (${sel.size})`}
          </Button>
        )}
        </div>
      </div>

      {draft && (
        <section className="rounded-lg border border-line bg-surface p-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <div className="text-xs text-ink-3">{draft.to ? `À ${draft.to}` : "Destinataire à compléter"}</div>
            <button type="button" onClick={() => setDraft(null)} className="text-xs text-ink-3 hover:text-ink">Fermer</button>
          </div>
          <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} aria-label="Objet" className="mb-2 text-sm" />
          <Textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={10} aria-label="Message" className="field-sizing w-full text-sm" />
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`mailto:${encodeURIComponent(draft.to)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`} className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-ink px-3 text-sm font-strong text-ink-inverse transition-base hover:opacity-90"><Mail size={14} />Ouvrir dans ma messagerie</a>
            <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(`${draft.subject}\n\n${draft.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copié" : "Copier"}</Button>
          </div>
        </section>
      )}

      <ol className="overflow-hidden rounded-xl border border-line bg-surface">
        {rows.length === 0 && <li className="px-5 py-10 text-center text-sm text-ink-3">{view === "ouverte" ? "Aucune question ouverte." : view === "envoyee" ? "Aucune question envoyée." : "Aucune question archivée."}</li>}
        {rows.map((q, i) => {
          const cand = q.candidates[q.candidates.length - 1];
          const imp = IMPORTANCE[q.importance] ?? IMPORTANCE.moyenne;
          return (
            <li key={q.id} draggable={view !== "archivee"} onDragStart={() => setDrag(q.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(q.id)} onDragEnd={() => setDrag(null)}
              className={cn("group grid grid-cols-[20px_20px_1fr] gap-x-3 border-b border-line px-4 py-3.5 last:border-0 md:grid-cols-[20px_20px_1fr_auto]", drag === q.id && "opacity-40")}>
              {view !== "archivee" ? <span className="cursor-grab pt-0.5 text-ink-3 opacity-0 transition-base group-hover:opacity-100 active:cursor-grabbing" aria-hidden><GripVertical size={15} /></span> : <span className="tnum pt-0.5 text-sm text-ink-3">{i + 1}</span>}
              {view !== "archivee" ? <input type="checkbox" checked={sel.has(q.id)} onChange={() => toggle(q.id)} aria-label="Sélectionner la question" className="mt-1 size-3.5 accent-[var(--ink)]" /> : <Check size={15} className="mt-0.5 text-green" aria-hidden />}
              <div className="min-w-0">
                <p className="text-sm leading-6 text-ink">{q.text}</p>
                {q.reason && <p className="mt-0.5 text-xs leading-5 text-ink-3">{q.reason}</p>}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
                  <span>{ORIGIN[q.origin] ?? q.origin} · {dateFr(q.createdAt)}</span>
                  {q.sentAt && <span>envoyée le {dateFr(q.sentAt)}</span>}
                </div>
                {view !== "archivee" && cand && (
                  <div className="mt-2.5 rounded-md border border-line bg-sunken/50 px-3 py-2.5">
                    <button type="button" onClick={() => source(cand)} className="text-left text-sm leading-6 text-ink-2 hover:text-ink">« {cand.passage} »</button>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-ink-3">{docs[cand.docId] ?? "Pièce"}, p. {cand.page}</span>
                      <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => archiveQuestionAction(slug, q.id, { source: cand }), "Question archivée avec sa source.")}>Répond à la question</Button>
                    </div>
                  </div>
                )}
                {view === "archivee" && (
                  <div className="mt-2 text-sm leading-6 text-ink-2">
                    {q.answerSource ? <button type="button" onClick={() => source(q.answerSource!)} className="text-left hover:text-ink">« {q.answerSource.passage} » <span className="text-xs text-ink-3">{docs[q.answerSource.docId] ?? "Pièce"}, p. {q.answerSource.page}</span></button> : q.answer}
                  </div>
                )}
                {answering === q.id && (
                  <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => archiveQuestionAction(slug, q.id, { text: answer }), "Question archivée.", () => { setAnswering(null); setAnswer(""); }); }}>
                    <Input autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Réponse obtenue" aria-label="Réponse obtenue" className="text-sm" />
                    <Button type="submit" size="sm" variant="primary" disabled={!answer.trim()}>Archiver</Button>
                  </form>
                )}
              </div>
              <div className="col-start-3 mt-2 flex items-center gap-2 md:col-start-4 md:mt-0 md:items-start">
                {view === "archivee" ? (
                  <button type="button" onClick={() => run(() => reopenQuestionAction(slug, q.id), "Question rouverte.")} className="inline-flex items-center gap-1 text-xs text-ink-3 hover:text-ink"><RotateCcw size={12} />Rouvrir</button>
                ) : (
                  <>
                    <button type="button" title="Changer l'importance" onClick={() => run(() => updateQuestionAction(slug, q.id, { importance: NEXT_IMP[q.importance] ?? "moyenne" }))} className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line px-2 text-xs text-ink-2 transition-base hover:border-ink-3">
                      <span className={cn("size-1.5 rounded-full", imp.dot)} />{imp.label}
                    </button>
                    <select value={q.kind} onChange={(e) => run(() => updateQuestionAction(slug, q.id, { kind: e.target.value }))} aria-label="Destinataire" className="h-6 cursor-pointer rounded-full border border-line bg-transparent px-2 text-xs text-ink-2 transition-base hover:border-ink-3 focus:border-green focus:outline-none">
                      {Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    {answering !== q.id && <button type="button" onClick={() => { setAnswering(q.id); setAnswer(""); }} className="text-xs text-ink-3 hover:text-ink">Répondre</button>}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {view === "ouverte" && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); run(() => addQuestionAction(slug, add), "Question ajoutée.", () => setAdd({ ...add, text: "" })); }}>
          <div className="flex h-8.5 min-w-[260px] flex-1 items-center gap-2 rounded-md border border-line bg-raised px-3 focus-within:border-green">
            <Plus size={14} className="shrink-0 text-ink-3" />
            <input value={add.text} onChange={(e) => setAdd({ ...add, text: e.target.value })} placeholder="Nouvelle question" aria-label="Nouvelle question" maxLength={400} className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3" />
          </div>
          <Select value={add.kind} onChange={(e) => setAdd({ ...add, kind: e.target.value })} aria-label="Destinataire" className="h-8.5 w-auto text-sm">{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          <Select value={add.importance} onChange={(e) => setAdd({ ...add, importance: e.target.value })} aria-label="Importance" className="h-8.5 w-auto text-sm">{Object.entries(IMPORTANCE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          <Button type="submit" size="sm" className="h-8.5" disabled={add.text.trim().length < 5} loading={pending}>Ajouter</Button>
        </form>
      )}
    </div>
  );
}
