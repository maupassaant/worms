import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { pageTexts } from "@/server/ingest";
import { buttonClass } from "@/components/ui";
import { ShareButton } from "./share";

type Doc = { id: string; filename: string; format: string; pages: number };

/** Le deck, lisible sur place : le PDF dans la page, ou le texte de chaque diapositive. */
export async function DeckViewer({ slug, doc }: { slug: string; doc: Doc }) {
  const pdf = doc.format === "pdf";
  const slides = pdf ? null : [...(await pageTexts(doc.id)).entries()].sort((a, b) => a[0] - b[0]);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg text-ink">Deck</h2>
          <p className="tnum truncate text-sm text-ink-3">{doc.filename} · {doc.pages} p.</p>
        </div>
        <div className="flex gap-2">
          <ShareButton kind="doc" id={doc.id} />
          <Link href={`/deals/${slug}/documents`} className={buttonClass({ variant: "secondary", size: "sm" })}>Voir dans les documents</Link>
          <a href={`/api/documents/${doc.id}/file`} target="_blank" rel="noreferrer" className={buttonClass({ variant: "secondary", size: "sm" })}><ExternalLink size={13} /> {pdf ? "Ouvrir le PDF" : "Télécharger"}</a>
        </div>
      </div>
      {pdf ? (
        <div className="overflow-hidden rounded-lg border border-line bg-sunken shadow-1">
          <iframe src={`/api/documents/${doc.id}/file#view=FitH&pagemode=thumbs`} title={`Deck : ${doc.filename}`} className="block h-[78vh] min-h-[480px] w-full" />
        </div>
      ) : (
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {slides!.map(([n, p]) => (
            <li key={n} className="rounded-lg border border-line bg-surface p-4 shadow-1">
              <div className="label mb-2">{p.label || `Diapositive ${n}`}</div>
              <p className="line-clamp-[12] text-sm leading-6 whitespace-pre-line text-ink-2">{p.text}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
