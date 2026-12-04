import { api } from "@/server/http";
import { apiUser, requireDeal } from "@/server/auth";
import { storage } from "@/server/storage";
import { LOGO_TYPES } from "@/server/modules/logo";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";

/** Le logo conservé d'un dossier. Un SVG est servi sans pouvoir exécuter de script. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { id } = await params;
    await requireDeal(user, id);
    const ext = new URL(req.url).searchParams.get("f") ?? "";
    if (!LOGO_TYPES[ext]) throw new UserError("Format inconnu.", 404);
    const buf = await storage.get(`logos/${id}.${ext}`).catch(() => null);
    if (!buf) throw new UserError("Logo introuvable.", 404);
    return new Response(new Uint8Array(buf), { headers: { "content-type": LOGO_TYPES[ext], "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox", "x-content-type-options": "nosniff", "cache-control": "private, max-age=86400" } });
  });
