import { requireUser } from "@/server/auth";
import { memoryCompanies, memoryPeople } from "@/server/modules/memory";
import { EmptyState, PageHeader } from "@/components/ui";
import { PeopleTable } from "@/components/app/memory";
import { MemoryNav } from "@/components/app/memory-nav";

export const metadata = { title: "Personnes" };

export default async function PeoplePage() {
  const user = await requireUser();
  const [companies, rows] = await Promise.all([memoryCompanies(user), memoryPeople(user)]);
  return (
    <>
      <PageHeader title="Mémoire" actions={<MemoryNav active="personnes" counts={{ societes: companies.length, personnes: rows.length }} />} />
      {rows.length === 0 ? <EmptyState title="Aucune personne en mémoire">Les fondateurs et les contacts s&apos;ajoutent depuis la fiche d&apos;une société.</EmptyState> : <PeopleTable rows={rows} />}
    </>
  );
}
