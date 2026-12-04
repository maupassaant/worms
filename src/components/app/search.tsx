"use client";
/**
 * Recherche (⌘K) : dossiers, documents, personnes, véhicules, pages et actions, au clavier.
 * Seul ce qui est ouvert à la personne apparaît : la liste vient du serveur, déjà filtrée par ses droits.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command, useCommandState } from "cmdk";
import { Search } from "lucide-react";
import { Avatar, CompanyLogo, Kbd } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/text";
import { tr } from "./i18n";
import { useMentionables } from "./composer";
import type { NavDeal } from "./providers";

/** Chaque mot tapé doit se retrouver dans l'entrée, sans tenir compte des accents ni de la casse. */
const match = (value: string, search: string) => { const v = fold(value); return fold(search).split(/\s+/).filter(Boolean).every((w) => v.includes(w)) ? 1 : 0; };

const PAGES: [string, string, string, string?][] = [
  ["/today", "Aujourd'hui", "L'accueil", "g j"],
  ["/today/priorites", "Mes priorités", "Ce qui attend une action"],
  ["/inbox", "Boîte de réception", "Decks et reportings reçus", "g b"],
  ["/messages", "Messages", "Échanges de l'équipe"],
  ["/", "Dealflow", "Les dossiers par étape", "g p"],
  ["/portfolio", "Portefeuille", "Les participations", "g f"],
  ["/memoire", "Mémoire", "Sociétés, personnes, décisions passées", "g m"],
  ["/memoire/constellation", "Constellation", "Les relations du fonds"],
  ["/agents", "Worm Agents", "Agents intégrés, à venir"],
  ["/fund", "Véhicules", "Les véhicules du fonds", "g t"],
  ["/fund/thesis", "Thèse du fonds", "Critères et questionnaire"],
  ["/fund/team", "Équipe", "Qui travaille sur quoi"],
  ["/settings/connecteurs", "Connecteurs", "Boîte mail du fonds, analyse IA, agenda", "g a"],
  ["/settings/journal", "Journal", "Qui a fait quoi, sur quel dossier"],
  ["/settings", "Mon profil et réglages", "Identité, préférences, sécurité", "g c"],
];

