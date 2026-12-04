import { loadDeal } from "../data";
import { QaPanel } from "@/components/app/qa-panel";
import { Questions } from "@/components/app/questions";
import Link from "next/link";
import { ChevronLeft, MessageSquareText } from "lucide-react";
import { EmptyState, buttonClass } from "@/components/ui";
import { history, suggestions } from "@/server/modules/qa";
import { listQuestions } from "@/server/modules/questions";

export const metadata = { title: "Questions" };

/** Les questions du dossier, et de quoi interroger les pièces reçues. */
export default async function QuestionsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ vue?: string }> }) {
  const { slug } = await params;
  const { deal, docs } = await loadDeal(slug);
  const ask = (await searchParams).vue === "pieces";
  const items = await listQuestions(deal.id);
  return (
    <div className="space-y-5">
      {ask && <Link href={`/deals/${slug}/qa`} className="inline-flex items-center gap-1 text-sm text-ink-3 transition-base hover:text-ink"><ChevronLeft size={14} />Questions</Link>}
      {ask ? (
        docs.length === 0 ? <EmptyState title="Aucun document à interroger">Déposez un deck ou des pièces de data room.</EmptyState> : <QaPanel dealId={deal.id} suggestions={suggestions(deal.demoSlug)} history={await history(deal.id)} />
      ) : (
        <Questions
          slug={slug}
          aside={docs.length > 0 && <Link href={`/deals/${slug}/qa?vue=pieces`} className={buttonClass({ variant: "ghost", size: "sm" })}><MessageSquareText size={14} />Interroger les pièces</Link>}
          docs={Object.fromEntries(docs.map((d) => [d.id, d.title]))}
          items={items.map((q) => ({ id: q.id, text: q.text, origin: q.origin, reason: q.reason, importance: q.importance, kind: q.kind, status: q.status, sentAt: q.sentAt?.toISOString() ?? null, createdAt: q.createdAt.toISOString(), candidates: q.candidates, answer: q.answer, answerSource: q.answerSource ?? null, archivedAt: q.archivedAt?.toISOString() ?? null }))}
        />
      )}
    </div>
  );
}
