import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { and, eq } from "drizzle-orm";
import { requireDeal, requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { Badge, Card } from "@/components/ui";

export const metadata = { title: "Source externe" };
const KIND: Record<string, string> = { registre: "Registre", presse: "Presse", rapport: "Rapport", base_ouverte: "Base ouverte", site_tiers: "Site tiers" };

/** Les sources externes du jeu d'exemple sont fictives : elles sont affichées ici, clairement signalées. */
export default async function ExternalSourcePage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const user = await requireUser();
  const { slug, id } = await params;
  const db = await getDb();
  // Cloisonnement : la source n'est lisible que par un membre du dossier.
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, slug));
  if (!deal) notFound();
  await requireDeal(user, deal.id).catch(() => notFound());
  const [s] = await db.select().from(schema.externalSources).where(and(eq(schema.externalSources.dealSlug, slug), eq(schema.externalSources.sourceId, id)));
  if (!s) notFound();
  return (
    <div className="max-w-[720px]">
      <Link href={`/deals/${slug}/verification`} className="mb-6 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink"><ChevronLeft size={15} /> Recoupement</Link>
      <Card className="p-8">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="warn">Source fictive de démonstration</Badge>
          <Badge>{KIND[s.kind] ?? s.kind}</Badge>
        </div>
        <h1 className="page-title text-xl text-ink">{s.title}</h1>
        <p className="tnum mt-2 text-sm text-ink-3">{s.publisher} · {s.date}</p>
        <div className="prose-worms mt-6">{s.body.map((p, i) => <p key={i}>{p}</p>)}</div>
      </Card>
    </div>
  );
}
