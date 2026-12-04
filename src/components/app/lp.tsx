"use client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { useAction } from "./buttons";
import { regenerateLp } from "@/app/actions";

export function LpRegenerate({ slug, first }: { slug: string; first?: boolean }) {
  const { pending, run } = useAction();
  return <Button size="sm" variant={first ? "secondary" : "ghost"} loading={pending} onClick={() => run(() => regenerateLp(slug), first ? "Synthèse préparée." : "Synthèse recalculée.")}><RefreshCw size={13} /> {first ? "Préparer la synthèse" : "Recalculer"}</Button>;
}
