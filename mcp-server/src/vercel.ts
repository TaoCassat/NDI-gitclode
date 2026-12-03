/**
 * Entrée Vercel (fonction Node `api/mcp.ts`, `/mcp` y est réécrit par vercel.json).
 * Ne fait que lire l'environnement et déléguer à `creerHandlerMcp` : mêmes règles de
 * transport qu'en local (POST seul, 64 Kio, pas de CORS, un serveur par requête).
 * Variables : MUSEE_API_URL (obligatoire), DOCAGENT_URL (active relire_fiche),
 * MCP_TOKEN (protège relire_fiche). Le jeton n'est jamais journalisé.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { docAgentDepuisEnv } from "./docagent.js";
import { creerHandlerMcp, envoyerErreur, type HandlerMcp } from "./handler.js";
import { apiDepuisEnv } from "./server.js";
import type { OptionsOutils } from "./tools.js";

/**
 * Construit le handler à partir des variables d'environnement, comme `http.ts`
 * (lève une erreur si MUSEE_API_URL manque). `options` ne sert qu'aux tests.
 */
export function creerHandlerVercel(options: OptionsOutils = {}): HandlerMcp {
  return creerHandlerMcp(apiDepuisEnv(), {
    docagent: docAgentDepuisEnv(),
    jeton: process.env.MCP_TOKEN?.trim() || undefined,
    ...options,
  });
}

/** Réponse à un GET (navigateur, sonde) : 405 comme en local, avec un message qui dit quoi faire. */
function repondreGet(res: ServerResponse): void {
  envoyerErreur(
    res,
    405,
    -32000,
    "Serveur MCP du Musée des réussites de l'Humanité. Cet endpoint attend des requêtes " +
      "JSON-RPC en POST (transport MCP Streamable HTTP) : branchez un client MCP sur cette URL.",
    { Allow: "POST" },
  );
}

/** Enveloppe une fabrique de handler : GET expliqué, configuration lue à la première requête. */
export function entreeVercel(fabrique: () => HandlerMcp): HandlerMcp {
  let handler: HandlerMcp | undefined;
  return async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === "GET") {
      repondreGet(res);
      return;
    }
    if (!handler) {
      try {
        handler = fabrique();
      } catch (e) {
        // Message volontairement générique : aucune valeur de variable n'est renvoyée ni journalisée.
        console.error("Configuration du serveur MCP invalide :", e instanceof Error ? e.message : "erreur inconnue");
        envoyerErreur(res, 500, -32603, "Serveur MCP mal configuré (variables d'environnement).");
        return;
      }
    }
    await handler(req, res);
  };
}

/** Handler par défaut de la fonction Vercel. */
export default entreeVercel(() => creerHandlerVercel());
