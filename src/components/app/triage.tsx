"use client";
import { useState } from "react";
import { Dialog, Popover } from "radix-ui";
import { ArrowRight, RotateCcw, X } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { followDeal, postponeDeal, rejectDeal, setStage } from "@/app/actions";
import { REJECT_REASONS } from "@/lib/stages";
import { useAction } from "./buttons";
import { Worm, type Trail } from "./worm";

/**
 * Rejet : un motif, puis, si l'équipe veut revoir la société, la condition et la date de relance.
 * Le dossier rejoint la base des rejets ; la mémoire du fonds garde le reste.
 */
export function RejectButton({ slug, compact, onDone }: { slug: string; compact?: boolean; onDone?: () => void }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [condition, setCondition] = useState("");
  const [date, setDate] = useState("");
  const reset = (o: boolean) => { setOpen(o); if (!o) { setReason(""); setOther(""); setCondition(""); setDate(""); } };
  const reject = () => run(() => rejectDeal(slug, reason, { condition, followUpAt: date || null }), "Dossier rejeté.", () => { reset(false); onDone?.(); });
  return (
    <Popover.Root open={open} onOpenChange={reset}>
      <Popover.Trigger asChild>
        {compact ? (
          <button type="button" aria-label="Rejeter" title="Rejeter" className="flex size-7 items-center justify-center rounded-sm border border-line bg-raised text-ink-2 shadow-1 transition-base hover:border-risk-line hover:text-risk"><X size={14} /></button>
        ) : (
          <Button variant="secondary" loading={pending}><X size={15} /> Rejeter</Button>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="animate-pop-in z-50 w-[340px] rounded-lg border border-line bg-raised p-2 shadow-3" onClick={(e) => e.stopPropagation()}>
          {!reason ? (
            <>
              <div className="label px-2 pt-1 pb-1.5">Motif du rejet</div>
              <div className="grid grid-cols-2 gap-0.5">
                {REJECT_REASONS.map((r) => (
                  <button key={r} type="button" onClick={() => setReason(r)} className="truncate rounded-sm px-2 py-1.5 text-left text-sm text-ink transition-base hover:bg-hover" title={r}>{r}</button>
                ))}
              </div>
              <form className="mt-1 flex gap-1.5 border-t border-line pt-2" onSubmit={(e) => { e.preventDefault(); if (other.trim()) setReason(other.trim()); }}>
                <Input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Autre motif" aria-label="Autre motif de rejet" maxLength={200} className="h-8 text-sm" />
                <Button type="submit" size="sm" disabled={!other.trim()}>OK</Button>
              </form>
            </>
          ) : (
            <form className="space-y-3 p-1.5" onSubmit={(e) => { e.preventDefault(); reject(); }}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-strong text-ink">{reason}</span>
                <button type="button" onClick={() => setReason("")} className="text-xs text-ink-3 transition-base hover:text-ink">Changer</button>
              </div>
              <label className="block">
                <span className="label mb-1 block">Condition pour revoir</span>
                <Input value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="À 50 k€ de revenu mensuel" maxLength={200} className="h-8 text-sm" />
              </label>
              <label className="block">
                <span className="label mb-1 block">Relancer le</span>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 text-sm" />
              </label>
              <Button type="submit" variant="primary" size="sm" loading={pending} className="w-full">Rejeter</Button>
            </form>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function ContinueButton({ slug, compact }: { slug: string; compact?: boolean }) {
  const { pending, run } = useAction();
  const go = () => run(() => setStage(slug, "phase1"), "Dossier passé en phase 1.");
  if (compact) return <button type="button" disabled={pending} onClick={go} aria-label="Continuer" title="Continuer : phase 1" className="flex size-7 items-center justify-center rounded-sm bg-ink text-ink-inverse shadow-1 transition-base hover:opacity-90 disabled:opacity-50"><ArrowRight size={14} /></button>;
  return <Button variant="primary" loading={pending} onClick={go}>Continuer <ArrowRight size={15} /></Button>;
}

export function ReopenButton({ slug, size = "md" }: { slug: string; size?: "sm" | "md" }) {
  const { pending, run } = useAction();
  return <Button size={size} loading={pending} onClick={() => run(() => setStage(slug, "screening"), "Dossier rouvert.")}><RotateCcw size={14} /> Rouvrir</Button>;
}

/**
 * La décision du dossier, à droite de l'en-tête.
 *  - Deck reçu : rejeter ou continuer, rien d'autre.
 *  - Ensuite : le ver du parcours, cliquable pour changer d'étape, et le rejet en retrait.
 *  - Rejeté : le motif, et la réouverture.
 */
export function Decision({ slug, stage, trail, reject }: { slug: string; stage: string; trail: Trail; reject: { reason: string; by: string | null; days: number } | null }) {
  if (stage === "passed")
    return (
      <div className="flex items-center gap-3">
        <div className="text-right">
          <div className="text-sm font-strong text-ink">Rejeté · {reject?.reason || "sans motif"}</div>
          <div className="tnum text-xs text-ink-3">{[reject?.by, reject ? `il y a ${reject.days} j` : ""].filter(Boolean).join(" · ")}</div>
        </div>
        <ReopenButton slug={slug} />
      </div>
    );
  if (stage === "screening")
    return (
      <div className="flex items-center gap-2">
        <RejectButton slug={slug} />
        <ContinueButton slug={slug} />
      </div>
    );
  const current = trail[trail.length - 1];
  return (
    <div className="flex items-center gap-4">
      <div className="flex flex-col items-end gap-1.5">
        {/* L'étape se change depuis le menu à côté du nom ; ici, le parcours et le temps passé. */}
        <Worm trail={trail} />
        <div className="tnum text-xs text-ink-3">{current?.days ?? 0} j à cette étape</div>
      </div>
      <RejectButton slug={slug} />
    </div>
  );
}

export type DecisionKind = "suivre" | "reporter" | "rejeter";
const TITLE: Record<DecisionKind, string> = { suivre: "À suivre", reporter: "Reporter", rejeter: "Rejeter" };
const OTHER = "__autre";
const tomorrow = () => new Date(Date.now() + 864e5).toISOString().slice(0, 10);

/**
 * Les trois décisions du menu d'étape.
 *  - À suivre : on garde un œil, sans trancher ; condition pour revoir et relance facultatives.
 *  - Reporter : la décision attend une date ; le dossier revient dans les priorités ce jour-là.
 *  - Rejeter : un motif, et de quoi revoir la société plus tard.
 */
export function DecisionDialog({ slug, name, kind, onClose }: { slug: string; name: string; kind: DecisionKind | null; onClose: () => void }) {
  const { pending, run } = useAction();
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [note, setNote] = useState("");
  const [condition, setCondition] = useState("");
  const [date, setDate] = useState("");
  const close = () => { setReason(""); setOther(""); setNote(""); setCondition(""); setDate(""); onClose(); };
  const motive = reason === OTHER ? other.trim() : reason;
  const valid = kind === "rejeter" ? Boolean(motive) : kind === "reporter" ? Boolean(date) : true;
  const submit = () => {
    if (!kind || !valid) return;
    if (kind === "suivre") run(() => followDeal(slug, { note, condition, followUpAt: date || null }), `${name} : à suivre.`, close);
    else if (kind === "reporter") run(() => postponeDeal(slug, { until: date, reason: motive, note }), "Décision reportée.", close);
    else run(() => rejectDeal(slug, motive, { condition, followUpAt: date || null }), "Dossier rejeté.", close);
  };
  const field = "label mb-1.5 block";
  return (
    <Dialog.Root open={kind !== null} onOpenChange={(o) => !o && !pending && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby={undefined} className="fixed top-[14vh] left-1/2 z-50 w-[min(460px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface shadow-3">
          <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
              <Dialog.Title className="text-lg text-ink">{kind ? TITLE[kind] : ""} <span className="text-ink-3">· {name}</span></Dialog.Title>
              <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
            </div>
            <div className="space-y-4 px-6 pb-6">
              {kind !== "suivre" && (
                <div>
                  <label htmlFor="dc-reason" className={field}>Motif{kind === "reporter" ? " (facultatif)" : ""}</label>
                  <Select id="dc-reason" value={reason} onChange={(e) => setReason(e.target.value)} required={kind === "rejeter"}>
                    <option value="">{kind === "rejeter" ? "Choisir un motif" : "Sans motif"}</option>
                    {REJECT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                    <option value={OTHER}>Autre motif…</option>
                  </Select>
                  {reason === OTHER && <Input autoFocus value={other} onChange={(e) => setOther(e.target.value)} maxLength={200} placeholder="Motif" aria-label="Autre motif" className="mt-2" />}
                </div>
              )}
              {kind !== "reporter" && (
                <div>
                  <label htmlFor="dc-cond" className={field}>Condition pour revoir</label>
                  <Input id="dc-cond" value={condition} onChange={(e) => setCondition(e.target.value)} maxLength={200} placeholder="À 50 k€ de revenu mensuel" />
                </div>
              )}
              <div>
                <label htmlFor="dc-date" className={field}>{kind === "reporter" ? "À revoir le" : "Relancer le (facultatif)"}</label>
                <Input id="dc-date" type="date" min={tomorrow()} value={date} onChange={(e) => setDate(e.target.value)} required={kind === "reporter"} className="w-48" />
              </div>
              {kind !== "rejeter" && (
                <div>
                  <label htmlFor="dc-note" className={field}>Note (facultative)</label>
                  <Textarea id="dc-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="w-full resize-none" />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
              <Button type="button" variant="secondary" onClick={close} disabled={pending}>Annuler</Button>
              <Button type="submit" variant="primary" loading={pending} disabled={!valid}>{kind ? TITLE[kind] : ""}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
