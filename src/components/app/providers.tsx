"use client";
/**
 * Contexte global de l'application : tiroir de source, notifications, dépôt de documents,
 * palette de commandes (Cmd/Ctrl+K) et raccourcis clavier.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { SearchPalette } from "./search";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, CircleAlert, Eye, FileText, X } from "lucide-react";
import type { Source } from "@/lib/schemas";
import Link from "next/link";
import { Badge, buttonClass, CompanyLogo, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { logout } from "@/app/actions";
import { flipTheme } from "./theme";
import { UploadDialog, type Sample } from "./upload";
import { StartupDialog } from "./startup-dialog";
import { BulkImportDialog } from "./bulk-import";

type Toast = { id: number; text: string; tone: "ok" | "error" };
type UploadTarget = { dealId: string | null; dealName?: string; dealSlug?: string };
type Ctx = { openSource: (s: Source) => void; toast: (text: string, tone?: Toast["tone"]) => void; openUpload: (t?: UploadTarget) => void; openImport: () => void; openPalette: () => void; search: { deals: NavDeal[]; vehicles: { key: string; name: string }[] } };
const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp hors du fournisseur");
  return c;
};

export type NavDeal = { slug: string; name: string; stage: string; logoUrl: string; tagline: string; href: string };

export function Providers({ children, deals, samples, live, vehicles }: { children: ReactNode; deals: NavDeal[]; samples: Sample[]; live: boolean; vehicles: { key: string; name: string; strategy: string }[] }) {
  const router = useRouter();
  const [source, setSource] = useState<Source | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [upload, setUpload] = useState<UploadTarget | null>(null);
  const [palette, setPalette] = useState(false);
  const [bulk, setBulk] = useState(false);
  const seq = useRef<string | null>(null);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 7000 : 3600);
  }, []);
  const toggleTheme = useCallback(() => flipTheme(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (seq.current === "g") {
        seq.current = null;
        const to = ({ j: "/today", p: "/", b: "/inbox", f: "/portfolio", m: "/memoire", t: "/fund", a: "/settings/connecteurs", d: "/design", c: "/settings" } as Record<string, string>)[e.key];
        if (to) router.push(to);
        return;
      }
      if (e.key === "g") {
        seq.current = "g";
        setTimeout(() => (seq.current = null), 900);
      } else if (e.key === "n") setUpload({ dealId: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const ctx = useMemo<Ctx>(() => ({ openSource: setSource, toast, openUpload: (t) => setUpload(t ?? { dealId: null }), openImport: () => setBulk(true), openPalette: () => setPalette(true), search: { deals, vehicles } }), [toast, deals, vehicles]);

  return (
    <AppCtx.Provider value={ctx}>
      {children}
      <SourceDrawer source={source} onClose={() => setSource(null)} />
      <UploadDialog target={upload?.dealId ? upload : null} onClose={() => setUpload(null)} samples={samples} live={live} />
      <StartupDialog open={Boolean(upload && !upload.dealId)} onClose={() => setUpload(null)} vehicles={vehicles} />
      <BulkImportDialog open={bulk} onClose={() => setBulk(false)} vehicles={vehicles} />

      <Dialog.Root open={palette} onOpenChange={setPalette}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
          <Dialog.Content className="fixed top-[12vh] left-1/2 z-50 w-[min(640px,92vw)] -translate-x-1/2 animate-pop-in overflow-hidden rounded-xl border border-line bg-surface shadow-3" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">Rechercher</Dialog.Title>
            {palette && <SearchPalette deals={deals} vehicles={vehicles} close={() => setPalette(false)} actions={[
              { label: "Ajouter une startup", keys: "n", run: () => { setPalette(false); setUpload({ dealId: null }); } },
              { label: "Importer des startups", run: () => { setPalette(false); setBulk(true); } },
              { label: "Thème clair ou sombre", run: () => { toggleTheme(); setPalette(false); } },
              { label: "Se déconnecter", run: () => void logout() },
            ]} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="pointer-events-none fixed right-5 bottom-5 z-[60] flex flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn("pointer-events-auto flex max-w-sm animate-pop-in items-start gap-2.5 rounded-md border bg-raised px-3.5 py-2.5 text-sm shadow-2", t.tone === "error" ? "border-risk-line text-risk" : "border-line text-ink")}>
            {t.tone === "error" ? <CircleAlert size={16} className="mt-0.5 shrink-0" /> : <Check size={16} className="mt-0.5 shrink-0 text-green" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  );
}


/* --------------------------- Tiroir de source ---------------------- */

type PageData = { filename: string; title: string; format: string; category: string; pages: number; label: string; text: string; deal: { name: string; logoUrl: string; href: string } };

function highlight(text: string, quote: string): ReactNode {
  if (!quote.trim()) return text;
  const esc = quote.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]")).join("\\s+");
  let m: RegExpExecArray | null = null;
  try {
    m = new RegExp(esc, "i").exec(text);
  } catch {
    m = null;
  }
  if (!m) return text;
  return (
    <>
      {text.slice(0, m.index)}
      <mark className="cite" id="cite-target">{text.slice(m.index, m.index + m[0].length)}</mark>
      {text.slice(m.index + m[0].length)}
    </>
  );
}

export function SourceStatus({ source }: { source: Source }) {
  if (source.kind === "visual") return <Badge tone="info"><Eye size={11} /> Lecture visuelle</Badge>;
  return source.verified ? <Badge tone="green"><Check size={11} /> Vérifiée</Badge> : <Badge tone="warn"><CircleAlert size={11} /> Non vérifiée</Badge>;
}

