"use client";
import { BOARD_STAGES } from "@/lib/stages";
import { cn } from "@/lib/cn";

export type Trail = { stage: string; days: number; current: boolean }[];

/**
 * Le ver du dossier. Un anneau par étape franchie, long comme le temps passé ; la tête marque
 * l'étape en cours ; les étapes à venir sont des points creux.
 * Un ver court avance vite, un ver long s'attarde : la lecture se fait sans chiffre.
 */
export function Worm({ trail, size = "md", onPick, disabled }: { trail: Trail; size?: "sm" | "md"; onPick?: (stage: string) => void; disabled?: boolean }) {
  const steps = trail.filter((t) => t.stage !== "passed");
  const rejected = trail[trail.length - 1]?.stage === "passed";
  const reached = new Set(steps.map((t) => t.stage));
  const h = size === "sm" ? 6 : 10;
  const [unit, min, max] = size === "sm" ? [0.9, 6, 30] : [1.6, 14, 52];
  const width = (days: number) => Math.round(Math.min(max, min + days * unit));
  const future = rejected ? [] : BOARD_STAGES.filter((s) => !reached.has(s.key) && BOARD_STAGES.findIndex((x) => x.key === s.key) > Math.max(...steps.map((t) => BOARD_STAGES.findIndex((x) => x.key === t.stage))));
  const label = (k: string) => BOARD_STAGES.find((s) => s.key === k)?.label ?? k;
  const Seg = onPick ? "button" : "span";
  return (
    <span className="inline-flex items-center" style={{ gap: size === "sm" ? 2 : 3 }} role={onPick ? "group" : "img"} aria-label={`Parcours : ${steps.map((t) => `${label(t.stage)} ${t.days} j`).join(", ")}`}>
      {steps.map((t, i) => {
        const head = t.current && !rejected;
        return (
          <Seg key={i} {...(onPick ? { type: "button" as const, disabled, onClick: () => onPick(t.stage), "aria-current": head ? ("step" as const) : undefined } : {})} title={`${label(t.stage)} · ${t.days} j`} className={cn("relative block rounded-full transition-base", rejected ? "bg-line-strong" : head ? "bg-ink" : "bg-ink-3", onPick && !head && "hover:bg-ink")} style={{ height: h, width: width(t.days) + (head ? h : 0) }}>
            {head && <span className="absolute top-1/2 rounded-full bg-brand" style={{ right: h * 0.3, width: h * 0.4, height: h * 0.4, transform: "translateY(-50%)" }} aria-hidden />}
          </Seg>
        );
      })}
      {future.map((s) => (
        <Seg key={s.key} {...(onPick ? { type: "button" as const, disabled, onClick: () => onPick(s.key) } : {})} title={s.label} className={cn("block rounded-full border border-line-strong transition-base", onPick && "hover:border-ink hover:bg-hover")} style={{ height: h, width: h }} />
      ))}
    </span>
  );
}
