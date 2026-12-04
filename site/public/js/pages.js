// Pages intérieures du musée, dans la DA de l'accueil, avec guidance et storytelling.
// La page est choisie par <body data-page="...">. Données : uniquement l'API du site (api() de musee.js).
// Le texte des données est toujours inséré via textContent (el()), jamais innerHTML.
import { api, el, message, ORIGINES, param, titrePage } from "./musee.js";
import {
  activerAnimations, allerA, animerRecits, ariane, badge, chargerCredits, deux, ensuite, etendue, ficheUrl,
  photo, pluriel, progression, recit, reveler, sectionCredits,
} from "./pages-commun.js";

const contenu = () => document.getElementById("contenu");
const EN_LETTRES = ["Zéro", "Une", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit", "Neuf", "Dix"];
const serif = (t) => el("strong", { class: "serif" }, t);
const parAnnee = (a, b) => a.annee - b.annee || a.id.localeCompare(b.id);
/** Trois inventions réparties sur l'étendue d'une liste (début, milieu, fin). */
const trois = (liste) => (liste.length <= 3 ? liste : [liste[0], liste[Math.floor(liste.length / 2)], liste.at(-1)]);

function mosaique(inventions) {
  return el("div", { class: "mosaique", "aria-hidden": "true" }, trois(inventions).map((inv) => photo(inv)));
}

/** Une invention racontée dans une frise verticale (salle, exposition). */
function station(inv, salles, { titre = "h3" } = {}) {
  const salle = salles?.find((s) => s.id === inv.salle_id);
  return el("li", { class: "station", id: inv.id, "data-revele": "" },
    el("p", { class: "station__annee", "aria-hidden": "true" }, String(inv.annee)),
    el("div", { class: "station__media" }, photo(inv)),
    el("div", { class: "station__corps" },
      el(titre, { class: "apparait" }, el("a", { href: ficheUrl(inv.id) }, inv.titre)),
      el("p", { class: "station__meta apparait" }, badge(inv.nature), el("span", {}, String(inv.annee)),
        inv.origine && el("span", {}, ORIGINES[inv.origine] ?? inv.origine),
        inv.lieu && el("span", {}, inv.lieu),
        salle && el("span", {}, "Salle ", el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom))),
      el("p", { class: "station__resume apparait" }, inv.resume),
      inv.impact && el("p", { class: "station__impact apparait" }, inv.impact),
      el("a", { class: "lien-fleche apparait", href: ficheUrl(inv.id) }, "Lire la fiche ", el("span", { "aria-hidden": "true" }, "→"),
        el("span", { class: "visuellement-cache" }, ` : ${inv.titre}`)),
    ),
  );
}

function rendre(...noeuds) {
  contenu().replaceChildren(...noeuds.flat().filter(Boolean), sectionCredits());
  reveler();
  animerRecits();
  // Lien entrant vers une ancre (#inv-2012-01, #etape-3) : elle n'existait pas au chargement.
  if (location.hash.length > 1) {
    const cible = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (cible) requestAnimationFrame(() => cible.scrollIntoView({ block: "start" }));
  }
}

