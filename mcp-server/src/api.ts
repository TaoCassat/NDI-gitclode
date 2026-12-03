/**
 * Client HTTP vers l'API du site (contrat §5 du cahier des charges).
 * Le serveur MCP passe exclusivement par ici : il ne lit jamais les données en direct.
 */

export class ApiError extends Error {
  constructor(
    /** Code HTTP renvoyé par l'API, ou 0 si l'API est injoignable. */
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface MuseeApiOptions {
  /** URL de base du site, avec ou sans `/api` final (ex. http://localhost:4000). */
  baseUrl: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export type Query = Record<string, string | number | undefined>;

export class MuseeApi {
  private readonly base: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: MuseeApiOptions) {
    let url: URL;
    try {
      url = new URL(options.baseUrl);
    } catch {
      // La valeur n'est pas recopiée : le message peut finir dans les journaux d'un hébergeur.
      throw new Error("MUSEE_API_URL invalide : URL complète attendue, ex. http://localhost:3000.");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:")
      throw new Error("MUSEE_API_URL doit commencer par http:// ou https://.");
    this.base = url.origin + url.pathname.replace(/\/+$/, "").replace(/\/api$/, "") + "/api";
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.fetchImpl = options.fetch ?? fetch;
  }

  get<T>(path: string, query?: Query): Promise<T> {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== "") params.set(k, String(v));
    const qs = params.toString();
    return this.request<T>("GET", path + (qs ? `?${qs}` : ""));
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.base + path;
    let res: Response;
    let texte: string;
    try {
      res = await this.fetchImpl(url, {
        method,
        headers: { Accept: "application/json", ...(body !== undefined && { "Content-Type": "application/json" }) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      // Lu dans le même try : le délai couvre aussi un corps qui n'arrive jamais.
      texte = await res.text();
    } catch (e) {
      const raison = e instanceof Error && e.name === "TimeoutError" ? "délai dépassé" : "connexion impossible";
      throw new ApiError(0, `API du musée injoignable (${raison}).`);
    }

    let donnees: unknown;
    try {
      donnees = texte ? JSON.parse(texte) : undefined;
    } catch {
      throw new ApiError(res.status, `Réponse non JSON de l'API du musée (HTTP ${res.status}).`);
    }

    if (!res.ok) {
      const erreur = (donnees as { erreur?: unknown } | undefined)?.erreur;
      throw new ApiError(
        res.status,
        typeof erreur === "string" ? erreur.slice(0, 300) : `Erreur HTTP ${res.status} de l'API du musée.`,
      );
    }
    return donnees as T;
  }
}
