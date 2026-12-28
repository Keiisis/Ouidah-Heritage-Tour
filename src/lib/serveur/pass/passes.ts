import "server-only";
import type { ChoixPass } from "@/lib/pass";
import { base } from "../base";
import { sha256 } from "../equipe/outils";

// Table passes (supabase/migrations/20261228_pass_ouidah.sql) : le jeton du QR n'y est gardé qu'en empreinte. La base lue seule
// ne permet donc pas de refaire le pass de quelqu'un.
export type LignePasse = { id: string; prenom: string; nom: string; pays: string; langue: string; code: string; choix: ChoixPass };

/** Pass d'un jeton : ce que la page montre à qui tient le QR, jamais le téléphone ni l'e-mail. undefined : base muette. */
export async function trouverPass(jeton: string): Promise<LignePasse | null | undefined> {
  try {
    const r = await base(`passes?select=id,prenom,nom,pays,langue,code,choix&jeton_hash=eq.${sha256(jeton)}&limit=1`);
    return r.ok ? (((await r.json()) as LignePasse[])[0] ?? null) : undefined;
  } catch {
    return undefined;
  }
}
