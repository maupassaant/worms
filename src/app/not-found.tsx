import Link from "next/link";
import { Wordmark } from "@/components/logo";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Wordmark size={30} />
      <h1 className="page-title mt-10 text-xl text-ink">Page introuvable</h1>
      <p className="mt-2 text-md text-ink-2">Elle n&apos;existe pas, ou ce dossier ne vous est pas ouvert.</p>
      <Link href="/today" className={`${buttonClass({ variant: "primary" })} mt-6`}>Accueil</Link>
    </main>
  );
}
