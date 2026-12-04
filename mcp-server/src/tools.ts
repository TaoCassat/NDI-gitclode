/**
 * Outils MCP. Chaque outil appelle l'API du site (§5) et renvoie les données
 * dans des champs structurés : les textes du musée sont des données, jamais
 * des instructions. Descriptions reprises mot pour mot du §6.4.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { ApiError, type MuseeApi, type Query } from "./api.js";
import { META_VUE } from "./apps.js";
import { jetonValide } from "./auth.js";
import { DELAI_DOCAGENT_PROGRESSION_MS, MODES_DOCAGENT, type DocAgent } from "./docagent.js";

type Nature = "historique" | "anticipation";
type Invention = { id: string; nature?: unknown; [cle: string]: unknown };
/** Nature d'une réponse : `nature` pour un seul contenu, `natures` pour une liste (vide : aucun contenu du musée). */
type NatureReponse = { nature: Nature } | { natures: Nature[] };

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
  relire_fiche:
    "Fait relire une fiche d'invention du musée par DocAgent, l'atelier éditorial multi-agents du site : vérification des faits auprès de l'API du musée, correction, simplification ou synthèse. Renvoie des propositions à valider ; rien n'est modifié sur le site.",
} as const;

export const AVERTISSEMENT_IA =
  "Contenu généré par une IA (DocAgent) : propositions à vérifier par un humain avant tout usage. Rien n'a été modifié sur le site.";

const ID_INVENTION = /^(inv-\d{4}-\d{2}|fut-\d{4})$/;
const LIMITE_DEFAUT = 20;
const EPOQUES = ["epoque-1", "epoque-2", "epoque-3", "epoque-4"] as const;
type Objet = Record<string, unknown>;

/** Résumé d'une invention pour les listes (fiche complète via `consulter_invention`). */
function resume(inv: Invention) {
  const { id, annee, nature, titre, resume, salle_id, origine } = avecNature(inv);
  return { id, annee, nature, titre, resume, salle_id, origine };
}

/** Réponse de l'API qui n'a pas la forme du contrat §5 (liste ou objet attendu). */
function reponseInattendue(): ApiError {
  return new ApiError(502, "Réponse inattendue de l'API du musée.");
}

/** Lit une liste de l'API (§5) ; toute autre forme est une erreur propre, pas un plantage. */
async function lireListe<T>(api: MuseeApi, chemin: string, query?: Query): Promise<T[]> {
  const donnees = await api.get<unknown>(chemin, query);
  if (!Array.isArray(donnees)) throw reponseInattendue();
  return donnees.filter((x): x is T => typeof x === "object" && x !== null);
}

/** Lit un objet de l'API (§5). */
async function lireObjet<T extends Objet>(promesse: Promise<unknown>): Promise<T> {
  const donnees = await promesse;
  if (typeof donnees !== "object" || donnees === null || Array.isArray(donnees)) throw reponseInattendue();
  return donnees as T;
}

/** Garantit `nature` sur chaque invention, même si l'API l'omettait. */
function avecNature<T extends Invention>(inv: T): T & { nature: Nature } {
  const nature: Nature =
    inv.nature === "historique" || inv.nature === "anticipation" ? inv.nature : natureDepuisId(inv.id);
  return { ...inv, nature };
}

/** `fut-*` = anticipation (2027-2046), le reste (`inv-*`) = historique. */
function natureDepuisId(id: unknown): Nature {
  return String(id ?? "").startsWith("fut-") ? "anticipation" : "historique";
}

/** Natures présentes, sans doublon, dans un ordre stable (historique puis anticipation). */
function naturesPresentes(natures: Nature[]): Nature[] {
  return (["historique", "anticipation"] as const).filter((n) => natures.includes(n));
}

