"use client";
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/text";
import { useAction } from "./buttons";
import { saveThesis } from "@/app/actions";
import { GEOGRAPHIES, SERIES, THEME_GROUPS, THEMES, stagesText, type ThesisProfile } from "@/lib/thesis";

type Q = { key: string; label: string };

const pct = (v: number, min: number, max: number) => (max === min ? 0 : (v - min) / (max - min));
/** Position sur la piste, en tenant compte de la largeur du curseur (18 px). */
const at = (r: number) => `calc(${r} * (100% - 18px) + 9px)`;

function DualSlider({ min, max, step = 1, value, onChange, labels, format }: { min: number; max: number; step?: number; value: [number, number]; onChange: (v: [number, number]) => void; labels: [string, string]; format: (v: number) => string }) {
  const [a, b] = value;
  return (
    <div className="slider">
      <span className="slider-track" />
      <span className="slider-fill" style={{ left: at(pct(a, min, max)), width: `calc(${pct(b, min, max) - pct(a, min, max)} * (100% - 18px))` }} />
      <input type="range" min={min} max={max} step={step} value={a} onChange={(e) => onChange([Math.min(Number(e.target.value), b), b])} aria-label={labels[0]} aria-valuetext={format(a)} />
      <input type="range" min={min} max={max} step={step} value={b} onChange={(e) => onChange([a, Math.max(Number(e.target.value), a)])} aria-label={labels[1]} aria-valuetext={format(b)} />
    </div>
  );
}

