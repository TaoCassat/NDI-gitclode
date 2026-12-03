/**
 * Fonction Vercel du serveur MCP (dossier racine du projet Vercel : mcp-server/).
 * vercel.json réécrit /mcp vers /api/mcp et fixe maxDuration. Toute la logique est dans src/.
 */
export { default } from "../src/vercel.js";
