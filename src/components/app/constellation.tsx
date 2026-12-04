"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { smoothPath, type Pt } from "@/lib/curve";
import { themeLabel } from "@/lib/format";
import type { Constellation as Data } from "@/server/modules/memory";

const W = 1000, H = 680, CX = W / 2, CY = H / 2;
/** Arrondi au dixième : le serveur et le navigateur calculent les mêmes positions, au bit près. */
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Arc léger entre deux points : la courbe passe par un point milieu décalé vers le centre. */
function arc(a: Pt, b: Pt): string {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const k = 0.12;
  const mid = { x: mx + (CX - mx) * k, y: my + (CY - my) * k };
  return smoothPath([a, { x: r1(mid.x), y: r1(mid.y) }, b].sort((p, q) => p.x - q.x)).replace(/\d+\.\d{2,}/g, (n) => String(r1(Number(n))));
}

type Node = Pt & { id: string; kind: "company" | "person" | "team"; label: string; href?: string; verdict?: string | null; stage?: string };

/**
 * La constellation du fonds : les secteurs en grappes, les sociétés autour, les personnes qui
 * relient plusieurs sociétés entre elles, et qui dans l'équipe les connaît.
 */
export function Constellation({ data, focus }: { data: Data; focus?: string }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const { nodes, edges, sectors } = useMemo(() => {
    const nodes = new Map<string, Node>();
    const sectors = data.sectors.map((s, i) => {
      const a = (i / Math.max(1, data.sectors.length)) * Math.PI * 2 - Math.PI / 2;
      const r = data.sectors.length > 1 ? 225 : 0;
      return { ...s, x: r1(CX + Math.cos(a) * r * 1.35), y: r1(CY + Math.sin(a) * r), a };
    });
    for (const s of sectors) {
      const cs = data.companies.filter((c) => c.theme === s.key);
      cs.forEach((c, j) => {
        const a = s.a + (j / Math.max(1, cs.length)) * Math.PI * 2;
        const r = cs.length > 1 ? 34 + cs.length * 5 : 0;
        nodes.set(c.id, { id: c.id, kind: "company", label: c.name, href: `/memoire/societes/${c.slug}`, verdict: c.verdict, stage: c.stage, x: r1(s.x + Math.cos(a) * r), y: r1(s.y + Math.sin(a) * r) });
      });
    }
    const edges: { from: string; to: string; kind: "works" | "knows" }[] = [];
    data.people.forEach((p, j) => {
      const at = p.companies.map((id) => nodes.get(id)).filter((n): n is Node => Boolean(n));
      if (at.length === 0) return;
      const x = at.reduce((s, n) => s + n.x, 0) / at.length, y = at.reduce((s, n) => s + n.y, 0) / at.length;
      // Une personne d'une seule société se place un peu à l'écart, vers l'extérieur ; celle qui en relie plusieurs, entre elles.
      const out = at.length === 1 ? 30 : 0;
      const a = Math.atan2(y - CY, x - CX) + (j % 2 ? 0.35 : -0.35);
      nodes.set(p.id, { id: p.id, kind: "person", label: p.name, href: `/memoire/personnes/${p.id}`, x: r1(x + Math.cos(a) * out), y: r1(y + Math.sin(a) * out) });
      for (const c of p.companies) edges.push({ from: p.id, to: c, kind: "works" });
      for (const u of p.knownBy) edges.push({ from: u, to: p.id, kind: "knows" });
    });
    // L'équipe au centre : le fonds relie ses secteurs par les personnes qu'il connaît.
    data.team.forEach((u, i) => {
      const a = (i / Math.max(1, data.team.length)) * Math.PI * 2 - Math.PI / 2;
      const r = data.team.length > 1 ? 46 : 0;
      nodes.set(u.id, { id: u.id, kind: "team", label: u.name.split(" ")[0], x: r1(CX + Math.cos(a) * r * 1.3), y: r1(CY + Math.sin(a) * r) });
    });
    return { nodes, edges: edges.filter((e) => nodes.has(e.from) && nodes.has(e.to)), sectors };
  }, [data]);

  const focusId = focus ? data.companies.find((c) => c.slug === focus)?.id : undefined;
  const lit = hover ?? focusId ?? null;
  const near = useMemo(() => {
    if (!lit) return null;
    const s = new Set([lit]);
    for (const e of edges) { if (e.from === lit) s.add(e.to); if (e.to === lit) s.add(e.from); }
    // Une société éclairée éclaire aussi les sociétés liées par une même personne.
    for (const e of edges) if (e.kind === "works" && s.has(e.from)) s.add(e.to);
    return s;
  }, [lit, edges]);
  const dim = (id: string) => (near && !near.has(id) ? 0.18 : 1);

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Constellation du fonds">
        {sectors.map((s) => (
          <text key={s.key} x={s.x} y={s.y - (s.count > 1 ? 52 + s.count * 5 : 22)} textAnchor="middle" className="fill-ink-3 text-[12px]" style={{ opacity: near ? 0.5 : 1 }}>{themeLabel(s.key)}</text>
        ))}
        {edges.map((e, i) => {
          const a = nodes.get(e.from)!, b = nodes.get(e.to)!;
          const on = near?.has(e.from) && near?.has(e.to);
          return <path key={i} d={arc(a, b)} fill="none" stroke={on ? "var(--brand)" : "var(--line-strong)"} strokeWidth={on ? 1.4 : 1} strokeDasharray={e.kind === "knows" ? "3 4" : undefined} style={{ opacity: near && !on ? 0.12 : 1, transition: "opacity var(--dur-base)" }} />;
        })}
        {[...nodes.values()].map((n) => {
          const r = n.kind === "company" ? 7 : n.kind === "person" ? 4.5 : 5;
          const isLit = n.id === lit;
          const fill = n.kind === "company" ? (n.verdict === "investir" || n.stage === "portfolio" ? "var(--green)" : n.stage === "passed" || n.verdict === "refuser" ? "var(--surface)" : "var(--ink)") : n.kind === "person" ? "var(--ink-3)" : "var(--surface)";
          const stroke = n.kind === "company" ? (n.stage === "passed" || n.verdict === "refuser" ? "var(--ink-3)" : "none") : n.kind === "team" ? "var(--ink-2)" : "none";
          return (
            <g key={n.id} style={{ opacity: dim(n.id), transition: "opacity var(--dur-base)", cursor: n.href ? "pointer" : "default" }} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onClick={() => n.href && router.push(n.href)} role={n.href ? "link" : undefined} aria-label={n.label}>
              {isLit && <circle cx={n.x} cy={n.y} r={r + 5} fill="none" stroke="var(--brand)" strokeWidth={1.4} />}
              <circle cx={n.x} cy={n.y} r={r} fill={fill} stroke={stroke} strokeWidth={1.4} />
              {(n.kind !== "person" || isLit || (near?.has(n.id) ?? false)) && (
                <text x={n.x} y={n.y + r + 13} textAnchor="middle" className={n.kind === "company" ? "fill-ink text-[11.5px]" : "fill-ink-2 text-[11px]"} style={{ fontWeight: isLit ? 600 : 400 }}>{n.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-2.5 text-xs text-ink-3">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-ink" />Dossier en cours</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-green" />Portefeuille</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-ink-3" />Refusée</span>
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ink-3" />Personne</span>
        <span className="flex items-center gap-1.5"><svg width="18" height="4" aria-hidden><path d="M0 2h18" stroke="var(--line-strong)" strokeDasharray="3 4" /></svg>Connue de l&apos;équipe</span>
      </div>
    </div>
  );
}
