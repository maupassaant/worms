import { requireUser } from "@/server/auth";
import { memoryCompanies, memoryPeople } from "@/server/modules/memory";
import { EmptyState, PageHeader } from "@/components/ui";
import { CompanyTable } from "@/components/app/memory";
import { MemoryNav } from "@/components/app/memory-nav";

export const metadata = { title: "Mémoire" };

/** Les sociétés connues du fonds : dossier en cours, refusé ou en portefeuille. */
export default async function MemoryPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requireUser();
  const initial = new URLSearchParams(await searchParams).toString();
  const [rows, people] = await Promise.all([memoryCompanies(user), memoryPeople(user)]);
  return (
    <>
      <PageHeader title="Mémoire" actions={<MemoryNav active="societes" counts={{ societes: rows.length, personnes: people.length }} />} />
      {rows.length === 0 ? <EmptyState title="Aucune société en mémoire">Chaque dossier reçu y entre, et y reste après la décision.</EmptyState> : <CompanyTable rows={rows} initial={initial} />}
    </>
  );
}
