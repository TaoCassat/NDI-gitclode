/**
 * Fonction Vercel : toute l'API `/api/*` (contrat §5).
 * La réécriture de `vercel.json` (`/api/:chemin*` -> `/api`) transmet le chemin d'origine
 * dans le paramètre `chemin` : on reconstruit l'URL avant de la passer à l'API.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { creerApi, type MuseeData } from "../src/api.js";
// Données embarquées dans la fonction (module généré par `npm run build`).
import donnees from "../data/donnees.js";
import { repondreApi } from "../src/http-api.js";

const api = creerApi(donnees as unknown as MuseeData);

export function urlOrigine(brute: string): string {
  const url = new URL(brute, "http://musee");
  const chemin = url.searchParams.get("chemin");
  if (chemin !== null) {
    url.searchParams.delete("chemin");
    if (url.pathname === "/api" || url.pathname === "/api/") url.pathname = "/api/" + chemin.replace(/^\/+/, "");
  }
  return url.pathname + url.search;
}

export default function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  req.url = urlOrigine(req.url ?? "/");
  return repondreApi(api, req, res);
}
