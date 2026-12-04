import { cache } from "react";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { isMember, requireUser } from "@/server/auth";
import { getAnalysis, traceability } from "@/server/modules/analysis";

/** Chargement commun aux onglets d'un deal : session, cloisonnement, analyse courante. */
export const loadDeal = cache(async (slug: string) => {
  const user = await requireUser();
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, slug));
  if (!deal || !(await isMember(user.id, deal.id))) notFound();
  const [analysis, docs] = await Promise.all([getAnalysis(deal.id), db.select().from(schema.documents).where(eq(schema.documents.dealId, deal.id))]);
  return { user, deal, analysis, docs, trace: analysis ? traceability(analysis) : null };
});
