import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser, requireDeal } from "@/server/auth";
import { getJob } from "@/server/jobs";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";
export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const job = await getJob((await params).id);
    if (!job) throw new UserError("Tâche introuvable.", 404);
    if (job.dealId) await requireDeal(user, job.dealId);
    return NextResponse.json({ id: job.id, status: job.status, steps: job.steps, error: job.error, result: job.result });
  });
