import Link from "next/link";
import { ArrowUpRight, Check, CircleHelp, X } from "lucide-react";
import { loadDeal } from "../data";
import { Badge, Card, EmptyState, Stat } from "@/components/ui";
import { Sources } from "@/components/app/source";
import { PendingAnalysis } from "@/components/app/pending";
import { CLAIM_LABEL } from "@/lib/format";

export const metadata = { title: "Recoupement" };
const CATEGORY = { finance: "Finance", clients: "Clients", equipe: "Équipe", impact: "Impact", marche: "Marché" } as const;

export default async function VerificationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { analysis } = await loadDeal((await params).slug);
  if (!analysis?.screening) return <PendingAnalysis what="Recoupement externe" />;
  const claims = [...analysis.claims].sort((a, b) => ["contredite", "non_verifiable", "confirmee"].indexOf(a.status) - ["contredite", "non_verifiable", "confirmee"].indexOf(b.status));
  if (claims.length === 0) return <EmptyState title="Aucune affirmation recoupée pour cette version">Le recoupement se lance avec l&apos;analyse, dès qu&apos;un modèle est connecté.</EmptyState>;
  const n = (s: string) => claims.filter((c) => c.status === s).length;
  return (
    <div className="space-y-8">
      <Card className="p-6">
        <div className="grid grid-cols-3 gap-6">
          <Stat label="Contredites" value={n("contredite")} tone={n("contredite") ? "risk" : undefined} />
          <Stat label="Non vérifiables" value={n("non_verifiable")} />
          <Stat label="Confirmées" value={n("confirmee")} tone={n("confirmee") ? "green" : undefined} />
        </div>
      </Card>
      <div className="space-y-3">
        {claims.map((c) => (
          <Card key={c.id} className="show-src p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-strong text-ink">« {c.claim} »</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge>{CATEGORY[c.category]}</Badge>
                  <Sources sources={c.deck_source ? [c.deck_source] : []} required />
                </div>
              </div>
              <Badge tone={c.status === "confirmee" ? "green" : c.status === "contredite" ? "risk" : "neutral"}>
                {c.status === "confirmee" ? <Check size={11} /> : c.status === "contredite" ? <X size={11} /> : <CircleHelp size={11} />} {CLAIM_LABEL[c.status]}
              </Badge>
            </div>
            <p className="mt-3 max-w-[84ch] text-sm leading-6 text-ink-2">{c.explanation}</p>
            {c.external.length > 0 && (
              <ul className="mt-4 space-y-2">
                {c.external.map((e, i) => (
                  <li key={i} className="rounded-md border border-line bg-raised px-4 py-3">
                    <p className="text-sm leading-6 text-ink">« {e.excerpt} »</p>
                    <Link href={e.url} target={e.url.startsWith("/") ? undefined : "_blank"} className="mt-1.5 inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink hover:underline">
                      {e.title} · {e.publisher} · {e.date} <ArrowUpRight size={12} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
