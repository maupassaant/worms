import { requireUser } from "@/server/auth";
import { fundList } from "@/server/modules/vehicles";
import { LOCALE, prefsOf } from "@/server/modules/account";
import { PageHeader } from "@/components/ui";
import { AddVehicleButton, FundView } from "@/components/app/fund";
import { amountM } from "@/lib/format";
import { THEMES } from "@/lib/thesis";

export const metadata = { title: "Fonds" };
export const dynamic = "force-dynamic";

/** Les véhicules de la société de gestion, leur portefeuille et les règles qui guident chaque décision. */
export default async function FundPage() {
  const user = await requireUser();
  const [f, prefs] = await Promise.all([fundList(user), prefsOf(user.id)]);
  const cells = [
    ["Société de gestion", f.manager],
    ["Capital engagé", amountM(f.committed)],
    ["Investi", amountM(f.invested)],
    ["Participations", String(f.participations)],
  ];
  return (
    <>
      <PageHeader
        title="Fonds"
        actions={<AddVehicleButton />}
      />
      <div className="mb-8 grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface shadow-1 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        {cells.map(([k, v], i) => (
          <div key={k} className={`px-5 py-4 ${i ? "border-line md:border-l" : ""} ${i === 2 ? "max-md:border-t" : ""} ${i === 3 ? "max-md:border-t max-md:border-l" : ""} ${i === 1 ? "max-md:border-l" : ""}`}>
            <div className="text-xs text-ink-3">{k}</div>
            <div className="tnum mt-1 truncate text-xl text-ink">{v}</div>
          </div>
        ))}
      </div>
      <FundView rows={f.rows.map(({ holdings: _h, createdAt: _c, updatedAt: _u, createdBy: _b, ...r }) => r)} sectors={Object.fromEntries(THEMES.map((t) => [t.key, t.label]))} dates={{ locale: LOCALE[prefs.lang], tz: prefs.tz }} />
    </>
  );
}
