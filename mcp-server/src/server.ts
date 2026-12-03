import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { MuseeApi } from "./api.js";
import type { DocAgent } from "./docagent.js";
import { enregistrerOutils } from "./tools.js";

export const NOM_SERVEUR = "musee-des-reussites";
export const VERSION = "0.1.0";

/**
 * Crée un serveur MCP (sans transport) branché sur l'API du musée.
 * `relire_fiche` n'est proposé que si un client DocAgent est fourni (DOCAGENT_URL).
 */
export function creerServeur(api: MuseeApi, docagent?: DocAgent): McpServer {
  const server = new McpServer({ name: NOM_SERVEUR, version: VERSION });
  enregistrerOutils(server, api, docagent);
  return server;
}

export function apiDepuisEnv(): MuseeApi {
  const url = process.env.MUSEE_API_URL;
  if (!url) throw new Error("Variable d'environnement MUSEE_API_URL manquante (ex. http://localhost:4000).");
  return new MuseeApi({ baseUrl: url });
}