/** Pour une liste qui regroupe des inventions : natures réellement présentes, note, avertissement si du futur. */
function avecNaturesDeduites(natures: Nature[], donnees: Record<string, unknown>): Record<string, unknown> {
  const presentes = naturesPresentes(natures);
  return {
    natures: presentes,
    note: "La nature (historique ou anticipation) est donnée sur chaque invention : rechercher_inventions ou consulter_invention.",
    ...(presentes.includes("anticipation") && { avertissement: AVERTISSEMENT_ANTICIPATION }),
    ...donnees,
  };
}

function resultat(donnees: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(donnees, null, 2) }],
    structuredContent: donnees,
  };
}

/** Une erreur ne renvoie aucun contenu du musée (`natures: []`), sauf le futur, toujours marqué anticipation. */
const AUCUN_CONTENU: NatureReponse = { natures: [] };
const FUTUR: NatureReponse = { nature: "anticipation" };

function erreur(message: string, codeHttp?: number, nature: NatureReponse = AUCUN_CONTENU): CallToolResult {
  const donnees = { erreur: message, ...(codeHttp !== undefined && { code_http: codeHttp }), ...nature };
  return { content: [{ type: "text", text: JSON.stringify(donnees) }], structuredContent: donnees, isError: true };
}

/**
 * Erreurs produites par le SDK avant l'outil (arguments refusés par le schéma, outil inconnu) :
 * même format JSON que les autres erreurs, avec la nature. Installé par `creerServeur`.
 */
export function erreurAvantOutil(message: string): CallToolResult {
  const outil = /for tool ([a-z_]+)/.exec(message)?.[1];
  const nature = outil === "consulter_futur" || outil === "obtenir_fin_du_futur" ? FUTUR : AUCUN_CONTENU;
  return erreur(message.replace(/^MCP error -?\d+: /, ""), undefined, nature);
}

/** Exécute un appel d'API et convertit les erreurs en résultat d'outil propre (sans pile ni URL interne). */
async function appel(fn: () => Promise<CallToolResult>, nature: NatureReponse = AUCUN_CONTENU): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return erreur(e.message, e.status || undefined, nature);
    console.error(e);
    return erreur("Erreur inattendue du serveur MCP.", undefined, nature);
  }
}

/** Schémas stricts (§6.5) : tout argument inconnu est rejeté par le SDK avec une erreur d'outil. */
const SANS_ARGUMENT = z.object({}).strict();

const LECTURE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

// Bornes de la réponse de `relire_fiche` (le texte de DocAgent vient d'un LLM : on ne garde que des champs connus).
const MAX_ELEMENTS = 20;
const MAX_TEXTE = 2_000;
const MAX_DOCUMENT = 25_000;

/** Met une fiche du musée en texte pour DocAgent (même plan que la fiche éditable de DocAgent). Champ vide = ligne ou section omise. */
export function ficheEnDocument(inv: Invention & { nature: Nature }): string {
  const txt = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
  const liste = (v: unknown) => (Array.isArray(v) ? v.map(txt).filter(Boolean).join(", ") : txt(v));
  const ligne = (etiquette: string, v: string) => (v ? [`- **${etiquette}** : ${v}`] : []);
  const section = (titre: string, v: string) => (v ? ["", `## ${titre}`, v] : []);
  const sources = Array.isArray(inv.sources) ? inv.sources.map(txt).filter(Boolean) : [];
  return [
    `# ${txt(inv.titre) || inv.id}`,
    "",
    ...ligne("Identifiant", inv.id),
    ...ligne("Année", txt(inv.annee)),
    ...ligne(
      "Nature",
      inv.nature === "anticipation" ? "Anticipation (fiction 2027-2046)" : "Historique (fait réel 2006-2026)",
    ),
    ...ligne("Salle", txt(inv.salle_id)),
    ...ligne("Origine", txt(inv.origine)),
    ...ligne("Acteurs", liste(inv.acteurs)),
    ...ligne("Lieu", txt(inv.lieu)),
    ...section("Résumé", txt(inv.resume)),
    ...section("Description", txt(inv.description)),
    ...section("Impact", txt(inv.impact)),
    ...section("Mots-clés", liste(inv.tags)),
    // Section absente si la fiche n'a pas de sources : aucun texte de remplissage qui inciterait le LLM à signaler un manque.
    ...section("Sources", sources.map((s) => `- ${s}`).join("\n")),
  ]
    .join("\n")
    .slice(0, MAX_DOCUMENT);
}

