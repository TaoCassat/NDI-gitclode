/**
 * Handler HTTP du transport Streamable HTTP, en mode sans état : un serveur MCP et un
 * transport neufs par requête POST. Indépendant du `listen` (voir http.ts) pour pouvoir
 * être réutilisé tel quel par une fonction serverless (signature Node `(req, res)`).
 * Il ne regarde pas le chemin : c'est à l'appelant de router `/mcp` vers lui.
 * Pas d'en-têtes CORS : les clients MCP ne passent pas par un navigateur.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { MuseeApi } from "./api.js";
import type { DocAgent } from "./docagent.js";
import { creerServeur } from "./server.js";
import type { OptionsOutils } from "./tools.js";

/**
 * Vrai si le corps contient une requête qui demande la progression (`_meta.progressToken`).
 * La réponse est alors un flux SSE dans le même POST, pour y glisser les
 * `notifications/progress` avant le résultat ; sinon, réponse JSON simple (inchangée).
 */
function demandeProgression(corps: unknown): boolean {
  const messages = Array.isArray(corps) ? corps : [corps];
  return messages.some((m) => {
    const token = (m as { params?: { _meta?: { progressToken?: unknown } } } | null)?.params?._meta?.progressToken;
    return typeof token === "string" || typeof token === "number";
  });
}

/** Taille maximale du corps d'une requête (les appels d'outils font quelques centaines d'octets). */
export const TAILLE_MAX_CORPS = 64 * 1024;

export type HandlerMcp = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

/** Répond une erreur au format JSON-RPC (comme le SDK), sans fuite de détails internes. */
export function envoyerErreur(
  res: ServerResponse,
  status: number,
  code: number,
  message: string,
  enTetes: Record<string, string> = {},
): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...enTetes });
  res.end(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }));
}

/**
 * Lit le corps en s'arrêtant dès que la limite est dépassée. Écoute `data` / `end`
 * plutôt que l'itérateur asynchrone : sur Vercel, les « helpers » Node lisent le flux
 * avant nous puis le rejouent uniquement via ces deux événements.
 */
function lireCorps(req: IncomingMessage, max: number): Promise<string | "trop-gros"> {
  if (Number(req.headers["content-length"] ?? 0) > max) return Promise.resolve("trop-gros");
  return new Promise((resolve, reject) => {
    const morceaux: Buffer[] = [];
    let taille = 0;
    let fini = false;
    const surDonnees = (morceau: Buffer | string) => {
      if (fini) return;
      const m = typeof morceau === "string" ? Buffer.from(morceau) : morceau;
      taille += m.length;
      if (taille > max) {
        fini = true;
        req.removeListener("data", surDonnees);
        req.pause();
        resolve("trop-gros");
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

export interface OptionsHandler extends OptionsOutils {
  tailleMax?: number;
  docagent?: DocAgent;
}

export function creerHandlerMcp(
  api: MuseeApi,
  { tailleMax = TAILLE_MAX_CORPS, docagent, ...outils }: OptionsHandler = {},
): HandlerMcp {
  return async (req, res) => {
    if (req.method !== "POST") {
      envoyerErreur(res, 405, -32000, "Méthode non autorisée : utilisez POST.", { Allow: "POST" });
      return;
    }

    let corps: unknown;
    try {
      const texte = await lireCorps(req, tailleMax);
      if (texte === "trop-gros") {
        // On ne lit pas le reste : la connexion est fermée après la réponse.
        res.once("finish", () => req.destroy());
        envoyerErreur(res, 413, -32000, `Corps de requête trop volumineux (max ${tailleMax} octets).`, {
          Connection: "close",
        });
        return;
      }
      corps = JSON.parse(texte);
    } catch {
      envoyerErreur(res, 400, -32700, "Erreur d'analyse : le corps doit être du JSON valide.");
      return;
    }

    const server = creerServeur(api, docagent, outils);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: !demandeProgression(corps),
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, corps);
    } catch (e) {
      console.error("Erreur du transport HTTP :", e instanceof Error ? e.message : e);
      envoyerErreur(res, 500, -32603, "Erreur interne du serveur.");
    }
  };
}

/** Serveur HTTP local (sans listen) : `/mcp` → handler, tout autre chemin → 404. */
export function creerServeurHttp(api: MuseeApi, options: Omit<OptionsHandler, "tailleMax"> = {}): Server {
  const handler = creerHandlerMcp(api, options);
  return createServer((req, res) => {
    const chemin = new URL(req.url ?? "/", "http://localhost").pathname;
    if (chemin !== "/mcp") {
      envoyerErreur(res, 404, -32000, "Introuvable : l'endpoint MCP est /mcp.");
      return;
    }
    void handler(req, res);
  });
}

/** Hôte d'écoute du serveur HTTP local : HOST, sinon 127.0.0.1 (jamais toutes les interfaces par défaut). */
export function hoteDepuisEnv(env: NodeJS.ProcessEnv = process.env): string {
  return env.HOST?.trim() || "127.0.0.1";
}
