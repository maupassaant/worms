/**
 * Bibliothèque de composants Worms (primitives sans état).
 * Tout passe par les tokens : aucune couleur, aucun rayon, aucune ombre en dur.
 */
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { smoothPath } from "@/lib/curve";

/* ------------------------------ Bouton ----------------------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "brand" | "secondary" | "ghost" | "danger"; size?: "sm" | "md"; loading?: boolean };

export const buttonClass = ({ variant = "secondary", size = "md" }: Pick<ButtonProps, "variant" | "size"> = {}) =>
  cn(
    "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-sm font-strong transition-base active:scale-[0.98] disabled:opacity-45 disabled:active:scale-100",
    size === "sm" ? "h-7 px-2.5 text-xs" : "h-8.5 px-3.5 text-sm",
    variant === "primary" && "bg-ink text-ink-inverse hover:bg-brand-solid",
    variant === "brand" && "bg-brand-solid text-ink-inverse shadow-1 hover:bg-brand-ink",
    variant === "secondary" && "border border-line-strong bg-raised text-ink shadow-1 hover:bg-hover",
    variant === "ghost" && "text-ink-2 hover:bg-hover hover:text-ink",
    variant === "danger" && "border border-risk-line bg-risk-tint text-risk hover:opacity-90",
  );

export function Button({ variant, size, loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button className={cn(buttonClass({ variant, size }), className)} disabled={disabled || loading} {...rest}>
      {loading && <span className="size-3 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
}

/* ------------------------------ Logo ------------------------------- */

const initials = (name: string) => name.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/**
 * La place du logo d'une société, partout où elle est nommée. Sans logo renseigné (deals.logo_url),
 * un monogramme tient la place à la même taille : rien ne bouge le jour où le logo arrive.
 */
export function CompanyLogo({ name, src, size = 32, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const box = cn("inline-flex shrink-0 items-center justify-center overflow-hidden border border-line bg-raised", size <= 20 ? "rounded-xs" : "rounded-sm", className);
  if (src) return <span className={box} style={{ width: size, height: size }} aria-hidden><img src={src} alt="" className="size-full object-contain p-[12%]" /></span>;
  return (
    <span className={cn(box, "bg-sunken font-strong text-ink-2 select-none")} style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.36)), letterSpacing: "0.02em" }} aria-hidden>
      {initials(name)}
    </span>
  );
}

/* ------------------------------ Badge ------------------------------ */

type Tone = "neutral" | "green" | "risk" | "warn" | "info";
const TONES: Record<Tone, string> = {
  neutral: "bg-sunken text-ink-2 border-line",
  green: "bg-green-tint text-green-ink border-green-line",
  risk: "bg-risk-tint text-risk border-risk-line",
  warn: "bg-warn-tint text-warn border-warn-line",
  info: "bg-info-tint text-info border-line",
};
/** Le stade du tour (Seed, Série A, B…), en pastille discrète. */
export const RoundBadge = ({ name, className }: { name: string; className?: string }) =>
  name ? <span className={cn("inline-flex h-5 shrink-0 items-center rounded-full border border-line bg-sunken px-2 text-2xs font-strong whitespace-nowrap text-ink-2", className)}>{name}</span> : null;

