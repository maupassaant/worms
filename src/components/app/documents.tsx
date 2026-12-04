"use client";
import { useMemo, useState } from "react";
import { ArrowUpRight, FileSpreadsheet, FileText, Folder, Presentation, ShieldAlert } from "lucide-react";
import { Badge, Button, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CATEGORY_LABEL, dateFr } from "@/lib/format";
import { FOLDERS, PROVENANCE_LABEL } from "@/lib/folders";
import { useAction } from "./buttons";
import { ShareButton } from "./share";
import { moveDocumentsAction, quarantineDocumentsAction } from "@/app/actions";

export type DocView = { id: string; title: string; filename: string; format: string; category: string; period: string | null; pages: number; status: string; quarantine: string; provenance: string; folder: string; createdAt: string };

/** La data room : dossiers à gauche, provenance en filtre, sélection multiple pour ranger ou isoler. */
export function DocumentsTable({ slug, docs }: { slug: string; docs: DocView[] }) {
  const { pending, run } = useAction();
  const [folder, setFolder] = useState<string>("tous");
  const [prov, setProv] = useState<string>("tous");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [move, setMove] = useState("");
  const quarantined = docs.filter((d) => d.quarantine);
  const shown = useMemo(() => docs.filter((d) => (folder === "tous" ? true : folder === "quarantaine" ? Boolean(d.quarantine) : d.folder === folder && !d.quarantine) && (prov === "tous" || d.provenance === prov)), [docs, folder, prov]);
  const provs = [...new Set(docs.map((d) => d.provenance))];
  const all = shown.length > 0 && shown.every((d) => sel.has(d.id));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ids = [...sel];
  const done = () => setSel(new Set());
  const folders = FOLDERS.map((f) => ({ ...f, n: docs.filter((d) => d.folder === f.key && !d.quarantine).length })).filter((f) => f.n > 0);

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[200px_1fr]">
      <nav aria-label="Dossiers" className="flex gap-1 overflow-x-auto lg:flex-col">
        {[{ key: "tous", label: "Toutes les pièces", n: docs.length }, ...folders, ...(quarantined.length ? [{ key: "quarantaine", label: "Quarantaine", n: quarantined.length }] : [])].map((f) => (
          <button key={f.key} type="button" onClick={() => { setFolder(f.key); done(); }} aria-current={folder === f.key ? "true" : undefined} className={cn("flex h-8 shrink-0 items-center gap-2 rounded-sm px-2.5 text-left text-sm transition-base", folder === f.key ? "bg-hover font-strong text-ink" : "text-ink-2 hover:bg-hover hover:text-ink")}>
            {f.key === "quarantaine" ? <ShieldAlert size={14} className="shrink-0 text-warn" /> : <Folder size={14} className="shrink-0 text-ink-3" />}
            <span className="min-w-0 flex-1 truncate">{f.label}</span>
            <span className="tnum text-xs text-ink-3">{f.n}</span>
          </button>
        ))}
      </nav>

      <div className="min-w-0 space-y-3">
        <div className="flex min-h-8.5 flex-wrap items-center gap-2">
          {sel.size > 0 ? (
            <>
              <span className="tnum text-sm text-ink">{sel.size} sélectionnée{sel.size > 1 ? "s" : ""}</span>
              <Select value={move} onChange={(e) => { const f = e.target.value; setMove(""); if (f) run(() => moveDocumentsAction(slug, ids, f), "Pièces rangées.", done); }} aria-label="Ranger dans" className="h-8 w-auto text-sm">
                <option value="">Ranger dans…</option>
                {FOLDERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </Select>
              {folder === "quarantaine" ? (
                <Button size="sm" loading={pending} onClick={() => run(() => quarantineDocumentsAction(slug, ids, null), "Pièces relâchées : elles rejoignent l'analyse.", done)}>Relâcher</Button>
              ) : (
                <Button size="sm" loading={pending} onClick={() => run(() => quarantineDocumentsAction(slug, ids, "Mise à l'écart par l'équipe"), "Pièces en quarantaine : hors de l'analyse.", done)}><ShieldAlert size={14} />Quarantaine</Button>
              )}
              <Button size="sm" variant="ghost" onClick={done}>Annuler</Button>
            </>
          ) : (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Provenance">
              {["tous", ...provs].map((p) => (
                <button key={p} type="button" onClick={() => setProv(p)} aria-pressed={prov === p} className={cn("inline-flex h-7 items-center rounded-full border px-3 text-xs transition-base", prov === p ? "border-ink bg-ink text-ink-inverse" : "border-line text-ink-2 hover:text-ink")}>
                  {p === "tous" ? "Toutes provenances" : PROVENANCE_LABEL[p] ?? p}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="w-10 pl-4"><input type="checkbox" checked={all} onChange={() => setSel(all ? new Set() : new Set(shown.map((d) => d.id)))} aria-label="Tout sélectionner" className="size-3.5 accent-[var(--ink)]" /></th>
                {["Pièce", "Catégorie", "Provenance", "État", "Ajoutée le", ""].map((h) => <th key={h} className="label px-3 py-3 font-normal whitespace-nowrap">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-3">Aucune pièce ici.</td></tr>}
              {shown.map((d) => {
                const Icon = d.format === "xlsx" ? FileSpreadsheet : d.format === "pptx" ? Presentation : FileText;
                return (
                  <tr key={d.id} className={cn("group border-b border-line transition-base last:border-0 hover:bg-hover/60", sel.has(d.id) && "bg-hover/60")}>
                    <td className="pl-4"><input type="checkbox" checked={sel.has(d.id)} onChange={() => toggle(d.id)} aria-label={`Sélectionner ${d.title}`} className="size-3.5 accent-[var(--ink)]" /></td>
                    <td className="px-3 py-2.5">
                      <a href={`/api/documents/${d.id}/file`} target="_blank" rel="noreferrer" className="flex items-center gap-2.5">
                        <Icon size={16} className="shrink-0 text-ink-3" />
                        <span className="min-w-0"><span className="block truncate font-strong text-ink">{d.title}</span><span className="block truncate text-xs text-ink-3">{d.filename}{d.pages ? ` · ${d.pages} p.` : ""}</span></span>
                      </a>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-ink-2">{CATEGORY_LABEL[d.category] ?? d.category}{d.period ? ` · ${d.period}` : ""}</td>
                    <td className="px-3 py-2.5 text-ink-2">{PROVENANCE_LABEL[d.provenance] ?? d.provenance}</td>
                    <td className="px-3 py-2.5">{d.quarantine ? <span title={d.quarantine}><Badge tone="warn" dot>Quarantaine</Badge></span> : d.status === "indexed" ? <Badge tone="green" dot>Indexée</Badge> : d.status === "failed" ? <Badge tone="risk" dot>Illisible</Badge> : <Badge dot>En file</Badge>}</td>
                    <td className="tnum px-3 py-2.5 whitespace-nowrap text-ink-3">{dateFr(d.createdAt)}</td>
                    <td className="pr-3 text-right"><span className="inline-flex items-center gap-1 opacity-0 transition-base group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100"><ShareButton kind="doc" id={d.id} compact /><ArrowUpRight size={15} className="text-ink-3" /></span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
