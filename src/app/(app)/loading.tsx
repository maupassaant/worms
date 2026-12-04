import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement">
      <Skeleton className="mb-3 h-3 w-24" />
      <Skeleton className="mb-3 h-8 w-96" />
      <Skeleton className="mb-10 h-5 w-[32rem]" />
      <div className="space-y-3"><Skeleton className="h-28 w-full rounded-lg" /><Skeleton className="h-64 w-full rounded-lg" /></div>
    </div>
  );
}