/**
 * Une source ouverte : l'entreprise et deux sorties (document complet, page de l'entreprise),
 * le texte de la page en résumé dépliable, puis l'aperçu de la page avec sa navigation.
 */
function SourceDrawer({ source, onClose }: { source: Source | null; onClose: () => void }) {
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => { if (source) setPage(source.page); }, [source]);
  useEffect(() => {
    if (!source) return;
    setError(null);
    let alive = true;
    fetch(`/api/documents/${source.documentId}/page?n=${page}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(typeof e === "string" ? e : "Le document n'a pas pu être chargé."));
    return () => {
      alive = false;
    };
  }, [source, page]);
  useEffect(() => {
    if (data) document.getElementById("cite-target")?.scrollIntoView({ block: "center" });
  }, [data]);
  const cited = source && page === source.page;
  const deck = data?.category === "deck";
  const fileHref = source ? `/api/documents/${source.documentId}/file#page=${page}` : "#";

  return (
    <Dialog.Root open={Boolean(source)} onOpenChange={(o) => !o && (onClose(), setData(null))}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-scrim" />
        <Dialog.Content className="fixed inset-y-3 right-3 z-40 flex w-[min(640px,calc(100vw-24px))] animate-pop-in flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-3" aria-describedby={undefined}>
          {source && (
            <>
              <div className="border-b border-line px-5 pt-4 pb-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="label mb-1">Source</div>
                    <Dialog.Title className="truncate text-md text-ink">{data?.title ?? source.docName}</Dialog.Title>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
                      {data?.deal && <span className="inline-flex items-center gap-1.5"><CompanyLogo name={data.deal.name} src={data.deal.logoUrl} size={18} />{data.deal.name}</span>}
                      <span className="tnum text-ink-3">· {data?.label ?? `Page ${page}`}{data ? ` sur ${data.pages}` : ""}</span>
                      {cited && (source.quote || source.kind === "visual") && <SourceStatus source={source} />}
                    </div>
                  </div>
                  <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={fileHref} target="_blank" rel="noreferrer" className={buttonClass({ variant: "primary", size: "sm" })}><FileText size={13} />{deck ? "Voir le deck complet" : "Voir le document complet"}</a>
                  {data?.deal && <Link href={data.deal.href} onClick={onClose} className={buttonClass({ variant: "secondary", size: "sm" })}>Page de l&apos;entreprise <ArrowUpRight size={13} /></Link>}
                </div>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {error && <p className="text-sm text-risk">{error}</p>}
                <details open className="fold group/fold rounded-lg border border-line bg-raised">
                  <summary className="flex cursor-pointer items-center gap-2.5 rounded-lg px-4 py-3 text-sm font-strong text-ink transition-base hover:bg-hover">
                    <svg className="chev shrink-0 text-ink-3" width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 3l4 4-4 4" /></svg>
                    Résumé de la page
                  </summary>
                  {/* Hauteur fixe : d'une page à l'autre, l'aperçu et ses flèches ne bougent pas. */}
                  <div className="h-48 space-y-3 overflow-y-auto border-t border-line px-4 py-3">
                    {cited && source.kind === "text" && source.quote && <blockquote className="rounded-md bg-sunken px-3.5 py-2.5 text-sm leading-6 text-ink"><div className="label mb-1">Passage cité</div>« {source.quote} »</blockquote>}
                    {cited && source.kind === "text" && source.quote && !source.verified && <p className="rounded-md border border-warn-line bg-warn-tint px-3.5 py-2.5 text-sm text-warn">Passage non retrouvé mot pour mot : à contrôler à la main.</p>}
                    {cited && source.kind === "visual" && <p className="rounded-md border border-line bg-info-tint px-3.5 py-2.5 text-sm text-info">Donnée lue dans une image : à contrôler dans le document.</p>}
                    {!data && !error && <div className="space-y-2"><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>}
                    {data && <p className="tnum whitespace-pre-wrap text-sm leading-6 text-ink-2">{(cited ? highlight(data.text, source.quote) : data.text) || "Cette page ne contient pas de texte."}</p>}
                  </div>
                </details>
                {data?.format === "pdf" && (
                  <section>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="label">Aperçu</span>
                      <span className="flex items-center gap-1">
                        <button type="button" onClick={() => setPage((n) => Math.max(1, n - 1))} disabled={page <= 1} aria-label="Page précédente" className="flex size-7 items-center justify-center rounded-sm text-ink-2 transition-base hover:bg-hover hover:text-ink disabled:opacity-40"><ChevronLeft size={15} /></button>
                        <span className="tnum w-14 text-center text-xs text-ink-2">{page} / {data.pages}</span>
                        <button type="button" onClick={() => setPage((n) => Math.min(data.pages, n + 1))} disabled={page >= data.pages} aria-label="Page suivante" className="flex size-7 items-center justify-center rounded-sm text-ink-2 transition-base hover:bg-hover hover:text-ink disabled:opacity-40"><ChevronRight size={15} /></button>
                      </span>
                    </div>
                    <iframe key={source.documentId + page} src={`/api/documents/${source.documentId}/file#page=${page}&view=FitH&toolbar=0&navpanes=0`} className="h-[440px] w-full rounded-lg border border-line bg-sunken" title={`Aperçu, page ${page}`} />
                  </section>
                )}
              </div>
              <div className="border-t border-line px-5 py-2.5 text-xs text-ink-3"><span className="truncate">{source.docName}</span></div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
