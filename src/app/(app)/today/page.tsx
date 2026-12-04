import Link from "next/link";
import { BriefcaseBusiness, Columns3, ListTodo } from "lucide-react";
import { requireUser } from "@/server/auth";
import { todayItems } from "@/server/modules/today";
import { prefsOf } from "@/server/modules/account";
import { AgentMark } from "@/components/logo";
import { HomeSearch } from "@/components/app/home-search";
import { greeting } from "@/lib/greeting";

export const metadata = { title: "Aujourd'hui" };

/**
 * L'accueil : une phrase, la recherche, et trois portes : mes priorités, le dealflow, le portefeuille.
 */
export default async function TodayPage() {
  const user = await requireUser();
  const [{ items }, prefs] = await Promise.all([todayItems(user), prefsOf(user.id)]);
  const spaces = [
    { href: "/today/priorites", label: "Mes priorités", icon: ListTodo, n: items.filter((i) => i.mine).length },
    { href: "/", label: "Dealflow", icon: Columns3 },
    { href: "/portfolio", label: "Portefeuille", icon: BriefcaseBusiness },
  ];

  return (
    <div className="relative -mx-5 -mt-10 -mb-28 flex min-h-[calc(100dvh-44px)] flex-col items-center px-5 sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10 2xl:-mx-14 2xl:px-14">
      <div className="relative z-10 flex w-full max-w-[880px] flex-1 flex-col items-center justify-center pt-[6vh] pb-[16vh] text-center">
        <AgentMark size={44} className="mb-6" />
        <h1 className="font-serif text-[clamp(32px,4.4vw,46px)] leading-[1.12] tracking-[-0.015em] text-ink">{greeting(user.name.split(" ")[0], new Date(), prefs.tz)}</h1>

        <div className="relative z-20 mt-9 w-full max-w-[640px]"><HomeSearch canAdd={user.role !== "invite"} /></div>

        <nav aria-label="Espaces de travail" className="mt-6 flex flex-wrap justify-center gap-2.5">
          {spaces.map((s) => (
            <Link key={s.href} href={s.href} className="group inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/80 px-4.5 text-sm text-ink shadow-1 backdrop-blur-sm transition-base hover:border-brand-line hover:bg-brand-tint/40">
              <s.icon size={15} className="text-brand transition-base group-hover:scale-105" />
              {s.label}
              {s.n !== undefined && <span className="tnum rounded-full bg-sunken px-1.5 text-xs text-ink-2 transition-base group-hover:bg-surface">{s.n}</span>}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
