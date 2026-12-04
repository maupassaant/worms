import { CalendarDays, Contact, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui";

/** Les autres branchements, dits simplement : ce que ça apporte, et où on en est. */
export function OtherConnectors({ live }: { live: boolean }) {
  const rows = [
    { icon: Sparkles, name: "Analyse IA", what: "Lit les decks et les pièces, rédige la synthèse et le mémo, toujours avec ses sources.", state: live ? "Connectée" : "Mode démonstration", on: live },
    { icon: CalendarDays, name: "Agenda et réunions", what: "Range les notes d'appel dans le bon dossier.", state: "À venir", on: false },
    { icon: Contact, name: "CRM", what: "Reprend les sociétés et les contacts déjà suivis par le fonds.", state: "À venir", on: false },
  ];
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {rows.map((r) => (
        <li key={r.name} className="flex items-center gap-3 px-5 py-3.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-sunken text-ink-2"><r.icon size={15} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-strong text-ink">{r.name}</div>
            <div className="text-xs text-ink-3">{r.what}</div>
          </div>
          {r.on ? <Badge tone="green" dot>{r.state}</Badge> : <Badge>{r.state}</Badge>}
        </li>
      ))}
    </ul>
  );
}
