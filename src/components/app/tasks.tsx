"use client";
/** Onglet Équipe d'un dossier : les tâches et les points creusés. */
import { useState } from "react";
import { Check } from "lucide-react";
import type { Collab, DeepDiveRow } from "@/server/modules/workspace";
import { Button, Card, CardHeader, Input, Select } from "@/components/ui";
import { Blocks } from "./memo-editor";
import { useAction } from "./buttons";
import { addTask, toggleTask } from "@/app/actions";
import { ago, dateFr } from "@/lib/format";
import { cn } from "@/lib/cn";

export function TaskPanel({ slug, tasks, team, targets }: { slug: string; tasks: Collab["tasks"]; team: Collab["team"]; targets: { value: string; label: string }[] }) {
  const { pending, run } = useAction();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState(team[0]?.id ?? "");
  const [due, setDue] = useState("");
  const [target, setTarget] = useState("deal");
  const targetLabel = (t: string | null) => (t && t !== "deal" ? targets.find((x) => x.value === t)?.label ?? null : null);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Card>
      <CardHeader title={<>Tâches <span className="tnum ml-1 text-sm font-normal text-ink-3">{tasks.filter((t) => !t.done).length}</span></>} />
      <ul className="divide-y divide-line border-t border-line">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 px-5 py-3">
            <button type="button" onClick={() => run(() => toggleTask(slug, t.id))} aria-label={t.done ? "Rouvrir la tâche" : "Marquer la tâche comme faite"} aria-pressed={t.done} className={cn("mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-xs border transition-base", t.done ? "border-green bg-green text-white" : "border-line-strong bg-raised hover:border-ink-3")}>{t.done && <Check size={12} />}</button>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm", t.done ? "text-ink-3 line-through" : "text-ink")}>{t.title}</p>
              <p className="tnum mt-0.5 text-xs text-ink-3">{t.assigneeName}{t.dueDate ? ` · échéance ${dateFr(t.dueDate)}` : ""}{!t.done && t.dueDate && t.dueDate < today ? " · en retard" : ""}</p>
              {targetLabel(t.target) && <p className="mt-0.5 truncate text-xs text-ink-3">{targetLabel(t.target)}</p>}
            </div>
          </li>
        ))}
        {tasks.length === 0 && <li className="px-5 py-6 text-center text-sm text-ink-3">Aucune tâche.</li>}
      </ul>
      <form className="grid grid-cols-[1fr_1fr_auto] gap-2 border-t border-line px-5 py-4" onSubmit={(e) => { e.preventDefault(); run(() => addTask(slug, { title, assigneeId: who, dueDate: due || null, target: target === "deal" ? null : target }), "Tâche créée.", () => setTitle("")); }}>
        <Select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Élément concerné par la tâche" className="col-span-3">{targets.map((t) => <option key={t.value} value={t.value}>{t.value === "deal" ? "Dossier" : t.label}</option>)}</Select>
        <Input className="col-span-3" placeholder="Nouvelle tâche" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Intitulé de la tâche" />
        <Select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Responsable">{team.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Échéance" />
        <Button type="submit" loading={pending} disabled={!title.trim()}>Ajouter</Button>
      </form>
    </Card>
  );
}

export function DeepDiveList({ items }: { items: DeepDiveRow[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-3">
      {items.map((d) => (
        <Card key={d.id} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="label">Point creusé · {d.targetLabel}</div><span className="text-2xs text-ink-3">{d.mode === "live" ? "modèle" : d.mode === "demo" ? "précalculé" : "extractif"} · {ago(d.at)}</span></div>
          <p className="mt-2 max-w-[80ch] text-[15px] leading-[26px] font-strong text-ink">{d.conclusion}</p>
          <div className="mt-4"><Blocks blocks={d.blocks} /></div>
          {d.next_steps.length > 0 && (
            <div className="mt-5 border-t border-line pt-3">
              <div className="label mb-1.5">Prochaines étapes</div>
              <ul className="space-y-1 text-sm text-ink-2">{d.next_steps.map((s, i) => <li key={i} className="flex gap-2"><span className="tnum text-ink-3">{i + 1}.</span>{s}</li>)}</ul>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
