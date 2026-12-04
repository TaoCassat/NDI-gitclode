/**
 * MCP Apps (étape 18) : interface interactive affichée dans le chat par les hôtes compatibles
 * (Claude Desktop, claude.ai…), via le SDK officiel `@modelcontextprotocol/ext-apps`.
 * - Une ressource `ui://musee/vue.html` (type `text/html;profile=mcp-app`) : un seul HTML autonome
 *   (visite du futur jouable + fiche illustrée), construit par `npm run build:ui`.
 * - `_meta.ui.resourceUri` sur `consulter_futur`, `consulter_invention` et `rechercher_inventions`
 *   (frise chronologique, étape 22) (voir tools.ts).
 * Le contrat ne change pas : mêmes outils, descriptions, schémas et résultats JSON. Un client sans
 * MCP Apps ignore `_meta` et la ressource. `MCP_APPS=off` retire les deux (comportement d'avant).
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { RESOURCE_MIME_TYPE, registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import { HTML_VUE } from "./ui/vue-html.js";

export const URI_VUE = "ui://musee/vue.html";
export { RESOURCE_MIME_TYPE as TYPE_MIME_VUE };

/** Seule origine externe chargée par l'interface : images et polices du site du musée. */
export const ORIGINE_IMAGES = "https://musee-git-clode.vercel.app";

/** `_meta` ajouté aux outils qui ont une interface. */
export const META_VUE = { ui: { resourceUri: URI_VUE } } as const;

const META_RESSOURCE = {
  ui: {
    csp: { resourceDomains: [ORIGINE_IMAGES] }, // images et polices (font-src) ; aucun appel réseau (connectDomains vide)
    prefersBorder: true,
  },
};

/** `MCP_APPS=off` (ou 0, false, non) désactive l'interface ; activée par défaut. */
export function appsDepuisEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  const valeur = env.MCP_APPS?.trim().toLowerCase();
  return !(valeur && ["off", "0", "false", "non"].includes(valeur));
}

export function enregistrerInterface(server: McpServer): void {
  registerAppResource(
    server,
    "Interface du musée (MCP Apps)",
    URI_VUE,
    {
      title: "Interface du musée",
      description:
        "Interface interactive (MCP Apps) de consulter_futur (visite du futur jouable), de consulter_invention (fiche illustrée) et de rechercher_inventions (frise chronologique).",
      mimeType: RESOURCE_MIME_TYPE,
      _meta: META_RESSOURCE,
    },
    async () => ({
      contents: [{ uri: URI_VUE, mimeType: RESOURCE_MIME_TYPE, text: HTML_VUE, _meta: META_RESSOURCE }],
    }),
  );
}
