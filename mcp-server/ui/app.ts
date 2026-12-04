/**
 * Interface MCP Apps du musée (étape 18), exécutée dans l'iframe de l'hôte (Claude Desktop, claude.ai…).
 * - Résultat de `consulter_futur` → visite du futur jouable (une carte par époque, puis
 *   appel de `obtenir_fin_du_futur` par l'interface elle-même, via l'hôte).
 * - Résultat de `consulter_invention` → fiche illustrée.
 * - Résultat de `rechercher_inventions` → frise chronologique (ui/frise.ts, étape 22).
 * Sécurité : les textes de l'API sont des données. Ils ne sont insérés que comme nœuds texte
 * (`append(string)` / `textContent`) ou attributs, jamais comme du HTML. Aucune saisie libre.
 * Construit par `npm run build:ui` (esbuild) dans `src/ui/vue-html.ts` : un seul HTML autonome.
 */
import { App, applyDocumentTheme } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { creerFrise } from "./frise.js"; // étape 22 : frise de rechercher_inventions

type Objet = Record<string, unknown>;
type ResultatOutil = { content?: unknown; structuredContent?: unknown; isError?: boolean };

/** Site du musée : seule origine chargée (images), déclarée dans la CSP de la ressource. */
const SITE = "https://musee-git-clode.vercel.app";
const ID_INVENTION_ILLUSTREE = /^inv-\d{4}-\d{2}$/;
const NB_IMAGES_MAX = 5;
const AXES: Record<string, string> = { tech: "Technologie", planete: "Planète", humain: "Humain" };

const racine = document.getElementById("app") as HTMLElement;
const annonce = document.getElementById("annonce") as HTMLElement;

// ---------- Outils DOM sûrs ----------

type Enfant = Node | string | null | undefined | false;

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

