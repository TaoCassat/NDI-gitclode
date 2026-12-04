/**
 * Frise chronologique (étape 22) : interface MCP Apps de `rechercher_inventions`.
 * - Les inventions renvoyées par l'outil sont placées sur une ligne de temps 2006 → 2046,
 *   regroupées par année, en deux zones : historique (réel, 2006-2026) et anticipation
 *   (fiction, 2027-2046), séparées par une frontière très visible « aujourd'hui / fiction ».
 * - Clic (ou Entrée) sur une invention → `consulter_invention` via l'hôte → fiche illustrée
 *   existante (rendu de app.ts), avec un bouton « Retour à la frise ».
 * - Filtres Tout / Historique / Anticipation : rappellent `rechercher_inventions` via l'hôte
 *   avec `nature` et `limit` 50, par tranches d'années (63 inventions historiques > 50).
 * Sécurité : textes de l'API insérés comme nœuds texte ou attributs seulement (jamais de HTML).
 * Les dépendances de app.ts sont injectées (`creerFrise`) : aucun import circulaire.
 */
import type { App } from "@modelcontextprotocol/ext-apps/app-with-deps";

type Objet = Record<string, unknown>;
type ResultatOutil = { content?: unknown; structuredContent?: unknown; isError?: boolean };
type Enfant = Node | string | null | undefined | false;

export interface DependancesFrise {
  app: App;
  racine: HTMLElement;
  afficher: (...enfants: Enfant[]) => void;
  afficherChargement: (message: string) => void;
  afficherFiche: (d: Objet) => void;
  vueErreur: (d: Objet, reessayer?: () => void) => HTMLElement;
  bandeauAnticipation: () => HTMLElement;
  donnees: (r: ResultatOutil) => Objet;
  annoncer: (message: string) => void;
}

type Filtre = "tout" | "historique" | "anticipation";

/** Critères de recherche repris de l'appel d'origine (le filtre de nature est géré à part). */
const CRITERES = ["q", "salle_id", "annee_min", "annee_max"] as const;
const LIMITE_MAX = 50;
/** Tranches d'années : chacune reste sous la limite de 50 résultats de l'outil. */
const TRANCHES: Record<Exclude<Filtre, "tout">, [number, number][]> = {
  historique: [
    [2006, 2016],
    [2017, 2026],
  ],
  anticipation: [[2027, 2046]],
};
const PREMIERE_ANNEE = 2006;
const DERNIERE_ANNEE_REELLE = 2026;
const DERNIERE_ANNEE = 2046;
const LONGUEUR_TITRE_COURT = 38;

const SALLES: Record<string, string> = {
  numerique: "Numérique",
  espace: "Espace",
  sante: "Santé",
  sciences: "Sciences",
  planete: "Planète",
  atelier: "Atelier",
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...enfants: Enfant[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const c of enfants) if (c !== null && c !== undefined && c !== false) e.append(c); // chaîne = nœud texte
  return e;
}

function texte(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

function objet(v: unknown): Objet {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Objet) : {};
}

/** Titre court lisible : sans parenthèse finale, coupé à un mot si trop long. */
export function titreCourt(titre: string): string {
  let t = titre.replace(/\s*\([^)]*\)\s*$/, "").trim() || titre;
  if (t.length <= LONGUEUR_TITRE_COURT) return t;
  t = t.slice(0, LONGUEUR_TITRE_COURT + 1);
  const coupe = t.lastIndexOf(" ");
  return `${(coupe > 15 ? t.slice(0, coupe) : t.slice(0, LONGUEUR_TITRE_COURT)).replace(/[\s,;:.'’-]+$/, "")}…`;
}

interface Invention {
  id: string;
  annee: number;
  nature: "historique" | "anticipation";
  titre: string;
  resume: string;
  salle: string;
}

function lireInvention(v: unknown): Invention | null {
  const o = objet(v);
  const annee = typeof o.annee === "number" ? o.annee : Number.parseInt(texte(o.annee), 10);
  const id = texte(o.id);
  if (!id || !Number.isFinite(annee)) return null;
  const nature = texte(o.nature) === "anticipation" || annee > DERNIERE_ANNEE_REELLE ? "anticipation" : "historique";
  return { id, annee, nature, titre: texte(o.titre) || id, resume: texte(o.resume), salle: texte(o.salle_id) };
}

interface Etat {
  inventions: Invention[];
  criteres: Objet;
  filtre: Filtre | null; // null : résultat d'origine de l'outil (filtre de l'IA)
  natureOrigine: string;
  tronque: boolean;
  focusId?: string;
  defilement?: number;
}

