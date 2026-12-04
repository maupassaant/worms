import { NextResponse } from "next/server";
import { ping } from "@/server/db/client";
import { aiMode } from "@/server/env";

export const dynamic = "force-dynamic";
export async function GET() {
  await ping();
  return NextResponse.json({ ok: true, mode: aiMode() });
}
