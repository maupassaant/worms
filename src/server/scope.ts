/**
 * Périmètre de travail : le fonds entier, ou un véhicule choisi sous le logo.
 * Il filtre le dealflow et le portefeuille ; un dossier sans véhicule reste visible partout.
 */
import { cookies } from "next/headers";
import { SCOPE_COOKIE } from "@/lib/ui-prefs";
import { listVehicles } from "./modules/vehicles";

export async function currentScope(): Promise<string> {
  const v = (await cookies()).get(SCOPE_COOKIE)?.value ?? "";
  return v && (await listVehicles()).some((x) => x.key === v) ? v : "";
}

export const inScope = (scope: string, vehicleKey: string | null | undefined) => !scope || !vehicleKey || vehicleKey === scope;