// ═════════════════════════ SALLES ═════════════════════════
async function salles() {
  const id = param("id");
  const [toutesSalles, inventions, parcours] = await Promise.all([api("/salles"), api("/inventions?nature=historique"), api("/parcours")]);
  const dansSalle = (s) => inventions.filter((i) => i.salle_id === s.id).sort(parAnnee);
  if (id) return salle(id, toutesSalles, dansSalle);

  titrePage("Salles");
  const express = [...parcours].sort((a, b) => a.duree_min - b.duree_min)[0];
  const n = toutesSalles.length;
  rendre(
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Salles" }]),
    el("header", { class: "ouverture ouverture--image" },
      el("div", {},
      el("p", { class: "surtitre-page" }, el("span", {}, "Le musée"), el("span", {}, "01 · Salles")),
      el("h1", { class: "ouverture__titre" }, `${EN_LETTRES[n] ?? n} salles, une `, serif("même"), " curiosité."),
      el("p", { class: "ouverture__chapeau" },
        `${inventions.length} inventions réelles, ${etendue(inventions)}, rangées par thème. Entrez dans la salle qui vous attire, ou laissez-vous guider.`),
      el("ul", { class: "ouverture__meta" },
        el("li", {}, el("b", {}, String(n)), el("span", {}, "salles")),
        el("li", {}, el("b", {}, String(inventions.length)), el("span", {}, "inventions")),
        el("li", {}, el("b", {}, etendue(inventions).replace("de ", "").replace(" à ", "-")), el("span", {}, "faits réels")))),
      el("div", { class: "planche", "aria-hidden": "true" }, toutesSalles.map((s, i) => {
        const premiere = dansSalle(s)[0];
        return el("div", { class: "planche__case" }, premiere ? photo(premiere, { classe: "cadre--carre", chargement: "eager" }) : null, el("span", {}, deux(i + 1)));
      })),
    ),
    el("section", { class: "guidance", "aria-labelledby": "titre-guidance" },
      el("h2", { class: "guidance__titre", id: "titre-guidance" }, "Par où ", serif("commencer"), " ?"),
      el("ol", { class: "guidance__liste" },
        express && el("li", { class: "guidance__item" },
          el("span", { class: "guidance__num", "aria-hidden": "true" }, "01"),
          el("h3", {}, `Vous avez ${express.duree_min} minutes`),
          el("p", {}, `Suivez « ${express.titre} » : ${pluriel(express.inventions.length, "étape")}, du début à la fin.`),
          el("a", { class: "lien-fleche", href: `/parcours.html?id=${express.id}` }, "Commencer la visite ", el("span", { "aria-hidden": "true" }, "→"))),
        el("li", { class: "guidance__item" },
          el("span", { class: "guidance__num", "aria-hidden": "true" }, "02"),
          el("h3", {}, "Un thème vous attire"),
          el("p", {}, "Chaque salle est un chapitre : choisissez-en un ci-dessous et suivez ses inventions dans l'ordre du temps."),
          el("a", { class: "lien-fleche", href: "#salles" }, "Voir les salles ", el("span", { "aria-hidden": "true" }, "↓"))),
        el("li", { class: "guidance__item" },
          el("span", { class: "guidance__num", "aria-hidden": "true" }, "03"),
          el("h3", {}, "Vous préférez la chronologie"),
          el("p", {}, "Remontez la frise de l'accueil, année après année, trois inventions à chaque fois."),
          el("a", { class: "lien-fleche", href: "/#frise-annees" }, "Parcourir la frise ", el("span", { "aria-hidden": "true" }, "→"))),
      ),
    ),
    recit("Chaque salle raconte un chapitre de ces vingt ans. On y entre par un thème, on en ressort avec une époque.", "Comment lire les salles"),
    el("nav", { class: "sommaire", "aria-label": "Aller à une salle" },
      el("ol", {}, toutesSalles.map((s, i) => el("li", {}, el("a", { href: `#salle-${s.id}` }, el("span", { "aria-hidden": "true" }, deux(i + 1)), s.nom))))),
    el("ol", { class: "chapitres", id: "salles", tabindex: "-1", "aria-label": "Les salles" }, toutesSalles.map((s, i) => {
      const liste = dansSalle(s);
      return el("li", { class: "chapitre", id: `salle-${s.id}`, "data-revele": "" },
        el("div", { class: "chapitre__texte" },
          el("span", { class: "chapitre__num apparait", "aria-hidden": "true" }, deux(i + 1)),
          el("h2", { class: "chapitre__titre apparait" }, el("a", { href: `/salles.html?id=${s.id}` }, el("span", { class: "visuellement-cache" }, `Salle ${i + 1} : `), s.nom)),
          el("p", { class: "chapitre__accroche apparait" }, s.description),
          el("p", { class: "chapitre__meta apparait" }, `${pluriel(liste.length, "invention")}, ${etendue(liste)}`),
          el("a", { class: "bouton apparait", href: `/salles.html?id=${s.id}` }, "Entrer dans la salle", el("span", { "aria-hidden": "true" }, "→"),
            el("span", { class: "visuellement-cache" }, ` ${s.nom}`))),
        mosaique(liste));
    })),
    ensuite("salles"),
  );
}

