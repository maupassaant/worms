"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, ChevronsUpDown, Loader } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { cn } from "@/lib/cn";
import { SCOPE_COOKIE } from "@/lib/ui-prefs";
import { item, menu } from "./deal-header";

/** Sous le logo : le nom du fonds et, s'il a plusieurs véhicules, celui sur lequel on travaille. */
export function ScopeSwitcher({ fund, logo, scope, vehicles }: { fund: string; logo?: { url: string; alt: string } | null; scope: string; vehicles: { key: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const cur = vehicles.find((v) => v.key === scope);
  const pick = (key: string) => {
    if (key === scope) return;
    document.cookie = `${SCOPE_COOKIE}=${key}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  return (
    <div className="mb-3 shrink-0">
      <div className="mb-1.5 flex items-center gap-2 px-2 text-xs font-strong text-ink-3" title="Société de gestion">
        {/* Logo du fonds (config/fund.json), servi par /api/fund/logo. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo && <img src={logo.url} alt={logo.alt} className="size-4 shrink-0 rounded-xs object-contain" />}
        <span className="min-w-0 truncate" translate="no">{fund}</span>
      </div>
      {vehicles.length > 1 && (
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger aria-label="Véhicule" className="flex h-8.5 w-full items-center gap-2 rounded-md border border-line-strong bg-raised px-2.5 text-left text-sm font-strong text-ink shadow-1 transition-base hover:bg-hover data-[state=open]:border-ink-3">
            <span className="min-w-0 flex-1 truncate">{cur ? cur.name : "Tous les véhicules"}</span>
            {pending ? <Loader size={13} className="animate-spin text-ink-3" /> : <ChevronsUpDown size={14} className="text-ink-3" />}
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="start" sideOffset={6} className={cn(menu, "w-[var(--radix-dropdown-menu-trigger-width)] min-w-[208px]")}>
              {[{ key: "", name: "Tous les véhicules" }, ...vehicles].map((v, i) => (
                <div key={v.key}>
                  {i === 1 && <DropdownMenu.Separator className="my-1 h-px bg-line" />}
                  <DropdownMenu.Item className={item} onSelect={() => pick(v.key)}>
                    <span className="min-w-0 flex-1 truncate">{v.name}</span>
                    {v.key === scope && <Check size={14} className="text-brand" />}
                  </DropdownMenu.Item>
                </div>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </div>
  );
}
