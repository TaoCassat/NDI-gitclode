/**
 * Serveur local du site : `/api/*` (contrat §5), `/images/*` et les pages statiques de `public/`.
 * Aucune dépendance en dehors de Node. En ligne (Vercel), `public/` est servi en statique et
 * `/api/*` par la fonction `api/index.ts`, qui réutilise `repondreApi`.
 *
 *   npm run dev      -> http://localhost:3000  (PORT pour changer)
 */
import { createServer, type Server } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { creerApi, type MuseeData } from "./api.js";
import { repondreApi } from "./http-api.js";

const PUBLIC_DIR = fileURLToPath(new URL("../public/", import.meta.url));
// Banque d'images : `site/public/images/` par défaut (servie en statique, donc déployée avec le site sur Vercel),
// ou le dossier donné par la variable d'environnement IMAGES_DIR.
const IMAGES_DIR = process.env.IMAGES_DIR ? resolve(process.env.IMAGES_DIR) + sep : join(PUBLIC_DIR, "images") + sep;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

/** Résout un chemin d'URL dans `racine`, ou null s'il en sort (pas de `../`). */
function cheminSur(racine: string, cheminUrl: string): string | null {
  const complet = normalize(join(racine, decodeURIComponent(cheminUrl)));
  return complet.startsWith(normalize(racine)) || complet + sep === normalize(racine) ? complet : null;
}

async function fichier(chemin: string | null): Promise<{ contenu: Buffer; type: string } | null> {
  if (!chemin) return null;
  try {
    let p = chemin;
    if ((await stat(p)).isDirectory()) p = join(p, "index.html");
    return { contenu: await readFile(p), type: TYPES[extname(p).toLowerCase()] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}

export function creerServeur(data?: MuseeData): Server {
  const api = creerApi(data);

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://musee");
    const methode = req.method ?? "GET";

    if (url.pathname.startsWith("/api/") || url.pathname === "/api") return repondreApi(api, req, res);

    if (methode !== "GET" && methode !== "HEAD") {
      res.writeHead(405).end();
      return;
    }

    const trouve = url.pathname.startsWith("/images/")
      ? await fichier(cheminSur(IMAGES_DIR, url.pathname.slice("/images/".length)))
      : await fichier(cheminSur(PUBLIC_DIR, url.pathname));

    if (trouve) {
      res.writeHead(200, { "Content-Type": trouve.type, "Cache-Control": "no-cache" }).end(methode === "HEAD" ? undefined : trouve.contenu);
    } else {
      const page404 = await fichier(join(PUBLIC_DIR, "404.html"));
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }).end(page404?.contenu ?? "Page introuvable");
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT ?? 3000);
  creerServeur().listen(port, () => console.log(`Musée sur http://localhost:${port}  (API : /api)`));
}
