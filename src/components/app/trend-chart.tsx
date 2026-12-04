"use client";
import { useId, useRef, useState } from "react";
import { smoothPath } from "@/lib/curve";

export type TrendPoint = { label: string; value: number; valueText: string; budget: number | null; budgetText: string | null };

/**
 * Évolution d'un indicateur, réalisé contre budget.
 * Deux séries seulement : le réalisé en trait plein avec son aire, le budget en pointillé.
 * Courbes lissées sans dépassement. Au survol : repère vertical et valeurs exactes.
 * Les valeurs figurent aussi dans le tableau des indicateurs, juste en dessous.
 */
export function TrendChart({ title, points, lowerIsBetter = false }: { title: string; points: TrendPoint[]; lowerIsBetter?: boolean }) {
  const id = useId();
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 520;
  const H = 210;
  const m = { t: 18, r: 64, b: 30, l: 14 };
  if (points.length < 2) return null;
  const all = points.flatMap((p) => (p.budget === null ? [p.value] : [p.value, p.budget]));
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || Math.abs(hi) || 1;
  const y0 = lo - span * 0.22;
  const y1 = hi + span * 0.16;
  const x = (i: number) => m.l + (i / (points.length - 1)) * (W - m.l - m.r);
  const y = (v: number) => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
  const actual = points.map((p, i) => ({ x: x(i), y: y(p.value) }));
  const budget = points.map((p, i) => (p.budget === null ? null : { x: x(i), y: y(p.budget) })).filter((p): p is { x: number; y: number } => p !== null);
  const dA = smoothPath(actual);
  const last = points[points.length - 1];
  const gap = last.budget ? (last.value - last.budget) / Math.abs(last.budget) : null;
  const bad = gap !== null && (lowerIsBetter ? gap > 0.05 : gap < -0.05);
  const h = hover ?? points.length - 1;

  const onMove = (e: React.PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  };

  return (
    <figure className="rounded-lg border border-line bg-surface p-5">
      <figcaption className="flex items-start justify-between gap-4">
        <div>
          <div className="label">{title}</div>
          <div className="tnum mt-1 text-xl font-strong text-ink">{points[h].valueText}</div>
          <div className="tnum mt-0.5 text-xs text-ink-3">
            {points[h].label}
            {points[h].budgetText && <> · budget {points[h].budgetText}</>}
          </div>
        </div>
        {budget.length > 0 && (
          <ul className="flex items-center gap-4 text-xs text-ink-2" aria-label="Légende">
            <li className="flex items-center gap-1.5"><svg width="18" height="6" aria-hidden><path d="M1 3h16" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" /></svg>Réalisé</li>
            <li className="flex items-center gap-1.5"><svg width="18" height="6" aria-hidden><path d="M1 3h16" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="3 3" strokeLinecap="round" /></svg>Budget</li>
          </ul>
        )}
      </figcaption>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full touch-none" role="img" aria-label={`${title} : ${points.map((p) => `${p.label} ${p.valueText}`).join(", ")}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`${id}-area`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--ink)" stopOpacity="0.13" />
            <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={m.l} x2={W - m.r} y1={m.t + t * (H - m.t - m.b)} y2={m.t + t * (H - m.t - m.b)} stroke="var(--line)" strokeWidth="1" />)}
        <path d={`${dA} L${actual[actual.length - 1].x} ${H - m.b} L${actual[0].x} ${H - m.b} Z`} fill={`url(#${id}-area)`} />
        {budget.length > 1 && <path d={smoothPath(budget)} fill="none" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="4 4" strokeLinecap="round" />}
        <path d={dA} fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: 0, animation: "draw 700ms var(--curve-out) both" }} />
        {/* Étiquettes directes en bout de courbe */}
        <text x={actual[actual.length - 1].x + 9} y={actual[actual.length - 1].y + 4} fontSize="11" fill="var(--ink)" className="tnum font-strong">Réalisé</text>
        {budget.length > 0 && Math.abs(budget[budget.length - 1].y - actual[actual.length - 1].y) > 13 && <text x={budget[budget.length - 1].x + 9} y={budget[budget.length - 1].y + 4} fontSize="11" fill="var(--ink-3)">Budget</text>}
        {points.map((p, i) => <text key={p.label} x={x(i)} y={H - 9} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" fill={i === h ? "var(--ink)" : "var(--ink-3)"} className="tnum">{p.label}</text>)}
        <line x1={x(h)} x2={x(h)} y1={m.t} y2={H - m.b} stroke="var(--line-strong)" strokeWidth="1" />
        {points[h].budget !== null && <circle cx={x(h)} cy={y(points[h].budget!)} r="4" fill="var(--surface)" stroke="var(--ink-3)" strokeWidth="1.5" />}
        <circle cx={x(h)} cy={y(points[h].value)} r="5" fill={h === points.length - 1 && bad ? "var(--risk)" : "var(--ink)"} stroke="var(--surface)" strokeWidth="2" />
      </svg>
    </figure>
  );
}
