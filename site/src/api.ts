/**
 * API du musée : contrat du §5 du cahier des charges.
 *
 * Lecture seule, sauf le calcul de fin (stateless). Erreurs `{ "erreur": "message" }`
 * avec 400 (paramètre invalide), 404 (introuvable), 405 (méthode).
 * Le front ET le serveur MCP passent par ces routes : ne pas changer leur forme sans
 * prévenir l'équipe.
 *
 * Écarts connus des données corrigés ici (comme le fait le mock de mcp-server) :
 *  - `expo-permanente.inventions` est une phrase -> liste des ids historiques ;
 *  - les crises, cartes et fins du futur reçoivent `nature: "anticipation"`.
 */
import { existsSync, readFileSync } from "node:fs";

type Json = Record<string, any>;

export interface MuseeData {
  salles: Json[];
  inventions: Json[];
  expositions: Json[];
  parcours: Json[];
  futur: { tronc_commun: Json[]; epoques: Json[]; fins: Json[] } & Json;
}

/**
 * Données : `data/musee_data.json` à la racine du dépôt (source unique).
 * Pour Vercel (Root Directory = site/), `npm run build` en copie une version dans `site/data/` (ignorée par git),
 * embarquée avec la fonction (`includeFiles` de vercel.json). L'original passe en premier : en local, une copie
 * périmée n'est jamais lue.
 */
const DATA_CANDIDATS = [
  new URL("../../data/musee_data.json", import.meta.url),
  new URL("../data/musee_data.json", import.meta.url),
];
export const DATA_PATH = DATA_CANDIDATS.find((u) => existsSync(u)) ?? DATA_CANDIDATS[0];
const NATURES = ["historique", "anticipation"] as const;
const AXES = ["tech", "planete", "humain"] as const;
const MAX_BODY = 10_000;

export function chargerDonnees(): MuseeData {
  return JSON.parse(readFileSync(DATA_PATH, "utf8"));
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Minuscules, sans accents, `_` et `-` -> espace : « Lépine » trouve « concours_lepine ». */
function normaliser(texte: string): string {
  return texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[_-]+/g, " ");
}

function texteRecherche(inv: Json): string {
  const champs = [inv.titre, inv.resume, inv.description, inv.impact, inv.lieu, inv.origine, inv.salle_id];
  for (const liste of [inv.tags, inv.acteurs]) if (Array.isArray(liste)) champs.push(...liste);
  return normaliser(champs.filter((c) => typeof c === "string").join(" "));
}

function parseEntier(nom: string, valeur: string): number {
  if (!/^-?\d{1,6}$/.test(valeur)) throw new HttpError(400, `Paramètre « ${nom} » invalide : entier attendu.`);
  return Number(valeur);
}

export interface RequeteApi {
  methode: string;
  url: URL;
  lireCorps: () => Promise<string>;
}

