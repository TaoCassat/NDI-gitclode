/**
 * Contrôle du jeton `Authorization: Bearer …` (§6.5). Il sert aujourd'hui à `relire_fiche`
 * en HTTP quand `MCP_TOKEN` est défini (l'outil consomme le quota LLM de DocAgent) ; voir le
 * handler de l'outil dans `tools.ts`. Les 7 outils de lecture restent accessibles sans jeton,
 * et aucun jeton n'est demandé en stdio (serveur local).
 *
 * Usage (le transport HTTP transmet les en-têtes) :
 *   if (jeton && !jetonValide(extra.requestInfo?.headers.authorization, jeton)) → erreur JETON_REQUIS
 */
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Vrai si l'en-tête `Authorization` porte exactement le jeton attendu (schéma Bearer).
 * Faux si aucun jeton n'est configuré.
 * Comparaison à temps constant (empreintes SHA-256 de même longueur).
 */
export function jetonValide(enTete: string | string[] | undefined, attendu: string | undefined): boolean {
  if (!attendu) return false;
  const valeur = Array.isArray(enTete) ? enTete[0] : enTete;
  const m = /^Bearer[ \t]+(\S+)[ \t]*$/i.exec(valeur ?? "");
  if (!m) return false;
  const empreinte = (s: string) => createHash("sha256").update(s, "utf8").digest();
  return timingSafeEqual(empreinte(m[1]), empreinte(attendu));
}
