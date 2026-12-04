"use client";
import { useState } from "react";
import { HoverCard } from "radix-ui";
import { Check, CircleAlert, Eye, Quote } from "lucide-react";
import type { Source } from "@/lib/schemas";
import { cn } from "@/lib/cn";
import { useApp } from "./providers";

const short = (name: string) => name.replace(/\.[a-z0-9]+$/i, "").replace(/^\d+_/, "").replace(/_/g, " ");
/** Raccourci lisible : coupé à un mot entier, avec une ellipse, jamais au milieu d'un mot ou d'une date. */
const clip = (s: string, n: number) => { if (s.length <= n) return s; const cut = s.lastIndexOf(" ", n); return `${s.slice(0, cut > n * 0.5 ? cut : n).trim()}…`; };

/**
 * Sources d'une affirmation, discrètes : une petite marque qui n'apparaît qu'au survol de
 * l'affirmation (l'élément parent porte l'attribut `data-src`). Au survol de la marque, la carte
 * liste les passages ; un clic ouvre le document à la page citée.
 *
 * Deux exceptions restent visibles en permanence, parce que ce sont des alertes :
 * une citation non retrouvée mot pour mot, et une affirmation chiffrée sans aucune source.
 */
export function Sources({ sources, required = false, className }: { sources: Source[]; required?: boolean; className?: string }) {
  const { openSource } = useApp();
  const [open, setOpen] = useState(false);
  if (sources.length === 0)
    return required ? (
      <span className={cn("src inline-flex h-5 items-center gap-1 rounded-xs border border-warn-line bg-warn-tint px-1.5 align-middle text-2xs text-warn", className)} data-alert="true">
        <CircleAlert size={10} /> non vérifiée
      </span>
    ) : null;
  const bad = sources.filter((s) => s.kind === "text" && !s.verified).length;
  return (
    <HoverCard.Root openDelay={80} closeDelay={120} open={open} onOpenChange={setOpen}>
      <HoverCard.Trigger asChild>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (sources.length === 1) openSource(sources[0]);
            else setOpen(true);
          }}
          data-open={open}
          data-alert={bad > 0}
          aria-label={`${sources.length} source${sources.length > 1 ? "s" : ""}${bad ? `, dont ${bad} non vérifiée${bad > 1 ? "s" : ""}` : ""}`}
          className={cn("src tnum inline-flex h-5 items-center gap-1 rounded-xs px-1 align-middle text-2xs transition-base hover:bg-hover", bad ? "text-warn" : "text-ink-3 hover:text-ink", className)}
        >
          {bad ? <CircleAlert size={11} /> : <Quote size={10} />}
          {sources.length > 1 ? sources.length : clip(short(sources[0].docName), 22)}
          {sources.length === 1 && <span className="opacity-70">p. {sources[0].page}</span>}
        </button>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content side="top" align="start" sideOffset={6} collisionPadding={12} className="z-30 w-[min(420px,92vw)] animate-pop-in rounded-lg border border-line bg-raised p-1.5 shadow-2">
          <ul>
            {sources.map((s, i) => (
              <li key={i}>
                <button type="button" onClick={() => { setOpen(false); openSource(s); }} className="flex w-full items-start gap-2.5 rounded-sm px-2.5 py-2 text-left transition-base hover:bg-hover">
                  <span className="mt-0.5 shrink-0">{s.kind === "visual" ? <Eye size={13} className="text-info" /> : s.verified ? <Check size={13} className="text-green" /> : <CircleAlert size={13} className="text-warn" />}</span>
                  <span className="min-w-0">
                    <span className="tnum block truncate text-xs font-strong text-ink">{short(s.docName)} · p. {s.page}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-ink-2">{s.kind === "visual" ? "Lu dans un graphique : à contrôler dans le document." : `« ${s.quote} »`}</span>
                    {s.kind === "text" && !s.verified && <span className="mt-0.5 block text-2xs text-warn">Passage non retrouvé mot pour mot</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