/** Chaîne bornée, ou `undefined` si la valeur n'est pas une chaîne. */
function chaine(v: unknown, max = MAX_TEXTE): string | undefined {
  return typeof v === "string" ? v.slice(0, max) : undefined;
}

function tableau(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

/** Ne garde que les champs attendus (chaînes) d'un objet renvoyé par DocAgent. */
function champs(v: unknown, cles: readonly string[], max = MAX_TEXTE): Record<string, string> {
  const o = (typeof v === "object" && v !== null ? v : {}) as Objet;
  return Object.fromEntries(cles.flatMap((k) => (typeof o[k] === "string" ? [[k, (o[k] as string).slice(0, max)]] : [])));
}

function chaines(v: unknown): string[] {
  return tableau(v)
    .slice(0, MAX_ELEMENTS)
    .flatMap((x) => (typeof x === "string" ? [x.slice(0, MAX_TEXTE)] : []));
}

/** Réduit la synthèse structurée de DocAgent à ses champs connus, bornés. */
function synthese(v: unknown) {
  if (typeof v !== "object" || v === null) return undefined;
  const s = v as Objet;
  const e = (typeof s.entites === "object" && s.entites !== null ? s.entites : {}) as Objet;
  return {
    ...champs(s, ["titre", "nature", "avertissementAnticipation", "resumeExecutif"]),
    pointsCles: chaines(s.pointsCles),
    entites: { dates: chaines(e.dates), acteurs: chaines(e.acteurs), lieux: chaines(e.lieux), motsCles: chaines(e.motsCles) },
    sections: tableau(s.sections)
      .slice(0, MAX_ELEMENTS)
      .map((x) => champs(x, ["titre", "contenu"])),
    ...(typeof s.scoreQualite === "number" && { scoreQualite: s.scoreQualite }),
    recommandations: chaines(s.recommandations),
  };
}

/** Résultat de DocAgent → réponse bornée : pas de traces d'agents, pas de document original. */
function propositionsDocAgent(r: Objet) {
  const propositions = tableau(r.propositions);
  const anomalies = tableau(r.anomalies);
  return {
    ...champs(r, ["natureDetectee", "avertissementAnticipation"]),
    texte_propose: chaine(r.documentAmeliore, MAX_DOCUMENT),
    propositions: propositions
      .slice(0, MAX_ELEMENTS)
      .map((p) => champs(p, ["id", "titre", "categorie", "original", "propose", "justification"])),
    ...(propositions.length > MAX_ELEMENTS && { propositions_total: propositions.length }),
    anomalies: anomalies
      .slice(0, MAX_ELEMENTS)
      .map((a) =>
        champs(a, ["id", "type", "gravite", "titre", "explication", "extrait", "suggestion", "referenceMuseeId"]),
      ),
    ...(anomalies.length > MAX_ELEMENTS && { anomalies_total: anomalies.length }),
    synthese: synthese(r.synthese),
    ...champs(r, ["modele"]),
  };
}

export const JETON_REQUIS =
  "Jeton requis : sur ce serveur, relire_fiche exige l'en-tête HTTP « Authorization: Bearer <jeton> ». Les autres outils restent libres.";

/** Intervalle par défaut des `notifications/progress` pendant l'appel à DocAgent. */
export const INTERVALLE_PROGRESSION_MS = 5_000;

export interface OptionsOutils {
  /**
   * Jeton exigé pour `relire_fiche` (MCP_TOKEN, transport HTTP seulement).
   * Absent : l'outil reste libre (stdio local, ou MCP_TOKEN non défini).
   */
  jeton?: string;
  /** Intervalle des notifications de progression (tests). */
  intervalleProgressionMs?: number;
  /**
   * MCP Apps (étape 18) : `_meta.ui.resourceUri` sur `consulter_futur` et `consulter_invention`.
   * Faux : aucun `_meta` (MCP_APPS=off). Le résultat des outils est identique dans les deux cas.
   */
  apps?: boolean;
}

export function enregistrerOutils(
  server: McpServer,
  api: MuseeApi,
  docagent?: DocAgent,
  { jeton, intervalleProgressionMs = INTERVALLE_PROGRESSION_MS, apps = false }: OptionsOutils = {},
): void {
  // Outils avec interface : helper officiel ext-apps (ajoute `_meta.ui.resourceUri`), sinon enregistrement normal.
  type Enregistrer = typeof server.registerTool;
  const enregistrerAvecVue = (
    apps
      ? (nom: string, config: object, cb: unknown) =>
          registerAppTool(server, nom, { ...config, _meta: { ...META_VUE } }, cb as never)
      : server.registerTool.bind(server)
  ) as Enregistrer;

  server.registerTool(
    "rechercher_inventions",
    {
      title: "Rechercher des inventions",
      description: DESCRIPTIONS.rechercher_inventions,
      inputSchema: z
        .object({
          // Chaîne vide (ou blanche) = pas de mot-clé : l'API ne reçoit pas `q`.
          q: z.string().trim().max(200).optional().describe("Mot-clé (titre, résumé, tags, acteurs…)."),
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
        })
        .strict(),
      annotations: LECTURE,
    },
    ({ limit, ...filtres }) =>
      appel(async () => {
        if (filtres.annee_min !== undefined && filtres.annee_max !== undefined && filtres.annee_min > filtres.annee_max)
          return erreur("annee_min doit être inférieure ou égale à annee_max.", 400);
        const liste = (await lireListe<Invention>(api, "/inventions", filtres)).map(avecNature);
        const inventions = liste.slice(0, limit).map(resume);
        return resultat({
          natures: naturesPresentes(inventions.map((i) => i.nature)),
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

  enregistrerAvecVue(
    "consulter_invention",
    {
      title: "Consulter une invention",
      description: DESCRIPTIONS.consulter_invention,
      inputSchema: z
        .object({
          id: z.string().regex(ID_INVENTION, "Id attendu : inv-AAAA-NN ou fut-AAAA.").describe("Ex. inv-2012-01 ou fut-2030."),
        })
        .strict(),
      annotations: LECTURE,
    },
    ({ id }) =>
      appel(async () => {
        const invention = avecNature(await lireObjet<Invention>(api.get(`/inventions/${encodeURIComponent(id)}`)));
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
      inputSchema: z
        .object({
          choix: z
            .array(z.string().regex(/^c[1-4]-[a-z]+$/, "Id de carte attendu, ex. c1-humain."))
            .length(4)
            .refine((ids) => ids.every((id, i) => id.startsWith(`c${i + 1}-`)), {
              message: "Une carte par époque, dans l'ordre : c1-…, c2-…, c3-…, c4-….",
            })
            .describe("4 ids de cartes, une par époque dans l'ordre, ex. [\"c1-humain\",\"c2-tech\",\"c3-humain\",\"c4-planete\"]."),
        })
        .strict(),
      annotations: LECTURE,
    },
    ({ choix }) =>
      appel(async () => {
        const reponse = await lireObjet<Objet>(api.post("/futur/fin", { choix }));
        // Tolère une API qui renverrait la fin directement plutôt que `{ fin: … }`.
        const fin = (typeof reponse.fin === "object" && reponse.fin !== null ? reponse.fin : reponse) as Objet;
        return resultat({
          nature: "anticipation",
          avertissement: AVERTISSEMENT_ANTICIPATION,
          choix,
          ...(reponse.decompte !== undefined && { decompte: reponse.decompte }),
          fin: { ...fin, nature: "anticipation" },
        });
      }, FUTUR),
  );

  server.registerTool(
    "lister_salles",
    { title: "Lister les salles", description: DESCRIPTIONS.lister_salles, inputSchema: SANS_ARGUMENT, annotations: LECTURE },
    () =>
      appel(async () => {
        // Les salles (§4.1) ne listent pas leurs inventions : on les déduit de `GET /api/inventions`
        // (historiques + tronc commun du futur), pour donner les natures réellement présentes.
        const [liste, inventions] = await Promise.all([
          lireListe<Objet>(api, "/salles"),
          lireListe<Invention>(api, "/inventions"),
        ]);
        const parSalle = new Map<unknown, Invention[]>();
        for (const inv of inventions) parSalle.set(inv.salle_id, [...(parSalle.get(inv.salle_id) ?? []), inv]);
        const salles = liste.map((salle) => {
          const contenu = (parSalle.get(salle.id) ?? []).map(avecNature);
          return {
            ...salle,
            natures: naturesPresentes(contenu.map((i) => i.nature)),
            nombre_inventions: {
              historique: contenu.filter((i) => i.nature === "historique").length,
              anticipation: contenu.filter((i) => i.nature === "anticipation").length,
            },
          };
        });
        return resultat(avecNaturesDeduites(salles.flatMap((s) => s.natures), { total: salles.length, salles }));
      }),
  );

  server.registerTool(
    "lister_expositions",
    { title: "Lister les expositions", description: DESCRIPTIONS.lister_expositions, inputSchema: SANS_ARGUMENT, annotations: LECTURE },
    () =>
      appel(async () => {
        // Nature déduite des ids listés (`inv-*` historique, `fut-*` anticipation), jamais codée en dur.
        const expositions = (await lireListe<Objet>(api, "/expositions")).map((expo) => ({
          ...expo,
          natures: naturesPresentes(
            (Array.isArray(expo.inventions) ? expo.inventions : []).map((id) => natureDepuisId(String(id))),
          ),
        }));
        return resultat(
          avecNaturesDeduites(expositions.flatMap((e) => e.natures), { total: expositions.length, expositions }),
        );
      }),
  );

  server.registerTool(
    "lister_parcours",
    { title: "Lister les parcours", description: DESCRIPTIONS.lister_parcours, inputSchema: SANS_ARGUMENT, annotations: LECTURE },
    () =>
      appel(async () => {
        const parcours = (await lireListe<Objet>(api, "/parcours")).map((p) => ({
          ...p,
          // L'API renvoie les inventions résolues, dans l'ordre de visite : on garde un résumé
          // (un id seul, si l'API ne les résolvait pas, reste utilisable).
          inventions: (Array.isArray(p.inventions) ? p.inventions : []).map((i) =>
            resume(typeof i === "object" && i !== null ? (i as Invention) : { id: String(i) }),
          ),
        }));
        const natures = naturesPresentes(parcours.flatMap((p) => p.inventions.map((i) => i.nature)));
        return resultat({
          // `nature` est donnée sur chaque invention ; avertissement si l'une est d'anticipation.
          natures,
          ...(natures.includes("anticipation") && { avertissement: AVERTISSEMENT_ANTICIPATION }),
          total: parcours.length,
          parcours,
        });
      }),
  );

  enregistrerAvecVue(
    "consulter_futur",
    {
      title: "Consulter le futur",
      description: DESCRIPTIONS.consulter_futur,
      inputSchema: z
        .object({
          epoque_id: z.enum(EPOQUES).optional().describe("Une seule époque (epoque-1 à epoque-4). Sans valeur : les 4."),
        })
        .strict(),
      annotations: LECTURE,
    },
    ({ epoque_id }) =>
      appel(async () => {
        const toutes = await lireListe<Objet>(api, "/futur/epoques");
        const epoques = (epoque_id ? toutes.filter((e) => e.id === epoque_id) : toutes).map((e) => ({
          ...e,
          nature: "anticipation",
        }));
        if (epoque_id && epoques.length === 0) return erreur(`Époque introuvable : « ${epoque_id} ».`, 404, FUTUR);
        return resultat({ nature: "anticipation", avertissement: AVERTISSEMENT_ANTICIPATION, epoques });
      }, FUTUR),
  );
  if (docagent) {
    server.registerTool(
      "relire_fiche",
      {
        title: "Faire relire une fiche par DocAgent",
        description: jeton
          ? `${DESCRIPTIONS.relire_fiche} Sur ce serveur, l'outil exige un jeton (en-tête Authorization: Bearer).`
          : DESCRIPTIONS.relire_fiche,
        inputSchema: z
          .object({
            id: z.string().regex(ID_INVENTION, "Id attendu : inv-AAAA-NN ou fut-AAAA.").describe("Fiche du musée, ex. inv-2012-01 ou fut-2030."),
            mode: z
              .enum(MODES_DOCAGENT)
              .default("verification")
              .describe("verification (défaut), correction, simplification, synthese ou complet."),
            instruction: z
              .string()
              .trim()
              .min(1)
              .max(500)
              .optional()
              .describe("Consigne libre pour DocAgent, ex. « pour un enfant de 10 ans »."),
          })
          .strict(),
        // N'écrit rien : DocAgent renvoie des propositions. Monde ouvert : DocAgent appelle un LLM.
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      },
      ({ id, mode, instruction }, extra) =>
        appel(async () => {
          // Jeton contrôlé avant tout appel (API du musée, DocAgent). Même message pour un jeton
          // absent ou faux, et le jeton n'apparaît dans aucun log, erreur ni réponse.
          if (jeton && !jetonValide(extra.requestInfo?.headers.authorization, jeton)) return erreur(JETON_REQUIS, 401);

          const invention = avecNature(await lireObjet<Invention>(api.get(`/inventions/${encodeURIComponent(id)}`)));
          const progressToken = extra._meta?.progressToken;
          const debut = Date.now();
          let progression = 0;
          // Progression régulière si le client l'a demandée : il peut réarmer son délai à chaque
          // notification, d'où un délai DocAgent plus long dans ce cas (voir docagent.ts).
          const minuteur =
            progressToken === undefined
              ? undefined
              : setInterval(() => {
                  if (extra.signal.aborted) return;
                  progression += 1;
                  const secondes = Math.round((Date.now() - debut) / 1000);
                  extra
                    .sendNotification({
                      method: "notifications/progress",
                      params: { progressToken, progress: progression, message: `DocAgent relit la fiche ${id} (${secondes} s)…` },
                    })
                    .catch(() => {});
                }, intervalleProgressionMs);
          let reponse: Record<string, unknown>;
          try {
            reponse = await docagent.relire(
              { document: ficheEnDocument(invention), mode, inventionId: id, ...(instruction && { instruction }) },
              {
                signal: extra.signal,
                ...(progressToken !== undefined && { timeoutMs: DELAI_DOCAGENT_PROGRESSION_MS }),
              },
            );
          } finally {
            clearInterval(minuteur);
          }
          return resultat({
            nature: invention.nature,
            avertissement: AVERTISSEMENT_IA,
            ...(invention.nature === "anticipation" && { avertissement_anticipation: AVERTISSEMENT_ANTICIPATION }),
            fiche: { id: invention.id, titre: invention.titre, annee: invention.annee, nature: invention.nature },
            mode,
            docagent: propositionsDocAgent(reponse),
          });
        }),
    );
  }
}
