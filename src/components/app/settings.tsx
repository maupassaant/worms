"use client";
/** Paramètres du compte : chaque réglage s'enregistre et prend effet tout de suite dans l'app. */
import { useState, useTransition } from "react";
import { switchLocale } from "./i18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Lock, Plus, X } from "lucide-react";
import { Avatar, Badge, Button, buttonClass, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { changeMyPassword, renameFundAction, saveMyProfile, savePrefs } from "@/app/actions";
import { applyTheme, type ThemePref } from "./theme";
import { useApp } from "./providers";

function Panel({ title, hint, children, footer }: { title: string; hint?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface shadow-1">
      <header className="border-b border-line px-5 py-4">
        <h2 className="text-md font-strong text-ink">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-ink-3">{hint}</p>}
      </header>
      <div className="px-5 py-5">{children}</div>
      {footer && <footer className="flex items-center justify-end gap-3 border-t border-line bg-sunken/40 px-5 py-3">{footer}</footer>}
    </section>
  );
}
const Field = ({ id, label, children, aside }: { id: string; label: string; children: React.ReactNode; aside?: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center sm:gap-4">
    <label htmlFor={id} className="text-sm text-ink-2">{label}</label>
    <div className="flex min-w-0 items-center gap-2">{children}{aside}</div>
  </div>
);

function useSave() {
  const { toast } = useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const save = (fn: () => Promise<{ ok: boolean; error?: string }>, done = "Enregistré.", after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast(r.error ?? "Enregistrement impossible.", "error");
      toast(done);
      after?.();
      router.refresh();
    });
  return { pending, save };
}

/* --------------------------------- Mon profil --------------------------------- */
export function ProfileForm({ name, title, email, role, org, canRename, avatarUrl, lang, tz, timezones }: { name: string; title: string; email: string; role: string; org: string; canRename: boolean; avatarUrl: string; lang: "fr" | "en"; tz: string; timezones: [string, string][] }) {
  const [f, setF] = useState({ name, title, lang, tz });
  const [photo, setPhoto] = useState(avatarUrl);
  const [uploading, setUploading] = useState(false);
  const { pending, save } = useSave();
  const { toast } = useApp();
  const router = useRouter();
  const dirty = f.name.trim() !== name || f.title.trim() !== title || f.lang !== lang || f.tz !== tz;
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) return toast("La photo dépasse 3 Mo.", "error");
    setUploading(true);
    const body = new FormData(); body.append("photo", file);
    const r = await fetch("/api/avatars", { method: "POST", body });
    const j = await r.json().catch(() => ({}));
    setUploading(false);
    if (!r.ok) return toast(j.error ?? "Envoi impossible.", "error");
    setPhoto(j.url); toast("Photo enregistrée."); router.refresh();
  };
  const removePhoto = async () => { const r = await fetch("/api/avatars", { method: "DELETE" }); if (r.ok) { setPhoto(""); toast("Photo retirée."); router.refresh(); } };
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(() => saveMyProfile(f), "Profil enregistré.", () => { if (f.lang !== lang) void switchLocale(f.lang); }); }} className="space-y-6">
      <section className="rounded-lg border border-line bg-surface shadow-1">
        <div className="flex flex-wrap items-center gap-4 px-5 py-5">
          <Avatar name={f.name || name} size={56} src={photo} />
          <div className="min-w-0 flex-1"><p className="truncate text-lg text-ink">{f.name || name}</p><Badge className="mt-1">{role}</Badge></div>
        </div>
        <dl className="grid grid-cols-1 border-t border-line sm:grid-cols-2">
          <div className="px-5 py-3.5"><dt className="text-xs text-ink-3">Organisation</dt><dd className="mt-0.5 text-sm text-ink">{canRename ? <FundName value={org} /> : org}</dd></div>
          <div className="border-line px-5 py-3.5 max-sm:border-t sm:border-l"><dt className="text-xs text-ink-3">Adresse e-mail</dt><dd className="mt-0.5 truncate text-sm text-ink">{email}</dd></div>
        </dl>
      </section>
      <Panel title="Identité">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={f.name || name} size={48} src={photo} />
            <div className="flex flex-wrap items-center gap-2">
              <label className={cn(buttonClass({ variant: "secondary", size: "sm" }), "cursor-pointer", uploading && "pointer-events-none opacity-60")}>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
                {uploading ? "Envoi…" : "Changer la photo"}
              </label>
              {photo && <Button type="button" variant="ghost" size="sm" onClick={() => void removePhoto()}>Retirer</Button>}
            </div>
            <p className="w-full text-xs text-ink-3">JPG, PNG ou WebP, 3 Mo maximum.</p>
          </div>
          <Field id="pf-name" label="Prénom et nom"><Input id="pf-name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></Field>
          <Field id="pf-title" label="Fonction"><Input id="pf-title" value={f.title} maxLength={80} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Associate, Partner…" /></Field>
          <div>
            <Field id="pf-email" label="Adresse e-mail" aside={<Lock size={13} className="shrink-0 text-ink-3" aria-label="Géré par l'administration du fonds" />}><Input id="pf-email" value={email} readOnly disabled /></Field>
            <p className="mt-1 text-xs text-ink-3 sm:pl-[176px]">L&apos;adresse utilisée pour vous connecter.</p>
          </div>
        </div>
      </Panel>
      <Panel title="Préférences de travail">
        <div className="space-y-4">
          <Field id="pf-lang" label="Langue"><Select id="pf-lang" value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value as "fr" | "en" })}><option value="fr">Français</option><option value="en">English</option></Select></Field>
          <Field id="pf-tz" label="Fuseau horaire"><Select id="pf-tz" value={f.tz} onChange={(e) => setF({ ...f, tz: e.target.value })}>{timezones.map(([z, l]) => <option key={z} value={z}>{l}</option>)}</Select></Field>
        </div>
      </Panel>
      <Panel title="Rôle et accès">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-2">Votre rôle est <span className="font-strong text-ink">{role}</span>. Les droits sont gérés par les administrateurs de {org}.</p>
          <Link href="/fund/team" className={buttonClass({ variant: "secondary", size: "sm" })}>Voir l&apos;équipe</Link>
        </div>
      </Panel>
      {dirty && <div className="sticky bottom-4 z-10 flex animate-pop-in flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-3 shadow-2">
        <span className="text-sm text-ink-3">Vos changements concernent uniquement votre compte.</span>
        <Button type="submit" variant="brand" disabled={!f.name.trim()} loading={pending}>Enregistrer les modifications</Button>
      </div>}
    </form>
  );
}

