import type {
  MuseeExposition,
  MuseeInvention,
  MuseeParcours,
  MuseeSalle,
  Nature,
} from "./types";

/**
 * Client HTTP strictement branché sur l'API du site (§5 du cahier des charges).
 * Règle #3 : DocAgent lit les données via l'API du site, jamais directement dans le JSON.
 */
export function getMuseeOrigin(): string {
  const raw = process.env.MUSEE_API_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "").replace(/\/api$/, "");
}

export function getMuseeApiUrl(): string {
  return `${getMuseeOrigin()}/api`;
}

export interface MuseeCoverImage {
  url: string;
  auteur: string;
  licence: string;
  licenceUrl?: string;
  description?: string;
}

type CreditsMap = Record<
  string,
  {
    invention?: string;
    images?: {
      chemin?: string;
      auteur?: string;
      licence?: string;
      licence_url?: string;
      description?: string;
    }[];
  }
>;

let creditsCache: { origin: string; data: CreditsMap; fetchedAt: number } | null = null;

export async function obtenirImageInvention(id: string): Promise<MuseeCoverImage | null> {
  const origin = getMuseeOrigin();
  const now = Date.now();

  try {
    if (!creditsCache || creditsCache.origin !== origin || now - creditsCache.fetchedAt > 300_000) {
      const res = await fetch(`${origin}/images/credits.json`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(5_000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as CreditsMap;
      creditsCache = { origin, data, fetchedAt: now };
    }

    const entry = creditsCache.data[id];
    const first = entry?.images?.[0];
    if (!first?.chemin) return null;

    const cleanPath = first.chemin.replace(/^\/+/, "");
    return {
      url: `${origin}/${cleanPath}`,
      auteur: first.auteur || "Auteur inconnu",
      licence: first.licence || "Licence libre",
      licenceUrl: first.licence_url,
      description: first.description,
    };
  } catch {
    return null;
  }
}

async function fetchMusee<T>(path: string): Promise<T> {
  const base = getMuseeApiUrl();
  const res = await fetch(`${base}${path}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { erreur?: string } | null;
    throw new Error(body?.erreur || `API du musée indisponible (HTTP ${res.status})`);
  }

  return (await res.json()) as T;
}

export async function listerSalles(): Promise<MuseeSalle[]> {
  return fetchMusee<MuseeSalle[]>("/salles");
}

export async function rechercherInventions(params?: {
  q?: string;
  salle_id?: string;
  annee_min?: number;
  annee_max?: number;
  nature?: Nature;
}): Promise<MuseeInvention[]> {
  const search = new URLSearchParams();
  if (params?.q) search.set("q", params.q.slice(0, 180));
  if (params?.salle_id) search.set("salle_id", params.salle_id);
  if (params?.annee_min !== undefined) search.set("annee_min", String(params.annee_min));
  if (params?.annee_max !== undefined) search.set("annee_max", String(params.annee_max));
  if (params?.nature) search.set("nature", params.nature);

  const qs = search.toString();
  return fetchMusee<MuseeInvention[]>(`/inventions${qs ? `?${qs}` : ""}`);
}

export async function consulterInvention(id: string): Promise<MuseeInvention> {
  return fetchMusee<MuseeInvention>(`/inventions/${encodeURIComponent(id)}`);
}

export async function listerExpositions(): Promise<MuseeExposition[]> {
  return fetchMusee<MuseeExposition[]>("/expositions");
}

export async function listerParcours(): Promise<MuseeParcours[]> {
  return fetchMusee<MuseeParcours[]>("/parcours");
}

/**
 * Formate une invention du musée en document Markdown éditable par DocAgent.
 */
export function formaterInventionEnDocument(inv: MuseeInvention): string {
  const natureLabel =
    inv.nature === "anticipation"
      ? "Anticipation (fiction 2027-2046)"
      : "Historique (fait réel 2006-2026)";

  const sourcesBloc =
    inv.sources && inv.sources.length > 0
      ? inv.sources.map((s) => `- ${s}`).join("\n")
      : "- Aucune source enregistrée (à vérifier avant mise en ligne)";

  return [
    `# ${inv.titre}`,
    "",
    `- **Identifiant** : ${inv.id}`,
    `- **Année** : ${inv.annee}`,
    `- **Nature** : ${natureLabel}`,
    `- **Salle** : ${inv.salle_id}`,
    `- **Origine** : ${inv.origine}`,
    `- **Acteurs** : ${inv.acteurs.join(", ")}`,
    `- **Lieu** : ${inv.lieu}`,
    "",
    "## Résumé",
    inv.resume,
    "",
    "## Description",
    inv.description,
    "",
    "## Impact",
    inv.impact,
    "",
    "## Mots-clés",
    inv.tags.join(", "),
    "",
    "## Sources",
    sourcesBloc,
  ].join("\n");
}

/**
 * Formate un parcours guidé du musée en dossier de visite éditable par DocAgent.
 */
export function formaterParcoursEnDocument(parcours: MuseeParcours): string {
  const etapes = parcours.inventions
    .map((inv, idx) => {
      const badge = inv.nature === "anticipation" ? "[Anticipation / Fiction]" : "[Historique]";
      return [
        `### Étape ${idx + 1} — ${inv.titre} (${inv.annee}) ${badge}`,
        inv.resume,
        "",
        inv.description,
        `> Impact : ${inv.impact}`,
      ].join("\n");
    })
    .join("\n\n");

  return [
    `# Dossier de visite : ${parcours.titre}`,
    "",
    `- **Identifiant** : ${parcours.id}`,
    `- **Durée estimée** : ${parcours.duree_min} minutes`,
    `- **Public cible** : ${parcours.public}`,
    `- **Nombre d'étapes** : ${parcours.inventions.length}`,
    "",
    "## Étapes du parcours",
    "",
    etapes,
  ].join("\n");
}