function liste(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function annoncer(message: string): void {
  annonce.textContent = message;
}

function afficher(...enfants: Enfant[]): void {
  racine.replaceChildren(...enfants.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  const titre = racine.querySelector<HTMLElement>("[data-focus]");
  if (titre && document.hasFocus()) titre.focus({ preventScroll: false });
}

function bouton(libelle: string, action: () => void, classe = "bouton"): HTMLButtonElement {
  const b = el("button", { type: "button", class: classe }, libelle);
  b.addEventListener("click", action);
  return b;
}

/** Données d'un résultat d'outil : `structuredContent`, sinon le JSON de `content[0].text`. */
function donnees(r: ResultatOutil): Objet {
  if (r.structuredContent && typeof r.structuredContent === "object") return objet(r.structuredContent);
  const premier = objet(liste(r.content)[0]);
  try {
    return objet(JSON.parse(texte(premier.text)));
  } catch {
    return {};
  }
}

function bandeauAnticipation(): HTMLElement {
  return el(
    "p",
    { class: "bandeau bandeau--anticipation", role: "note" },
    el("strong", {}, "Anticipation : contenu de fiction"),
    " · ce futur (2027-2046) est imaginé par le musée, il ne s'est pas produit.",
  );
}

function badgeNature(nature: string): HTMLElement {
  return nature === "anticipation"
    ? el("span", { class: "badge badge--anticipation" }, "Anticipation (fiction)")
    : el("span", { class: "badge badge--historique" }, "Historique (invention réelle)");
}

function vueErreur(d: Objet, reessayer?: () => void): HTMLElement {
  const nature = texte(d.nature);
  return el(
    "section",
    { class: "erreur", role: "alert" },
    nature === "anticipation" && bandeauAnticipation(),
    el("h2", { tabindex: "-1", "data-focus": "" }, "Le musée n'a pas pu répondre"),
    el("p", {}, texte(d.erreur) || "Erreur inconnue."),
    reessayer && bouton("Réessayer", reessayer),
  );
}

function afficherChargement(message: string): void {
  afficher(el("p", { class: "chargement", role: "status" }, message));
}

// ---------- Visite du futur ----------

interface Visite {
  epoques: Objet[];
  choix: string[];
  etape: number;
}

let visite: Visite | null = null;

function ordreEpoques(epoques: unknown[]): Objet[] {
  return epoques.map(objet).sort((a, b) => texte(a.id).localeCompare(texte(b.id)));
}

async function demarrerVisite(d: Objet): Promise<void> {
  let epoques = ordreEpoques(liste(d.epoques));
  if (epoques.length < 4) {
    // Outil appelé pour une seule époque : l'interface charge les 4 pour pouvoir jouer.
    afficherChargement("Chargement des quatre époques…");
    try {
      const complet = donnees(await app.callServerTool({ name: "consulter_futur", arguments: {} }));
      const toutes = ordreEpoques(liste(complet.epoques));
      if (toutes.length === 4) epoques = toutes;
    } catch {
      /* on garde ce qu'on a */
    }
  }
  if (epoques.length !== 4) {
    afficher(vueErreur({ nature: "anticipation", erreur: "Les quatre époques du futur sont nécessaires pour jouer." }));
    return;
  }
  visite = { epoques, choix: [], etape: 0 };
  rendreVisite();
}

function enteteVisite(v: Visite): HTMLElement {
  const fait = Math.min(v.choix.length, 4);
  return el(
    "header",
    { class: "entete" },
    el("p", { class: "surtitre" }, "Musée des réussites de l'Humanité · Visite du futur"),
    el("h1", {}, "Quatre époques, quatre choix"),
    el(
      "p",
      { class: "progression" },
      el("span", { class: "visually-hidden" }, "Progression : "),
      `${fait} carte${fait > 1 ? "s" : ""} choisie${fait > 1 ? "s" : ""} sur 4`,
    ),
    el(
      "ol",
      { class: "frise", "aria-hidden": "true" },
      ...v.epoques.map((e, i) =>
        el("li", { class: i < v.choix.length ? "fait" : i === v.etape ? "courant" : "" }, texte(e.periode)),
      ),
    ),
  );
}

function rendreVisite(): void {
  if (!visite) return;
  const v = visite;
  afficher(bandeauAnticipation(), enteteVisite(v), v.etape < 4 ? vueEpoque(v) : vueRecapitulatif(v));
}

function vueEpoque(v: Visite): HTMLElement {
  const e = v.epoques[v.etape];
  const crise = objet(e.crise);
  const idQuestion = `question-${v.etape}`;
  const cartes = liste(e.cartes).map(objet);
  return el(
    "section",
    { class: "epoque", "aria-labelledby": idQuestion },
    el("p", { class: "periode" }, `Époque ${v.etape + 1} sur 4 · ${texte(e.periode)}`),
    el(
      "div",
      { class: "crise" },
      el("p", { class: "crise__annee" }, `Crise de ${texte(crise.annee)}`),
      el("h2", { class: "crise__titre" }, texte(crise.titre)),
      el("p", {}, texte(crise.texte)),
    ),
    el("h3", { class: "question", id: idQuestion, tabindex: "-1", "data-focus": "" }, texte(e.question)),
    el("p", { class: "consigne" }, "Choisissez la réussite qui a permis de s'en sortir :"),
    el(
      "div",
      { class: "cartes", role: "group", "aria-labelledby": idQuestion },
      ...cartes.map((c) => {
        const id = texte(c.id);
        const choisie = v.choix[v.etape] === id;
        const b = el(
          "button",
          { type: "button", class: "carte", "aria-pressed": String(choisie), "data-axe": texte(c.axe) },
          el("span", { class: "carte__axe" }, AXES[texte(c.axe)] ?? texte(c.axe)),
          el("strong", { class: "carte__titre" }, texte(c.titre)),
          el("span", { class: "carte__resume" }, texte(c.resume)),
          el("span", { class: "carte__description" }, texte(c.description)),
        );
        b.addEventListener("click", () => {
          v.choix = [...v.choix.slice(0, v.etape), id];
          v.etape += 1;
          annoncer(`Carte choisie : ${texte(c.titre)}.`);
          rendreVisite();
        });
        return b;
      }),
    ),
    v.etape > 0 &&
      el(
        "div",
        { class: "actions" },
        bouton(
          "← Époque précédente",
          () => {
            v.etape -= 1;
            rendreVisite();
          },
          "bouton bouton--discret",
        ),
      ),
  );
}

function titreCarte(v: Visite, i: number): string {
  const carte = liste(v.epoques[i].cartes).map(objet).find((c) => c.id === v.choix[i]);
  return texte(carte?.titre) || v.choix[i];
}

function vueRecapitulatif(v: Visite): HTMLElement {
  const lancer = bouton("Découvrir la fin du futur", () => void obtenirFin(v, lancer), "bouton bouton--principal");
  return el(
    "section",
    { class: "recap", "aria-labelledby": "titre-recap" },
    el("h2", { id: "titre-recap", tabindex: "-1", "data-focus": "" }, "Vos quatre choix"),
    el(
      "ol",
      { class: "recap__liste" },
      ...v.epoques.map((e, i) =>
        el("li", {}, el("span", { class: "recap__periode" }, texte(e.periode)), " ", titreCarte(v, i)),
      ),
    ),
    el(
      "div",
      { class: "actions" },
      lancer,
      bouton("← Modifier le dernier choix", () => {
        v.etape = 3;
        rendreVisite();
      }, "bouton bouton--discret"),
      bouton("Recommencer", () => recommencer(v), "bouton bouton--discret"),
    ),
  );
}

function recommencer(v: Visite): void {
  v.choix = [];
  v.etape = 0;
  rendreVisite();
}

async function obtenirFin(v: Visite, declencheur: HTMLButtonElement): Promise<void> {
  declencheur.disabled = true;
  declencheur.textContent = "Le musée calcule votre fin…";
  annoncer("Calcul de la fin du futur…");
  let r: ResultatOutil;
  try {
    // Appel d'outil depuis l'interface, relayé par l'hôte vers ce serveur MCP.
    r = await app.callServerTool({ name: "obtenir_fin_du_futur", arguments: { choix: v.choix } });
  } catch (e) {
    r = { isError: true, structuredContent: { nature: "anticipation", erreur: `Appel impossible : ${String((e as Error)?.message ?? e)}` } };
  }
  const d = donnees(r);
  if (r.isError || !d.fin) {
    afficher(bandeauAnticipation(), enteteVisite(v), vueErreur({ nature: "anticipation", ...d }, () => rendreVisite()));
    return;
  }
  afficher(bandeauAnticipation(), enteteVisite(v), vueFin(v, d));
  annoncer("Fin du futur affichée.");
  informerModele(v, d);
}

/** Si l'hôte le permet, dit à l'IA quelle fin le visiteur a obtenue (ids et titre seulement). */
function informerModele(v: Visite, d: Objet): void {
  if (!app.getHostCapabilities()?.updateModelContext) return;
  const fin = objet(d.fin);
  const resume = {
    evenement: "visite_du_futur_jouee_dans_l_interface",
    nature: "anticipation",
    choix: v.choix,
    fin: { id: texte(fin.id), titre: texte(fin.titre) },
  };
  app.updateModelContext({ structuredContent: resume, content: [{ type: "text", text: JSON.stringify(resume) }] }).catch(() => {});
}

function vueFin(v: Visite, d: Objet): HTMLElement {
  const fin = objet(d.fin);
  const decompte = objet(d.decompte);
  const axes = Object.keys(AXES).filter((a) => typeof decompte[a] === "number");
  return el(
    "section",
    { class: "fin", "data-axe": texte(fin.axe), "aria-labelledby": "titre-fin" },
    el("p", { class: "surtitre" }, "Votre fin du futur"),
    el("h2", { id: "titre-fin", tabindex: "-1", "data-focus": "" }, texte(fin.titre)),
    badgeNature("anticipation"),
    el("p", { class: "fin__texte" }, texte(fin.texte)),
    texte(fin.ambiance) && el("p", { class: "fin__ambiance" }, el("strong", {}, "Ambiance : "), texte(fin.ambiance)),
    axes.length > 0 &&
      el(
        "p",
        { class: "fin__decompte" },
        "Vos cartes : ",
        axes.map((a) => `${AXES[a]} ${texte(decompte[a])}`).join(" · "),
      ),
    texte(d.avertissement) && el("p", { class: "avertissement" }, texte(d.avertissement)),
    el("div", { class: "actions" }, bouton("Rejouer", () => recommencer(v), "bouton bouton--principal")),
  );
}

// ---------- Fiche illustrée ----------

function illustration(id: string, titre: string): HTMLElement | null {
  if (!ID_INVENTION_ILLUSTREE.test(id)) return null; // les fiches d'anticipation n'ont pas d'image
  const figure = el("figure", { class: "illustration", hidden: "" });
  const img = el("img", { alt: `Illustration : ${titre}`, decoding: "async" });
  let numero = 1;
  const essayer = () => img.setAttribute("src", `${SITE}/images/inventions/${id}/0${numero}.webp`);
  img.addEventListener("load", () => figure.removeAttribute("hidden"));
  img.addEventListener("error", () => {
    numero += 1;
    if (numero <= NB_IMAGES_MAX) essayer();
    else figure.remove(); // aucune image : pas d'illustration
  });
  figure.append(img, el("figcaption", {}, "Image : banque d'images du site du musée (crédits sur le site)."));
  essayer();
  return figure;
}

function afficherFiche(d: Objet): void {
  const inv = objet(d.invention);
  const nature = texte(inv.nature) || texte(d.nature);
  const id = texte(inv.id);
  const titre = texte(inv.titre);
  const acteurs = liste(inv.acteurs).map(texte).filter(Boolean);
  const tags = liste(inv.tags).map(texte).filter(Boolean);
  const infos = [texte(inv.annee), texte(inv.lieu)].filter(Boolean).join(" · ");
  afficher(
    nature === "anticipation" && bandeauAnticipation(),
    el(
      "article",
      { class: `fiche fiche--${nature === "anticipation" ? "anticipation" : "historique"}`, "aria-labelledby": "titre-fiche" },
      el(
        "header",
        { class: "entete" },
        el("p", { class: "surtitre" }, "Musée des réussites de l'Humanité · Fiche"),
        badgeNature(nature),
        el("h1", { id: "titre-fiche", tabindex: "-1", "data-focus": "" }, titre),
        infos && el("p", { class: "fiche__infos" }, infos),
      ),
      illustration(id, titre),
      texte(inv.resume) && el("p", { class: "fiche__resume" }, texte(inv.resume)),
      texte(inv.description) && el("p", {}, texte(inv.description)),
      acteurs.length > 0 && el("h2", {}, "Acteurs"),
      acteurs.length > 0 && el("ul", { class: "fiche__acteurs" }, ...acteurs.map((a) => el("li", {}, a))),
      texte(inv.impact) && el("h2", {}, "Impact"),
      texte(inv.impact) && el("p", {}, texte(inv.impact)),
      tags.length > 0 && el("ul", { class: "tags", "aria-label": "Mots-clés" }, ...tags.map((t) => el("li", {}, t))),
      texte(d.avertissement) && el("p", { class: "avertissement" }, texte(d.avertissement)),
    ),
  );
}

// ---------- Aiguillage ----------

function afficherResultat(r: ResultatOutil): void {
  const d = donnees(r);
  if (r.isError) afficher(vueErreur(d));
  else if (Array.isArray(d.epoques)) void demarrerVisite(d);
  else if (d.invention && typeof d.invention === "object") afficherFiche(d);
  else if (Array.isArray(d.inventions)) frise.afficherResultat(d);
  else afficher(vueErreur({ erreur: "Réponse inattendue du serveur." }));
}

const app = new App({ name: "musee-des-reussites-vue", version: "1.0.0" }, {}, { autoResize: true });
const frise = creerFrise({ app, racine, afficher, afficherChargement, afficherFiche, vueErreur, bandeauAnticipation, donnees, annoncer });

app.ontoolinput = (p) => {
  frise.noterArguments(p.arguments);
  afficherChargement("Le musée prépare la réponse…");
};
app.ontoolresult = (r) => afficherResultat(r as ResultatOutil);
app.ontoolcancelled = () => afficher(vueErreur({ erreur: "Appel annulé." }));
app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
};

app
  .connect()
  .then(() => {
    const theme = app.getHostContext()?.theme;
    if (theme) applyDocumentTheme(theme);
  })
  .catch(() => afficher(vueErreur({ erreur: "Cette interface s'affiche dans un client MCP compatible (MCP Apps)." })));
