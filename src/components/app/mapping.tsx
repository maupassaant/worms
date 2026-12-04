"use client";
import { useState } from "react";
import type { CompanyView } from "@/server/modules/portfolio";
import { Badge, Button, Card, Select } from "@/components/ui";
import { useAction } from "./buttons";
import { validateReportMapping } from "@/app/actions";
import { CONFIDENCE_LABEL } from "@/lib/format";
import { useApp } from "./providers";

type Pending = CompanyView["pending"][number];

/** Validation humaine du mapping proposé. Une fois validé, le libellé est reconnu aux trimestres suivants. */
export function MappingValidator({ slug, report, kpis, period }: { slug: string; report: Pending; kpis: { key: string; label: string }[]; period: string }) {
  const { pending, run } = useAction();
  const { openSource } = useApp();
  const [choice, setChoice] = useState<Record<string, { kpi: string; multiplier: number }>>(Object.fromEntries(report.proposals.map((p) => [p.labelKey, { kpi: p.kpi, multiplier: p.multiplier }])));
  const rows = report.proposals.map((p) => ({ p, row: report.rows.find((r) => r.label === p.sourceLabel) }));
  return (
    <Card className="overflow-hidden border-warn-line">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-warn-tint px-5 py-3">
        <div>
          <p className="text-sm font-strong text-ink">Mapping à valider · {report.filename}</p>
          <p className="tnum text-xs text-ink-2">{period} · {rows.length} libellé{rows.length > 1 ? "s" : ""}</p>
        </div>
        <Button variant="primary" size="sm" loading={pending} onClick={() => run(() => validateReportMapping(slug, report.reportId, Object.entries(choice).map(([labelKey, c]) => ({ labelKey, ...c }))), "Mapping mémorisé, reporting intégré.")}>Valider et intégrer</Button>
      </div>
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left">{["Libellé", "Valeur", "Indicateur", "Conversion", "Confiance"].map((h) => <th key={h} className="label px-5 py-2.5 font-normal">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ p, row }) => (
            <tr key={p.labelKey} className="border-b border-line last:border-0">
              <td className="px-5 py-2.5">
                <button type="button" className="text-left font-strong text-ink hover:underline" onClick={() => row && openSource({ documentId: report.documentId, docName: report.filename, page: row.page, quote: row.quote, kind: "text", verified: true })}>{p.sourceLabel}</button>
              </td>
              <td className="tnum px-5 py-2.5 text-ink-2">{row?.raw ?? "—"}</td>
              <td className="px-5 py-2.5">
                <Select value={choice[p.labelKey]?.kpi} onChange={(e) => setChoice((c) => ({ ...c, [p.labelKey]: { ...c[p.labelKey], kpi: e.target.value } }))} className="h-7.5 text-xs" aria-label={`Indicateur pour ${p.sourceLabel}`}>
                  <option value="ignore">Ignorer cette ligne</option>
                  {kpis.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                </Select>
              </td>
              <td className="tnum px-5 py-2.5 text-ink-3">{choice[p.labelKey]?.multiplier === 1 ? "aucune" : `× ${choice[p.labelKey]?.multiplier.toLocaleString("fr-FR")}`}</td>
              <td className="px-5 py-2.5"><span title={p.reason}><Badge tone={p.confidence === "elevee" ? "green" : p.confidence === "moyenne" ? "neutral" : "warn"}>{CONFIDENCE_LABEL[p.confidence as keyof typeof CONFIDENCE_LABEL]}</Badge></span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
