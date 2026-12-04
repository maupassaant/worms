import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { DEMO_PASSWORD, DEMO_USERS } from "@/server/seed";
import { Wordmark } from "@/components/logo";
import { LoginForm } from "./form";
import { LanguageSwitch } from "@/components/app/i18n";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connexion" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/today");
  return (
    <main className="relative flex min-h-dvh items-center justify-center px-6 py-12">
      <LanguageSwitch className="absolute top-5 right-5" />
      <div className="w-full max-w-[420px] animate-fade-up">
        <Wordmark size={34} />
        <h1 className="page-title mt-10 text-xl text-ink">Du deck au comité, impact compris.</h1>
        <LoginForm accounts={DEMO_USERS.map((u) => ({ email: u.email, name: u.name, title: u.title }))} password={DEMO_PASSWORD} />
      </div>
    </main>
  );
}
