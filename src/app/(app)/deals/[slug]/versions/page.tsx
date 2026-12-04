import { FilePlus2 } from "lucide-react";
import { loadDeal } from "../data";
import { Badge, Card, EmptyState } from "@/components/ui";
import { Sources } from "@/components/app/source";
import { listVersions, type Change, type Diff } from "@/server/modules/analysis";
import { dateFr } from "@/lib/format";

export const metadata = { title: "Versions" };

export default async function VersionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { deal } = await loadDeal((await params).slug);
  const versions = await listVersions(deal.id);
  if (versions.length === 0) return <EmptyState title="Aucune version pour l'instant">Chaque document ajouté crée une version.</EmptyState>;
  return (
    <ol className="relative space-y-5 before:absolute before:top-3 before:bottom-3 before:left-[15px] before:w-px before:bg-line">
      {versions.map((v, i) => {
        const diff = v.diff as Diff | null;
        const change = v.change as Change | null;
        return (
          <li key={v.id} className="relative pl-12">
            <span className={`tnum absolute top-4 left-0 flex size-8 items-center justify-center rounded-full border text-xs font-strong ${i === 0 ? "border-ink bg-ink text-ink-inverse" : "border-line-strong bg-surface text-ink-2"}`}>{v.number}</span>
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base text-ink">{v.label}</h2>
                  {i === 0 && <Badge tone="green" dot>Version courante</Badge>}
                  <Badge>{v.mode === "live" ? "modèle" : v.mode === "demo" ? "précalculé" : "en attente"}</Badge>
                </div>
                <span className="tnum text-xs text-ink-3">{dateFr(v.createdAt, true)}</span>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-2"><FilePlus2 size={14} className="text-ink-3" /> {v.trigger} · {`${v.documentKeys.length} document${v.documentKeys.length > 1 ? "s" : ""}`}</p>

              {change?.headline && <p className="mt-4 rounded-md border border-line bg-raised px-4 py-3.5 text-[15px] leading-[26px] text-ink">L&apos;analyse change {change.headline}</p>}

              {change && change.reasons.length > 0 && (
                <ul className="mt-4 space-y-3">
                  {change.reasons.map((r, k) => (
                    <li key={k} data-src className="grid grid-cols-[170px_1fr] gap-x-4">
                      <span className="pt-0.5 text-sm font-strong text-ink">{r.field}</span>
                      <div><p className="text-sm leading-6 text-ink-2">{r.reason}</p><div className="mt-1"><Sources sources={r.sources} /></div></div>
                    </li>
                  ))}
                </ul>
              )}

              {diff && (
                <div className="mt-5 grid grid-cols-1 gap-x-10 gap-y-5 border-t border-line pt-4 md:grid-cols-2">
                  {(diff.flagsAdded.length > 0 || diff.flagsRemoved.length > 0) && (
                    <div>
                      <div className="label mb-2">Red flags</div>
                      <ul className="space-y-1.5 text-sm">
                        {diff.flagsAdded.map((f) => <li key={f} className="flex gap-2 text-ink"><span className="font-strong text-risk">+</span>{f}</li>)}
                        {diff.flagsRemoved.map((f) => <li key={f} className="flex gap-2 text-ink-3 line-through"><span className="no-underline">−</span>{f}</li>)}
                      </ul>
                    </div>
                  )}
                  {diff.fiche.length > 0 && (
                    <div className="md:col-span-2">
                      <div className="label mb-2">{`Fiche : ${diff.fiche.length} champ${diff.fiche.length > 1 ? "s" : ""} modifié${diff.fiche.length > 1 ? "s" : ""}`}</div>
                      <ul className="divide-y divide-line rounded-md border border-line">
                        {diff.fiche.map((f) => (
                          <li key={f.key} className="grid grid-cols-[150px_1fr_1fr] gap-x-4 px-4 py-2.5 text-sm">
                            <span className="font-strong text-ink">{f.label}</span>
                            <span className="tnum text-ink-3 line-through decoration-line-strong">{f.before || "non communiqué"}</span>
                            <span className="tnum text-ink">{f.after || "non communiqué"}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </li>
        );
      })}
    </ol>
  );
}
