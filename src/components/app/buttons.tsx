"use client";
import { useState, useTransition } from "react";
import { Download, FileUp, Files, Microscope, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui";
import { useApp } from "./providers";
import { approveExport, runDeepDive, type Result } from "@/app/actions";

export function DropButton({ dealId, dealName, dealSlug, label }: { dealId?: string; dealName?: string; dealSlug?: string; label?: string }) {
  const { openUpload } = useApp();
  return (
    <Button variant={dealId ? "secondary" : "primary"} onClick={() => openUpload({ dealId: dealId ?? null, dealName, dealSlug })}>
      {dealId ? <FileUp size={15} /> : <Plus size={15} />} {label ?? (dealId ? "Ajouter des documents" : "Ajouter une startup")}
    </Button>
  );
}

/** Import en masse : un deck par startup. */
export function ImportButton() {
  const { openImport } = useApp();
  return <Button variant="secondary" onClick={openImport}><Files size={15} /> Importer</Button>;
}

/** Exécute une action serveur et affiche le résultat en notification. */
export function useAction() {
  const { toast } = useApp();
  const [pending, start] = useTransition();
  const run = <T,>(fn: () => Promise<Result<T>>, success?: string, after?: (data: T | undefined) => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast(r.error, "error");
      else {
        if (success) toast(success);
        after?.(r.data);
      }
    });
  return { pending, run };
}

/**
 * Humain dans la boucle : l'export n'est proposé qu'après validation explicite.
 * Le serveur applique la même règle (403 sans validation).
 */
export function ExportGate({ slug, kind, approved, exports }: { slug: string; kind: "memo" | "lp_synthesis" | "data_request"; approved: { userName: string; at: string } | null; exports: { label: string; href: string }[]; what?: string }) {
  const { pending, run } = useAction();
  if (!approved)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" loading={pending} onClick={() => run(() => approveExport(slug, kind), "Validé.")}><ShieldCheck size={14} /> Valider pour export</Button>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-green-ink"><ShieldCheck size={13} /> Validé par {approved.userName}</span>
      {exports.map((e) => (
        <a key={e.href} href={e.href} className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-line-strong bg-raised px-2.5 text-xs font-strong text-ink shadow-1 transition-base hover:bg-hover"><Download size={13} /> {e.label}</a>
      ))}
    </div>
  );
}

export function DeepDiveButton({ slug, target }: { slug: string; target: string }) {
  const { pending, run } = useAction();
  const [done, setDone] = useState(false);
  return (
    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => runDeepDive(slug, target), "Point creusé, ajouté à l'onglet Équipe.", () => setDone(true))}>
      <Microscope size={14} /> {done ? "Creusé" : "Creuser ce point"}
    </Button>
  );
}
