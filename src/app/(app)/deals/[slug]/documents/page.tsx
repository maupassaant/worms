import { loadDeal } from "../data";
import { EmptyState } from "@/components/ui";
import { DropButton } from "@/components/app/buttons";
import { MeetingNoteButton } from "@/components/app/meeting-note";
import { DocumentsTable } from "@/components/app/documents";
import { folderOf } from "@/lib/folders";

export const metadata = { title: "Documents" };

export default async function DocumentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { deal, docs } = await loadDeal(slug);
  if (docs.length === 0) return <EmptyState title="La data room est vide" action={<DropButton dealId={deal.id} dealName={deal.name} dealSlug={deal.demoSlug ?? deal.slug} />}>PDF, XLSX, DOCX, PPTX.</EmptyState>;
  const sorted = [...docs].sort((a, b) => a.filename.localeCompare(b.filename));
  return (
    <div className="space-y-5">
      <div className="flex justify-end gap-2"><MeetingNoteButton slug={slug} /><DropButton dealId={deal.id} dealName={deal.name} dealSlug={deal.demoSlug ?? deal.slug} label="Ajouter des pièces" /></div>
      <DocumentsTable slug={slug} docs={sorted.map((d) => ({ id: d.id, title: d.title, filename: d.filename, format: d.format, category: d.category, period: d.period, pages: d.pages, status: d.status, quarantine: d.quarantine, provenance: d.provenance, folder: folderOf(d), createdAt: d.createdAt.toISOString() }))} />
    </div>
  );
}
