"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BellRing, Languages, BriefcaseBusiness, Library, CalendarCheck, ChevronsUpDown, Columns3, Inbox, LogOut, MessagesSquare, Moon, Palette, Search, Settings2, ShieldCheck, Landmark, Sun, UserRound, Target, UsersRound } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { AgentGlyph, Wordmark } from "@/components/logo";
import { Avatar, CompanyLogo, Kbd } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ROLE_LABEL } from "@/lib/format";
import { logout } from "@/app/actions";
import { flipTheme } from "./theme";
import { useApp } from "./providers";
import { ScopeSwitcher } from "./scope";
import { LanguageSwitch } from "./i18n";

/**
 * Navigation en trois parties : le travail du jour, l'investissement, le fonds. Les outils de l'équipe
 * (connecteurs, journal, design system) et le compte vivent en bas de la barre.
 */
type NavItem = { href: string; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; match: (p: string) => boolean; badge?: "inbox" | "unread" };
const SECTIONS: { title: string; items: NavItem[] }[] = [
  { title: "Espace de travail", items: [
    { href: "/today", label: "Aujourd'hui", icon: CalendarCheck, match: (p) => p.startsWith("/today") },
    { href: "/inbox", label: "Boîte de réception", icon: Inbox, match: (p) => p.startsWith("/inbox"), badge: "inbox" },
    { href: "/messages", label: "Messages", icon: MessagesSquare, match: (p) => p.startsWith("/messages"), badge: "unread" },
    { href: "/agents", label: "Worm Agents", icon: AgentGlyph, match: (p) => p.startsWith("/agents") },
  ] },
  { title: "Investissement", items: [
    { href: "/", label: "Dealflow", icon: Columns3, match: (p) => p === "/" || p.startsWith("/deals") },
    { href: "/portfolio", label: "Portefeuille", icon: BriefcaseBusiness, match: (p) => p.startsWith("/portfolio") },
    { href: "/memoire", label: "Mémoire", icon: Library, match: (p) => p.startsWith("/memoire") },
  ] },
  { title: "Fonds", items: [
    { href: "/fund", label: "Véhicules", icon: Landmark, match: (p) => p === "/fund" || p.startsWith("/fund/vehicles") },
    { href: "/fund/thesis", label: "Thèse du fonds", icon: Target, match: (p) => p.startsWith("/fund/thesis") },
    { href: "/fund/team", label: "Équipe", icon: UsersRound, match: (p) => p.startsWith("/fund/team") },
  ] },
];
const TOOLS: NavItem[] = [
  { href: "/design", label: "Design system", icon: Palette, match: (p) => p.startsWith("/design") },
];
function NavLink({ n, path, count }: { n: NavItem; path: string; count?: number }) {
  const active = n.match(path);
  return (
    <Link href={n.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-8 items-center gap-2.5 rounded-sm px-2.5 text-sm transition-base", active ? "bg-hover font-strong text-ink" : "text-ink-2 hover:bg-hover hover:text-ink")}>
      {active && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-brand" aria-hidden />}
      <n.icon size={16} className={active ? "text-brand" : "text-ink-3"} />
      <span className="flex-1 truncate">{n.label}</span>
      {count ? <span className="tnum rounded-full bg-ink px-1.5 text-2xs font-strong text-ink-inverse">{count}</span> : null}
    </Link>
  );
}

export type MyDeal = { slug: string; name: string; logoUrl: string; href: string };

export function Sidebar({ user, live, inbox, unread, mine, org, orgLogo, scope, vehicles }: { user: { name: string; title: string; email: string; role: string; avatarUrl?: string }; live: boolean; inbox: number; unread: number; mine: MyDeal[]; org: string; orgLogo?: { url: string; alt: string } | null; scope: string; vehicles: { key: string; name: string }[] }) {
  const path = usePathname();
  const { openPalette } = useApp();
  return (
    <aside className="sticky top-0 flex h-dvh w-[232px] shrink-0 flex-col border-r border-line bg-surface px-3 py-4">
      <Link href="/today" className="mb-5 flex h-9 shrink-0 items-center px-2" aria-label="Worms, accueil"><Wordmark size={40} /></Link>
      <ScopeSwitcher fund={org} logo={orgLogo} scope={scope} vehicles={vehicles} />
      <button type="button" onClick={openPalette} aria-label="Rechercher" className="mb-4 flex h-8.5 shrink-0 items-center gap-2 rounded-md border border-line bg-raised px-2.5 text-sm text-ink-3 shadow-1 transition-base hover:border-line-strong hover:text-ink-2">
        <Search size={14} />
        <span className="flex-1 text-left">Rechercher</span>
        <Kbd>⌘K</Kbd>
      </button>
      <nav aria-label="Navigation principale" className="flex shrink-0 flex-col gap-3">
        {SECTIONS.map((sec) => (
          <div key={sec.title}>
            <div className="label mb-1 px-2.5 pt-1">{sec.title}</div>
            <div className="flex flex-col gap-0.5">{sec.items.map((n) => <NavLink key={n.href} n={n} path={path} count={n.badge === "inbox" ? inbox : n.badge === "unread" ? unread : undefined} />)}</div>
          </div>
        ))}
      </nav>
      {mine.length > 0 && (
        <MyDeals count={mine.length}>
            {mine.map((d) => {
              const active = path === d.href || path.startsWith(d.href + "/");
              return (
                <Link key={d.slug} href={d.href} aria-current={active ? "page" : undefined} className={cn("flex h-8 items-center gap-2.5 rounded-sm px-2.5 text-sm transition-base", active ? "bg-hover font-strong text-ink" : "text-ink-2 hover:bg-hover hover:text-ink")}>
                  <CompanyLogo name={d.name} src={d.logoUrl} size={18} />
                  <span className="truncate">{d.name}</span>
                </Link>
              );
            })}
        </MyDeals>
      )}
      <div className="mt-auto shrink-0 pt-3">
        <div className="mb-1 flex flex-col gap-0.5">{TOOLS.map((n) => <NavLink key={n.href} n={n} path={path} />)}</div>
        <div className="mb-2 flex items-center gap-2 px-2.5 text-xs text-ink-3" title={live ? "Les nouveaux documents sont analysés en direct." : "Analyses précalculées sur le jeu d'exemple. Aucun modèle connecté."}>
          <span className={cn("size-1.5 rounded-full", live ? "bg-green" : "bg-ink-3")} />
          {live ? "Modèle connecté" : "Mode démo"}
        </div>
        <AccountMenu user={user} active={path.startsWith("/settings")} />
      </div>
    </aside>
  );
}

const FOLD_KEY = "worms.sidebar.mes-dossiers";

/** Mes dossiers : section repliable, l'état est retenu par navigateur. */
function MyDeals({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try { if (localStorage.getItem(FOLD_KEY) === "0") setOpen(false); } catch { /* stockage indisponible */ }
  }, []);
  const toggle = () => {
    setOpen((o) => {
      try { localStorage.setItem(FOLD_KEY, o ? "0" : "1"); } catch { /* stockage indisponible */ }
      return !o;
    });
  };
  return (
    <div className="mt-5 flex min-h-0 flex-col">
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls="mes-dossiers" className="group mb-1 flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-left transition-base hover:bg-hover">
        <span className="label flex-1 group-hover:text-ink-2">Mes dossiers</span>
        <span className={cn("tnum text-2xs text-ink-3 transition-base", open ? "opacity-0 group-hover:opacity-100" : "opacity-100")}>{count}</span>
        <FoldArrow open={open} />
      </button>
      <div className="grid min-h-0 transition-[grid-template-rows] duration-[var(--dur-base)] ease-[var(--curve-out)]" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <nav id="mes-dossiers" inert={!open} className={cn("-mr-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto pr-1 transition-base", open ? "opacity-100" : "opacity-0")} aria-label="Mes dossiers">
          {children}
        </nav>
      </div>
    </div>
  );
}

/** Petite flèche dessinée : un chevron fin dans une pastille, qui pivote d'un quart de tour. */
function FoldArrow({ open }: { open: boolean }) {
  return (
    <span aria-hidden className="flex size-4.5 items-center justify-center rounded-xs border border-line bg-raised text-ink-3 shadow-1 transition-base group-hover:border-brand-line group-hover:text-brand">
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className={cn("transition-transform duration-[var(--dur-base)] ease-[var(--curve-out)]", open ? "rotate-0" : "-rotate-90")}>
        <path d="M2.5 3.75 5 6.25l2.5-2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

const menuCls = "z-50 w-[248px] animate-pop-in rounded-lg border border-line bg-surface p-1.5 shadow-3";
const itemCls = "flex cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-hover";

/** Le compte, en bas de la barre latérale : le nom ouvre le menu (paramètres, thème, déconnexion). */
function AccountMenu({ user, active }: { user: { name: string; title: string; email: string; role: string; avatarUrl?: string }; active: boolean }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const toggleTheme = () => { flipTheme(); setDark(!dark); };
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={cn("group flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left transition-base hover:bg-hover data-[state=open]:bg-hover", active && "bg-hover")} aria-label={`Compte de ${user.name}`}>
        <Avatar name={user.name} size={28} src={user.avatarUrl} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-strong text-ink">{user.name}</span>
          <span className="block truncate text-xs text-ink-3">{user.title}</span>
        </span>
        <ChevronsUpDown size={14} className="shrink-0 text-ink-3 transition-base group-hover:text-ink-2" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="top" align="start" sideOffset={8} className={menuCls}>
          <div className="flex items-center gap-2.5 px-2.5 pt-1.5 pb-2.5">
            <Avatar name={user.name} size={32} src={user.avatarUrl} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-strong text-ink">{user.name}</div>
              <div className="truncate text-xs text-ink-3">{user.email}</div>
            </div>
            <span className="ml-auto shrink-0 rounded-full border border-line px-1.5 text-2xs text-ink-3">{ROLE_LABEL[user.role] ?? user.role}</span>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className={itemCls}><Link href="/settings"><UserRound size={15} className="text-ink-3" />Mon profil</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild className={itemCls}><Link href="/settings/notifications"><BellRing size={15} className="text-ink-3" />Notifications</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild className={itemCls}><Link href="/settings/boite"><Inbox size={15} className="text-ink-3" />Expéditeurs ignorés</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild className={itemCls}><Link href="/settings/apparence"><Settings2 size={15} className="text-ink-3" />Apparence et accueil</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild className={itemCls}><Link href="/settings/securite"><ShieldCheck size={15} className="text-ink-3" />Sécurité</Link></DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item className={itemCls} onSelect={(e) => { e.preventDefault(); toggleTheme(); }}>
            {dark ? <Sun size={15} className="text-ink-3" /> : <Moon size={15} className="text-ink-3" />}
            <span className="flex-1">Thème sombre</span>
            <span role="switch" aria-checked={dark} className={cn("relative h-4 w-7 rounded-full transition-base", dark ? "bg-green" : "bg-line-strong")}><span className={cn("absolute top-0.5 size-3 rounded-full bg-raised shadow-1 transition-base", dark ? "left-3.5" : "left-0.5")} /></span>
          </DropdownMenu.Item>
          <div className="flex items-center gap-2.5 px-2.5 py-1.5 text-sm text-ink"><Languages size={15} className="text-ink-3" /><span className="flex-1">Langue</span><LanguageSwitch /></div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item className={itemCls} onSelect={() => void logout()}><LogOut size={15} className="text-ink-3" />Se déconnecter</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
