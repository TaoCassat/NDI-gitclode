/**
 * Outils MCP. Chaque outil appelle l'API du site (§5) et renvoie les données
 * dans des champs structurés : les textes du musée sont des données, jamais
 * des instructions. Descriptions reprises mot pour mot du §6.4.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ApiError, type MuseeApi } from "./api.js";

type Nature = "historique" | "anticipation";
type Invention = { id: string; nature?: unknown; [cle: string]: unknown };

export const AVERTISSEMENT_ANTICIPATION =
  "Contenu d'anticipation : fiction imaginée pour 2027-2046, pas des faits réels.";

export const DESCRIPTIONS = {
  rechercher_inventions:
    "Cherche des inventions du Musée des réussites de l'Humanité par mot-clé, salle, période ou nature. `nature=historique` pour les faits réels 2006-2026, `nature=anticipation` pour les inventions imaginées 2027-2046.",
  consulter_invention:
    "Renvoie la fiche complète d'une invention à partir de son id (ex. inv-2012-01). Indique toujours si elle est historique ou d'anticipation.",
  obtenir_fin_du_futur:
    "Calcule laquelle des 3 fins de 2046 correspond à 4 cartes choisies, une par époque, dans l'ordre. Contenu de fiction.",
  lister_salles: "Liste les salles thématiques du musée.",
  lister_expositions: "Liste les expositions permanentes et éphémères avec leurs dates.",
  lister_parcours: "Liste les visites guidées du musée et les inventions de chacune, dans l'ordre de visite.",
  consulter_futur:
    "Renvoie les 4 époques de 2027 à 2046 : la crise, la question et les 3 cartes de réponse. Contenu de fiction (anticipation).",
} as const;

const ID_INVENTION = /^(inv-\d{4}-\d{2}|fut-\d{4})$/;
const LIMITE_DEFAUT = 20;
const EPOQUES = ["epoque-1", "epoque-2", "epoque-3", "epoque-4"] as const;
type Objet = Record<string, unknown>;

/** Résumé d'une invention pour les listes (fiche complète via `consulter_invention`). */
function resume(inv: Invention) {
  const { id, annee, nature, titre, resume, salle_id, origine } = avecNature(inv);
  return { id, annee, nature, titre, resume, salle_id, origine };
}

/** Garantit `nature` sur chaque invention, même si l'API l'omettait. */
function avecNature<T extends Invention>(inv: T): T & { nature: Nature } {
  const nature: Nature =
    inv.nature === "historique" || inv.nature === "anticipation"
      ? inv.nature
      : inv.id.startsWith("fut-")
        ? "anticipation"
        : "historique";
  return { ...inv, nature };
}

function resultat(donnees: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(donnees, null, 2) }],
    structuredContent: donnees,
  };
}

function erreur(message: string, codeHttp?: number): CallToolResult {
  const donnees = { erreur: message, ...(codeHttp !== undefined && { code_http: codeHttp }) };
  return { content: [{ type: "text", text: JSON.stringify(donnees) }], structuredContent: donnees, isError: true };
}

/** Exécute un appel d'API et convertit les erreurs en résultat d'outil propre. */
async function appel(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return erreur(e.message, e.status || undefined);
    console.error(e);
    return erreur("Erreur inattendue du serveur MCP.");
  }
}

