#!/usr/bin/env node
/**
 * Point d'entrée Streamable HTTP local : POST http://HOST:PORT/mcp (PORT, 3002 par défaut ; DocAgent occupe 3001).
 * HOST : 127.0.0.1 par défaut (pas d'exposition au réseau local) ; HOST=0.0.0.0 pour écouter partout.
 */
import { creerServeurHttp } from "./handler.js";
import { docAgentDepuisEnv } from "./docagent.js";
import { apiDepuisEnv } from "./server.js";
import { hoteDepuisEnv } from "./handler.js";

try {
  const port = Number(process.env.PORT ?? 3002);
  const hote = hoteDepuisEnv();
  // MCP_TOKEN (facultatif) réserve relire_fiche aux porteurs du jeton ; la lecture reste libre.
  const jeton = process.env.MCP_TOKEN?.trim() || undefined;
  const serveur = creerServeurHttp(apiDepuisEnv(), { docagent: docAgentDepuisEnv(), jeton });
  serveur.on("error", (e) => {
    console.error(e.message);
    process.exit(1);
  });
  serveur.listen(port, hote, () =>
    console.error(
      `Serveur MCP du musée prêt (HTTP) : http://${hote.includes(":") ? `[${hote}]` : hote}:${port}/mcp` +
        (jeton ? " (relire_fiche protégé par MCP_TOKEN)" : ""),
    ),
  );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
