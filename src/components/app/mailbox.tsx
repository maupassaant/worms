"use client";
import { useState } from "react";
import { Check, Inbox } from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { dateFr } from "@/lib/format";
import { useAction } from "./buttons";
import { saveMailboxAction } from "@/app/actions";
import type { Mailbox } from "@/server/modules/mailbox";

const PROVIDERS = [{ key: "gmail", label: "Gmail" }, { key: "outlook", label: "Outlook" }, { key: "imap", label: "IMAP" }];

/**
 * La boîte mail du fonds : où Worms relève les decks. La connexion Gmail et Outlook viendra plus
 * tard ; la configuration est gardée dès maintenant.
 */
export function MailboxPanel({ value, imap, received }: { value: Mailbox; imap: string | null; received: { decks: number; last: string | null } }) {
  const { pending, run } = useAction();
  const [v, setV] = useState(value);
  const dirty = JSON.stringify(v) !== JSON.stringify(value);
  const connected = Boolean(imap);
  const save = () => run(() => saveMailboxAction({ provider: v.provider, address: v.address, folder: v.folder, read: v.read }), "Configuration de la boîte enregistrée.");
  const Read = ({ k, label, hint }: { k: keyof Mailbox["read"]; label: string; hint: string }) => (
    <label className="flex cursor-pointer items-start gap-2.5 py-1.5">
      <input type="checkbox" checked={v.read[k]} onChange={(e) => setV({ ...v, read: { ...v.read, [k]: e.target.checked } })} className="mt-0.5 size-3.5 accent-[var(--ink)]" />
      <span><span className="block text-sm text-ink">{label}</span><span className="block text-xs text-ink-3">{hint}</span></span>
    </label>
  );
  return (
    <section aria-labelledby="boite" className="rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex size-8 items-center justify-center rounded-md border border-line bg-sunken text-ink-2"><Inbox size={16} /></span>
        <div className="min-w-0 flex-1">
          <h2 id="boite" className="text-sm font-strong text-ink">Boîte mail du fonds</h2>
          <p className="text-xs text-ink-3">{connected ? `Relevée par IMAP · ${imap}` : value.savedAt ? `Configuration du ${dateFr(value.savedAt)} · connexion à venir` : "Les decks reçus par email arrivent dans Worms, rangés par société."}</p>
        </div>
        {connected ? <Badge tone="green" dot>Connectée</Badge> : <Badge dot>Non connectée</Badge>}
      </header>
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 px-5 py-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <div className="label mb-1.5">Fournisseur</div>
            <div className="inline-flex gap-0.5 rounded-md border border-line bg-sunken p-0.5">
              {PROVIDERS.map((p) => (
                <button key={p.key} type="button" onClick={() => setV({ ...v, provider: p.key })} aria-pressed={v.provider === p.key} className={cn("flex h-7.5 items-center gap-1.5 rounded-sm px-3 text-sm transition-base", v.provider === p.key ? "bg-raised font-strong text-ink shadow-1" : "text-ink-2 hover:text-ink")}>
                  {p.label}{p.key !== "imap" && <span className="text-2xs font-normal text-ink-3">bientôt</span>}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="label mb-1.5 block">Adresse relevée</span>
            <Input type="email" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} placeholder="deals@fonds.com" className="text-sm" />
          </label>
          <label className="block">
            <span className="label mb-1.5 block">Dossier ou libellé</span>
            <Input value={v.folder} onChange={(e) => setV({ ...v, folder: e.target.value })} placeholder="Deals" className="text-sm" />
          </label>
        </div>
        <div className="space-y-4">
          <div>
            <div className="label mb-1">Ce que Worms lit</div>
            <Read k="decks" label="Les pièces jointes" hint="Decks et data rooms en PDF, PPTX, XLSX, DOCX." />
            <Read k="links" label="Les liens de partage" hint="DocSend, Google Drive, Dropbox, quand le lien est ouvert." />
            <Read k="body" label="Le corps des messages" hint="Pour reconnaître la société et l'expéditeur." />
          </div>
          <div>
            <div className="label mb-1.5">Ce que Worms ne fait jamais</div>
            <ul className="space-y-1 text-sm text-ink-2">
              {["Envoyer un email depuis la boîte", "Supprimer ou déplacer un message", "Lire en dehors du dossier choisi"].map((x) => <li key={x} className="flex items-center gap-2"><Check size={13} className="shrink-0 text-ink-3" />{x}</li>)}
            </ul>
          </div>
          <div className="rounded-md border border-line bg-sunken/50 px-3.5 py-2.5 text-sm text-ink-2">
            {`${received.decks} message${received.decks > 1 ? "s" : ""} avec pièce reçu${received.decks > 1 ? "s" : ""}`}{received.last ? ` · dernier le ${dateFr(received.last)}` : ""}
          </div>
        </div>
      </div>
      <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <Button size="sm" variant="primary" disabled={!dirty} loading={pending} onClick={save}>Enregistrer</Button>
      </footer>
    </section>
  );
}
