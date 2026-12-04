import { eq } from "drizzle-orm";
import { api } from "@/server/http";
import { apiUser, requireDeal } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { storage } from "@/server/storage";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";
const TYPES: Record<string, string> = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", txt: "text/plain; charset=utf-8" };

export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const db = await getDb();
    const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, (await params).id));
    if (!doc) throw new UserError("Document introuvable.", 404);
    await requireDeal(user, doc.dealId);
    const buf = await storage.get(doc.storagePath);
    return new Response(new Uint8Array(buf), { headers: { "content-type": TYPES[doc.format] ?? "application/octet-stream", "content-disposition": `${doc.format === "pdf" ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.filename)}`, "cache-control": "private, max-age=300" } });
  });
