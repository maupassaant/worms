import { api } from "@/server/http";
import { apiUser, requireDeal } from "@/server/auth";
import { ask } from "@/server/modules/qa";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Réponse en flux : une ligne JSON par événement ({type:"text"} puis {type:"done"}). */
export const POST = (req: Request) =>
  api(async () => {
    const user = await apiUser();
    const { dealId, question } = (await req.json()) as { dealId: string; question: string };
    await requireDeal(user, dealId);
    if (!question?.trim()) throw new UserError("Posez une question.");
    if (question.length > 600) throw new UserError("La question est trop longue (600 caractères au plus).");
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        try {
          const r = await ask(dealId, user.id, question.trim(), (delta) => send({ type: "text", delta }));
          send({ type: "done", result: r });
        } catch (e) {
          if (!(e instanceof UserError)) console.error("[worms] Q&A en échec :", e);
          send({ type: "error", error: e instanceof UserError ? e.message : "La question n'a pas pu être traitée. Réessayez dans un instant." });
        }
        controller.close();
      },
    });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
  });
