/**
 * Serveur du site : `/api/*` (contrat §5), `/images/*` (banque d'images à la racine du dépôt)
 * et les pages statiques de `public/`. Aucune dépendance en dehors de Node.
 *
 *   npm run dev      -> http://localhost:3000  (PORT pour changer)
 */
import { createServer, type IncomingMessage, type Server } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { creerApi, HttpError, MAX_BODY, type MuseeData } from "./api.js";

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

async function lireCorps(req: IncomingMessage): Promise<string> {
  let taille = 0;
  const morceaux: Buffer[] = [];
  for await (const m of req) {
    taille += m.length;
    if (taille > MAX_BODY) throw new HttpError(400, "Corps de requête trop gros.");
    morceaux.push(m);
  }
  return Buffer.concat(morceaux).toString("utf8");
}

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

    if (url.pathname.startsWith("/api/") || url.pathname === "/api") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*"); // DocAgent / MCP en local
      try {
        const corps = await api({ methode, url, lireCorps: () => lireCorps(req) });
        res.writeHead(200).end(JSON.stringify(corps));
      } catch (e) {
        if (e instanceof HttpError) res.writeHead(e.status).end(JSON.stringify({ erreur: e.message }));
        else {
          console.error(e);
          res.writeHead(500).end(JSON.stringify({ erreur: "Erreur interne du serveur." }));
        }
      }
      return;
    }

    if (methode !== "GET" && methode !== "HEAD") {
      res.writeHead(405).end();
      return;
    }

    const trouve = url.pathname.startsWith("/images/")
      ? await fichier(cheminSur(IMAGES_DIR, url.pathname.slice("/images/".length)))
      : await fichier(cheminSur(PUBLIC_DIR, url.pathname));

    if (trouve) {
      res.writeHead(200, { "Content-Type": trouve.type }).end(methode === "HEAD" ? undefined : trouve.contenu);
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
