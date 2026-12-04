import fs from "node:fs";
import path from "node:path";
import { Check, TriangleAlert } from "lucide-react";
import { ROOT } from "@/server/env";
import { Wordmark, WormMark } from "@/components/logo";
import { Avatar, Badge, Button, Card, CardHeader, CompanyLogo, EmptyState, Input, Kbd, PageHeader, SectionTitle, Select, Skeleton, Sparkline, Stat, Textarea } from "@/components/ui";
import { ThemeToggle } from "@/components/app/theme";

export const metadata = { title: "Design system" };

function parse(block: string) {
  return [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => ({ name: m[1], value: m[2].trim() }));
}
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

export default function DesignPage() {
  const css = fs.readFileSync(path.join(ROOT, "src/styles/tokens.css"), "utf8");
  const light = parse(css.slice(css.indexOf(":root"), css.indexOf("[data-theme")));
  const dark = parse(css.slice(css.indexOf("[data-theme"), css.indexOf("@theme inline")));
  const get = (list: typeof light, n: string) => list.find((t) => t.name === n)?.value ?? "";
  const colors = light.filter((t) => /^#[0-9a-f]{6}$/i.test(t.value));
  const groups = [
    { title: "Fonds et surfaces", names: ["bg", "surface", "surface-raised", "surface-sunken", "surface-hover"] },
    { title: "Traits", names: ["line", "line-strong"] },
    { title: "Texte", names: ["ink", "ink-2", "ink-3"] },
    { title: "Rouge de marque", names: ["brand", "brand-solid", "brand-ink", "brand-tint", "brand-line"] },
    { title: "Vert Worms", names: ["green", "green-ink", "green-tint", "green-line"] },
    { title: "Sémantique", names: ["risk", "risk-tint", "warn", "warn-tint", "info", "info-tint"] },
  ];
  const pairs = [["ink", "bg"], ["ink-2", "bg"], ["ink-3", "bg"], ["ink-3", "surface-sunken"], ["green-ink", "bg"], ["green-ink", "green-tint"], ["risk", "risk-tint"], ["warn", "warn-tint"], ["info", "info-tint"], ["ink-inverse", "ink"], ["ink-inverse", "brand-solid"], ["brand-ink", "brand-tint"]];
  return (
    <>
      <PageHeader eyebrow="Design system" title="L'univers Worms" description="Blanc, gris neutres, texte gris très foncé, des finitions rouge de marque, et un vert rare qui ne signale que l'actif, le validé, l'impact positif et le focus. Tout ce que vous voyez ici vient d'un seul fichier : src/styles/tokens.css." actions={<ThemeToggle />} />
      <div className="space-y-12">
        <section>
          <SectionTitle hint="Un ver tracé d'un seul trait qui dessine un W, la tête levée : le seul point vert.">Logo</SectionTitle>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card className="flex h-36 items-center justify-center"><Wordmark size={40} /></Card>
            <Card className="flex h-36 items-center justify-center text-ink"><WormMark size={64} /></Card>
            <Card className="flex h-36 items-center justify-center text-ink"><WormMark size={64} mono /></Card>
            <Card className="flex h-36 items-center justify-center gap-6 text-ink"><WormMark size={16} /><WormMark size={24} /><WormMark size={32} /></Card>
          </div>
          <p className="mt-3 text-xs text-ink-3">Version complète, symbole, monochrome, tailles 16, 24 et 32 px. Fichiers SVG dans public/brand.</p>
        </section>

        <section>
          <SectionTitle hint="Thème clair. Les mêmes noms existent en thème sombre ; le vert de signature ne change pas.">Couleurs</SectionTitle>
          <div className="space-y-5">
            {groups.map((g) => (
              <div key={g.title}>
                <div className="label mb-2">{g.title}</div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {g.names.map((n) => (
                    <div key={n} className="overflow-hidden rounded-md border border-line bg-surface">
                      <div className="h-14 border-b border-line" style={{ background: `var(--${n})` }} />
                      <div className="px-3 py-2"><div className="text-xs font-strong text-ink">--{n}</div><div className="tnum text-2xs text-ink-3">{get(light, n)} · sombre {get(dark, n)}</div></div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <SectionTitle hint="Calculés depuis les tokens du thème clair. Seuil AA : 4,5 pour le texte courant.">Contrastes</SectionTitle>
          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left">{["Texte", "Fond", "Aperçu", "Ratio", "AA"].map((h) => <th key={h} className="label px-5 py-2.5 font-normal">{h}</th>)}</tr></thead>
              <tbody>
                {pairs.map(([fg, bg]) => {
                  const r = contrast(get(light, fg), get(light, bg));
                  return (
                    <tr key={fg + bg} className="border-b border-line last:border-0">
                      <td className="tnum px-5 py-2.5 text-ink-2">--{fg}</td>
                      <td className="tnum px-5 py-2.5 text-ink-2">--{bg}</td>
                      <td className="px-5 py-2"><span className="rounded-sm px-2.5 py-1 text-sm" style={{ color: `var(--${fg})`, background: `var(--${bg})`, border: "1px solid var(--line)" }}>11,6 M€ d&apos;ARR</span></td>
                      <td className="tnum px-5 py-2.5 font-strong text-ink">{r.toFixed(2).replace(".", ",")}</td>
                      <td className="px-5 py-2.5">{r >= 4.5 ? <Badge tone="green"><Check size={11} /> conforme</Badge> : <Badge tone="warn">grand texte seulement</Badge>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <p className="mt-3 text-xs text-ink-3">{colors.length} couleurs définies. Le vert de signature (--green) sert aux marques non textuelles (pastilles, anneaux, focus) ; le texte vert utilise --green-ink.</p>
        </section>

        <section>
          <SectionTitle hint="Geist Sans. Deux graisses : 400 et 600. La hiérarchie vient de la taille et de l'espace, pas de la couleur.">Typographie</SectionTitle>
          <Card className="divide-y divide-line">
            {[["text-2xl", "40 / 44", "Du deck au comité"], ["text-xl", "28 / 34", "Dossiers classés par fit"], ["text-lg", "20 / 28", "Risques et mitigations"], ["text-md", "16 / 24", "L'ARR réellement récurrent est de 11,6 M€."], ["text-base", "14 / 22", "Texte d'interface, tableaux, formulaires."], ["text-sm", "13 / 20", "Détails, légendes de champs."], ["text-xs", "12 / 16", "Métadonnées, pastilles de source."]].map(([cls, size, sample]) => (
              <div key={cls} className="grid grid-cols-[120px_1fr] items-baseline gap-4 px-5 py-3"><span className="tnum text-xs text-ink-3">{size}</span><span className={`${cls} ${cls === "text-2xl" || cls === "text-xl" || cls === "text-lg" ? "font-strong" : ""} text-ink`}>{sample}</span></div>
            ))}
            <div className="grid grid-cols-[120px_1fr] items-baseline gap-4 px-5 py-3"><span className="text-xs text-ink-3">Chiffres tabulaires</span><span className="tnum text-md text-ink">8 300 000 · 9 100 000 · 11 600 000 · 18 200 000</span></div>
            <div className="grid grid-cols-[120px_1fr] items-baseline gap-4 px-5 py-3"><span className="text-xs text-ink-3">Étiquette</span><span className="label">Verdict de screening</span></div>
          </Card>
        </section>

        <section>
          <SectionTitle>Espacements, rayons, ombres, mouvement</SectionTitle>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="p-5"><div className="label mb-3">Espacements (base 4 px)</div><div className="flex items-end gap-2">{[4, 8, 12, 16, 20, 24, 32, 40, 48, 64].map((s) => <div key={s} className="flex flex-col items-center gap-1"><div className="rounded-xs bg-ink-3" style={{ width: s, height: s }} /><span className="tnum text-2xs text-ink-3">{s}</span></div>)}</div></Card>
            <Card className="p-5"><div className="label mb-3">Rayons</div><div className="flex items-end gap-3">{[["xs", 4], ["sm", 6], ["md", 10], ["lg", 14], ["xl", 20]].map(([n, v]) => <div key={n} className="flex flex-col items-center gap-1"><div className="size-12 border border-line-strong bg-sunken" style={{ borderRadius: v as number }} /><span className="tnum text-2xs text-ink-3">{n} · {v}</span></div>)}</div></Card>
            <Card className="p-5"><div className="label mb-3">Ombres</div><div className="flex gap-5">{[1, 2, 3].map((n) => <div key={n} className="flex size-16 items-center justify-center rounded-md bg-raised text-xs text-ink-3" style={{ boxShadow: `var(--elev-${n})` }}>{n}</div>)}</div></Card>
            <Card className="p-5"><div className="label mb-3">Mouvement</div><p className="text-sm leading-6 text-ink-2">150 ms pour les survols, 200 ms pour les panneaux, 250 ms pour les entrées de page. Courbe de sortie douce. Tout est neutralisé si le système demande moins d&apos;animations.</p><div className="mt-3 flex gap-2"><div className="h-8 w-20 animate-fade-up rounded-sm bg-sunken" /><div className="skeleton h-8 w-28" /></div></Card>
          </div>
        </section>

        <section>
          <SectionTitle>Composants</SectionTitle>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="p-5"><div className="label mb-3">Boutons</div><div className="flex flex-wrap items-center gap-2"><Button variant="primary">Lancer l&apos;analyse</Button><Button>Ajouter des documents</Button><Button variant="ghost">Annuler</Button><Button variant="danger">Écarter</Button><Button loading>Analyse</Button><Button size="sm">Valider</Button></div></Card>
            <Card className="p-5"><div className="label mb-3">Pastilles d&apos;état : toujours un libellé, jamais la couleur seule</div><div className="flex flex-wrap gap-1.5"><Badge>Screening</Badge><Badge tone="green" dot>Documenté</Badge><Badge tone="warn" dot>Déclaratif</Badge><Badge tone="risk" dot>Manquant</Badge><Badge tone="risk"><TriangleAlert size={11} /> 2 critiques</Badge><Badge tone="info">Lecture visuelle</Badge></div></Card>
            <Card className="p-5"><div className="label mb-3">Chiffres clés et tendance</div><div className="flex items-end gap-8"><Stat label="ARR" value="11,6 M€" hint="T3 2026" /><Stat label="Runway" value="10 mois" tone="risk" hint="20 mois annoncés" /><Sparkline values={[8.3, 9.1, 9.9, 10.8, 11.6]} /></div></Card>
            <Card className="p-5"><div className="label mb-3">Saisie</div><div className="grid gap-2"><Input placeholder="Posez une question sur la data room…" /><Select defaultValue="b"><option value="a">Screening</option><option value="b">Due diligence</option></Select><Textarea rows={2} placeholder="Votre commentaire…" /></div></Card>
            <Card className="p-5"><div className="label mb-3">Divers</div><div className="flex flex-wrap items-center gap-3"><Avatar name="Hélène Vasseur" /><Avatar name="Noé Lambert" size={32} /><CompanyLogo name="Loomcycle" size={16} /><CompanyLogo name="Loomcycle" size={28} /><CompanyLogo name="Loomcycle" size={44} /><Kbd>⌘K</Kbd><Kbd>g</Kbd><Kbd>p</Kbd><Skeleton className="h-4 w-32" /></div><div className="mt-4"><CardHeader className="px-0 pt-0" title="Titre de carte" hint="Une phrase utile, pas un slogan." /></div></Card>
          </div>
          <div className="mt-4"><EmptyState title="Aucune question pour l'instant">Un état vide dit quoi faire ensuite. Ici : posez une question, chaque réponse citera le document et la page.</EmptyState></div>
        </section>

        <section>
          <SectionTitle>Raccourcis clavier</SectionTitle>
          <Card className="grid grid-cols-2 gap-x-10 gap-y-2.5 p-5 text-sm md:grid-cols-3">
            {[["⌘K", "Palette de commandes"], ["n", "Ajouter une startup"], ["g p", "Dealflow"], ["g f", "Portefeuille"], ["g t", "Fonds et thèse"], ["g a", "Gabarits et journal"], ["g d", "Design system"], ["Esc", "Fermer un panneau"]].map(([k, l]) => <div key={k} className="flex items-center gap-3"><span className="flex gap-1">{k.split(" ").map((x) => <Kbd key={x}>{x}</Kbd>)}</span><span className="text-ink-2">{l}</span></div>)}
          </Card>
        </section>
      </div>
    </>
  );
}