function Question({ n, title, value, children }: { n: number; title: string; value?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[40px_1fr] items-baseline gap-x-3 border-t border-line py-6 first:border-t-0 sm:grid-cols-[56px_1fr]">
      <span className="tnum text-sm text-ink-3">{String(n).padStart(2, "0")}</span>
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="text-md text-ink">{title}</h3>
          {value !== undefined && <span className="tnum text-sm font-strong text-ink">{value}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="label mb-2 flex items-center gap-2"><span className="h-px w-4 bg-brand" aria-hidden />{title}</h2>
      <Card className="px-5 sm:px-6">{children}</Card>
    </section>
  );
}

/** Les secteurs, par famille ; le fonds peut en ajouter un qui manque. */
function Sectors({ p, setP }: { p: ThesisProfile; setP: (p: ThesisProfile) => void }) {
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const toggle = (k: string) => setP({ ...p, themes: p.themes.includes(k) ? p.themes.filter((x) => x !== k) : [...p.themes, k] });
  const add = (raw = v) => {
    const label = raw.trim().replace(/\s+/g, " ");
    setV("");
    setQ("");
    setAdding(false);
    if (label.length < 2) return;
    const known = THEMES.find((t) => t.label.toLowerCase() === label.toLowerCase())?.key ?? p.extraThemes.find((x) => x.toLowerCase() === label.toLowerCase());
    const key = known ?? label;
    setP({ ...p, extraThemes: known ? p.extraThemes : [...p.extraThemes, label], themes: p.themes.includes(key) ? p.themes : [...p.themes, key] });
  };
  const remove = (x: string) => setP({ ...p, extraThemes: p.extraThemes.filter((y) => y !== x), themes: p.themes.filter((y) => y !== x) });
  const chip = (k: string, label: string, extra = false) => {
    const on = p.themes.includes(k);
    return (
      <span key={k} className={cn("inline-flex h-8 items-center rounded-full border text-sm transition-base", on ? "border-brand-line bg-brand-tint font-strong text-brand-ink" : "border-line-strong bg-raised text-ink-2 hover:border-ink-3 hover:text-ink")}>
        <button type="button" aria-pressed={on} onClick={() => toggle(k)} className={cn("inline-flex h-full items-center gap-1.5 pl-3.5", extra ? "pr-1.5" : "pr-3.5")}>{on && <Check size={13} />}{label}</button>
        {extra && <button type="button" onClick={() => remove(k)} aria-label={`Retirer ${label}`} title="Retirer ce secteur" className="mr-1.5 flex size-5 items-center justify-center rounded-full opacity-60 transition-base hover:bg-hover hover:opacity-100"><X size={12} /></button>}
      </span>
    );
  };
  const match = (l: string) => !q.trim() || fold(l).includes(fold(q.trim()));
  const label = (k: string) => THEMES.find((t) => t.key === k)?.label ?? k;
  return (
    <div className="space-y-3">
      {p.themes.length > 0 && <div className="flex flex-wrap gap-2">{p.themes.map((k) => chip(k, label(k), p.extraThemes.includes(k)))}</div>}
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="flex items-center gap-2 border-b border-line bg-sunken/50 px-3">
          <Search size={14} className="shrink-0 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer les secteurs" aria-label="Filtrer les secteurs" className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3" />
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 text-xs text-ink-3 transition-base hover:bg-hover hover:text-ink">
            {open ? "Réduire" : "Tout afficher"}<ChevronDown size={13} className={cn("transition-transform duration-200", open && "rotate-180")} />
          </button>
        </div>
        <div className={cn("space-y-4 overflow-y-auto px-3 pt-3 pb-4 [scrollbar-width:thin]", !open && "max-h-[196px]")}>
          {THEME_GROUPS.map((g) => {
            const items = THEMES.filter((t) => t.group === g && match(t.label));
            return items.length ? (
              <div key={g}>
                <div className="mb-2 text-xs text-ink-3">{g}</div>
                <div className="flex flex-wrap gap-2">{items.map((t) => chip(t.key, t.label))}</div>
              </div>
            ) : null;
          })}
          {THEMES.every((t) => !match(t.label)) && <button type="button" onClick={() => add(q)} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3.5 text-sm text-ink-2 transition-base hover:border-ink-3 hover:text-ink"><Plus size={13} />Ajouter « {q.trim()} »</button>}
        </div>
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          {p.extraThemes.filter((x) => !p.themes.includes(x)).map((x) => chip(x, x, true))}
          {adding ? (
            <form onSubmit={(e) => { e.preventDefault(); add(); }} className="inline-flex">
              <input autoFocus value={v} maxLength={40} onChange={(e) => setV(e.target.value)} onBlur={() => add()} onKeyDown={(e) => e.key === "Escape" && (setV(""), setAdding(false))} placeholder="Nom du secteur" aria-label="Nouveau secteur" className="h-8 w-[200px] rounded-full border border-green bg-raised px-3.5 text-sm text-ink outline-none placeholder:text-ink-3" />
            </form>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3.5 text-sm text-ink-3 transition-base hover:border-ink-3 hover:text-ink"><Plus size={13} />Ajouter un secteur</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** La thèse en questions : des curseurs pour les bornes, des choix pour les secteurs, des phrases pour le reste. */
export function ThesisForm({ profile: initial, questions }: { profile: ThesisProfile; questions: Q[] }) {
  const { pending, run } = useAction();
  const [p, setP] = useState<ThesisProfile>(initial);
  const [saved, setSaved] = useState(initial);
  const dirty = JSON.stringify(p) !== JSON.stringify(saved);
  const si = (k: string) => SERIES.findIndex((s) => s.key === k);
  const meur = (v: number) => `${v} M€`;
  let n = 0;

  return (
    <div className="space-y-10 pb-24">
      <Group title="Cadrage">
        <Question n={++n} title="À quel stade ?" value={stagesText(p.stages)}>
          <DualSlider min={0} max={SERIES.length - 1} value={[si(p.stages.from), si(p.stages.to)]} onChange={([a, b]) => setP({ ...p, stages: { from: SERIES[a].key, to: SERIES[b].key } })} labels={["Première série", "Dernière série"]} format={(v) => SERIES[v].label} />
          <div className="relative mt-2 h-4 text-xs text-ink-3">
            {SERIES.map((s, i) => (
              <span key={s.key} className={cn("absolute -translate-x-1/2 whitespace-nowrap", i >= si(p.stages.from) && i <= si(p.stages.to) && "font-strong text-ink")} style={{ left: at(i / (SERIES.length - 1)) }}>{s.key}</span>
            ))}
          </div>
        </Question>
        <Question n={++n} title="Quelle taille de tour ?" value={`${p.ticket.minMEUR} – ${p.ticket.maxMEUR} M€`}>
          <DualSlider min={0} max={100} step={5} value={[p.ticket.minMEUR, p.ticket.maxMEUR]} onChange={([a, b]) => setP({ ...p, ticket: { ...p.ticket, minMEUR: a, maxMEUR: b } })} labels={["Tour minimal", "Tour maximal"]} format={meur} />
          <div className="tnum mt-2 flex justify-between text-xs text-ink-3"><span>0</span><span>50 M€</span><span>100 M€</span></div>
        </Question>
        <Question n={++n} title="Quels secteurs ?" value={`${p.themes.length} retenu${p.themes.length > 1 ? "s" : ""}`}>
          <Sectors p={p} setP={setP} />
        </Question>
        <Question n={++n} title="Dans quelles régions ?" value={`${p.geographies.length} retenue${p.geographies.length > 1 ? "s" : ""}`}>
          <div className="flex flex-wrap gap-2">
            {GEOGRAPHIES.map((g) => {
              const on = p.geographies.includes(g.key);
              return (
                <button key={g.key} type="button" aria-pressed={on} onClick={() => setP({ ...p, geographies: on ? p.geographies.filter((x) => x !== g.key) : [...p.geographies, g.key] })} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-base", on ? "border-brand-line bg-brand-tint font-strong text-brand-ink" : "border-line-strong bg-raised text-ink-2 hover:border-ink-3 hover:text-ink")}>
                  {on && <Check size={13} />}{g.label}
                </button>
              );
            })}
          </div>
        </Question>
      </Group>

      <Group title="En quelques phrases">
        {questions.map((q) => (
          <Question key={q.key} n={++n} title={q.label}>
            <textarea value={p.answers[q.key] ?? ""} onChange={(e) => setP({ ...p, answers: { ...p.answers, [q.key]: e.target.value } })} rows={2} aria-label={q.label} placeholder="Réponse du fonds" className="field-sizing min-h-13 w-full resize-none rounded-md border border-line bg-sunken/60 px-4 py-3 text-[15px] leading-[26px] text-ink transition-base placeholder:text-ink-3 focus:border-green focus:bg-raised focus:outline-none" />
          </Question>
        ))}
      </Group>


      <div className={cn("pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 transition-base", dirty ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")} aria-hidden={!dirty}>
        <div className="pointer-events-auto flex items-center gap-4 rounded-lg border border-line bg-surface py-2.5 pr-2.5 pl-5 shadow-3">
          <span className="text-sm text-ink-2">Modifications non enregistrées</span>
          <Button variant="ghost" size="sm" tabIndex={dirty ? 0 : -1} onClick={() => setP(saved)}>Annuler</Button>
          <Button variant="primary" size="sm" tabIndex={dirty ? 0 : -1} loading={pending} onClick={() => run(() => saveThesis(p), "Thèse enregistrée.", () => setSaved(p))}>Enregistrer</Button>
        </div>
      </div>
    </div>
  );
}
