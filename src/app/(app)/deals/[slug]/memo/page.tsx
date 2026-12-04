import { loadDeal } from "../data";
import { Card, EmptyState } from "@/components/ui";
import { MemoEditor } from "@/components/app/memo-editor";
import { ExportGate } from "@/components/app/buttons";
import { PendingAnalysis } from "@/components/app/pending";
import { approval } from "@/server/modules/workspace";
import { MEMO_SECTIONS } from "@/lib/schemas";
import { sectionEvidence } from "@/lib/evidence";
import { EvidenceCheck } from "@/components/app/evidence";

export const metadata = { title: "Mémo IC" };

export default async function MemoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { deal, analysis, trace, docs } = await loadDeal(slug);
  const memo = analysis?.memo;
  if (!memo) return <PendingAnalysis what="Mémo de comité" />;
  const sections = MEMO_SECTIONS.map((m) => ({ key: m.key, label: m.label, blocks: memo.overrides[m.key]?.blocks ?? memo.sections.find((s) => s.key === m.key)?.blocks ?? [], editedBy: memo.overrides[m.key]?.by ?? null })).filter((s) => s.blocks.length);
  const ok = await approval(deal.id, "memo", analysis.version.id);
  const full = trace && trace.memoNumericBlocks === trace.memoTracedBlocks;
  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <p className="tnum text-sm text-ink-2">
          Version {analysis.version.number} · <span className={full ? "font-strong text-green-ink" : "font-strong text-warn"}>{trace?.memoTracedBlocks} chiffres sourcés sur {trace?.memoNumericBlocks}</span>
        </p>
        <ExportGate slug={slug} kind="memo" approved={ok} what="le mémo" exports={[{ label: "DOCX", href: `/api/export/memo/${slug}` }, { label: "PDF", href: `/api/export/memo/${slug}?format=pdf` }]} />
      </Card>
      <EvidenceCheck rows={sections.map((s) => ({ key: s.key, label: s.label, counts: sectionEvidence(s.blocks, new Set(docs.filter((d) => d.category === "deck").map((d) => d.id))) }))} />
      {sections.length < MEMO_SECTIONS.length && <EmptyState title="Mémo partiel">Les autres sections seront rédigées à l&apos;ouverture de la data room.</EmptyState>}
      <MemoEditor slug={slug} sections={sections} />
    </div>
  );
}
