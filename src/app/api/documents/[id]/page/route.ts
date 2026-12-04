import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { api } from "@/server/http";
import { apiUser, requireDeal } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { pageTexts } from "@/server/ingest";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";
/** Texte d'une page tel qu'indexé : c'est contre lui que les citations sont contrôlées. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const db = await getDb();
    const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, (await params).id));
    if (!doc) throw new UserError("Document introuvable.", 404);
    const deal = await requireDeal(user, doc.dealId);
    const n = Number(new URL(req.url).searchParams.get("n") ?? 1);
    const pages = await pageTexts(doc.id);
    const p = pages.get(n);
    return NextResponse.json({ id: doc.id, filename: doc.filename, title: doc.title, format: doc.format, category: doc.category, pages: doc.pages, page: n, label: p?.label ?? `Page ${n}`, text: p?.text ?? "", deal: { name: deal.name, logoUrl: deal.logoUrl, href: deal.stage === "portfolio" ? `/portfolio/${deal.slug}` : `/deals/${deal.slug}` } });
  });
