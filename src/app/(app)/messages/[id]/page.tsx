import Link from "next/link";
import { notFound } from "next/navigation";
import { ne } from "drizzle-orm";
import { Hash, Users } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { conversationMessages, listConversations, markRead } from "@/server/modules/messages";
import { LOCALE, prefsOf } from "@/server/modules/account";
import { Avatar, EmptyState } from "@/components/ui";
import { ChatView, NewConversation } from "@/components/app/chat";
import { cn } from "@/lib/cn";
import { ago } from "@/lib/format";

export const metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user.role === "invite") return <EmptyState title="Messagerie réservée à l'équipe du fonds" />;
  const { id } = await params;
  const convs = await listConversations(user);
  const conv = convs.find((c) => c.id === id);
  if (!conv) notFound();
  const messages = await conversationMessages(user, id);
  const prefs = await prefsOf(user.id);
  await markRead(user, id);
  const team = (await (await getDb()).select().from(schema.users).where(ne(schema.users.role, "invite"))).filter((u) => u.id !== user.id).map((u) => ({ id: u.id, name: u.name, title: u.title }));
  return (
    <div className="flex h-[calc(100dvh-44px)] min-h-[520px] overflow-hidden bg-surface">
      <aside className="flex w-[280px] shrink-0 flex-col border-r border-line bg-sunken/40 max-md:hidden">
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-4">
          <h1 className="text-lg text-ink">Messages</h1>
          <NewConversation team={team} />
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Conversations">
          {convs.map((c) => {
            const active = c.id === id;
            return (
              <Link key={c.id} href={`/messages/${c.id}`} aria-current={active ? "page" : undefined} className={cn("flex items-start gap-3 rounded-md px-2.5 py-2.5 transition-base", active ? "bg-raised shadow-1" : "hover:bg-hover")}>
                {c.kind === "direct" ? <Avatar name={c.title} size={30} /> : <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-raised text-ink-2">{c.kind === "general" ? <Hash size={14} /> : <Users size={14} />}</span>}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={cn("truncate text-sm text-ink", (active || c.unread > 0) && "font-strong")}>{c.title}</span>
                    {c.last && <span className="tnum ml-auto shrink-0 text-2xs text-ink-3">{ago(c.last.at)}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="truncate text-xs text-ink-3">{c.last ? `${c.last.author.split(" ")[0]} : ${c.last.text}` : "Aucun message"}</span>
                    {c.unread > 0 && !active && <span className={cn("tnum ml-auto shrink-0 rounded-full px-1.5 text-2xs font-strong", c.mentioned ? "bg-brand-solid text-ink-inverse" : "bg-brand-tint text-brand-ink")}>{c.mentioned ? "@" : ""}{c.unread}</span>}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <ChatView key={id} conversation={{ id: conv.id, kind: conv.kind, title: conv.title, members: conv.members }} me={{ id: user.id, name: user.name }} initial={messages} others={convs.filter((c) => c.id !== id).map((c) => ({ id: c.id, title: c.title, unread: c.unread }))} dates={{ locale: LOCALE[prefs.lang], tz: prefs.tz }} />
    </div>
  );
}
