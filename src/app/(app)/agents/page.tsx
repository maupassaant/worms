import { requireUser } from "@/server/auth";
import { AgentMark } from "@/components/logo";

export const metadata = { title: "Worm Agents" };

/** Worm Agents : l'intention, en une phrase technique. Aucun agent ne tourne encore (D103). */
export default async function AgentsPage() {
  await requireUser();
  const delay = (ms: number) => ({ animationDelay: `${ms}ms` });
  return (
    <div className="-mx-5 -mt-10 -mb-28 flex min-h-[calc(100dvh-44px)] flex-col items-center justify-center px-5 pt-[4vh] pb-[14vh] text-center sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10 2xl:-mx-14 2xl:px-14">
      <div className="animate-fade-up"><AgentMark size={52} /></div>
      <h1 style={delay(80)} className="animate-fade-up mt-7 font-serif text-[clamp(32px,4.4vw,46px)] leading-[1.12] tracking-[-0.015em] text-ink">Worm Agents</h1>
      <p style={delay(160)} className="animate-fade-up mt-5 max-w-[52ch] text-[17px] leading-7 text-balance text-ink-2">
        Agents intégrés à Worms, branchés sur les données du fonds : dossiers, documents, emails, reportings. Ils exécutent les analyses et les tâches récurrentes, sur un événement ou à date fixe. Chaque sortie est validée par une personne.
      </p>
    </div>
  );
}
