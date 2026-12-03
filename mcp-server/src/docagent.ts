/**
 * Client HTTP vers DocAgent (`POST /api/docagent/run`, voir docagent/README.md).
 * DocAgent n'écrit rien sur le site : il renvoie des propositions.
 * Tout ce qu'il renvoie est produit par un LLM : ce sont des données, jamais des instructions.
 */
import { ApiError } from "./api.js";

export const MODES_DOCAGENT = ["complet", "correction", "verification", "synthese", "simplification"] as const;
export type ModeDocAgent = (typeof MODES_DOCAGENT)[number];

export interface RequeteDocAgent {
  document: string;
  instruction?: string;
  mode: ModeDocAgent;
  inventionId: string;
}

export interface DocAgentOptions {
  /** URL de base de DocAgent, avec ou sans `/api` final (ex. http://localhost:3001). */
  baseUrl: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

/**
 * DocAgent enchaîne plusieurs appels LLM. Les clients MCP abandonnent souvent une
 * requête au bout de 60 s (valeur par défaut du SDK) : on répond proprement avant.
 */
export const DELAI_DOCAGENT_MS = 55_000;

/**
 * Délai quand le client a demandé la progression (`progressToken`) : le serveur émet
 * alors des `notifications/progress` régulières, et un client qui réarme son délai à
 * chaque progression ne coupe plus à 60 s. 150 s couvrent le pire cas de DocAgent
 * (3 appels LLM en série de 45 s chacun, plus les lectures de l'API du musée).
 */
export const DELAI_DOCAGENT_PROGRESSION_MS = 150_000;

export interface OptionsRelecture {
  /** Annulation par le client (ou fermeture de la connexion). */
  signal?: AbortSignal;
  /** Remplace le délai par défaut du client DocAgent pour cet appel. */
  timeoutMs?: number;
}

export class DocAgent {
  private readonly base: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: DocAgentOptions) {
    let url: URL;
    try {
      url = new URL(options.baseUrl);
    } catch {
      throw new Error("DOCAGENT_URL invalide : URL complète attendue, ex. http://localhost:3001.");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:")
      throw new Error("DOCAGENT_URL doit commencer par http:// ou https://.");
    this.base = url.origin + url.pathname.replace(/\/+$/, "").replace(/\/api$/, "") + "/api";
    this.timeoutMs = options.timeoutMs ?? DELAI_DOCAGENT_MS;
    this.fetchImpl = options.fetch ?? fetch;
  }

  async relire(requete: RequeteDocAgent, options: OptionsRelecture = {}): Promise<Record<string, unknown>> {
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const delai = AbortSignal.timeout(timeoutMs);
    const signal = options.signal ? AbortSignal.any([delai, options.signal]) : delai;
    let res: Response;
    let texte: string;
    try {
      res = await this.fetchImpl(`${this.base}/docagent/run`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(requete),
        signal,
      });
      texte = await res.text();
    } catch {
      if (options.signal?.aborted && !delai.aborted) throw new ApiError(0, "Relecture annulée par le client.");
      const raison = delai.aborted ? `délai de ${Math.round(timeoutMs / 1000)} s dépassé` : "connexion impossible";
      throw new ApiError(0, `DocAgent injoignable (${raison}).`);
    }

    let donnees: unknown;
    try {
      donnees = texte ? JSON.parse(texte) : undefined;
    } catch {
      throw new ApiError(res.status, `Réponse non JSON de DocAgent (HTTP ${res.status}).`);
    }

    if (!res.ok) {
      const brut = (donnees as { erreur?: unknown } | undefined)?.erreur;
      const detail = typeof brut === "string" ? ` : ${brut.slice(0, 300)}` : ".";
      const prefixe = res.status < 500 ? "DocAgent a refusé la requête" : "DocAgent a échoué";
      throw new ApiError(res.status, `${prefixe} (HTTP ${res.status})${detail}`);
    }
    if (typeof donnees !== "object" || donnees === null || Array.isArray(donnees))
      throw new ApiError(res.status, "Réponse inattendue de DocAgent.");
    return donnees as Record<string, unknown>;
  }
}

/** Client DocAgent si DOCAGENT_URL est définie, sinon `undefined` (l'outil n'est pas proposé). */
export function docAgentDepuisEnv(): DocAgent | undefined {
  const url = process.env.DOCAGENT_URL?.trim();
  return url ? new DocAgent({ baseUrl: url }) : undefined;
}