/* ------------------------------ Notifications ------------------------------ */
const KINDS: { key: string; label: string; hint: string; roles?: string[] }[] = [
  { key: "mention", label: "Demandes en message", hint: "Les messages qui vous mentionnent, avec le dossier cité." },
  { key: "tache", label: "Tâches", hint: "Celles qui vous sont assignées." },
  { key: "relance", label: "Relances", hint: "Les sociétés à recontacter à la date prévue." },
  { key: "board", label: "Boards à préparer", hint: "Les boards des participations à moins de deux semaines." },
  { key: "alerte", label: "Alertes de portefeuille", hint: "Un indicateur critique au dernier reporting." },
  { key: "mapping", label: "Mappings de reporting", hint: "Un reporting reçu dont les libellés sont à valider." },
  { key: "email", label: "Emails à trier", hint: "Les pièces reçues dans la boîte du fonds." },
  { key: "memo", label: "Mémos à valider", hint: "Avant le comité.", roles: ["partner"] },
];

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-5 w-9 shrink-0 rounded-full transition-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green", on ? "bg-green" : "bg-line-strong")}>
      <span className={cn("absolute top-0.5 size-4 rounded-full bg-raised shadow-1 transition-base", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

export function NotificationsForm({ today, badge, role, weekly }: { today: Record<string, boolean | undefined>; badge: "all" | "mentions"; role: string; weekly: boolean }) {
  const { save } = useSave();
  const [t, setT] = useState(today);
  const [b, setB] = useState(badge);
  const [w, setW] = useState(weekly);
  const kinds = KINDS.filter((k) => (!k.roles || k.roles.includes(role)) && k.key !== "tache" && k.key !== "mention");
  const MAIN: [string, string, string][] = [["tache", "Tâches assignées", "Une tâche vous est confiée ou sa date limite approche."], ["mention", "Mentions et réponses", "Un membre de l'équipe vous mentionne dans un message."]];
  const set = (key: string, v: boolean) => { setT({ ...t, [key]: v }); save(() => savePrefs({ today: { [key]: v } }), v ? "Ajouté à Mes priorités." : "Retiré de Mes priorités."); };
  const setBadge = (v: "all" | "mentions") => { setB(v); save(() => savePrefs({ badge: v }), "Pastille mise à jour."); };
  return (
    <>
      <Panel title="Notifications">
        <ul className="-my-2 divide-y divide-line">
          {MAIN.map(([k, l, h]) => (
            <li key={k} className="flex items-center gap-4 py-3">
              <div className="min-w-0 flex-1"><p className="text-sm text-ink">{l}</p><p className="text-xs text-ink-3">{h}</p></div>
              <Toggle on={t[k] !== false} onChange={(v) => set(k, v)} label={l} />
            </li>
          ))}
          <li className="flex items-center gap-4 py-3">
            <div className="min-w-0 flex-1"><p className="text-sm text-ink">Récapitulatif hebdomadaire</p><p className="text-xs text-ink-3">Une synthèse de vos dossiers et tâches de la semaine, en tête d&apos;Aujourd&apos;hui.</p></div>
            <Toggle on={w} onChange={(v) => { setW(v); save(() => savePrefs({ weekly: v }), v ? "Récapitulatif activé." : "Récapitulatif désactivé."); }} label="Récapitulatif hebdomadaire" />
          </li>
        </ul>
      </Panel>
      <Panel title="Mes priorités, en détail" hint="Un type retiré reste visible dans la vue Équipe.">
        <ul className="-my-2 divide-y divide-line">
          {kinds.map((k) => (
            <li key={k.key} className="flex items-center gap-4 py-3">
              <div className="min-w-0 flex-1"><p className="text-sm text-ink">{k.label}</p><p className="text-xs text-ink-3">{k.hint}</p></div>
              <Toggle on={t[k.key] !== false} onChange={(v) => set(k.key, v)} label={k.label} />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Pastille des messages">
        <div role="radiogroup" aria-label="Pastille des messages" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {([["all", "Tous les messages non lus", "Chaque message reçu compte."], ["mentions", "Seulement les mentions", "Le reste des conversations reste en gras, sans pastille."]] as const).map(([v, l, h]) => (
            <button key={v} type="button" role="radio" aria-checked={b === v} onClick={() => setBadge(v)} className={cn("flex items-start gap-3 rounded-lg border p-3.5 text-left transition-base", b === v ? "border-brand-line bg-brand-tint/50 ring-1 ring-brand-line" : "border-line bg-raised hover:border-line-strong")}>
              <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", b === v ? "border-brand-solid bg-brand-solid text-ink-inverse" : "border-line-strong bg-raised")}>{b === v && <Check size={10} strokeWidth={3} />}</span>
              <span><span className="block text-sm font-strong text-ink">{l}</span><span className="block text-xs text-ink-3">{h}</span></span>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}

/* ---------------------------- Boîte de réception ---------------------------- */
export function IgnoredSenders({ ignored, mailbox, senders }: { ignored: { value: string; hidden: number }[]; mailbox: string | null; senders: string[] }) {
  const { pending, save } = useSave();
  const [v, setV] = useState("");
  const list = ignored.map((x) => x.value);
  const add = () => { const x = v.trim(); if (!x) return; save(() => savePrefs({ ignored: [...list, x] }), "Expéditeur ignoré.", () => setV("")); };
  const remove = (x: string) => save(() => savePrefs({ ignored: list.filter((y) => y !== x) }), "Expéditeur rétabli.");
  return (
    <>
      <Panel title="Boîte du fonds">
        <div className="flex flex-wrap items-center gap-3">
          <span className={cn("size-2 rounded-full", mailbox ? "bg-green" : "bg-ink-3")} />
          <span className="min-w-0 flex-1 text-sm text-ink">{mailbox ? <>Relève IMAP · <span className="text-ink-2">{mailbox}</span></> : "Emails d'exemple et dépôts .eml, sans relève IMAP"}</span>
          <Link href="/settings/connecteurs" className="text-sm text-ink-2 underline-offset-2 hover:text-ink hover:underline">Connecteurs</Link>
        </div>
      </Panel>
      <Panel title="Expéditeurs ignorés" hint="Leurs emails n'apparaissent ni dans votre boîte de réception ni dans votre compte d'emails à trier. Ils restent visibles pour le reste de l'équipe.">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="lettre@media.example ou media.example" aria-label="Adresse ou domaine à ignorer" list="known-senders" className="flex-1" />
          <datalist id="known-senders">{senders.filter((s) => !list.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>
          <Button type="submit" size="sm" disabled={!v.trim()} loading={pending}><Plus size={13} /> Ignorer</Button>
        </form>
        {ignored.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-line-strong px-4 py-5 text-center text-sm text-ink-3">Aucun expéditeur ignoré.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
            {ignored.map((x) => (
              <li key={x.value} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{x.value}</span>
                <span className="tnum shrink-0 text-xs text-ink-3">{x.hidden ? `${x.hidden} email${x.hidden > 1 ? "s" : ""} masqué${x.hidden > 1 ? "s" : ""}` : "aucun email reçu"}</span>
                <button type="button" onClick={() => remove(x.value)} aria-label={`Ne plus ignorer ${x.value}`} title="Ne plus ignorer" className="rounded-sm p-1 text-ink-3 transition-base hover:bg-hover hover:text-ink"><X size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

/* ---------------------------- Apparence et accueil ---------------------------- */
export function AppearanceForm({ theme, home }: { theme: ThemePref; home: "/today" | "/" }) {
  const { save } = useSave();
  const [th, setTh] = useState<ThemePref>(theme);
  const [h, setH] = useState(home);
  const choice = (on: boolean) => cn("flex flex-1 flex-col gap-3 rounded-lg border p-3.5 text-left transition-base", on ? "border-brand-line bg-brand-tint/50 ring-1 ring-brand-line" : "border-line bg-raised hover:border-line-strong");
  const swatch = (v: "light" | "dark") => <span data-theme={v} className="flex h-12 w-full flex-col gap-1 overflow-hidden rounded-sm border border-line bg-bg p-2"><span className="h-1.5 w-12 rounded-full bg-ink-3/60" /><span className="h-1.5 w-16 rounded-full bg-line-strong" /><span className="mt-auto h-1.5 w-6 rounded-full bg-brand" /></span>;
  const THEMES: [ThemePref, string, string][] = [["light", "Clair", "Fond blanc et chrome discret, pour le travail de jour."], ["dark", "Sombre", "Surfaces anthracite et contrastes doux, pour les longues sessions."], ["auto", "Automatique", "Suit le réglage de votre appareil et change avec lui."]];
  return (
    <>
      <Panel title="Apparence">
        <div role="radiogroup" aria-label="Thème" className="flex flex-col gap-3 sm:flex-row">
          {THEMES.map(([v, l, sub]) => (
            <button key={v} type="button" role="radio" aria-checked={th === v} onClick={() => { setTh(v); applyTheme(v); }} className={choice(th === v)}>
              {v === "auto" ? <span className="flex h-12 w-full overflow-hidden rounded-sm border border-line"><span data-theme="light" className="flex-1 bg-bg" /><span data-theme="dark" className="flex-1 bg-bg" /></span> : swatch(v)}
              <span><span className="block text-sm font-strong text-ink">{l}</span><span className="block text-xs text-ink-3">{sub}</span></span>
            </button>
          ))}
        </div>
      </Panel>
      <Panel title="Page d'accueil">
        <div role="radiogroup" aria-label="Page d'accueil" className="flex flex-col gap-3 sm:flex-row">
          {([["/today", "Aujourd'hui", "Ce qui attend une action"], ["/", "Dealflow", "Le tableau des dossiers"]] as const).map(([v, l, sub]) => (
            <button key={v} type="button" role="radio" aria-checked={h === v} onClick={() => { setH(v); save(() => savePrefs({ home: v }), "Page d'accueil enregistrée."); }} className={cn(choice(h === v), "flex-row items-start")}>
              <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", h === v ? "border-brand-solid bg-brand-solid text-ink-inverse" : "border-line-strong bg-raised")}>{h === v && <Check size={10} strokeWidth={3} />}</span>
              <span><span className="block text-sm font-strong text-ink">{l}</span><span className="block text-xs text-ink-3">{sub}</span></span>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}

/* --------------------------------- Sécurité --------------------------------- */
export function PasswordForm({ activity }: { activity: { id: string; label: string; when: string }[] }) {
  const { pending, save } = useSave();
  const [f, setF] = useState({ current: "", next: "", confirm: "" });
  const strong = f.next.length >= 10;
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); save(() => changeMyPassword(f.current, f.next, f.confirm), "Mot de passe changé.", () => setF({ current: "", next: "", confirm: "" })); }}>
        <Panel title="Mot de passe" footer={<Button type="submit" variant="brand" size="sm" disabled={!f.current || !strong || f.next !== f.confirm} loading={pending}>Changer le mot de passe</Button>}>
          <div className="space-y-4">
            <Field id="pw-cur" label="Actuel"><Input id="pw-cur" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
            <Field id="pw-new" label="Nouveau" aside={f.next ? <span className={cn("shrink-0 text-xs", strong ? "text-green-ink" : "text-ink-3")}>{strong ? "10 caractères ou plus" : `${f.next.length} / 10`}</span> : null}><Input id="pw-new" type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
            <Field id="pw-conf" label="Confirmation" aside={f.confirm && f.confirm !== f.next ? <span className="shrink-0 text-xs text-risk">Différent</span> : null}><Input id="pw-conf" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
          </div>
        </Panel>
      </form>
      <Panel title="Activité du compte">
        {activity.length === 0 ? (
          <p className="text-center text-sm text-ink-3">Aucune activité enregistrée.</p>
        ) : (
          <ul className="-my-2 divide-y divide-line">
            {activity.map((a) => <li key={a.id} className="flex items-center justify-between gap-4 py-2.5 text-sm"><span className="text-ink">{a.label}</span><span className="tnum text-xs text-ink-3">{a.when}</span></li>)}
          </ul>
        )}
      </Panel>
    </>
  );
}

/** Le nom du fonds, modifiable sur place par un partner : il s'affiche sous le logo et partout où le fonds est nommé. */
function FundName({ value }: { value: string }) {
  const router = useRouter();
  const { toast } = useApp();
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const r = await renameFundAction(v);
    if (!r.ok) return toast(r.error ?? "Le nom n'a pas été enregistré.", "error");
    setEdit(false);
    toast("Nom du fonds enregistré.");
    router.refresh();
  });
  if (!edit) return <button type="button" onClick={() => setEdit(true)} title="Renommer le fonds" className="rounded-xs text-left underline decoration-line-strong decoration-dotted underline-offset-4 transition-base hover:decoration-ink-3">{value}</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex items-center gap-2">
      <Input autoFocus value={v} maxLength={60} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setV(value), setEdit(false))} aria-label="Nom du fonds" className="h-7 max-w-[220px] text-sm" />
      <Button type="submit" size="sm" variant="primary" loading={pending} disabled={!v.trim() || v.trim() === value}>Enregistrer</Button>
    </form>
  );
}