export function creerFrise(dep: DependancesFrise) {
  let argumentsOutil: Objet = {};
  let etat: Etat | null = null;
  let jeton = 0; // ignore les réponses d'un appel dépassé (clics rapides)

  function criteresDe(args: Objet): Objet {
    const c: Objet = {};
    for (const k of CRITERES) if (args[k] !== undefined && args[k] !== "") c[k] = args[k];
    return c;
  }

  function trier(liste: Invention[]): Invention[] {
    const vus = new Set<string>();
    return liste
      .filter((i) => (vus.has(i.id) ? false : (vus.add(i.id), true)))
      .sort((a, b) => a.annee - b.annee || a.id.localeCompare(b.id));
  }

  /** Arguments de l'appel d'outil en cours (notifiés par l'hôte avant le résultat). */
  function noterArguments(args: unknown): void {
    argumentsOutil = objet(args);
  }

  /** Résultat de `rechercher_inventions` reçu de l'hôte (appel fait par l'IA). */
  function afficherResultat(d: Objet): void {
    jeton += 1;
    etat = {
      inventions: trier(
        (Array.isArray(d.inventions) ? d.inventions : []).map(lireInvention).filter((i): i is Invention => i !== null),
      ),
      criteres: criteresDe(argumentsOutil),
      filtre: null,
      natureOrigine: texte(argumentsOutil.nature),
      tronque: typeof d.total === "number" && typeof d.affichees === "number" && d.total > d.affichees,
    };
    rendre();
  }

  // ---------- Rendu ----------

  function rendre(): void {
    if (!etat) return;
    const e = etat;
    const nbAnticipation = e.inventions.filter((i) => i.nature === "anticipation").length;
    dep.afficher(
      el(
        "section",
        { class: "frise-vue", "aria-labelledby": "titre-frise" },
        el(
          "header",
          { class: "entete" },
          el("p", { class: "surtitre" }, "Musée des réussites de l'Humanité · Frise chronologique"),
          el("h1", { id: "titre-frise", tabindex: "-1", "data-focus": "" }, "De 2006 à 2046"),
          el("p", { class: "frise-sous-titre" }, sousTitre(e)),
          legende(),
          filtres(e),
        ),
        nbAnticipation > 0 && dep.bandeauAnticipation(),
        ...(e.inventions.length === 0
          ? [el("p", { class: "frise-vide", role: "status" }, "Aucune invention ne correspond à cette recherche.")]
          : [apercu(e), piste(e)]),
        e.tronque &&
          el(
            "p",
            { class: "frise-note" },
            "Liste tronquée par l'outil : « Tout » affiche la sélection complète, tranche par tranche.",
          ),
      ),
    );
    // Retour depuis une fiche : on rend le focus à l'invention ouverte et la position de défilement.
    if (e.focusId) {
      const p = dep.racine.querySelector<HTMLElement>(".frise-piste");
      if (p && e.defilement !== undefined) p.scrollLeft = e.defilement;
      dep.racine.querySelector<HTMLButtonElement>(`button[data-id="${CSS.escape(e.focusId)}"]`)?.focus();
      e.focusId = undefined;
      e.defilement = undefined;
    }
  }

  function sousTitre(e: Etat): string {
    const n = e.inventions.length;
    const morceaux = [`${n} invention${n > 1 ? "s" : ""}`];
    const q = texte(e.criteres.q);
    if (q) morceaux.push(`recherche « ${q} »`);
    const salle = texte(e.criteres.salle_id);
    if (salle) morceaux.push(`salle ${SALLES[salle] ?? salle}`);
    const [min, max] = [texte(e.criteres.annee_min), texte(e.criteres.annee_max)];
    if (min || max) morceaux.push(`années ${min || "2006"}-${max || "2046"}`);
    const nature = e.filtre ?? e.natureOrigine;
    if (nature === "historique") morceaux.push("historique seulement");
    if (nature === "anticipation") morceaux.push("anticipation seulement");
    return morceaux.join(" · ");
  }

  function legende(): HTMLElement {
    return el(
      "ul",
      { class: "frise-legende", "aria-label": "Légende" },
      el("li", { class: "frise-legende__item frise-legende__item--historique" }, "Historique : invention réelle (2006-2026)"),
      el("li", { class: "frise-legende__item frise-legende__item--anticipation" }, "Anticipation : fiction du musée (2027-2046)"),
    );
  }

  function filtres(e: Etat): HTMLElement {
    const actif = e.filtre;
    const choix: [Filtre, string][] = [
      ["tout", "Tout"],
      ["historique", "Historique"],
      ["anticipation", "Anticipation"],
    ];
    return el(
      "div",
      { class: "frise-filtres", role: "group", "aria-label": "Filtrer la frise (nouvel appel à l'outil)" },
      ...choix.map(([f, libelle]) => {
        const b = el(
          "button",
          { type: "button", class: "frise-filtre", "data-filtre": f, "aria-pressed": String(actif === f) },
          libelle,
        );
        b.addEventListener("click", () => void filtrer(f));
        return b;
      }),
    );
  }

  /**
   * Vue d'ensemble 2006 → 2046 (une colonne par année, frontière au milieu) : décorative pour les
   * lecteurs d'écran (la piste en dessous porte l'information) ; un clic y fait défiler la piste.
   */
  function apercu(e: Etat): HTMLElement {
    const parAnnee = new Map<number, number>();
    for (const i of e.inventions) parAnnee.set(i.annee, (parAnnee.get(i.annee) ?? 0) + 1);
    const colonnes: HTMLElement[] = [];
    for (let annee = PREMIERE_ANNEE; annee <= DERNIERE_ANNEE; annee++) {
      const n = parAnnee.get(annee) ?? 0;
      const nature = annee > DERNIERE_ANNEE_REELLE ? "anticipation" : "historique";
      const col = el(
        "span",
        { class: `frise-apercu__an frise-apercu__an--${nature}${n ? " frise-apercu__an--plein" : ""}`, title: n ? `${annee} : ${n}` : String(annee) },
        ...Array.from({ length: Math.min(n, 4) }, () => el("span", { class: "frise-apercu__point" })),
      );
      if (n) col.addEventListener("click", () => allerA(annee));
      colonnes.push(col);
      if (annee === DERNIERE_ANNEE_REELLE) colonnes.push(el("span", { class: "frise-apercu__frontiere" }));
    }
    return el(
      "div",
      { class: "frise-apercu", "aria-hidden": "true" },
      el(
        "div",
        { class: "frise-apercu__etiquettes" },
        el("span", {}, "2006"),
        el("span", { class: "frise-apercu__aujourdhui" }, "aujourd'hui | fiction"),
        el("span", {}, "2046"),
      ),
      el("div", { class: "frise-apercu__grille" }, ...colonnes),
      el("p", { class: "frise-apercu__aide" }, "Cliquez une année ou faites défiler la frise →"),
    );
  }

  function allerA(annee: number): void {
    const li = dep.racine.querySelector<HTMLElement>(`.frise-annee[data-annee="${annee}"]`);
    li?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
    li?.querySelector<HTMLButtonElement>(".frise-inv")?.focus({ preventScroll: true });
  }

  function piste(e: Etat): HTMLElement {
    const hist = e.inventions.filter((i) => i.nature === "historique");
    const fut = e.inventions.filter((i) => i.nature === "anticipation");
    return el(
      "div",
      { class: "frise-piste", role: "region", "aria-label": "Frise chronologique de 2006 à 2046", tabindex: "0" },
      zone("historique", "Historique · réel", "2006 → 2026", hist),
      el(
        "div",
        { class: "frise-frontiere", role: "separator", "aria-label": "Frontière : 2026 aujourd'hui, 2027 et après fiction" },
        el("span", { class: "frise-frontiere__avant" }, "2026 · aujourd'hui"),
        el("span", { class: "frise-frontiere__trait", "aria-hidden": "true" }),
        el("span", { class: "frise-frontiere__apres" }, "2027 · fiction →"),
      ),
      zone("anticipation", "Anticipation · fiction", "2027 → 2046", fut),
    );
  }

  function zone(nature: Invention["nature"], titre: string, bornes: string, liste: Invention[]): HTMLElement {
    const annees = new Map<number, Invention[]>();
    for (const i of liste) annees.set(i.annee, [...(annees.get(i.annee) ?? []), i]);
    const idTitre = `zone-${nature}`;
    return el(
      "section",
      { class: `frise-zone frise-zone--${nature}`, "aria-labelledby": idTitre },
      el("h2", { class: "frise-zone__titre", id: idTitre }, titre, " ", el("span", { class: "frise-zone__bornes" }, bornes)),
      liste.length === 0
        ? el(
            "p",
            { class: "frise-zone__vide" },
            nature === "historique" ? "Aucune invention réelle dans cette sélection." : "Aucune invention d'anticipation dans cette sélection.",
          )
        : el(
            "ol",
            { class: "frise-annees" },
            ...[...annees.entries()].map(([annee, inventions]) =>
              el(
                "li",
                { class: "frise-annee", "data-annee": String(annee) },
                el(
                  "h3",
                  { class: "frise-annee__libelle" },
                  String(annee),
                  inventions.length > 1 &&
                    el("span", { class: "frise-annee__nombre" }, ` · ${inventions.length}`),
                ),
                el("span", { class: "frise-annee__point", "aria-hidden": "true" }),
                el("ul", { class: "frise-inventions" }, ...inventions.map((i) => el("li", {}, boutonInvention(i)))),
              ),
            ),
          ),
    );
  }

  function boutonInvention(i: Invention): HTMLButtonElement {
    const court = titreCourt(i.titre);
    const b = el(
      "button",
      {
        type: "button",
        class: `frise-inv frise-inv--${i.nature}`,
        "data-id": i.id,
        title: i.resume ? `${i.titre} : ${i.resume}` : i.titre,
      },
      el("span", { class: "frise-inv__titre" }, court),
      court !== i.titre && el("span", { class: "visually-hidden" }, ` (${i.titre})`),
      el("span", { class: "frise-inv__nature" }, i.nature === "anticipation" ? "fiction" : "réel"),
    );
    b.addEventListener("click", () => void ouvrir(i));
    return b;
  }

  // ---------- Appels via l'hôte ----------

  async function appeler(name: string, args: Objet): Promise<ResultatOutil> {
    try {
      return (await dep.app.callServerTool({ name, arguments: args })) as ResultatOutil;
    } catch (e) {
      return { isError: true, structuredContent: { erreur: `Appel impossible : ${String((e as Error)?.message ?? e)}` } };
    }
  }

  async function ouvrir(i: Invention): Promise<void> {
    if (!etat) return;
    const e = etat;
    e.focusId = i.id;
    e.defilement = dep.racine.querySelector<HTMLElement>(".frise-piste")?.scrollLeft;
    const mien = ++jeton;
    dep.afficherChargement(`Ouverture de la fiche « ${titreCourt(i.titre)} »…`);
    const r = await appeler("consulter_invention", { id: i.id });
    if (mien !== jeton) return;
    const d = dep.donnees(r);
    if (r.isError || !d.invention || typeof d.invention !== "object") {
      dep.afficher(dep.vueErreur(d, () => void ouvrir(i)), boutonRetour());
      return;
    }
    dep.afficherFiche(d);
    // Point d'accroche : la fiche de app.ts, encadrée par deux boutons de retour.
    dep.racine.prepend(el("nav", { class: "frise-retour", "aria-label": "Navigation" }, boutonRetour()));
    dep.racine.append(el("nav", { class: "frise-retour frise-retour--bas", "aria-label": "Navigation" }, boutonRetour()));
    dep.annoncer(`Fiche affichée : ${i.titre}.`);
  }

  function boutonRetour(): HTMLButtonElement {
    const b = el("button", { type: "button", class: "bouton bouton--discret frise-retour__bouton" }, "← Retour à la frise");
    b.addEventListener("click", () => {
      jeton += 1;
      rendre();
      dep.annoncer("Retour à la frise.");
    });
    return b;
  }

  async function filtrer(f: Filtre): Promise<void> {
    if (!etat) return;
    const e = etat;
    const mien = ++jeton;
    dep.afficherChargement(
      f === "tout" ? "Chargement de toute la frise…" : f === "historique" ? "Chargement des inventions réelles…" : "Chargement des inventions d'anticipation…",
    );
    const natures: Exclude<Filtre, "tout">[] = f === "tout" ? ["historique", "anticipation"] : [f];
    const appels = natures.flatMap((nature) =>
      TRANCHES[nature]
        .map(([min, max]): [number, number] => [
          Math.max(min, Number(e.criteres.annee_min ?? min)),
          Math.min(max, Number(e.criteres.annee_max ?? max)),
        ])
        .filter(([min, max]) => min <= max)
        .map(([annee_min, annee_max]) =>
          appeler("rechercher_inventions", { ...e.criteres, nature, annee_min, annee_max, limit: LIMITE_MAX }),
        ),
    );
    const resultats = await Promise.all(appels);
    if (mien !== jeton) return;
    const echec = resultats.find((r) => r.isError);
    if (echec) {
      dep.afficher(dep.vueErreur(dep.donnees(echec), () => void filtrer(f)), boutonRetour());
      return;
    }
    const lus = resultats.map(dep.donnees);
    etat = {
      ...e,
      filtre: f,
      inventions: trier(
        lus.flatMap((d) => (Array.isArray(d.inventions) ? d.inventions : [])).map(lireInvention).filter((i): i is Invention => i !== null),
      ),
      tronque: lus.some((d) => typeof d.total === "number" && typeof d.affichees === "number" && d.total > d.affichees),
      focusId: undefined,
      defilement: undefined,
    };
    rendre();
    const bouton = dep.racine.querySelector<HTMLButtonElement>(`.frise-filtre[data-filtre="${f}"]`);
    bouton?.focus();
    dep.annoncer(`${etat.inventions.length} inventions affichées sur la frise.`);
  }

  return { noterArguments, afficherResultat };
}
