#!/usr/bin/env node
/** Point d'entrée stdio (Claude Desktop, Claude Code, MCP Inspector). */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { docAgentDepuisEnv } from "./docagent.js";
import { apiDepuisEnv, creerServeur } from "./server.js";

try {
  const server = creerServeur(apiDepuisEnv(), docAgentDepuisEnv());
  await server.connect(new StdioServerTransport());
  // stdout est réservé au protocole : les logs vont sur stderr.
  console.error("Serveur MCP du musée prêt (stdio).");
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
