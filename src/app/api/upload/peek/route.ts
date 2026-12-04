import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser, requireTeam } from "@/server/auth";
import { peekFiles } from "@/server/modules/intake";
import { MAX_UPLOAD_BYTES } from "@/server/ingest";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";

/** Lecture des pièces avant création du dossier : rien n'est enregistré. */
export const POST = (req: Request) =>
  api(async () => {
    requireTeam(await apiUser());
    const form = await req.formData();
    const files: { name: string; buffer: Buffer }[] = [];
    for (const f of form.getAll("files")) {
      if (!(f instanceof File) || f.size === 0) continue;
      if (f.size > MAX_UPLOAD_BYTES) throw new UserError(`${f.name} dépasse 32 Mo.`);
      files.push({ name: f.name, buffer: Buffer.from(await f.arrayBuffer()) });
    }
    return NextResponse.json(await peekFiles(files));
  });
