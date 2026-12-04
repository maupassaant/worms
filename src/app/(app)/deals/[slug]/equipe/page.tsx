import { loadDeal } from "../data";
import { EmptyState, SectionTitle } from "@/components/ui";
import { DeepDiveList, TaskPanel } from "@/components/app/tasks";
import { Chat, Staffing, type Ref } from "@/components/app/team";
import { ContinueButton, ReopenButton } from "@/components/app/triage";
import { collab, deepDives } from "@/server/modules/workspace";
import { messages, staffOf } from "@/server/modules/dealflow";
import { FICHE_FIELDS, MEMO_SECTIONS, isWorked } from "@/lib/schemas";

export const metadata = { title: "Équipe" };

export default async function TeamPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string }> }) {
  const { slug } = await params;
  const { deal, analysis, user } = await loadDeal(slug);
  // L'équipe se forme quand le dossier passe le tri : pas de discussion sur un deck qu'on n'a pas retenu.
  if (!isWorked(deal.stage)) return <EmptyState title="L'équipe se forme en phase 1" action={deal.stage === "screening" ? <ContinueButton slug={slug} /> : <ReopenButton slug={slug} />}>Staffing, discussion et tâches s&apos;ouvrent quand le dossier passe le tri.</EmptyState>;
  const [c, dives, staff, msgs] = await Promise.all([collab(deal.id), deepDives(deal.id), staffOf(deal.id), messages(deal.id)]);
  const base = `/deals/${slug}`;
  const short = (v: string) => (v.length > 46 ? `${v.slice(0, 46)}…` : v);
  const refs: Ref[] = [
    { value: "deal", label: "Dossier", href: base },
    ...(analysis?.screening?.fiche ?? []).filter((f) => f.value).map((f) => ({ value: `fiche:${f.key}`, label: `${FICHE_FIELDS.find((x) => x.key === f.key)?.label} · ${short(f.value)}`, href: base })),
    ...(analysis?.screening?.red_flags ?? []).map((f) => ({ value: `flag:${f.id}`, label: `Point d'attention · ${f.title}`, href: base })),
    ...(analysis?.memo ? MEMO_SECTIONS.map((m) => ({ value: `memo:${m.key}`, label: `Mémo · ${m.label}`, href: `${base}/memo` })) : []),
  ];
  const targets = [{ value: "deal", label: "Dossier" }, ...refs.filter((r) => !r.value.startsWith("fiche:") && r.value !== "deal").map((r) => ({ value: r.value, label: r.label }))];
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0"><Chat slug={slug} me={user.id} staffed={staff.some((p) => p.id === user.id)} messages={msgs} refs={refs} initialRef={(await searchParams).ref} /></div>
        <div className="min-w-0 space-y-6">
          <Staffing slug={slug} staff={staff} team={c.team} me={user.id} />
          <TaskPanel slug={slug} tasks={c.tasks} team={staff.length ? staff : c.team} targets={targets} />
        </div>
      </div>
      {dives.length > 0 && (
        <section>
          <SectionTitle count={dives.length}>Points creusés</SectionTitle>
          <DeepDiveList items={dives} />
        </section>
      )}
    </div>
  );
}