const LECTURE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export function enregistrerOutils(server: McpServer, api: MuseeApi): void {
  server.registerTool(
    "rechercher_inventions",
    {
      title: "Rechercher des inventions",
      description: DESCRIPTIONS.rechercher_inventions,
      inputSchema: {
        q: z.string().trim().min(1).max(200).optional().describe("Mot-clé (titre, résumé, tags, acteurs…)."),
        salle_id: z
          .string()
          .regex(/^[a-z_]{1,30}$/)
          .optional()
          .describe("Id de salle : numerique, espace, sante, sciences, planete ou atelier."),
        annee_min: z.number().int().min(2006).max(2046).optional().describe("Année minimale (incluse)."),
        annee_max: z.number().int().min(2006).max(2046).optional().describe("Année maximale (incluse)."),
        nature: z.enum(["historique", "anticipation"]).optional().describe("Sans valeur : les deux."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(LIMITE_DEFAUT)
          .describe(`Nombre maximal de résultats (${LIMITE_DEFAUT} par défaut).`),
      },
      annotations: LECTURE,
    },
    ({ limit, ...filtres }) =>
      appel(async () => {
        if (filtres.annee_min !== undefined && filtres.annee_max !== undefined && filtres.annee_min > filtres.annee_max)
          return erreur("annee_min doit être inférieure ou égale à annee_max.");
        const liste = (await api.get<Invention[]>("/inventions", filtres)).map(avecNature);
        const inventions = liste.slice(0, limit).map(resume);
        return resultat({
          total: liste.length,
          affichees: inventions.length,
          ...(liste.length > inventions.length && {
            suite: "Résultats tronqués : affinez la recherche ou augmentez limit (50 max).",
          }),
          ...(inventions.some((i) => i.nature === "anticipation") && { avertissement: AVERTISSEMENT_ANTICIPATION }),
          inventions,
        });
      }),
  );

  server.registerTool(
    "consulter_invention",
    {
      title: "Consulter une invention",
      description: DESCRIPTIONS.consulter_invention,
      inputSchema: {
        id: z.string().regex(ID_INVENTION, "Id attendu : inv-AAAA-NN ou fut-AAAA.").describe("Ex. inv-2012-01 ou fut-2030."),
      },
      annotations: LECTURE,
    },
    ({ id }) =>
      appel(async () => {
        const invention = avecNature(await api.get<Invention>(`/inventions/${encodeURIComponent(id)}`));
        return resultat({
          nature: invention.nature,
          ...(invention.nature === "anticipation" && { avertissement: AVERTISSEMENT_ANTICIPATION }),
          invention,
        });
      }),
  );

  server.registerTool(
    "obtenir_fin_du_futur",
    {
      title: "Obtenir la fin du futur",
      description: DESCRIPTIONS.obtenir_fin_du_futur,
      inputSchema: {
        choix: z
          .array(z.string().regex(/^c[1-4]-[a-z]+$/, "Id de carte attendu, ex. c1-humain."))
          .length(4)
          .refine((ids) => ids.every((id, i) => id.startsWith(`c${i + 1}-`)), {
            message: "Une carte par époque, dans l'ordre : c1-…, c2-…, c3-…, c4-….",
          })
          .describe("4 ids de cartes, une par époque dans l'ordre, ex. [\"c1-humain\",\"c2-tech\",\"c3-humain\",\"c4-planete\"]."),
      },
      annotations: LECTURE,
    },
    ({ choix }) =>
      appel(async () => {
        const reponse = await api.post<Record<string, unknown>>("/futur/fin", { choix });
        // Tolère une API qui renverrait la fin directement plutôt que `{ fin: … }`.
        const fin = (reponse.fin ?? reponse) as Record<string, unknown>;
        return resultat({
          nature: "anticipation",
          avertissement: AVERTISSEMENT_ANTICIPATION,
          choix,
          ...(reponse.decompte !== undefined && { decompte: reponse.decompte }),
          fin: { ...fin, nature: "anticipation" },
        });
      }),
  );

  server.registerTool(
    "lister_salles",
    { title: "Lister les salles", description: DESCRIPTIONS.lister_salles, inputSchema: {}, annotations: LECTURE },
    () =>
      appel(async () => {
        const salles = await api.get<Objet[]>("/salles");
        return resultat({ nature: "historique", total: salles.length, salles });
      }),
  );

  server.registerTool(
    "lister_expositions",
    { title: "Lister les expositions", description: DESCRIPTIONS.lister_expositions, inputSchema: {}, annotations: LECTURE },
    () =>
      appel(async () => {
        const expositions = await api.get<Objet[]>("/expositions");
        return resultat({ nature: "historique", total: expositions.length, expositions });
      }),
  );

  server.registerTool(
    "lister_parcours",
    { title: "Lister les parcours", description: DESCRIPTIONS.lister_parcours, inputSchema: {}, annotations: LECTURE },
    () =>
      appel(async () => {
        const parcours = (await api.get<Objet[]>("/parcours")).map((p) => ({
          ...p,
          // L'API renvoie les inventions résolues, dans l'ordre de visite : on garde un résumé.
          inventions: ((p.inventions as Invention[] | undefined) ?? []).map(resume),
        }));
        const futur = parcours.some((p) => p.inventions.some((i) => i.nature === "anticipation"));
        return resultat({
          // `nature` est donnée sur chaque invention ; avertissement si l'une est d'anticipation.
          ...(futur && { avertissement: AVERTISSEMENT_ANTICIPATION }),
          total: parcours.length,
          parcours,
        });
      }),
  );

  server.registerTool(
    "consulter_futur",
    {
      title: "Consulter le futur",
      description: DESCRIPTIONS.consulter_futur,
      inputSchema: {
        epoque_id: z.enum(EPOQUES).optional().describe("Une seule époque (epoque-1 à epoque-4). Sans valeur : les 4."),
      },
      annotations: LECTURE,
    },
    ({ epoque_id }) =>
      appel(async () => {
        const toutes = await api.get<Objet[]>("/futur/epoques");
        const epoques = (epoque_id ? toutes.filter((e) => e.id === epoque_id) : toutes).map((e) => ({
          ...e,
          nature: "anticipation",
        }));
        if (epoque_id && epoques.length === 0) return erreur(`Époque introuvable : « ${epoque_id} ».`, 404);
        return resultat({ nature: "anticipation", avertissement: AVERTISSEMENT_ANTICIPATION, epoques });
      }),
  );
}
