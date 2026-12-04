"use client";
/**
 * Envoyer un élément du site dans la messagerie sans quitter la page : le dossier, le deck ou un
 * document arrive déjà cité dans le message ; on choisit la conversation ou la personne.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { Hash, MessageSquareShare, User, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { openChat } from "@/app/actions";
import { useApp } from "./providers";
import { Composer, refreshMentionables, useMentionables, type Item } from "./composer";

type Target = { kind: "conv"; id: string } | { kind: "person"; id: string };

export function ShareButton({ kind, id, label = "Partager", compact }: { kind: "deal" | "doc"; id: string; label?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={`${label} dans Messages`}
        title="Envoyer dans Messages"
        className={cn("inline-flex items-center gap-1.5 rounded-sm text-sm text-ink-2 transition-base hover:bg-hover hover:text-ink data-[state=open]:bg-hover data-[state=open]:text-ink", compact ? "size-7 justify-center" : "h-8 border border-line-strong bg-raised px-2.5 shadow-1")}
      >
        <MessageSquareShare size={compact ? 14 : 13} className={compact ? "" : "text-ink-3"} />
        {!compact && label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={12} onOpenAutoFocus={(e) => e.preventDefault()} className="z-50 w-[min(440px,calc(100vw-24px))] animate-pop-in rounded-lg border border-line bg-surface p-3 shadow-3">
          {open && <SharePanel kind={kind} id={id} onDone={() => setOpen(false)} />}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SharePanel({ kind, id, onDone }: { kind: "deal" | "doc"; id: string; onDone: () => void }) {
  const router = useRouter();
  const { toast } = useApp();
  const data = useMentionables();
  const [target, setTarget] = useState<Target | null>(null);
  if (!data) return <div className="h-40 animate-pulse rounded-md bg-sunken" />;
  const me = data.me;
  const item = data.items.find((x) => x.kind === kind && x.id === id) as Item | undefined;
  if (!item) return <p className="px-1 py-4 text-center text-sm text-ink-3">Élément indisponible.</p>;
  const people = data.items.filter((x) => x.kind === "person");
  const dmWith = (pid: string) => data.conversations.find((c) => c.kind === "direct" && c.members.includes(pid));
  const t = target ?? { kind: "conv" as const, id: data.conversations.find((c) => c.kind === "general")?.id ?? "" };
  const conv = t.kind === "conv" ? data.conversations.find((c) => c.id === t.id) : dmWith(t.id);
  const memberIds = conv?.members ?? (t.kind === "person" ? [me, t.id] : [me]);
  const members = memberIds.map((m) => ({ id: m, name: people.find((p) => p.id === m)?.label ?? "" })).filter((m) => m.name);
  const name = t.kind === "person" ? people.find((p) => p.id === t.id)?.label ?? "" : conv?.title ?? "";

  const send = async (text: string) => {
    let cid = conv?.id;
    if (!cid && t.kind === "person") {
      const r = await openChat("direct", [t.id], "");
      if (!r.ok) { toast(r.error, "error"); return false; }
      cid = r.data!.id;
      refreshMentionables();
    }
    if (!cid) return false;
    const r = await fetch(`/api/conversations/${cid}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    const j = await r.json();
    if (!r.ok) { toast(j.error ?? "Envoi impossible.", "error"); return false; }
    toast(`Envoyé à ${name}.`);
    onDone();
    router.refresh();
    return true;
  };

  const chip = (on: boolean) => cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-base", on ? "border-brand-line bg-brand-tint text-brand-ink" : "border-line bg-raised text-ink-2 hover:border-line-strong hover:text-ink");
  const groups = data.conversations.filter((c) => c.kind !== "direct");
  return (
    <div className="space-y-3">
      <div>
        <div className="label mb-1.5">Envoyer à</div>
        <div className="-mx-1 flex max-h-[84px] flex-wrap gap-1.5 overflow-y-auto px-1">
          {groups.map((c) => <button key={c.id} type="button" onClick={() => setTarget({ kind: "conv", id: c.id })} className={chip(t.kind === "conv" && t.id === c.id)}>{c.kind === "general" ? <Hash size={12} /> : <Users size={12} />}{c.title}</button>)}
          {people.map((p) => <button key={p.id} type="button" onClick={() => setTarget({ kind: "person", id: p.id })} className={chip(t.kind === "person" && t.id === p.id)}><User size={12} />{p.label.split(" ")[0]}</button>)}
        </div>
      </div>
      <Composer key={`${t.kind}-${t.id}`} members={members} me={me} initial={item} onSend={send} autoFocus rows={3} placeholder={`Message à ${name}`} />
    </div>
  );
}
