"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { Check, CircleAlert, FileUp, FolderUp, Link2, Loader, Minus, X } from "lucide-react";
import { Badge, Button, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { FOLDERS } from "@/lib/folders";

const READABLE = /\.(pdf|xlsx|xlsm|docx|pptx|zip)$/i;
/** Google Drive : à venir. Un bouton désactivé dit ce qui viendra, sans rien simuler. */
function DriveIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M8.5 3h7l6 10.5-3.5 6H6l-3.5-6L8.5 3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M8.5 3 15 14.5M15.5 3 9 14.5M2.5 13.5h19" stroke="currentColor" strokeWidth="1.6" /></svg>;
}

export type Sample = { ref: string; name: string; company: string; slug: string; isDeck: boolean };
type Step = { key: string; label: string; status: "todo" | "doing" | "done" | "skipped"; detail?: string };
export type Job = { status: "running" | "done" | "failed"; steps: Step[]; error?: string | null; result?: { slug?: string; version?: number; created?: boolean; mode?: string } | null };

/** Suit une tâche de fond jusqu'à son terme, en rendant chaque état intermédiaire. */
export async function followJob(jobId: string, onUpdate: (job: Job) => void): Promise<Job> {
  for (;;) {
    const r = await fetch(`/api/jobs/${jobId}`);
    const j = (await r.json()) as Job & { error?: string };
    if (!r.ok) throw new Error(j.error ?? "Suivi de la tâche impossible.");
    onUpdate(j);
    if (j.status !== "running") return j;
    await new Promise((x) => setTimeout(x, 350));
  }
}

