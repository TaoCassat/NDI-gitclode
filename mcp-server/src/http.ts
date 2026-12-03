#!/usr/bin/env node
/** Point d'entrée Streamable HTTP local : POST http://localhost:PORT/mcp (PORT, 3001 par défaut). */
import { creerServeurHttp } from "./handler.js";
import { apiDepuisEnv } from "./server.js";

try {
  const port = Number(process.env.PORT ?? 3001);
  const serveur = creerServeurHttp(apiDepuisEnv());
  serveur.on("error", (e) => {
    console.error(e.message);
    process.exit(1);
  });
  serveur.listen(port, () => console.error(`Serveur MCP du musée prêt (HTTP) : http://localhost:${port}/mcp`));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
