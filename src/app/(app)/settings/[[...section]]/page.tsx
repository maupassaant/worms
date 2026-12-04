import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { BellRing, Inbox, Palette, Plug, ScrollText, ShieldCheck, UserRound } from "lucide-react";
import { requireUser } from "@/server/auth";
import { accountActivity, isIgnored, prefsOf, TIMEZONES } from "@/server/modules/account";
import { managerName } from "@/server/modules/vehicles";
import { imapConfig, listEmails } from "@/server/connectors/email";
import { EmptyState, PageHeader } from "@/components/ui";
import { MailboxPanel } from "@/components/app/mailbox";
import { OtherConnectors } from "@/components/app/connectors";
import { mailbox } from "@/server/modules/mailbox";
import { journal } from "@/server/modules/journal";
import { isLive } from "@/server/env";
import { getDb, schema } from "@/server/db/client";
import { desc } from "drizzle-orm";
import { dateFr } from "@/lib/format";
import { AppearanceForm, IgnoredSenders, NotificationsForm, PasswordForm, ProfileForm } from "@/components/app/settings";
import { cn } from "@/lib/cn";
import { ROLE_LABEL } from "@/lib/format";
import { ago } from "@/lib/format";

export const metadata = { title: "Paramètres du compte" };
export const dynamic = "force-dynamic";

const SECTIONS = [
  { key: "", label: "Mon profil", icon: UserRound },
  { key: "apparence", label: "Apparence et accueil", icon: Palette },
  { key: "notifications", label: "Notifications", icon: BellRing },
  { key: "boite", label: "Boîte de réception", icon: Inbox },
  { key: "securite", label: "Sécurité", icon: ShieldCheck },
  { key: "connecteurs", label: "Connecteurs", icon: Plug },
  { key: "journal", label: "Journal", icon: ScrollText },
] as const;
const FILTERS: [string | null, string][] = [[null, "Tout"], ["dossiers", "Dossiers"], ["portefeuille", "Portefeuille"], ["boite", "Boîte mail"]];

export default async function SettingsPage({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<{ f?: string }> }) {
  const user = await requireUser();
  const key = (await params).section?.[0] ?? "";
  const section = SECTIONS.find((s) => s.key === key);
  if (!section || ((await params).section?.length ?? 0) > 1) notFound();
  const prefs = await prefsOf(user.id);

  let body: React.ReactNode = null;
  if (key === "") body = <ProfileForm name={user.name} title={user.title} email={user.email} role={ROLE_LABEL[user.role] ?? user.role} org={await managerName()} canRename={user.role === "partner"} avatarUrl={user.avatarUrl ?? ""} lang={prefs.lang} tz={prefs.tz} timezones={TIMEZONES} />;
  if (key === "notifications") body = <NotificationsForm today={prefs.today} badge={prefs.badge} role={user.role} weekly={prefs.weekly} />;
  if (key === "boite") {
    const emails = user.role === "invite" ? [] : await listEmails();
    const imap = imapConfig();
    body = <IgnoredSenders ignored={prefs.ignored.map((x) => ({ value: x, hidden: emails.filter((e) => isIgnored(e.fromEmail, [x])).length }))} mailbox={imap ? `${imap.user} · ${imap.host}` : null} senders={[...new Set(emails.map((e) => e.fromEmail.toLowerCase()).filter(Boolean))]} />;
  }
  if (key === "apparence") { const c = (await cookies()).get("worms_theme")?.value; body = <AppearanceForm theme={c === "dark" || c === "auto" ? c : "light"} home={prefs.home} />; }
  // Connecteurs et journal nomment tous les dossiers : ils ne sont pas montrés au compte invité.
  if ((key === "connecteurs" || key === "journal") && user.role === "invite") body = <EmptyState title="Réservé à l'équipe du fonds" />;
  else if (key === "connecteurs") {
    const imap = imapConfig();
    const mails = await (await getDb()).select().from(schema.inboundEmails).orderBy(desc(schema.inboundEmails.receivedAt));
    body = (
      <>
        <MailboxPanel value={await mailbox()} imap={imap ? `${imap.user} · ${imap.host}` : null} received={{ decks: mails.filter((m) => m.attachments.length > 0).length, last: mails[0]?.receivedAt.toISOString() ?? null }} />
        <OtherConnectors live={isLive()} />
      </>
    );
  } else if (key === "journal") {
    const f = (await searchParams).f ?? null;
    const rows = await journal(f);
    body = (
      <>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer le journal">
          {FILTERS.map(([k, l]) => <Link key={l} href={k ? `/settings/journal?f=${k}` : "/settings/journal"} aria-current={f === k ? "true" : undefined} className={cn("inline-flex h-7 items-center rounded-full border px-3 text-xs transition-base", f === k ? "border-ink bg-ink text-ink-inverse" : "border-line text-ink-2 hover:text-ink")}>{l}</Link>)}
        </div>
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex items-baseline gap-4 px-5 py-2.5 text-sm">
              <span className="tnum w-[84px] shrink-0 text-xs text-ink-3" title={dateFr(r.at, true)}>{ago(r.at)}</span>
              <span className="min-w-0 flex-1 text-ink-2"><span className="font-strong text-ink">{r.who}</span> {r.text}</span>
            </li>
          ))}
          {rows.length === 0 && <li className="px-5 py-8 text-center text-sm text-ink-3">Aucune action consignée.</li>}
        </ul>
      </>
    );
  }
  if (key === "securite") {
    const activity = await accountActivity(user);
    body = <PasswordForm activity={activity.map((a) => ({ ...a, when: ago(a.at) }))} />;
  }

  return (
    <>
      <PageHeader title={SECTIONS.find((s) => s.key === key)!.label} />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Paramètres" className="flex gap-0.5 overflow-x-auto md:flex-col">
          {SECTIONS.map((s) => {
            const active = s.key === key;
            return (
              <Link key={s.key} href={`/settings${s.key ? `/${s.key}` : ""}`} aria-current={active ? "page" : undefined} className={cn("relative flex h-8.5 shrink-0 items-center gap-2.5 rounded-sm px-2.5 text-sm whitespace-nowrap transition-base", active ? "bg-hover font-strong text-ink" : "text-ink-2 hover:bg-hover hover:text-ink")}>
                {active && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-brand max-md:hidden" aria-hidden />}
                <s.icon size={15} className={active ? "text-brand" : "text-ink-3"} />
                {s.label}
              </Link>
            );
          })}
        </nav>
        <div className={cn("min-w-0 space-y-6", key === "connecteurs" || key === "journal" ? "max-w-[960px]" : "max-w-[720px]")}>{body}</div>
      </div>
    </>
  );
}
