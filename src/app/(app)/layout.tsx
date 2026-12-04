import { requireUser } from "@/server/auth";
import { isLive } from "@/server/env";
import { listDeals } from "@/server/modules/deals";
import { demoCompanies } from "@/server/demo/cache";
import { listMaterials } from "@/server/materials";
import { countNewEmails } from "@/server/connectors/email";
import { Providers } from "@/components/app/providers";
import { Sidebar } from "@/components/app/shell";
import { AppFrame } from "@/components/app/frame";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";
import { currentScope } from "@/server/scope";
import { cookies } from "next/headers";
import type { Sample } from "@/components/app/upload";
import { stageLabel } from "@/lib/format";
import { listVehicles, managerName } from "@/server/modules/vehicles";
import { fundLogo } from "@/server/fund-config";
import { unreadCount } from "@/server/modules/messages";
import { notifications } from "@/server/modules/notifications";
import { getDb, schema } from "@/server/db/client";
import { eq } from "drizzle-orm";
import path from "node:path";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const team = user.role !== "invite";
  // Tout ce dont le cadre a besoin, lu en parallèle : la barre latérale et le bandeau s'affichent sur chaque page.
  const db = await getDb();
  const [deals, inbox, unread, vehicles, people, org, scope, notices, collapsed, staffed] = await Promise.all([
    listDeals(user),
    team ? countNewEmails(user) : 0,
    unreadCount(user),
    listVehicles(),
    db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users),
    managerName(),
    currentScope(),
    team ? notifications(user, { textless: true }).then((n) => n.unread) : null,
    cookies().then((c) => c.get(SIDEBAR_COOKIE)?.value === "collapsed"),
    db.select().from(schema.dealStaff).where(eq(schema.dealStaff.userId, user.id)),
  ]);
  // Mes dossiers : ceux où l'on est staffé ou propriétaire, encore en cours ou en portefeuille.
  const mine = deals
    .filter((d) => d.stage !== "passed" && (d.ownerId === user.id || staffed.some((s) => s.dealId === d.id)))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .map((d) => ({ slug: d.slug, name: d.name, logoUrl: d.logoUrl, href: d.stage === "portfolio" ? `/portfolio/${d.slug}` : `/deals/${d.slug}` }));
  // Fichiers gardés de côté pour être déposés en direct : jeu d'exemple et matériaux de l'utilisateur.
  const samples: Sample[] = [
    ...demoCompanies().flatMap((c) => c.documents.filter((d) => d.inbox).map((d) => ({ ref: `demo/${c.slug}/${d.filename}`, name: d.filename, company: `${c.name} · ${d.title}`, slug: c.slug, isDeck: d.category === "deck" }))),
    ...listMaterials().flatMap((m) => m.inbox.map((f) => ({ ref: `materials/${m.slug}/${path.basename(f)}`, name: path.basename(f), company: m.meta.name ?? m.slug, slug: m.slug, isDeck: /deck|pitch/i.test(f) }))),
  ];
  // Les véhicules actifs d'abord, les historiques ensuite (même ordre que targetVehicles).
  const targets = [...vehicles.filter((v) => v.status !== "historique"), ...vehicles.filter((v) => v.status === "historique")];
  return (
    <Providers vehicles={targets.filter((v) => v.status !== "historique").map((v) => ({ key: v.key, name: v.name, strategy: "" }))} deals={deals.map((d) => ({ slug: d.slug, name: d.name, stage: stageLabel(d.stage), logoUrl: d.logoUrl, tagline: d.tagline, href: d.stage === "portfolio" ? `/portfolio/${d.slug}` : `/deals/${d.slug}` }))} samples={samples} live={isLive()}>
      <AppFrame
        collapsed={collapsed}
        notices={notices}
        names={{ deals: Object.fromEntries(deals.map((d) => [d.slug, d.name])), vehicles: Object.fromEntries(vehicles.map((v) => [v.key, v.name])), people: Object.fromEntries(people.map((u) => [u.id, u.name])) }}
        sidebar={<Sidebar user={user} live={isLive()} inbox={inbox} unread={unread} mine={mine} org={org} orgLogo={fundLogo()} scope={scope} vehicles={vehicles.map((v) => ({ key: v.key, name: v.name }))} />}
      >
        {children}
      </AppFrame>
    </Providers>
  );
}
