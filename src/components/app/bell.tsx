"use client";
import { useState } from "react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { AtSign, Bell, CircleAlert, Columns3, Inbox, ListChecks } from "lucide-react";
import { Avatar, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { loadNotifications, markNotificationsSeen } from "@/app/actions";
import type { Notice } from "@/server/modules/notifications";

const KIND_ICON = { mention: AtSign, tache: ListChecks, dossier: Columns3, email: Inbox };

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60e3);
  if (m < 1) return "à l'instant";
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d} j` : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** La cloche du bandeau : ce qui s'est passé depuis la dernière ouverture. L'ouvrir marque tout comme lu. */
export function NotificationBell({ unread: initial }: { unread: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unread, setUnread] = useState(initial);

  const onOpen = async (o: boolean) => {
    setOpen(o);
    if (!o) return;
    setError(null);
    const r = await loadNotifications();
    if (!r.ok) return setError(r.error);
    setItems(r.data?.items ?? []);
    if ((r.data?.unread ?? 0) > 0) { setUnread(0); void markNotificationsSeen(); }
  };

  return (
    <Popover.Root open={open} onOpenChange={(o) => void onOpen(o)}>
      <Popover.Trigger aria-label={unread ? `Notifications, ${unread} non lues` : "Notifications"} className="relative flex size-7 items-center justify-center rounded-sm text-ink-3 transition-base hover:bg-hover hover:text-ink data-[state=open]:bg-hover data-[state=open]:text-ink">
        <Bell size={16} />
        {unread > 0 && <span className="tnum absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-ink px-1 text-[9px] font-strong leading-none text-ink-inverse">{unread > 9 ? "9+" : unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-50 flex max-h-[min(560px,80vh)] w-[min(380px,calc(100vw-24px))] animate-pop-in flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-3">
          <div className="flex items-baseline justify-between border-b border-line px-4 py-3">
            <span className="text-sm font-strong text-ink">Notifications</span>
            <Link href="/settings/notifications" onClick={() => setOpen(false)} className="text-xs text-ink-3 transition-base hover:text-ink">Réglages</Link>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {error ? (
              <p className="flex items-start gap-2 px-4 py-4 text-sm text-risk"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p>
            ) : items === null ? (
              <div className="space-y-4 px-4 py-4" aria-label="Chargement">{[0, 1, 2].map((i) => <div key={i} className="flex gap-3"><Skeleton className="size-7 rounded-full" /><div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div>)}</div>
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-ink-3">Rien de nouveau.</p>
            ) : (
              <ul className="divide-y divide-line">
                {items.map((n) => {
                  const Icon = KIND_ICON[n.kind];
                  return (
                    <li key={n.id}>
                      <Link href={n.href} onClick={() => setOpen(false)} className={cn("flex gap-3 px-4 py-3 transition-base hover:bg-hover", n.unread && "bg-sunken/60")}>
                        <span className="relative shrink-0">
                          <Avatar name={n.who} size={28} src={n.avatar} />
                          <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full border border-line bg-raised text-ink-3"><Icon size={9} /></span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-ink"><span className="font-strong">{n.who}</span> {n.title}</span>
                          {n.sub && <span className="mt-0.5 block truncate text-xs text-ink-2">{n.sub}</span>}
                        </span>
                        <span className="tnum shrink-0 pt-0.5 text-2xs text-ink-3">{ago(n.at)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
