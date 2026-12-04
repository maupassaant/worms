import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { getThesis } from "@/server/modules/thesis";
import { ThesisForm } from "@/components/app/thesis-form";

export const metadata = { title: "Thèse" };

export default async function ThesisPage() {
  await requireUser();
  const t = await getThesis();
  return (
    <>
      <PageHeader title="Thèse du fonds" />
    <ThesisForm
      profile={{ ticket: t.ticket, stages: t.stages, role: t.role, themes: t.themes, extraThemes: t.extraThemes, geographies: t.geographies, answers: Object.fromEntries(t.questions.map((q) => [q.key, q.answer])) }}
      questions={t.questions.map((q) => ({ key: q.key, label: q.label }))}
    />
    </>
  );
}