function salle(id, toutesSalles, dansSalle) {
  const i = toutesSalles.findIndex((s) => s.id === id);
  if (i < 0) return message("Cette salle n'existe pas.");
  const s = toutesSalles[i];
  const liste = dansSalle(s);
  titrePage(s.nom);
  const precedente = toutesSalles[(i - 1 + toutesSalles.length) % toutesSalles.length];
  const suivante = toutesSalles[(i + 1) % toutesSalles.length];
  const frise = el("ol", { class: "frise-v", id: "frise", "aria-label": `Les inventions de la salle ${s.nom}, de la plus ancienne à la plus récente`, tabindex: "-1" },
    liste.map((inv) => station(inv)));
  const commencer = el("a", { class: "bouton", href: "#frise" }, "Commencer la visite de la salle", el("span", { "aria-hidden": "true" }, "↓"));
  commencer.addEventListener("click", (e) => (e.preventDefault(), allerA(frise)));
  const voisin = (salleV, sens, classe) => {
    const premiere = dansSalle(salleV)[0];
    return el("a", { class: `voisin ${classe}`, href: `/salles.html?id=${salleV.id}` },
      premiere ? photo(premiere, { classe: "" }) : el("span"),
      el("span", {}, el("span", { class: "voisin__sens" }, sens), el("span", { class: "voisin__titre" }, salleV.nom)));
  };
  rendre(
    progression([...frise.children].map((li, k) => ({ el: li, libelle: liste[k].titre })), "Invention"),
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Salles", href: "/salles.html" }, { texte: s.nom }]),
    el("header", { class: "ouverture ouverture--image" },
      el("div", {},
        el("p", { class: "surtitre-page" }, el("span", {}, `Salle ${deux(i + 1)} sur ${deux(toutesSalles.length)}`), el("span", {}, `${pluriel(liste.length, "invention")}, ${etendue(liste)}`)),
        el("span", { class: "ouverture__num", "aria-hidden": "true" }, deux(i + 1)),
        el("h1", { class: "ouverture__titre" }, s.nom),
        el("p", { class: "ouverture__chapeau" }, s.description),
        el("p", { style: "margin:2rem 0 0" }, commencer)),
      liste[0] && photo(liste[0], { decorative: false, legende: true, chargement: "eager", classe: "cadre--43" })),
    liste.length > 1 && recit(
      `Tout commence en ${liste[0].annee} avec ${liste[0].titre}. ${liste.length - 1} inventions plus tard, en ${liste.at(-1).annee}, la salle s'achève sur ${liste.at(-1).titre}.`,
      `Le fil de la salle ${s.nom}`),
    el("h2", { class: "visuellement-cache" }, "Les inventions de la salle"),
    frise,
    el("nav", { class: "voisins", "aria-label": "Autres salles" }, voisin(precedente, "← Salle précédente", "voisin--precedent"), voisin(suivante, "Salle suivante →", "voisin--suivant")),
    ensuite("salles-detail"),
  );
}

