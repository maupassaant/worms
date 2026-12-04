"use client";
import { createContext, useContext, useEffect } from "react";
import { setLocale } from "@/app/actions";
import { cn } from "@/lib/cn";
import { makeTranslator, translateDom, type Locale, type Translator } from "@/lib/i18n";

let active: Translator | null = null;
/** Le texte dans la langue affichée (pour ce qui ne passe pas par l'écran : recherche, filtres). */
export const tr = (s: string) => (active ? active.text(s) : s);

const LocaleCtx = createContext<Locale>("fr");
export const useLocale = () => useContext(LocaleCtx);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleCtx.Provider value={locale}>{children}<I18nRuntime locale={locale} /></LocaleCtx.Provider>;
}

/**
 * Applique la langue au rendu. En anglais, le dictionnaire se charge à part (le français n'en a pas
 * besoin), puis la page est relue une fois l'hydratation faite : le texte rendu par le serveur reste
 * celui que React attend, et chaque changement ultérieur passe par le dictionnaire.
 */
function I18nRuntime({ locale }: { locale: Locale }) {
  useEffect(() => {
    if (locale !== "en") return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    const reveal = () => document.documentElement.removeAttribute("data-i18n-pending");
    const start = async () => {
      // L'interface, puis ce que Worms a écrit dans le jeu d'exemple (analyses, descriptions, fil).
      const [ui, demo] = await Promise.all([import("@/i18n/en.json"), import("@/i18n/en-demo.json")]);
      const dict = { ...(demo.default as Record<string, string>), ...(ui.default as Record<string, string>) };
      if (cancelled) return;
      // On attend que React ait repris chaque élément rendu par le serveur : traduire avant ferait
      // diverger le texte que l'hydratation compare. Trois secondes au plus.
      const t0 = performance.now();
      const tick = () => {
        if (cancelled) return;
        if (!hydrated() && performance.now() - t0 < 3000) return void requestAnimationFrame(tick);
        active = makeTranslator(dict);
        stop = translateDom(document.body, active);
        reveal();
      };
      requestAnimationFrame(tick);
    };
    if (document.readyState === "complete") void start();
    else window.addEventListener("load", () => void start(), { once: true });
    return () => { cancelled = true; stop?.(); };
  }, [locale]);
  return null;
}

/**
 * Chaque élément qui porte du texte à traduire a-t-il déjà sa fibre React ? Les éléments ajoutés hors
 * de React (champs cachés des actions serveur, HTML injecté) ne comptent pas : ils n'ont pas de texte.
 */
function hydrated() {
  for (const el of document.body.querySelectorAll("main *, aside *, header *, nav *")) {
    if (el.closest("[hidden], template, script, svg")) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && /\p{L}/u.test(n.nodeValue ?? "")) || el.hasAttribute("title") || el.hasAttribute("placeholder") || el.hasAttribute("aria-label");
    if (hasText && !Object.keys(el).some((k) => k.startsWith("__reactFiber$"))) return false;
  }
  return true;
}

/** Change de langue : le choix est retenu (cookie) et la page se recharge dans la nouvelle langue. */
export async function switchLocale(l: Locale) {
  await setLocale(l);
  window.location.reload();
}

/** Le choix de la langue, en deux pastilles : FR, EN. Chaque libellé est dans sa propre langue. */
export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const opts: [Locale, string, string][] = [["fr", "FR", "Français"], ["en", "EN", "English"]];
  return (
    <div role="radiogroup" aria-label="Langue / Language" translate="no" className={cn("inline-flex h-7 items-center rounded-full border border-line bg-surface p-0.5", className)}>
      {opts.map(([v, short, long]) => (
        <button key={v} type="button" role="radio" aria-checked={locale === v} title={long} onClick={() => locale !== v && void switchLocale(v)} className={cn("h-6 rounded-full px-2.5 text-2xs font-strong tracking-wide transition-base", locale === v ? "bg-ink text-ink-inverse" : "text-ink-3 hover:text-ink")}>
          {short}
        </button>
      ))}
    </div>
  );
}
