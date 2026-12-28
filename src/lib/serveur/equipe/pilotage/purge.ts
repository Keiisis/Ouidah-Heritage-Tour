import "server-only";
import { CONSERVATION_JOURS } from "@/content/espace-pilotage";
import { purgerConversations } from "../../assistant/conversations";
import { base } from "../../base";
import { lireTaches } from "./taches";

/** Lignes du journal des envois (courriels_journal) plus vieilles que CONSERVATION_JOURS ; false si la base ne répond pas. */
async function purgerJournalEnvois() {
  try {
    const avant = encodeURIComponent(new Date(Date.now() - CONSERVATION_JOURS * 86_400_000).toISOString());
    return (await base(`courriels_journal?cree_le=lt.${avant}`, { method: "DELETE", prefer: "return=minimal" })).ok;
  } catch {
    return false;
  }
}

/** Pass Ouidah de plus de 3 ans (durée annoncée dans la politique de confidentialité) ; false si la base ne répond pas. */
async function purgerPasses() {
  try {
    const avant = new Date();
    avant.setUTCFullYear(avant.getUTCFullYear() - 3);
    return (await base(`passes?cree_le=lt.${encodeURIComponent(avant.toISOString())}`, { method: "DELETE", prefer: "return=minimal" })).ok;
  } catch {
    return false;
  }
}

/** Même politique que la boîte de réception ; le journal des envois (11/11) suit la même durée. */
export async function traiterPurge() {
  const reglages = await lireTaches();
  if (!reglages) return { erreur: "panne" as const };
  if (!reglages.purge_actif) return { ok: true as const, active: false, nombre: 0 };
  const [nombre, journal, passes] = await Promise.all([purgerConversations(), purgerJournalEnvois(), purgerPasses()]);
  const panne = nombre === null || !journal || !passes;
  try {
    const r = await base("equipe_journal", { method: "POST", corps: { action: "donnees.purge", profil_id: null, details: panne ? { motif: "panne" } : { nombre } }, prefer: "return=minimal" });
    if (!r.ok || panne) return { erreur: "panne" as const };
  } catch { return { erreur: "panne" as const }; }
  return { ok: true as const, active: true, nombre };
}