// ═════════════════════════ Pages pas encore refaites (ancien rendu, conservé jusqu'à leur refonte) ═════════════════════════
import { badgeNature, carteInvention, credits, grille, imageInvention } from "./musee.js";
const anciens = {
  // Fiche d'une invention (?id=).
  async invention() {
    const id = param("id");
    if (!id) return message("Aucune invention demandée.");
    const inv = await api(`/inventions/${encodeURIComponent(id)}`).catch((e) => (message(e.message), null));
    if (!inv) return;
    const [salles, tousCredits] = await Promise.all([api("/salles"), credits()]);
    const salle = salles.find((s) => s.id === inv.salle_id);
    const credit = tousCredits[inv.id]?.images?.[0];
    titrePage(inv.titre);

    const image = imageInvention(inv, { classe: "fiche__image" });
    image.alt = credit?.description ? `${inv.titre} : ${credit.description}` : inv.titre;

    const infos = el("dl", {},
      el("dt", {}, "Année"), el("dd", {}, String(inv.annee)),
      el("dt", {}, "Nature"), el("dd", {}, badgeNature(inv.nature)),
      salle && [el("dt", {}, "Salle"), el("dd", {}, el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom))],
      inv.origine && [el("dt", {}, "Origine"), el("dd", {}, ORIGINES[inv.origine] ?? inv.origine)],
      inv.acteurs?.length > 0 && [el("dt", {}, "Acteurs"), el("dd", {}, inv.acteurs.join(", "))],
      inv.lieu && [el("dt", {}, "Lieu"), el("dd", {}, inv.lieu)],
    );

    contenu().replaceChildren(
      el("p", {}, el("a", { href: `/#annee-${inv.annee}` }, `← Retour à ${inv.annee}`)),
      el("article", { class: "fiche" },
        el("div", {},
          el("p", { class: "surtitre" }, String(inv.annee)),
          el("h1", {}, inv.titre),
          el("p", { class: "chapeau" }, inv.resume),
          el("p", {}, inv.description),
          inv.impact && el("p", {}, el("strong", {}, "Impact : "), inv.impact),
          inv.sources?.length > 0 && el("details", {}, el("summary", {}, "Sources"),
            el("ul", {}, inv.sources.map((s) => el("li", {}, el("a", { href: s, rel: "noopener" }, s))))),
        ),
        el("aside", {},
          el("figure", { style: "margin:0" }, el("div", { class: "fiche__media" }, image),
            credit && el("figcaption", { class: "credit" },
              `${credit.credit ?? ""} · ${credit.auteur ?? "auteur inconnu"} · `,
              credit.licence_url ? el("a", { href: credit.licence_url, rel: "noopener" }, credit.licence) : credit.licence ?? "",
            ),
          ),
          infos,
        ),
      ),
    );
  },

  // Visites guidées : liste, ou une visite (?id=) étape par étape.
  async parcours() {
    const id = param("id");
    const tous = await api("/parcours");
    if (!id) {
      titrePage("Visites guidées");
      contenu().replaceChildren(
        el("h1", {}, "Visites guidées"),
        el("ul", { class: "grille" }, tous.map((p) =>
          el("li", { class: "carte" },
            el("h2", { class: "carte__titre" }, el("a", { href: `/parcours.html?id=${p.id}` }, p.titre)),
            el("p", { class: "carte__meta" }, `${p.duree_min} min · ${p.inventions.length} étapes · public : ${p.public}`),
          ),
        )),
      );
      return;
    }
    const p = tous.find((x) => x.id === id);
    if (!p) return message("Cette visite n'existe pas.");
    titrePage(p.titre);
    contenu().replaceChildren(
      el("p", { class: "surtitre" }, `Visite guidée · ${p.duree_min} min`),
      el("h1", {}, p.titre),
      el("ol", { class: "etapes" }, p.inventions.map((inv) => el("li", {}, el("ul", { class: "grille" }, carteInvention(inv))))),
    );
  },

  // Expositions : liste, ou une exposition (?id=).
  async expositions() {
    const id = param("id");
    const toutes = await api("/expositions");
    const dates = (e) => (e.type === "permanente" ? "Exposition permanente" : `Exposition éphémère · du ${e.debut} au ${e.fin}`);
    if (!id) {
      titrePage("Expositions");
      contenu().replaceChildren(
        el("h1", {}, "Expositions"),
        el("ul", { class: "grille" }, toutes.map((e) =>
          el("li", { class: "carte" },
            el("p", { class: "carte__meta" }, dates(e)),
            el("h2", { class: "carte__titre" }, el("a", { href: `/expositions.html?id=${e.id}` }, e.titre)),
            el("p", {}, `${e.inventions.length} inventions`),
          ),
        )),
      );
      return;
    }
    const expo = toutes.find((e) => e.id === id);
    if (!expo) return message("Cette exposition n'existe pas.");
    const inventions = await Promise.all(expo.inventions.map((i) => api(`/inventions/${i}`)));
    titrePage(expo.titre);
    contenu().replaceChildren(el("p", { class: "surtitre" }, dates(expo)), el("h1", {}, expo.titre), grille(inventions));
  },
};

const PAGES = { salles, invention: anciens.invention, parcours: anciens.parcours, expositions: anciens.expositions };
activerAnimations();
const nom = document.body.dataset.page;
chargerCredits()
  .then(() => PAGES[nom]?.())
  .catch((e) => {
    console.error(e);
    message(`Impossible de charger la page : ${e.message}`);
  });
