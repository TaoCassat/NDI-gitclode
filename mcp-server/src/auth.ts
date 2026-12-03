/**
 * Contrôle du jeton `Authorization: Bearer …` (§6.5), réservé à un futur outil qui écrit.
 * Les outils de lecture restent accessibles sans jeton : rien ici ne leur est appliqué.
 *
 * Usage prévu dans un outil qui écrit (le transport HTTP transmet les en-têtes) :
 *   if (!jetonValide(extra.requestInfo?.headers.authorization, process.env.MCP_TOKEN)) → erreur
 */
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Vrai si l'en-tête `Authorization` porte exactement le jeton attendu (schéma Bearer).
 * Faux si aucun jeton n'est configuré : un outil qui écrit reste alors fermé.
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
