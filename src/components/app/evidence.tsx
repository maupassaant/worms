import { cn } from "@/lib/cn";
import { EVIDENCE_LABEL, type Evidence } from "@/lib/evidence";

const ORDER: Evidence[] = ["verifie", "declare", "estimation", "manquant"];
const TONE: Record<Evidence, string> = { verifie: "bg-green", declare: "bg-ink-3", estimation: "bg-line-strong", manquant: "bg-warn" };

/** Bilan de preuve du mémo : pour chaque section, ce qui est vérifié, seulement déclaré, estimé, manquant. */
export function EvidenceCheck({ rows }: { rows: { key: string; label: string; counts: Record<Evidence, number> }[] }) {
  const total = (c: Record<Evidence, number>) => ORDER.reduce((s, k) => s + c[k], 0);
  return (
    <section aria-label="Bilan de preuve" className="rounded-lg border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-5 py-3">
        <h2 className="text-sm font-strong text-ink">Bilan de preuve</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
          {ORDER.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", TONE[k])} />{EVIDENCE_LABEL[k]}</li>)}
        </ul>
      </header>
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const n = total(r.counts) || 1;
          return (
            <li key={r.key} className="grid grid-cols-[minmax(120px,200px)_1fr_auto] items-center gap-x-4 px-5 py-2.5">
              <a href={`#${r.key}`} className="truncate text-sm text-ink hover:underline">{r.label}</a>
              <div className="flex h-1.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={ORDER.map((k) => `${EVIDENCE_LABEL[k]} : ${r.counts[k]}`).join(" · ")}>
                {ORDER.map((k) => r.counts[k] > 0 && <span key={k} className={TONE[k]} style={{ width: `${(r.counts[k] / n) * 100}%` }} title={`${EVIDENCE_LABEL[k]} : ${r.counts[k]}`} />)}
              </div>
              <span className={cn("tnum text-xs whitespace-nowrap", r.counts.manquant ? "font-strong text-warn" : "text-ink-3")}>
                {r.counts.manquant ? `${r.counts.manquant} manquant${r.counts.manquant > 1 ? "s" : ""}` : `${r.counts.verifie} sur ${total(r.counts)} vérifié${r.counts.verifie > 1 ? "s" : ""}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
