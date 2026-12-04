/**
 * La langue côté serveur, pour ce qui sort de Worms (exports) : celle de la personne qui exporte,
 * lue dans son cookie, à défaut celle de config/fund.json. Même dictionnaire et même traducteur que
 * l'écran ; hors requête, la langue par défaut du fonds.
 */
import { cookies } from "next/headers";
import en from "@/i18n/en.json";
import enDemo from "@/i18n/en-demo.json";
import { isLocale, LOCALE_COOKIE, makeTranslator, type Locale, type Translator } from "@/lib/i18n";
import { defaultLocale } from "./fund-config";

export type Tr = (s: string) => string;
const same: Tr = (s) => s;
let english: Translator | null = null;

export async function requestLocale(): Promise<Locale> {
  try {
    const v = (await cookies()).get(LOCALE_COOKIE)?.value;
    return isLocale(v) ? v : defaultLocale();
  } catch {
    return defaultLocale();
  }
}

/** Le traducteur d'une langue : l'identité en français, le dictionnaire complet en anglais. */
export function translator(locale: Locale): Tr {
  if (locale !== "en") return same;
  english ??= makeTranslator({ ...(enDemo as Record<string, string>), ...(en as Record<string, string>) });
  return english.text;
}

export const requestTranslator = async () => translator(await requestLocale());
