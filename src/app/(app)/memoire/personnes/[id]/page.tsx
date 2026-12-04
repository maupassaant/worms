import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Link2, Mail } from "lucide-react";
import { requireUser } from "@/server/auth";
import { personRecord } from "@/server/modules/memory";
import { Avatar, Badge } from "@/components/ui";
import { ActivityList, KnownBy, NoteForm, RecordTabs } from "@/components/app/memory";
import { dateFr } from "@/lib/format";

export const metadata = { title: "Fiche personne" };

/** Une personne survit aux dossiers : ses sociétés, qui la connaît dans l'équipe, qui a travaillé avec elle. */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const rec = await personRecord(user, id);
  if (!rec) notFound();
  const { person: p } = rec;
  return (
    <div className="space-y-6">
      <Link href="/memoire/personnes" className="inline-flex items-center gap-1 text-sm text-ink-3 transition-base hover:text-ink"><ChevronLeft size={14} />Toutes les personnes</Link>
      <header className="flex items-start gap-4">
        <Avatar name={p.name} size={48} />
        <div className="min-w-0">
          <h1 className="text-2xl font-strong text-ink">{p.name}</h1>
          <p className="mt-1 text-[15px] text-ink-2">{[p.role || p.companies[0]?.role, p.companies.map((c) => c.name).join(", ")].filter(Boolean).join(" · ")}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {p.tags.map((t) => <Badge key={t}>{t}</Badge>)}
            {p.email && <a href={`mailto:${p.email}`} className="inline-flex h-5 items-center gap-1 rounded-full border border-line px-2 text-2xs text-ink-2 hover:text-ink"><Mail size={10} />{p.email}</a>}
            {p.linkedin && <a href={p.linkedin} target="_blank" rel="noreferrer" className="inline-flex h-5 items-center gap-1 rounded-full border border-line px-2 text-2xs text-ink-2 hover:text-ink"><Link2 size={10} />LinkedIn</a>}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(300px,380px)_1fr]">
        <aside className="space-y-4">
          <section className="rounded-xl border border-line bg-surface px-5 py-4">
            <h2 className="label mb-3">Sociétés</h2>
            <ul className="space-y-2.5">
              {p.companies.map((c) => (
                <li key={c.slug} className="flex items-center justify-between gap-3">
                  <Link href={`/memoire/societes/${c.slug}`} className="min-w-0 text-sm text-ink hover:underline">{c.name}<span className="block text-xs text-ink-3">{c.role}</span></Link>
                  {c.founder && <Badge>Fondateur</Badge>}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-line bg-surface px-5 py-4">
            <h2 className="label mb-3">Qui la connaît</h2>
            <KnownBy personId={p.id} me={user.id} known={p.knownBy} />
          </section>
          <section className="rounded-xl border border-line bg-surface px-5 py-4">
            <h2 className="label mb-3">A travaillé sur ses dossiers</h2>
            {rec.workedOn.length === 0 ? <p className="text-sm text-ink-3">Personne pour l&apos;instant.</p> : (
              <ul className="space-y-2.5">{rec.workedOn.map((w) => <li key={w.id} className="flex items-center gap-2.5"><Avatar name={w.name} size={24} /><div><div className="text-sm text-ink">{w.name}</div><div className="text-xs text-ink-3">{w.title}</div></div></li>)}</ul>
            )}
          </section>
        </aside>
        <RecordTabs
          tabs={[
            { key: "activite", label: "Activité", content: <ActivityList rows={rec.activity} /> },
            {
              key: "notes", label: "Notes", count: rec.notes.length,
              content: (
                <div className="space-y-4 p-4">
                  <NoteForm personId={p.id} />
                  {rec.notes.length === 0 ? <p className="py-4 text-center text-sm text-ink-3">Aucune note.</p> : (
                    <ul className="divide-y divide-line">{rec.notes.map((n) => <li key={n.id} className="py-3"><p className="text-sm leading-6 whitespace-pre-line text-ink">{n.text}</p><div className="mt-1 text-xs text-ink-3">{n.by} · {dateFr(n.at)}</div></li>)}</ul>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
