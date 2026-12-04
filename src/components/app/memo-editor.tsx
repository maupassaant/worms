"use client";
import { useState } from "react";
import { Pencil, RefreshCw } from "lucide-react";
import type { MemoBlock } from "@/lib/schemas";
import type { MemoSectionKey } from "@/lib/schemas";
import { hasFigure } from "@/lib/stages";
import { Button, Card, Skeleton, Textarea } from "@/components/ui";
import { Sources } from "./source";
import { DeepDiveButton, useAction } from "./buttons";
import { regenerateMemoSection, saveMemoSection } from "@/app/actions";
import { cn } from "@/lib/cn";

export type MemoSectionView = { key: MemoSectionKey; label: string; blocks: MemoBlock[]; editedBy: string | null };

export function Blocks({ blocks }: { blocks: MemoBlock[] }) {
  return (
    <div className="space-y-3.5">
      {blocks.map((b, i) => (
        <p key={i} data-src className={cn("max-w-[70ch] text-[15px] leading-[27px] text-ink", b.bullet && "relative pl-4")}>
          {b.bullet && <span className="absolute top-[12px] left-0 size-1 rounded-full bg-ink-3" />}
          {b.text}{" "}
          {/* La source apparaît au survol du paragraphe. Un bloc chiffré sans source reste signalé. */}
          <Sources sources={b.sources} required={hasFigure(b.text)} />
        </p>
      ))}
    </div>
  );
}

function Section({ s, slug, first }: { s: MemoSectionView; slug: string; first: boolean }) {
  const { pending, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [regen, setRegen] = useState(false);
  return (
    <section id={s.key} data-src className="scroll-mt-6 border-b border-line py-8 last:border-0">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h2 className={cn("text-ink", first ? "text-lg" : "text-md")}>{s.label}</h2>
          {s.editedBy && <p className="mt-0.5 text-xs text-ink-3">Modifiée par {s.editedBy}</p>}
        </div>
        <div className="on-hover flex shrink-0 items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setText(s.blocks.map((b) => (b.bullet ? "- " : "") + b.text).join("\n\n")); setEditing(true); }}><Pencil size={13} /> Éditer</Button>
          <Button size="sm" variant="ghost" loading={regen || pending} onClick={() => { setRegen(true); run(() => regenerateMemoSection(slug, s.key), undefined, () => setRegen(false)); setTimeout(() => setRegen(false), 20000); }}><RefreshCw size={13} /> Régénérer</Button>
          <DeepDiveButton slug={slug} target={`memo:${s.key}`} />
        </div>
      </div>
      {editing ? (
        <div className="space-y-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(18, Math.max(6, text.split("\n").length + 2))} aria-label={`Texte de la section ${s.label}`} />
          <div className="flex gap-2">
            <Button size="sm" variant="primary" loading={pending} onClick={() => run(() => saveMemoSection(slug, s.key, text), "Section enregistrée.", () => setEditing(false))}>Enregistrer</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Annuler</Button>
          </div>
        </div>
      ) : regen ? (
        <div className="space-y-2.5"><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-10/12" /></div>
      ) : (
        <Blocks blocks={s.blocks} />
      )}
    </section>
  );
}

export function MemoEditor({ slug, sections }: { slug: string; sections: MemoSectionView[] }) {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[200px_1fr]">
      <nav className="top-6 hidden h-fit lg:sticky lg:block" aria-label="Sections du mémo">
        <div className="label mb-2">Sommaire</div>
        <ul className="space-y-0.5">
          {sections.map((s) => <li key={s.key}><a href={`#${s.key}`} className="block rounded-sm px-2 py-1 text-sm text-ink-2 transition-base hover:bg-hover hover:text-ink">{s.label}</a></li>)}
        </ul>
      </nav>
      <div className="min-w-0">
        <Card className="px-7">
          {sections.map((s, i) => <Section key={s.key + s.blocks.length + (s.editedBy ?? "")} s={s} slug={slug} first={i === 0} />)}
        </Card>
      </div>
    </div>
  );
}
