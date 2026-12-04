import type { Metadata } from "next";
import { cookies } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { GeistSerif } from "geist/font/serif";
import "./globals.css";
import { I18nProvider } from "@/components/app/i18n";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { themeCss } from "@/lib/fund-theme";
import { defaultLocale, fundTheme } from "@/server/fund-config";

export const metadata: Metadata = { title: { default: "Worms", template: "%s · Worms" }, description: "Du deck au comité, impact compris." };

/** Filet de sécurité : si la traduction tarde, la page s'affiche quand même. */
const I18N_SAFETY = `setTimeout(function(){document.documentElement.removeAttribute("data-i18n-pending")},2500);`;
const AUTO_THEME = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");var a=function(){if(document.documentElement.dataset.themePref==="auto")document.documentElement.dataset.theme=m.matches?"dark":"light"};a();m.addEventListener("change",a)})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const pref = jar.get("worms_theme")?.value;
  // La langue choisie sur l'appareil, sinon celle du fonds (config/fund.json, l'anglais par défaut).
  const chosen = jar.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(chosen) ? chosen : defaultLocale();
  const theme = pref === "dark" ? "dark" : pref === "auto" ? "auto" : "light";
  // Couleurs du fonds (config/fund.json) : elles remplacent l'accent neutre de src/styles/tokens.css.
  const brand = themeCss(fundTheme());
  return (
    <html lang={locale} data-i18n-pending={locale === "en" ? "" : undefined} data-theme={theme === "auto" ? "light" : theme} data-theme-pref={theme} suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable} ${GeistSerif.variable}`}>
      {/* Thème automatique : suit le réglage de l'appareil, avant le premier affichage puis à chaque changement. */}
      {(theme === "auto" || locale === "en" || brand) && <head>{brand && <style dangerouslySetInnerHTML={{ __html: brand }} />}{theme === "auto" && <script dangerouslySetInnerHTML={{ __html: AUTO_THEME }} />}{locale === "en" && <script dangerouslySetInnerHTML={{ __html: I18N_SAFETY }} />}</head>}
      <body><I18nProvider locale={locale}>{children}</I18nProvider></body>
    </html>
  );
}
