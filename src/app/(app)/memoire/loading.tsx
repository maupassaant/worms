import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement">
      <div className="mb-8 flex items-center justify-between"><Skeleton className="h-8 w-40" /><Skeleton className="h-8 w-72" /></div>
      <Skeleton className="mb-3 h-8.5 w-80" />
      <div className="space-y-px overflow-hidden rounded-xl border border-line">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-12 w-full rounded-none" />)}</div>
    </div>
  );
}
