import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser, requireTeam } from "@/server/auth";
import { createStartup, type UploadFile } from "@/server/modules/deals";
import { MAX_UPLOAD_BYTES } from "@/server/ingest";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Ajout d'une startup : la fiche validée et ses pièces (multipart). `analyze=1` (import en masse) lance l'analyse après la lecture. */
export const POST = (req: Request) =>
  api(async () => {
    const user = requireTeam(await apiUser());
    const form = await req.formData();
    const s = (k: string) => String(form.get(k) ?? "").trim();
    const files: UploadFile[] = [];
    for (const f of form.getAll("files")) {
      if (!(f instanceof File) || f.size === 0) continue;
      if (f.size > MAX_UPLOAD_BYTES) throw new UserError(`${f.name} dépasse 32 Mo.`);
      files.push({ name: f.name, buffer: Buffer.from(await f.arrayBuffer()) });
    }
    const amount = Number(s("amount").replace(",", "."));
    const r = await createStartup(user, { vehicleKey: s("vehicle"), name: s("name"), website: s("website"), origin: s("origin"), tagline: s("tagline"), theme: s("theme"), city: s("city"), roundName: s("round"), roundAmountMeur: Number.isFinite(amount) && amount > 0 ? amount : null }, files, { analyze: s("analyze") === "1" });
    return NextResponse.json(r);
  });
