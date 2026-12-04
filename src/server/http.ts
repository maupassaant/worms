import { NextResponse } from "next/server";
import { UserError } from "./util";

/** Enveloppe des routes API : une erreur lisible plutôt qu'une trace. */
export async function api(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[worms] route en échec :", e);
    return NextResponse.json({ error: "Une erreur inattendue s'est produite. Elle est consignée ; réessayez dans un instant." }, { status: 500 });
  }
}

export const download = (buf: Buffer, filename: string, type: string) =>
  new Response(new Uint8Array(buf), { headers: { "content-type": type, "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`, "cache-control": "no-store" } });
