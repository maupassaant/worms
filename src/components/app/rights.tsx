"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Check, CircleAlert, Copy, Lock, UserPlus, X } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ROLE_LABEL } from "@/lib/format";
import { DECISION_RIGHTS, FIXED_RIGHTS, TEAM_ROLES, type Rights, type TeamRole } from "@/lib/rights";
import { inviteMemberAction, setRightAction } from "@/app/actions";
import { useApp } from "./providers";

/**
 * Droits par rôle : deux lignes fixes, quatre droits de décision. Un partner coche ou décoche ;
 * la colonne Partner reste cochée, pour que personne ne s'enferme dehors.
 */
export function RightsMatrix({ rights: initial, canEdit, counts }: { rights: Rights; canEdit: boolean; counts: Record<string, number> }) {
  const { toast } = useApp();
  const [rights, setRights] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const toggle = async (right: keyof Rights, role: TeamRole) => {
    const on = !rights[right].includes(role);
    setBusy(`${right}:${role}`);
    const r = await setRightAction(right, role, on);
    setBusy(null);
    if (!r.ok) return toast(r.error, "error");
    setRights(r.data as Rights);
  };
  const cell = "px-3 py-3 text-center";
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-1">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="px-5 py-3 font-normal text-ink-3">Droit</th>
            {TEAM_ROLES.map((r) => <th key={r} className={cn(cell, "font-strong text-ink")}>{ROLE_LABEL[r]}<span className="tnum block text-2xs font-normal text-ink-3">{counts[r] ?? 0} {(counts[r] ?? 0) > 1 ? "personnes" : "personne"}</span></th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {FIXED_RIGHTS.map((f) => (
            <tr key={f.label}>
              <td className="px-5 py-3"><span className="text-ink">{f.label}</span><span className="block text-xs text-ink-3">{f.hint}</span></td>
              {TEAM_ROLES.map((r) => <td key={r} className={cell}><Mark on={f.roles.includes(r)} locked /></td>)}
            </tr>
          ))}
          {DECISION_RIGHTS.map((d) => (
            <tr key={d.key}>
              <td className="px-5 py-3"><span className="text-ink">{d.label}</span><span className="block text-xs text-ink-3">{d.hint}</span></td>
              {TEAM_ROLES.map((r) => {
                const on = rights[d.key].includes(r);
                const locked = !canEdit || r === "partner";
                return (
                  <td key={r} className={cell}>
                    {locked ? <Mark on={on} locked /> : (
                      <button type="button" role="checkbox" aria-checked={on} aria-label={`${d.label} : ${ROLE_LABEL[r]}`} disabled={busy !== null} onClick={() => void toggle(d.key, r)} className={cn("inline-flex size-5 items-center justify-center rounded-xs border transition-base disabled:opacity-60", on ? "border-ink bg-ink text-ink-inverse" : "border-line-strong bg-raised hover:border-ink-3")}>
                        {on && <Check size={12} strokeWidth={3} />}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Mark({ on, locked }: { on: boolean; locked?: boolean }) {
  return on
    ? <span className="inline-flex size-5 items-center justify-center text-ink-2" aria-label="Oui" title={locked ? "Droit fixe" : undefined}><Check size={14} strokeWidth={2.5} /></span>
    : <span className="inline-flex size-5 items-center justify-center text-ink-3" aria-label="Non">–</span>;
}

/** Inviter un membre : le compte est créé, le mot de passe provisoire s'affiche une seule fois. */
export function InviteButton() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", role: "analyste", title: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const close = () => { setOpen(false); setF({ name: "", email: "", role: "analyste", title: "" }); setError(null); setDone(null); setCopied(false); };
  const submit = async () => {
    setBusy(true); setError(null);
    const r = await inviteMemberAction(f);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setDone({ email: f.email.trim().toLowerCase(), password: r.data!.password });
  };
  const label = "mb-1.5 block text-sm font-strong text-ink-2";
  return (
    <>
      <Button onClick={() => setOpen(true)}><UserPlus size={15} /> Inviter un membre</Button>
      <Dialog.Root open={open} onOpenChange={(o) => !o && !busy && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
          <Dialog.Content aria-describedby={undefined} className="fixed top-[12vh] left-1/2 z-50 w-[min(460px,calc(100vw-24px))] -translate-x-1/2 animate-pop-in rounded-xl border border-line bg-surface shadow-3">
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
              <Dialog.Title className="text-lg text-ink">{done ? "Compte créé" : "Inviter un membre"}</Dialog.Title>
              <Dialog.Close className="rounded-sm p-1.5 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Fermer"><X size={18} /></Dialog.Close>
            </div>
            {done ? (
              <div className="space-y-4 px-6 pb-6">
                <p className="text-sm text-ink-2">Transmettez ces accès à la personne. Le mot de passe provisoire ne sera plus affiché ; elle le change dans Sécurité.</p>
                <dl className="space-y-2 rounded-lg border border-line bg-sunken px-4 py-3 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-ink-3">Adresse</dt><dd className="truncate text-ink">{done.email}</dd></div>
                  <div className="flex items-center justify-between gap-3"><dt className="text-ink-3">Mot de passe provisoire</dt><dd className="flex items-center gap-2"><code className="font-mono text-ink">{done.password}</code><button type="button" onClick={() => { void navigator.clipboard?.writeText(done.password); setCopied(true); }} className="rounded-sm p-1 text-ink-3 transition-base hover:bg-hover hover:text-ink" aria-label="Copier le mot de passe">{copied ? <Check size={13} className="text-green" /> : <Copy size={13} />}</button></dd></div>
                </dl>
                <div className="flex justify-end"><Button variant="primary" onClick={close}>Terminé</Button></div>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
                <div className="space-y-4 px-6 pb-6">
                  <div><label htmlFor="inv-name" className={label}>Prénom et nom</label><Input id="inv-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" required /></div>
                  <div><label htmlFor="inv-email" className={label}>Adresse email</label><Input id="inv-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="off" required /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label htmlFor="inv-role" className={label}>Rôle</label><Select id="inv-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{[...TEAM_ROLES, "invite"].map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></div>
                    <div><label htmlFor="inv-title" className={label}>Fonction (facultatif)</label><Input id="inv-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoComplete="off" /></div>
                  </div>
                  {f.role === "invite" && <p className="flex items-center gap-2 text-xs text-ink-3"><Lock size={12} />Un invité ne voit que les dossiers qu&apos;on lui ouvre.</p>}
                  {error && <p className="flex items-start gap-2 rounded-md border border-risk-line bg-risk-tint px-3 py-2 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p>}
                </div>
                <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
                  <Button type="button" variant="secondary" onClick={close} disabled={busy}>Annuler</Button>
                  <Button type="submit" variant="primary" loading={busy} disabled={!f.name.trim() || !f.email.trim()}>Créer le compte</Button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
