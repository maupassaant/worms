"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronRight, PanelLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";
import { NotificationBell } from "./bell";

/**
 * Cadre de l'application : barre latérale repliable et bandeau fin qui situe la page.
 * L'état replié vit dans un cookie, lu par le serveur : la page s'affiche directement dans le bon état.
 */

type Crumb = { label: string; href?: string };
type Names = { deals: Record<string, string>; vehicles: Record<string, string>; people: Record<string, string> };

const SECTIONS: [RegExp, string, string][] = [
  [/^\/today/, "Aujourd'hui", "/today"],
  [/^\/inbox/, "Boîte de réception", "/inbox"],
  [/^\/messages/, "Messages", "/messages"],
  [/^\/(deals|sources)\b/, "Dealflow", "/"],
  [/^\/portfolio/, "Portefeuille", "/portfolio"],
  [/^\/memoire/, "Mémoire", "/memoire"],
  [/^\/agents/, "Worm Agents", "/agents"],
  [/^\/fund\/thesis/, "Thèse du fonds", "/fund/thesis"],
  [/^\/fund\/team/, "Équipe", "/fund/team"],
  [/^\/fund/, "Véhicules", "/fund"],
  [/^\/settings/, "Mon profil et réglages", "/settings"],
  [/^\/design/, "Design system", "/design"],
];

function crumbs(path: string, names: Names): Crumb[] {
  if (path === "/") return [{ label: "Dealflow" }];
  const hit = SECTIONS.find(([re]) => re.test(path));
  if (!hit) return [];
  const [, label, href] = hit;
  const seg = path.split("/").filter(Boolean);
  const sub =
    seg[0] === "deals" || seg[0] === "portfolio" || seg[0] === "sources" ? names.deals[seg[1]]
    : seg[0] === "today" && seg[1] === "priorites" ? "Priorités"
    : seg[0] === "memoire" && seg[1] === "societes" ? names.deals[seg[2]]
    : seg[0] === "memoire" && seg[1] === "personnes" && seg[2] ? "Fiche personne"
    : seg[0] === "memoire" && seg[1] === "personnes" ? "Personnes"
    : seg[0] === "memoire" && seg[1] === "constellation" ? "Constellation"
    : seg[0] === "fund" && seg[1] === "vehicles" ? names.vehicles[seg[2]]
    : seg[0] === "fund" && seg[1] === "team" ? names.people[seg[2]]
    : undefined;
  return sub ? [{ label, href }, { label: sub }] : [{ label }];
}

export function AppFrame({ sidebar, collapsed: initial, names, notices, children }: { sidebar: ReactNode; collapsed: boolean; names: Names; notices: number | null; children: ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initial);
  const toggle = useCallback(() => {
    setCollapsed((c) => {
      // Le choix se retient pour le grand écran seulement : sur mobile, la barre se replie toujours.
      if (!window.matchMedia("(max-width: 767px)").matches) document.cookie = `${SIDEBAR_COOKIE}=${c ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
      return !c;
    });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") { e.preventDefault(); toggle(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
  // Sur un petit écran, la barre latérale se replie d'office et s'ouvre par-dessus la page ; elle se referme à chaque navigation.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => { setNarrow(mq.matches); if (mq.matches) setCollapsed(true); };
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => { if (narrow) setCollapsed(true); }, [path, narrow]);
  const trail = crumbs(path, names);
  return (
    <div className="flex min-h-dvh">
      <div className={cn("top-0 h-dvh shrink-0 self-start overflow-hidden bg-surface transition-[width] duration-200 ease-out", narrow ? "fixed left-0 z-40 shadow-3" : "sticky", collapsed ? "w-0" : "w-[232px]")} inert={collapsed}>{sidebar}</div>
      {narrow && !collapsed && <button type="button" aria-label="Masquer la barre latérale" onClick={() => setCollapsed(true)} className="fixed inset-0 z-30 bg-scrim" />}
      <main className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 flex h-11 items-center gap-2 border-b border-line bg-glass px-3 backdrop-blur-md">
          <button type="button" onClick={toggle} aria-label={collapsed ? "Afficher la barre latérale" : "Masquer la barre latérale"} aria-expanded={!collapsed} title={`${collapsed ? "Afficher" : "Masquer"} la barre latérale (⌘B)`} className="flex size-7 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-ink">
            <PanelLeft size={16} />
          </button>
          <span className="h-4 w-px bg-line" aria-hidden />
          <nav aria-label="Fil d'Ariane" className="flex min-w-0 items-center gap-1 text-sm">
            {trail.map((c, i) => (
              <span key={i} className="flex min-w-0 items-center gap-1">
                {i > 0 && <ChevronRight size={13} className="shrink-0 text-ink-3" aria-hidden />}
                {c.href ? <Link href={c.href} className="truncate text-ink-3 transition-base hover:text-ink">{c.label}</Link> : <span aria-current="page" className="truncate font-strong text-ink">{c.label}</span>}
              </span>
            ))}
          </nav>
          {notices !== null && <div className="ml-auto"><NotificationBell unread={notices} /></div>}
        </div>
        {/* Le contenu part du bord gauche et du haut du cadre ; à droite il s'arrête à une largeur de lecture. Le tableau du dealflow garde toute la largeur. */}
        {/* La messagerie et la boîte de réception occupent tout le cadre, sans marge, comme une application de discussion. */}
        {path.startsWith("/messages/") || path === "/inbox" ? <div className="w-full">{children}</div> : <div className={cn("w-full animate-fade-up px-5 pt-10 pb-28 sm:px-8 lg:px-10", path === "/" || path === "/today" ? "2xl:px-14" : "max-w-[1280px]")}>{children}</div>}
      </main>
    </div>
  );
}
