"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Les onglets suivent l'entonnoir : un deck reçu n'a que sa fiche et ses documents ;
 * les questions et l'équipe arrivent en phase 1, le recoupement en phase 2,
 * le mémo en due diligence.
 */
const DEPTH: Record<string, number> = { passed: 0, screening: 0, phase1: 1, phase2: 2, dd: 3, portfolio: 3 };

export function DealTabs({ slug, stage, counts }: { slug: string; stage: string; counts: Record<string, number | undefined> }) {
  const path = usePathname();
  const base = `/deals/${slug}`;
  const depth = DEPTH[stage] ?? 0;
  const tabs = [
    { href: base, label: "Aperçu", key: "apercu", from: 0 },
    { href: `${base}/verification`, label: "Recoupement", key: "claims", from: 2 },
    { href: `${base}/memo`, label: "Mémo", key: "memo", from: 3 },
    { href: `${base}/qa`, label: "Questions", key: "qa", from: 1 },
    { href: `${base}/equipe`, label: "Équipe", key: "equipe", from: 1 },
    { href: `${base}/documents`, label: "Documents", key: "docs", from: 0 },
  ];
  const open = tabs.filter((t) => t.from <= depth || path.startsWith(t.href + "/") || (t.href !== base && path === t.href));
  // Les étapes à venir se voient, verrouillées : on sait ce qui s'ouvrira, sans pouvoir y entrer.
  const locked = DEPTH[stage] === undefined || stage === "passed" ? [] : tabs.filter((t) => !open.includes(t));
  const WHEN = ["", "en phase 1", "en phase 2", "en due diligence"];
  return (
    <nav className="-mx-1 mb-9 flex gap-0.5 overflow-x-auto border-b border-line" aria-label="Sections du dossier">
      {open.map((t) => {
        const active = t.href === base ? path === base : path.startsWith(t.href);
        const n = counts[t.key];
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-10 items-center gap-1.5 whitespace-nowrap px-3 text-sm transition-base", active ? "font-strong text-ink" : "text-ink-2 hover:text-ink")}>
            {t.label}
            {n !== undefined && n > 0 && <span className="tnum rounded-full bg-sunken px-1.5 text-2xs text-ink-2">{n}</span>}
            {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
          </Link>
        );
      })}
      {locked.length > 0 && (
        // Les sections à venir tiennent en un repère : le détail est dans l'infobulle.
        <span aria-label={`${locked.length} sections à venir`} title={locked.map((t) => `${t.label} : s'ouvre ${WHEN[t.from]}`).join("\n")} className="ml-auto flex h-10 cursor-default items-center gap-1.5 whitespace-nowrap px-3 text-xs text-ink-3 select-none">
          <Lock size={11} aria-hidden />{locked.length} à venir
        </span>
      )}
    </nav>
  );
}