function Row({ value, onSelect, title, sub, lead, keys }: { value: string; onSelect: () => void; title: string; sub?: string; lead?: React.ReactNode; keys?: string }) {
  return (
    <Command.Item value={`${value} ${tr(title)} ${sub ? tr(sub) : ""}`} onSelect={onSelect} className="flex cursor-pointer items-start gap-3 rounded-md px-3 py-2 data-[selected=true]:bg-hover">
      {lead && <span className="mt-0.5 shrink-0">{lead}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink">{title}</span>
        {sub && <span className="line-clamp-2 text-xs text-ink-3">{sub}</span>}
      </span>
      {keys && <span className="mt-0.5 flex shrink-0 gap-1">{keys.split(" ").map((k) => <Kbd key={k}>{k}</Kbd>)}</span>}
    </Command.Item>
  );
}

function Count() {
  const n = useCommandState((s) => s.filtered.count);
  return <span className="tnum">{n} résultat{n > 1 ? "s" : ""}</span>;
}

export function SearchPalette({ deals, vehicles, close, actions, inline = false }: { deals: NavDeal[]; vehicles: { key: string; name: string }[]; close: () => void; actions: { label: string; keys?: string; run: () => void }[]; inline?: boolean }) {
  const router = useRouter();
  const data = useMentionables();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(!inline);
  // En ligne (accueil), la recherche se replie après un choix ; en fenêtre, c'est la fenêtre qui se ferme.
  const done = () => { if (inline) { setQ(""); setOpen(false); input.current?.blur(); } close(); };
  const go = (href: string) => { done(); router.push(href); };
  const docs = (data?.items ?? []).filter((x) => x.kind === "doc");
  const people = (data?.items ?? []).filter((x) => x.kind === "person");
  return (
    <Command label="Rechercher" loop filter={match} className={cn("flex flex-col [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-strong [&_[cmdk-group-heading]]:text-ink-3", inline ? "relative" : "max-h-[min(560px,76vh)]")}
      onKeyDown={(e) => { if (inline && e.key === "Escape") { setOpen(false); input.current?.blur(); } }}>
      {inline ? (
        <div className={cn("group flex h-13 items-center gap-3 rounded-full border bg-surface/90 pr-2.5 pl-5 shadow-1 backdrop-blur-sm transition-base", open ? "border-line-strong shadow-2" : "border-line hover:border-line-strong")}>
          <Search size={17} className="shrink-0 text-ink-3" />
          <Command.Input ref={input} value={q} onValueChange={(v) => { setQ(v); setOpen(true); list.current?.scrollTo({ top: 0 }); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} placeholder="Rechercher un dossier, un deck, une personne, une page" className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3" />
          <Kbd>⌘K</Kbd>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={16} className="shrink-0 text-ink-3" />
          <Command.Input autoFocus placeholder="Rechercher un dossier, un document, une personne, une page…" className="h-13 w-full bg-transparent text-md text-ink outline-none placeholder:text-ink-3" />
          <Kbd>Échap</Kbd>
        </div>
      )}
      <div className={cn("flex min-h-0 flex-col", inline ? "absolute inset-x-0 top-full z-30 mt-2 animate-pop-in overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-3" : "flex-1", inline && !open && "hidden")} onMouseDown={(e) => inline && e.preventDefault()}>
      <Command.List ref={list} className={cn("min-h-0 flex-1 overflow-y-auto p-1.5", inline && "max-h-[min(380px,52vh)]")}>
        <Command.Empty className="px-3 py-10 text-center text-sm text-ink-3">Aucun résultat.</Command.Empty>
        <Command.Group heading="Dossiers">
          {deals.map((d) => <Row key={d.slug} value={`dossier ${d.name} ${d.tagline} ${d.stage}`} onSelect={() => go(d.href)} title={d.name} sub={d.tagline || d.stage} lead={<CompanyLogo name={d.name} src={d.logoUrl} size={22} />} />)}
        </Command.Group>
        {docs.length > 0 && (
          <Command.Group heading="Documents">
            {docs.map((d) => <Row key={d.id} value={`document ${d.label} ${d.sub}`} onSelect={() => { done(); window.open(`/api/documents/${d.id}/file`, "_blank", "noopener"); }} title={d.label} sub={d.sub} lead={<CompanyLogo name={d.sub.split(" · ")[0]} src={d.kind === "doc" ? d.logoUrl : ""} size={22} />} />)}
          </Command.Group>
        )}
        {vehicles.length > 0 && (
          <Command.Group heading="Véhicules">
            {vehicles.map((v) => <Row key={v.key} value={`véhicule fonds ${v.name}`} onSelect={() => go(`/fund/vehicles/${v.key}`)} title={v.name} sub="Véhicule" />)}
          </Command.Group>
        )}
        {people.length > 0 && (
          <Command.Group heading="Personnes">
            {people.map((p) => <Row key={p.id} value={`personne ${p.label} ${p.sub}`} onSelect={() => go(`/messages/to/${p.id}`)} title={p.label} sub={`${p.sub} · message privé`} lead={<Avatar name={p.label} size={22} />} />)}
          </Command.Group>
        )}
        <Command.Group heading="Aller à">
          {PAGES.map(([href, label, sub, keys]) => <Row key={href} value={`page ${label} ${sub}`} onSelect={() => go(href)} title={label} sub={sub} keys={keys} />)}
        </Command.Group>
        <Command.Group heading="Actions">
          {actions.map((a) => <Row key={a.label} value={`action ${a.label}`} onSelect={a.run} title={a.label} keys={a.keys} />)}
        </Command.Group>
      </Command.List>
      <div className="flex items-center justify-end gap-3 border-t border-line bg-sunken/40 px-4 py-2.5 text-xs text-ink-3">
        <Count />
      </div>
      </div>
    </Command>
  );
}
