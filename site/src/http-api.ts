/**
 * Réponse HTTP de l'API (§5), commune au serveur local (`serveur.ts`) et à la fonction Vercel (`api/index.ts`).
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { creerApi, HttpError, MAX_BODY } from "./api.js";

type Api = ReturnType<typeof creerApi>;

/**
 * Lit le corps par les événements `data` / `end` (et pas `for await`, qui renvoie 0 octet sur Vercel).
 * Si le runtime a déjà lu et analysé le corps (`req.body`), on le reprend tel quel.
 */
export function lireCorps(req: IncomingMessage): Promise<string> {
  const dejaLu = (req as IncomingMessage & { body?: unknown }).body;
  if (dejaLu !== undefined && dejaLu !== null && dejaLu !== "") {
    const texte = typeof dejaLu === "string" ? dejaLu : Buffer.isBuffer(dejaLu) ? dejaLu.toString("utf8") : JSON.stringify(dejaLu);
    if (texte.length > MAX_BODY) return Promise.reject(new HttpError(400, "Corps de requête trop gros."));
    return Promise.resolve(texte);
  }
  if (Number(req.headers["content-length"] ?? 0) > MAX_BODY) return Promise.reject(new HttpError(400, "Corps de requête trop gros."));
  return new Promise((resolve, reject) => {
    const morceaux: Buffer[] = [];
    let taille = 0;
    let fini = false;
    const surDonnees = (morceau: Buffer | string) => {
      if (fini) return;
      const m = typeof morceau === "string" ? Buffer.from(morceau) : morceau;
      taille += m.length;
      if (taille > MAX_BODY) {
        fini = true;
        req.removeListener("data", surDonnees);
        req.pause();
        reject(new HttpError(400, "Corps de requête trop gros."));
        return;
      }
      morceaux.push(m);
    };
    req.on("data", surDonnees);
    req.on("end", () => {
      if (fini) return;
      fini = true;
      resolve(Buffer.concat(morceaux).toString("utf8"));
    });
    req.on("error", (e) => {
      if (fini) return;
      fini = true;
      reject(e);
    });
  });
}

export async function repondreApi(api: Api, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://musee");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*"); // DocAgent / MCP
  try {
    const corps = await api({ methode: req.method ?? "GET", url, lireCorps: () => lireCorps(req) });
    res.writeHead(200).end(JSON.stringify(corps));
  } catch (e) {
    if (e instanceof HttpError) res.writeHead(e.status).end(JSON.stringify({ erreur: e.message }));
    else {
      console.error(e);
      res.writeHead(500).end(JSON.stringify({ erreur: "Erreur interne du serveur." }));
    }
  }
}
