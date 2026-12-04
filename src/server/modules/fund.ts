/** Le fonds vu d'ensemble : l'équipe et ce sur quoi chacun travaille. */
import { inArray, ne } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { listDeals } from "./deals";
import { listTeams } from "./teams";



export type TeamDeal = { slug: string; name: string; logoUrl: string; stage: string; theme: string; roundName: string; href: string };
export type Person = { id: string; name: string; title: string; email: string; avatarUrl: string; teams: string[]; active: TeamDeal[]; portfolio: TeamDeal[] };

/** L'équipe du fonds : chaque personne, ses équipes, ses dossiers en cours et ses participations (parmi ceux ouverts à qui regarde). */
export async function fundTeam(user: SessionUser): Promise<Person[]> {
  const db = await getDb();
  const [deals, people, teams] = await Promise.all([listDeals(user), db.select().from(schema.users).where(ne(schema.users.role, "invite")), listTeams()]);
  const staff = deals.length ? await db.select().from(schema.dealStaff).where(inArray(schema.dealStaff.dealId, deals.map((d) => d.id))) : [];
  return people.map((p) => {
    const mine = deals.filter((d) => d.stage !== "passed" && (d.ownerId === p.id || staff.some((s) => s.userId === p.id && s.dealId === d.id)));
    const row = (d: (typeof deals)[number]): TeamDeal => ({ slug: d.slug, name: d.name, logoUrl: d.logoUrl, stage: d.stage, theme: d.theme, roundName: d.roundName, href: d.stage === "portfolio" ? `/portfolio/${d.slug}` : `/deals/${d.slug}` });
    return {
      id: p.id, name: p.name, title: p.title, email: p.email, avatarUrl: p.avatarUrl ?? "",
      teams: teams.filter((t) => t.members.includes(p.id)).map((t) => t.id),
      active: mine.filter((d) => d.stage !== "portfolio").map(row),
      portfolio: mine.filter((d) => d.stage === "portfolio").map(row),
    };
  });
}

