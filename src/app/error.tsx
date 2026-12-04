"use client";
import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <h1 className="page-title text-xl text-ink">Une erreur est survenue</h1>
      <p className="mt-2 max-w-[52ch] text-md text-ink-2">Vos données ne sont pas touchées.</p>
      <Button variant="primary" className="mt-6" onClick={reset}>Réessayer</Button>
    </main>
  );
}
