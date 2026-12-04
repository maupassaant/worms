import { requireUser } from "@/server/auth";
import { constellation, memoryPeople } from "@/server/modules/memory";
import { EmptyState, PageHeader } from "@/components/ui";
import { Constellation } from "@/components/app/constellation";
import { MemoryNav } from "@/components/app/memory-nav";

export const metadata = { title: "Constellation" };

export default async function ConstellationPage({ searchParams }: { searchParams: Promise<{ focus?: string }> }) {
  const user = await requireUser();
  const [data, people] = await Promise.all([constellation(user), memoryPeople(user)]);
  const { focus } = await searchParams;
  return (
    <>
      <PageHeader
        title="Mémoire"
        description={`${data.companies.length} sociétés, ${data.sectors.length} secteurs, ${people.length} personnes`}
        actions={<MemoryNav active="constellation" counts={{ societes: data.companies.length, personnes: people.length }} />}
      />
      {data.companies.length === 0 ? <EmptyState title="La constellation est vide">Elle se dessine avec les sociétés et les personnes de la mémoire.</EmptyState> : <Constellation data={data} focus={focus} />}
    </>
  );
}
