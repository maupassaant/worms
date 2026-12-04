import { Users } from "lucide-react";
import { requireUser } from "@/server/auth";
import { fundTeam } from "@/server/modules/fund";
import { listTeams } from "@/server/modules/teams";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui";
import { TeamView } from "@/components/app/fund-team";
import { InviteButton, RightsMatrix } from "@/components/app/rights";
import { getRights } from "@/server/modules/rights";
import { getDb, schema } from "@/server/db/client";

export const metadata = { title: "Équipe du fonds" };

export default async function TeamPage() {
  const user = await requireUser();
  const [people, teams, rights, roles] = await Promise.all([fundTeam(user), listTeams(), getRights(), (await getDb()).select({ role: schema.users.role }).from(schema.users)]);
  if (people.length === 0) return <EmptyState icon={<Users size={17} />} title="Aucune personne dans l'équipe" />;
  const counts = roles.reduce<Record<string, number>>((a, u) => ({ ...a, [u.role]: (a[u.role] ?? 0) + 1 }), {});
  return (
    <>
      <PageHeader title="Équipe" actions={user.role === "partner" ? <InviteButton /> : undefined} />
      <TeamView people={people} teams={teams} me={user.id} canEdit={user.role !== "invite"} />
      {user.role !== "invite" && (
        <section id="droits" className="mt-12 scroll-mt-16">
          <SectionTitle>Droits par rôle</SectionTitle>
          <RightsMatrix rights={rights} canEdit={user.role === "partner"} counts={counts} />
        </section>
      )}
    </>
  );
}