export function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-1">
      {steps.map((s) => (
        <li key={s.key} className={cn("flex items-start gap-3 rounded-sm px-2 py-1.5 text-sm transition-base", s.status === "doing" && "bg-sunken")}>
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            {s.status === "done" ? <Check size={15} className="text-green" /> : s.status === "doing" ? <Loader size={14} className="animate-spin text-ink" /> : s.status === "skipped" ? <Minus size={14} className="text-ink-3" /> : <span className="size-1.5 rounded-full bg-line-strong" />}
          </span>
          <span className={cn("min-w-0 flex-1", s.status === "todo" || s.status === "skipped" ? "text-ink-3" : "text-ink")}>
            {s.label}
            {s.detail && <span className="mt-0.5 block text-xs text-ink-3">{s.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function UploadDialog({ target, onClose, samples }: { target: { dealId: string | null; dealName?: string; dealSlug?: string } | null; onClose: () => void; samples: Sample[]; live?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const dir = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [folder, setFolder] = useState("");
  const [over, setOver] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = Boolean(target);

  useEffect(() => {
    if (open) {
      setFiles([]);
      setFolder("");
      setJob(null);
      setError(null);
      setBusy(false);
      setSlug(null);
    }
  }, [open]);

  const send = useCallback(
    async (body: FormData) => {
      setBusy(true);
      setError(null);
      if (target?.dealId) body.set("dealId", target.dealId);
      if (target?.dealId && folder) body.set("folder", folder);
      try {
        const res = await fetch("/api/upload", { method: "POST", body });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        setSlug(json.slug);
        await followJob(json.jobId, setJob);
        router.refresh();
      } catch (e) {
        setError((e as Error).message || "Le dépôt a échoué. Vérifiez votre connexion et réessayez.");
      } finally {
        setBusy(false);
      }
    },
    [router, target, folder],
  );

  const submitFiles = () => {
    const body = new FormData();
    files.forEach((f) => body.append("files", f));
    void send(body);
  };
  const submitSample = (s: Sample) => {
    const body = new FormData();
    body.append("sample", s.ref);
    void send(body);
  };
  const shown = samples.filter((s) => (target?.dealId ? s.slug === target.dealSlug && !s.isDeck : s.isDeck));
  const finished = job && job.status !== "running";

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed top-[12vh] left-1/2 z-50 w-[min(560px,92vw)] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface p-6 shadow-3" aria-describedby={undefined}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg text-ink">{target?.dealId ? target.dealName ?? "Ajouter des documents" : "Déposer un deck"}</Dialog.Title>
            </div>
            <Dialog.Close disabled={busy} className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink disabled:opacity-40" aria-label="Fermer"><X size={18} /></Dialog.Close>
          </div>

          {!job && !busy && (
            <>
              <button
                type="button"
                onClick={() => input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); setFiles([...e.dataTransfer.files].filter((f) => READABLE.test(f.name))); }}
                className={cn("flex w-full flex-col items-center rounded-lg border border-dashed px-6 py-9 text-center transition-base", over ? "border-green bg-green-tint" : "border-line-strong bg-raised hover:border-ink-3")}
              >
                <FileUp size={22} className="mb-3 text-ink-3" />
                <span className="max-w-full truncate text-sm font-strong text-ink">{files.length > 3 ? `${files.length} fichiers` : files.length ? files.map((f) => f.name).join(", ") : "Glissez vos fichiers ici"}</span>
                <span className="mt-1 text-xs text-ink-3">PDF, XLSX, DOCX, PPTX{target?.dealId ? ", ZIP" : ""} · 32 Mo par fichier</span>
              </button>
              <input ref={input} type="file" multiple accept={target?.dealId ? ".pdf,.xlsx,.docx,.pptx,.zip" : ".pdf,.xlsx,.docx,.pptx"} className="hidden" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
              {target?.dealId && (
                <>
                  {/* Un dossier entier de data room : le navigateur envoie ses fichiers, on garde ceux que Worms lit. */}
                  <input ref={dir} type="file" multiple className="hidden" {...({ webkitdirectory: "", directory: "" } as Record<string, string>)} onChange={(e) => setFiles([...(e.target.files ?? [])].filter((f) => READABLE.test(f.name) && !f.name.startsWith(".")))} />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => dir.current?.click()}><FolderUp size={14} /> Dossier entier</Button>
                    <span className="inline-flex items-center gap-2" title="Importer depuis Google Drive"><Button size="sm" variant="secondary" disabled><DriveIcon /> Google Drive</Button></span>
                    <span className="inline-flex items-center gap-2" title="Importer depuis un lien de data room"><Button size="sm" variant="secondary" disabled><Link2 size={14} /> Lien</Button><Badge>À venir</Badge></span>
                  </div>
                  <div className="mt-5 flex items-center gap-3">
                    <label htmlFor="up-folder" className="shrink-0 text-sm font-strong text-ink-2">Ranger dans</label>
                    <Select id="up-folder" value={folder} onChange={(e) => setFolder(e.target.value)} className="max-w-[260px]">
                      <option value="">Rangement automatique</option>
                      {FOLDERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                    </Select>
                  </div>
                </>
              )}
              {shown.length > 0 && (
                <div className="mt-5">
                  <div className="label mb-2">Exemples</div>
                  <ul className="space-y-1.5">
                    {shown.map((s) => (
                      <li key={s.ref}>
                        <button type="button" onClick={() => submitSample(s)} className="flex w-full items-center justify-between gap-3 rounded-md border border-line bg-raised px-3 py-2 text-left text-sm transition-base hover:border-ink-3">
                          <span className="min-w-0"><span className="block truncate text-ink">{s.name}</span><span className="text-xs text-ink-3">{s.company}</span></span>
                          <span className="shrink-0 text-xs font-strong text-ink-2">Déposer</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {error && <p className="mt-4 flex items-start gap-2 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>Annuler</Button>
                <Button variant="primary" disabled={files.length === 0} onClick={submitFiles}>Lancer l&apos;analyse</Button>
              </div>
            </>
          )}

          {(busy || job) && (
            <div>
              {job ? <Stepper steps={job.steps} /> : <p className="flex items-center gap-2 py-6 text-sm text-ink-2"><Loader size={15} className="animate-spin" /> Envoi des fichiers…</p>}
              {(error || job?.error) && <p className="mt-4 flex items-start gap-2 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error ?? job?.error}</p>}
              {finished && job.status === "done" && (
                <p className="mt-4 rounded-md border border-line bg-sunken px-3 py-2 text-sm text-ink-2">
                  {job.result?.mode === "pending" ? "Indexé. Analyse en attente d'un modèle." : job.result?.created ? `Version ${job.result.version} créée.` : "Indexé. Analyse inchangée."}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-2">
                {finished && <Button variant="ghost" onClick={onClose}>Fermer</Button>}
                {finished && job.status === "done" && slug && <Button variant="primary" onClick={() => { onClose(); router.push(job.result?.created && (job.result.version ?? 1) > 1 ? `/deals/${slug}/versions` : `/deals/${slug}`); }}>Voir le résultat</Button>}
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
