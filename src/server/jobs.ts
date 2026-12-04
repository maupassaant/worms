/**
 * Tâches asynchrones (ingestion, analyse). Une table `jobs` et une exécution dans le
 * processus du serveur : suffisant pour une équipe, sans file externe à opérer.
 * L'interface suit l'avancement étape par étape.
 */
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db/client";
import { newId, UserError } from "./util";

export type Step = { key: string; label: string; status: "todo" | "doing" | "done" | "skipped"; detail?: string };

const g = globalThis as unknown as { __wormsJobs?: Set<Promise<unknown>> };
const running = (g.__wormsJobs ??= new Set());

export async function createJob(type: string, dealId: string | null, payload: Record<string, unknown>, steps: Omit<Step, "status">[]): Promise<string> {
  const db = await getDb();
  const id = newId("job");
  await db.insert(schema.jobs).values({ id, type, dealId, payload, status: "running", steps: steps.map((s) => ({ ...s, status: "todo" as const })) });
  return id;
}

export async function getJob(id: string) {
  const db = await getDb();
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, id));
  return job ?? null;
}

export async function setStep(jobId: string | undefined, key: string, status: Step["status"], detail?: string) {
  if (!jobId) return;
  const db = await getDb();
  const job = await getJob(jobId);
  if (!job) return;
  const steps = job.steps.map((s) => (s.key === key ? { ...s, status, detail: detail ?? s.detail } : s));
  await db.update(schema.jobs).set({ steps, updatedAt: new Date() }).where(eq(schema.jobs.id, jobId));
}

export function launch(jobId: string, fn: () => Promise<Record<string, unknown> | void>) {
  const p = (async () => {
    const db = await getDb();
    try {
      const result = (await fn()) ?? {};
      const job = await getJob(jobId);
      const steps = (job?.steps ?? []).map((s) => (s.status === "todo" || s.status === "doing" ? { ...s, status: "done" as const } : s));
      await db.update(schema.jobs).set({ status: "done", result, steps, updatedAt: new Date() }).where(eq(schema.jobs.id, jobId));
    } catch (e) {
      const message = e instanceof UserError ? e.message : "Le traitement a échoué. Le détail est dans le journal du serveur.";
      if (!(e instanceof UserError)) console.error("[worms] tâche en échec :", e);
      await db.update(schema.jobs).set({ status: "failed", error: message, updatedAt: new Date() }).where(eq(schema.jobs.id, jobId));
    }
  })();
  running.add(p);
  void p.finally(() => running.delete(p));
  return p;
}

/** Attend la fin des tâches en cours (tests et scripts). */
export async function drainJobs() {
  while (running.size) await Promise.allSettled([...running]);
}
