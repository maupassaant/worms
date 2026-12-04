"use client";
import { Moon } from "lucide-react";
import { Button } from "@/components/ui";
import { setTheme } from "@/app/actions";

export type ThemePref = "light" | "dark" | "auto";
/** Applique un thème tout de suite et le retient (cookie) ; « auto » suit l'appareil. */
export function applyTheme(pref: ThemePref) {
  const el = document.documentElement;
  el.dataset.themePref = pref;
  el.dataset.theme = pref === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : pref;
  void setTheme(pref);
}
export const flipTheme = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

export function ThemeToggle() {
  return <Button onClick={flipTheme}><Moon size={14} /> Basculer le thème</Button>;
}
