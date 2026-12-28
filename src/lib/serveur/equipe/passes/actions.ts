"use server";

import { refresh } from "next/cache";
import { base } from "../../base";
import { journaliser } from "../journal";
import type { RetourReg } from "../reglages/actions";
import { exigerDroit } from "../securite/droits";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** La personne est là : date et compte qui l'accueille, une seule fois (un second appui ne change rien). */
export async function accueillir(id: unknown): Promise<RetourReg> {
  const s = await exigerDroit("pass");
  if (!s) return { erreur: "refuse" };
  if (typeof id !== "string" || !UUID.test(id)) return { erreur: "champs" };
  const r = await base(`passes?id=eq.${id}&accueilli_le=is.null`, { method: "PATCH", corps: { accueilli_le: new Date().toISOString(), accueilli_par: s.profilId }, prefer: "return=representation" }).catch(() => null);
  if (!r?.ok) return { erreur: "panne" };
  if (((await r.json().catch(() => [])) as unknown[]).length) await journaliser("pass.accueil", s.profilId, null, { cible: id });
  refresh();
  return { ok: true };
}