/** Renvoie une fonction qui répond à une requête `/api/...` ou lève une HttpError. */
export function creerApi(data: MuseeData = chargerDonnees()) {
  const historiques = data.inventions;
  const tronc = data.futur.tronc_commun;
  const toutes = [...historiques, ...tronc];
  const parId = new Map(toutes.map((i) => [i.id, i]));
  const sallesIds = new Set(data.salles.map((s) => s.id));
  const anticipation = <T extends Json>(o: T) => ({ ...o, nature: "anticipation" as const });

  const expositions = data.expositions.map((e) =>
    Array.isArray(e.inventions) ? e : { ...e, inventions: historiques.map((i) => i.id) },
  );
  const parcours = data.parcours.map((p) => ({
    ...p,
    inventions: (p.inventions as string[]).map((id) => parId.get(id)).filter(Boolean),
  }));
  const epoques: Json[] = data.futur.epoques.map((e) => ({
    ...e,
    crise: anticipation(e.crise),
    cartes: e.cartes.map((c: Json) => anticipation(c)),
  }));
  const fins = data.futur.fins.map(anticipation);

  function rechercher(params: URLSearchParams): Json[] {
    const autorises = new Set(["q", "salle_id", "annee_min", "annee_max", "nature"]);
    for (const cle of new Set(params.keys())) {
      if (!autorises.has(cle)) throw new HttpError(400, `Paramètre inconnu : « ${cle} ».`);
      if (params.getAll(cle).length > 1) throw new HttpError(400, `Paramètre « ${cle} » répété.`);
    }
    const get = (cle: string) => params.get(cle) || undefined; // `?q=` = absent
    const q = get("q");
    const salle = get("salle_id");
    const nature = get("nature");
    const min = get("annee_min") !== undefined ? parseEntier("annee_min", get("annee_min")!) : undefined;
    const max = get("annee_max") !== undefined ? parseEntier("annee_max", get("annee_max")!) : undefined;

    if (q !== undefined && q.length > 200) throw new HttpError(400, "Paramètre « q » trop long (200 caractères max).");
    if (salle !== undefined && !sallesIds.has(salle)) throw new HttpError(400, `Salle inconnue : « ${salle} ».`);
    if (nature !== undefined && !(NATURES as readonly string[]).includes(nature))
      throw new HttpError(400, "Paramètre « nature » invalide : historique ou anticipation.");
    if (min !== undefined && max !== undefined && min > max)
      throw new HttpError(400, "« annee_min » doit être inférieure ou égale à « annee_max ».");

    const source = nature === "historique" ? historiques : nature === "anticipation" ? tronc : toutes;
    const mots = q ? normaliser(q).split(/\s+/).filter(Boolean) : [];
    return source.filter((inv) => {
      if (salle && inv.salle_id !== salle) return false;
      if (min !== undefined && inv.annee < min) return false;
      if (max !== undefined && inv.annee > max) return false;
      if (mots.length && !mots.every((m) => texteRecherche(inv).includes(m))) return false;
      return true;
    });
  }

  function calculerFin(body: unknown): Json {
    const choix = (body as Json | null)?.choix;
    if (!Array.isArray(choix) || choix.length !== 4 || !choix.every((c) => typeof c === "string"))
      throw new HttpError(400, "« choix » doit être un tableau de 4 ids de cartes.");
    const cartes = choix.map((id: string, i: number) => {
      const carte = epoques[i].cartes.find((c: Json) => c.id === id);
      if (!carte)
        throw new HttpError(400, `« ${id} » n'est pas une carte de ${epoques[i].id} (une carte par époque, dans l'ordre).`);
      return carte;
    });
    const decompte: Record<string, number> = Object.fromEntries(AXES.map((a) => [a, 0]));
    for (const c of cartes) decompte[c.axe] += 1;
    const max = Math.max(...Object.values(decompte));
    const gagnants = AXES.filter((a) => decompte[a] === max);
    const axe = gagnants.length === 1 ? gagnants[0] : cartes[3].axe;
    return { nature: "anticipation", choix, decompte, fin: fins.find((f) => f.axe === axe) };
  }

  return async function repondre({ methode, url, lireCorps }: RequeteApi): Promise<unknown> {
    const chemin = url.pathname.replace(/\/+$/, "") || "/";
    const exiger = (m: string) => {
      if (methode !== m) throw new HttpError(405, `Méthode ${methode} non autorisée sur ${chemin}.`);
    };

    if (chemin === "/api/salles") return exiger("GET"), data.salles;
    if (chemin === "/api/inventions") return exiger("GET"), rechercher(url.searchParams);
    const m = chemin.match(/^\/api\/inventions\/([^/]+)$/);
    if (m) {
      exiger("GET");
      const id = decodeURIComponent(m[1]);
      if (!/^(inv-\d{4}-\d{2}|fut-\d{4})$/.test(id))
        throw new HttpError(400, `Id invalide : « ${id} » (attendu inv-AAAA-NN ou fut-AAAA).`);
      const inv = parId.get(id);
      if (!inv) throw new HttpError(404, `Invention introuvable : « ${id} ».`);
      return inv;
    }
    if (chemin === "/api/expositions") return exiger("GET"), expositions;
    if (chemin === "/api/parcours") return exiger("GET"), parcours;
    if (chemin === "/api/futur/epoques") return exiger("GET"), epoques;
    if (chemin === "/api/futur/fin") {
      exiger("POST");
      const brut = await lireCorps();
      let corps: unknown;
      try {
        corps = JSON.parse(brut);
      } catch {
        throw new HttpError(400, "Corps JSON invalide.");
      }
      return calculerFin(corps);
    }
    throw new HttpError(404, `Route introuvable : ${methode} ${chemin}.`);
  };
}

export { MAX_BODY };
