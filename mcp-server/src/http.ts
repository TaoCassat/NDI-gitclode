#!/usr/bin/env node
/** Point d'entrée Streamable HTTP local : POST http://localhost:PORT/mcp (PORT, 3002 par défaut ; DocAgent occupe 3001). */
import { creerServeurHttp } from "./handler.js";
import { docAgentDepuisEnv } from "./docagent.js";
import { apiDepuisEnv } from "./server.js";

try {
  const port = Number(process.env.PORT ?? 3002);
  // MCP_TOKEN (facultatif) réserve relire_fiche aux porteurs du jeton ; la lecture reste libre.
  const jeton = process.env.MCP_TOKEN?.trim() || undefined;
  const serveur = creerServeurHttp(apiDepuisEnv(), { docagent: docAgentDepuisEnv(), jeton });
  serveur.on("error", (e) => {
    console.error(e.message);
    process.exit(1);
  });
  serveur.listen(port, () =>
    console.error(
      `Serveur MCP du musée prêt (HTTP) : http://localhost:${port}/mcp` +
        (jeton ? " (relire_fiche protégé par MCP_TOKEN)" : ""),
    ),
  );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