export function Badge({ tone = "neutral", children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex h-5.5 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-2xs font-strong", TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/* ------------------------------ Carte ------------------------------ */

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-lg border border-line bg-surface shadow-1", className)} {...rest}>
      {children}
    </div>
  );
}
export function CardHeader({ title, hint, action, className }: { title: ReactNode; hint?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pt-4 pb-3", className)}>
      <div className="min-w-0">
        <h3 className="text-base text-ink">{title}</h3>
        {hint && <p className="mt-0.5 text-sm text-ink-3">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------- Titres de page -------------------------- */

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        {eyebrow && <div className="label mb-2">{eyebrow}</div>}
        <h1 className="page-title text-xl text-ink">{title}</h1>
        {description && <p className="mt-5 max-w-[68ch] text-sm text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, count, action, hint }: { children: ReactNode; count?: number; action?: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h2 className="flex items-baseline gap-2 text-md text-ink">
          {children}
          {count !== undefined && <span className="tnum text-sm font-normal text-ink-3">{count}</span>}
        </h2>
        {hint && <p className="mt-0.5 text-sm text-ink-3">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

/* ----------------------------- État vide --------------------------- */

export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-line-strong bg-sunken/40 px-8 py-12 text-center">
      {icon && <div className="mb-4 flex size-10 items-center justify-center rounded-md border border-line bg-raised text-ink-2 shadow-1">{icon}</div>}
      <p className="text-md font-strong text-ink">{title}</p>
      {children && <p className="mt-1.5 max-w-[52ch] text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* --------------------------- Champs de saisie ---------------------- */

const field = "w-full rounded-sm border border-line-strong bg-raised px-3 text-sm text-ink placeholder:text-ink-3 transition-base hover:border-ink-3 focus:border-green focus:outline-none focus:ring-2 focus:ring-green/25";
export const Input = ({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) => <input className={cn(field, "h-8.5", className)} {...rest} />;
export const Textarea = ({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cn(field, "py-2 leading-6", className)} {...rest} />;
export const Select = ({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={cn(field, "h-8.5 appearance-none bg-[right_10px_center] bg-no-repeat pr-8", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none' stroke='%236e6b64' stroke-width='1.5'%3E%3Cpath d='M1 1l4 4 4-4'/%3E%3C/svg%3E\")" }} {...rest}>
    {children}
  </select>
);

/* ------------------------------ Divers ----------------------------- */

export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-line-strong bg-raised px-1 font-sans text-2xs text-ink-2 shadow-1">{children}</kbd>;
export const Skeleton = ({ className }: { className?: string }) => <div className={cn("skeleton", className)} aria-hidden />;

export function Avatar({ name, size = 24, src }: { name: string; size?: number; src?: string | null }) {
  const init = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-sunken font-strong text-ink-2" style={{ width: size, height: size, fontSize: size * 0.4 }} title={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="size-full object-cover" /> : init}
    </span>
  );
}

/** Statut : jamais la couleur seule, toujours un libellé et une pastille. */
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "risk" | "warn" | "green" }) {
  return (
    <div className="min-w-0">
      <div className="label">{label}</div>
      <div className={cn("tnum mt-1 text-lg font-strong", tone === "risk" ? "text-risk" : tone === "warn" ? "text-warn" : tone === "green" ? "text-green-ink" : "text-ink")}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-ink-3">{hint}</div>}
    </div>
  );
}

/* ------------------- Carte chiffrée, bandeau, onglets ----------------- */



/** Onglets en pastilles : chaque onglet est un lien. */
export function Segmented({ items, label }: { items: { href: string; label: string; count?: number; active: boolean }[]; label: string }) {
  return (
    <nav className="inline-flex gap-0.5 rounded-md border border-line bg-sunken p-0.5" aria-label={label}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.active ? "page" : undefined} className={cn("flex h-7.5 items-center gap-1.5 rounded-sm px-3 text-sm transition-base", i.active ? "bg-raised font-strong text-ink shadow-1" : "text-ink-2 hover:text-ink")}>
          {i.label}{i.count !== undefined && <span className="tnum text-xs font-normal text-ink-3">{i.count}</span>}
        </Link>
      ))}
    </nav>
  );
}



/**
 * Tendance d'une série unique : courbe lissée, aire en fondu, dernier point marqué.
 * Le titre du bloc nomme la série (pas de légende).
 */
export function Sparkline({ values, width = 120, height = 32 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <span className="text-xs text-ink-3">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = 5;
  const pts = values.map((v, i) => ({ x: pad + (i / (values.length - 1)) * (width - pad * 2), y: height - pad - ((v - min) / (max - min || 1)) * (height - pad * 2) }));
  const d = smoothPath(pts);
  const id = `sp-${Math.round(values[0])}-${values.length}-${Math.round(values[values.length - 1])}-${width}`;
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} role="img" aria-label={`Tendance : de ${values[0].toLocaleString("fr-FR")} à ${values[values.length - 1].toLocaleString("fr-FR")}`}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--ink)" stopOpacity="0.14" />
          <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${last.x} ${height} L${pts[0].x} ${height} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="var(--ink-2)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="3.5" fill="var(--ink)" stroke="var(--surface)" strokeWidth="2" />
    </svg>
  );
}

/* ----------------------------- Bloc repliable ---------------------- */

/** Divulgation progressive : le détail existe, mais on ne le montre que si on le demande. */
export function Fold({ title, hint, aside, count, children, open, className }: { title: ReactNode; hint?: ReactNode; aside?: ReactNode; count?: number; children: ReactNode; open?: boolean; className?: string }) {
  return (
    <details className={cn("fold group/fold rounded-lg border border-line bg-surface", className)} open={open}>
      <summary className="flex items-center gap-3 rounded-lg px-5 py-4 transition-base hover:bg-hover">
        <svg className="chev shrink-0 text-ink-3" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 3l4 4-4 4" /></svg>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2 text-base font-strong text-ink">{title}{count !== undefined && <span className="tnum text-sm font-normal text-ink-3">{count}</span>}</span>
          {hint && <span className="mt-0.5 block text-sm text-ink-3">{hint}</span>}
        </span>
        {aside}
      </summary>
      <div className="border-t border-line">{children}</div>
    </details>
  );
}
