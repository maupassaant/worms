import { eq } from "drizzle-orm";
import { api, download } from "@/server/http";
import { apiUser, requireDeal } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { UserError } from "@/server/util";
import { audit } from "@/server/ai/client";
import { getAnalysis } from "@/server/modules/analysis";
import { requireApproval } from "@/server/modules/workspace";
import { companyView, existingLpSynthesis, formatKpi, missingKpis, periodLabel } from "@/server/modules/portfolio";
import { blocksDocx, dataRequestDocx, memoDocx, memoPdf } from "@/server/modules/exports";
import { KPI_CATALOG } from "@/lib/schemas";
import { requestTranslator } from "@/server/i18n";

export const dynamic = "force-dynamic";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Tout export passe par requireApproval : sans validation humaine, la route répond 403. */
export const GET = (req: Request, { params }: { params: Promise<{ kind: string; slug: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { kind, slug } = await params;
    const db = await getDb();
    const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, slug));
    if (!d) throw new UserError("Dossier introuvable.", 404);
    const deal = await requireDeal(user, d.id);
    const format = new URL(req.url).searchParams.get("format") ?? "docx";
    // L'export sort dans la langue de la personne qui l'exporte ; les passages cités restent tels quels.
    const t = await requestTranslator();
    const log = (objet: string) => audit("export", { objet, format }, { dealId: deal.id, userId: user.id });

    if (kind === "memo") {
      const a = await getAnalysis(deal.id);
      if (!a?.memo) throw new UserError("Aucune analyse à exporter pour ce dossier.", 404);
      const stamp = await requireApproval(deal.id, kind, a.version.id);
      await log("mémo IC");
      return format === "pdf" ? download(await memoPdf(deal, a.memo, a.version.number, stamp, t), t(`Memo_IC_${deal.slug}_v${a.version.number}.pdf`), "application/pdf") : download(await memoDocx(deal, a.memo, a.version.number, stamp, t), t(`Memo_IC_${deal.slug}_v${a.version.number}.docx`), DOCX);
    }
    const v = await companyView(deal.id);
    const period = v?.periods[v.periods.length - 1];
    if (!v || !period) throw new UserError("Aucun reporting intégré pour cette société.", 404);
    const subject = `${deal.id}:${period}`;
    if (kind === "lp") {
      const stamp = await requireApproval(deal.id, "lp_synthesis", subject);
      // Seule la synthèse relue et validée sort : aucune génération à l'export.
      const s = await existingLpSynthesis(deal.id);
      if (!s) throw new UserError("Aucune synthèse LP à exporter : générez-la et validez-la d'abord.", 409);
      await log("synthèse LP");
      return download(await blocksDocx(`${deal.name} — synthèse LP, ${periodLabel(period)}`, "Brouillon de la section portefeuille du reporting trimestriel aux investisseurs.", s.blocks, stamp, t), t(`Synthese_LP_${deal.slug}_${period}.docx`), DOCX);
    }
    if (kind === "data-request") {
      const stamp = await requireApproval(deal.id, "data_request", subject);
      const known = KPI_CATALOG.filter((k) => v.series[k.key]?.length).map((k) => ({ label: k.key === "impact_primary" ? v.company.impactKpiLabel : k.label, value: `${formatKpi(k.key, v.series[k.key][v.series[k.key].length - 1].value, v.company.impactKpiUnit)} (${periodLabel(v.series[k.key][v.series[k.key].length - 1].period)})` }));
      await log("demande de données");
      return download(await dataRequestDocx(deal.name, periodLabel(period), missingKpis(v), known, stamp, t), t(`Demande_donnees_${deal.slug}_${period}.docx`), DOCX);
    }
    throw new UserError("Export inconnu.", 404);
  });
