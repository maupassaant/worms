import { Segmented } from "@/components/ui";

/** Les trois vues de la mémoire du fonds. */
export function MemoryNav({ active, counts }: { active: "societes" | "personnes" | "constellation"; counts?: { societes?: number; personnes?: number } }) {
  return (
    <Segmented
      label="Mémoire du fonds"
      items={[
        { href: "/memoire", label: "Sociétés", count: counts?.societes, active: active === "societes" },
        { href: "/memoire/personnes", label: "Personnes", count: counts?.personnes, active: active === "personnes" },
        { href: "/memoire/constellation", label: "Constellation", active: active === "constellation" },
      ]}
    />
  );
}
