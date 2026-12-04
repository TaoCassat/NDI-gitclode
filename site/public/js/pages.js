// Pages intérieures du musée, dans la DA de l'accueil, avec guidance et storytelling.
// La page est choisie par <body data-page="...">. Données : uniquement l'API du site (api() de musee.js).
// Le texte des données est toujours inséré via textContent (el()), jamais innerHTML.
import { api, el, message, ORIGINES, param, titrePage } from "./musee.js";
import {
  activerAnimations, allerA, animerRecits, ariane, badge, chargerCredits, deux, ensuite, etendue, ficheUrl,
  creditsDe, photo, pluriel, progression, recit, reveler, sectionCredits,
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

// ═════════════════════════ VISITES GUIDÉES ═════════════════════════
async function parcours() {
  const id = param("id");
  const [tous, toutesSalles] = await Promise.all([api("/parcours"), api("/salles")]);
  if (id) return visite(id, tous, toutesSalles);

  titrePage("Visites guidées");
  const durees = tous.map((p) => p.duree_min);
  rendre(
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Visites guidées" }]),
    el("header", { class: "ouverture" },
      el("p", { class: "surtitre-page" }, el("span", {}, "Le musée"), el("span", {}, "02 · Visites guidées")),
      el("h1", { class: "ouverture__titre" }, "Laissez-vous ", serif("guider"), "."),
      el("p", { class: "ouverture__chapeau" },
        `${EN_LETTRES[tous.length] ?? tous.length} visites, de ${Math.min(...durees)} à ${Math.max(...durees)} minutes. Chacune suit un fil : choisissez le vôtre, puis avancez étape par étape.`)),
    el("section", { class: "guidance", "aria-labelledby": "titre-guidance" },
      el("h2", { class: "guidance__titre", id: "titre-guidance" }, "Comment ça ", serif("marche"), " ?"),
      el("ol", { class: "guidance__liste" },
        el("li", { class: "guidance__item" }, el("span", { class: "guidance__num", "aria-hidden": "true" }, "01"),
          el("h3", {}, "Choisissez une visite"), el("p", {}, "Chaque billet indique sa durée, son public et ses étapes.")),
        el("li", { class: "guidance__item" }, el("span", { class: "guidance__num", "aria-hidden": "true" }, "02"),
          el("h3", {}, "Avancez étape par étape"), el("p", {}, "Une barre en haut de l'écran vous dit où vous en êtes, et chaque étape mène à la suivante.")),
        el("li", { class: "guidance__item" }, el("span", { class: "guidance__num", "aria-hidden": "true" }, "03"),
          el("h3", {}, "Et à la fin ?"), el("p", {}, "Une autre visite, une salle ou la frise prennent le relais."),
          el("a", { class: "lien-fleche", href: "/salles.html" }, "Ou explorez librement les salles ", el("span", { "aria-hidden": "true" }, "→"))))),
    el("h2", { class: "section-titre enveloppe", style: "margin-top:clamp(3rem,8vh,5rem)" }, "Les visites"),
    el("ol", { class: "billets" }, tous.map((p, i) =>
      el("li", { class: "billet", "data-revele": "" },
        el("p", { class: "billet__duree apparait" }, `${p.duree_min} min`, el("small", {}, `Public : ${p.public} · ${pluriel(p.inventions.length, "étape")}`)),
        el("div", { class: "apparait" },
          el("p", { class: "surtitre-page" }, `Visite ${deux(i + 1)}`),
          el("h2", {}, el("a", { href: `/parcours.html?id=${p.id}` }, p.titre)),
          el("p", { class: "billet__meta" }, `${pluriel(p.inventions.length, "invention")}, ${etendue(p.inventions)}`),
          el("ol", { class: "billet__etapes", "aria-label": "Étapes" }, p.inventions.map((inv, k) =>
            el("li", {}, el("span", { "aria-hidden": "true" }, deux(k + 1)), inv.titre)))),
        el("div", { class: "billet__vignettes", "aria-hidden": "true" }, trois(p.inventions).map((inv) => photo(inv, { classe: "cadre--carre" }))),
        el("p", { class: "billet__cta", "aria-hidden": "true" }, el("span", {}, "Commencer la visite →")),
      ))),
    ensuite("parcours"),
  );
}

function visite(id, tous, toutesSalles) {
  const rang = tous.findIndex((p) => p.id === id);
  if (rang < 0) return message("Cette visite n'existe pas.");
  const p = tous[rang];
  const n = p.inventions.length;
  titrePage(p.titre);
  const sallesTraversees = new Set(p.inventions.map((i) => i.salle_id).filter(Boolean));
  const etapes = p.inventions.map((inv, k) => {
    const salle = toutesSalles.find((s) => s.id === inv.salle_id);
    const suivante = p.inventions[k + 1];
    const lienSuite = el("a", { class: "bouton bouton--clair", href: suivante ? `#etape-${k + 2}` : "#fin" },
      suivante ? `Étape suivante : ${suivante.titre}` : "Terminer la visite", el("span", { "aria-hidden": "true" }, "↓"));
    lienSuite.addEventListener("click", (e) => (e.preventDefault(), allerA(document.getElementById(suivante ? `etape-${k + 2}` : "fin"))));
    return el("section", { class: "etape", id: `etape-${k + 1}`, "aria-labelledby": `titre-etape-${k + 1}`, "data-revele": "" },
      el("p", { class: "etape__tete apparait" }, el("span", { class: "etape__num", "aria-hidden": "true" }, deux(k + 1)),
        el("span", { class: "etape__sur" }, `Étape ${k + 1} sur ${n}`)),
      el("div", { class: "etape__grille" },
        photo(inv, { decorative: false, legende: true }),
        el("div", {},
          el("h2", { id: `titre-etape-${k + 1}`, class: "apparait" }, inv.titre),
          el("p", { class: "station__meta apparait" }, badge(inv.nature), el("span", {}, String(inv.annee)),
            salle && el("span", {}, "Salle ", el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom)), inv.lieu && el("span", {}, inv.lieu)),
          el("p", { class: "station__resume apparait" }, inv.resume),
          inv.description && el("p", { class: "etape__description apparait" }, inv.description),
          inv.impact && el("p", { class: "station__impact apparait" }, inv.impact),
          el("div", { class: "etape__suite" }, lienSuite,
            el("a", { class: "lien-fleche", href: ficheUrl(inv.id) }, "Lire la fiche ", el("span", { "aria-hidden": "true" }, "→"),
              el("span", { class: "visuellement-cache" }, ` : ${inv.titre}`))))));
  });
  const commencer = el("a", { class: "bouton", href: "#etape-1" }, "Commencer la visite", el("span", { "aria-hidden": "true" }, "↓"));
  commencer.addEventListener("click", (e) => (e.preventDefault(), allerA(etapes[0])));
  const autres = tous.filter((x) => x.id !== p.id);
  rendre(
    progression(etapes.map((e, k) => ({ el: e, libelle: p.inventions[k].titre })), "Étape"),
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Visites guidées", href: "/parcours.html" }, { texte: p.titre }]),
    el("header", { class: "ouverture" },
      el("p", { class: "surtitre-page" }, el("span", {}, `Visite guidée ${deux(rang + 1)}`), el("span", {}, `Public : ${p.public}`)),
      el("h1", { class: "ouverture__titre" }, p.titre),
      el("p", { class: "ouverture__chapeau" },
        `${pluriel(n, "étape")}, ${etendue(p.inventions)}. Suivez-les dans l'ordre : la barre en haut de l'écran vous indique où vous en êtes.`),
      el("ul", { class: "ouverture__meta" },
        el("li", {}, el("b", {}, String(p.duree_min)), el("span", {}, "minutes")),
        el("li", {}, el("b", {}, String(n)), el("span", {}, "étapes")),
        el("li", {}, el("b", {}, String(sallesTraversees.size)), el("span", {}, sallesTraversees.size > 1 ? "salles traversées" : "salle"))),
      el("p", { style: "margin:2.5rem 0 0" }, commencer),
      el("h2", { class: "visuellement-cache" }, "Le programme"),
      el("ol", { class: "programme", "aria-label": "Le programme" }, p.inventions.map((inv, k) =>
        el("li", {}, el("span", { "aria-hidden": "true" }, deux(k + 1)),
          el("a", { href: `#etape-${k + 1}` }, inv.titre), el("small", {}, `${inv.annee} · ${inv.nature === "anticipation" ? "fiction" : "fait réel"}`))))),
    etapes,
    el("section", { class: "fin-visite", id: "fin", tabindex: "-1", "aria-labelledby": "titre-fin" },
      el("h2", { class: "section-titre", id: "titre-fin" }, "Fin de la ", serif("visite"), "."),
      el("p", {}, `Vous avez traversé ${pluriel(n, "invention")}, ${etendue(p.inventions)}. Une autre visite vous tente ?`),
      el("p", { style: "display:flex;flex-wrap:wrap;gap:1rem;margin-top:2rem" },
        autres.map((x) => el("a", { class: "bouton", href: `/parcours.html?id=${x.id}` }, `${x.titre} · ${x.duree_min} min`))),
      el("p", {}, el("a", { class: "lien-fleche", href: "/salles.html" }, "Ou explorez librement les salles ", el("span", { "aria-hidden": "true" }, "→")))),
    ensuite("parcours-detail"),
  );
}

// ═════════════════════════ EXPOSITIONS ═════════════════════════
const dateFr = (iso, opts = { day: "numeric", month: "long", year: "numeric" }) =>
  new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
function statut(e) {
  if (e.type === "permanente") return "Toujours visible";
  const auj = new Date().toISOString().slice(0, 10);
  if (e.debut && auj < e.debut) return `À venir · dès le ${dateFr(e.debut)}`;
  if (e.fin && auj > e.fin) return "Terminée";
  return `En cours · jusqu'au ${dateFr(e.fin)}`;
}
const dates = (e) => (e.type === "permanente" ? "Permanente" : `${dateFr(e.debut, { day: "numeric", month: "short" })} → ${dateFr(e.fin, { day: "numeric", month: "short", year: "numeric" })}`);

async function expositions() {
  const id = param("id");
  const [toutes, historiques, toutesSalles] = await Promise.all([api("/expositions"), api("/inventions?nature=historique"), api("/salles")]);
  const parId = new Map(historiques.map((i) => [i.id, i]));
  const contenuDe = async (e) => (await Promise.all(e.inventions.map((i) => parId.get(i) ?? api(`/inventions/${encodeURIComponent(i)}`).catch(() => null)))).filter(Boolean);
  if (id) return exposition(id, toutes, contenuDe, toutesSalles);

  titrePage("Expositions");
  const listes = await Promise.all(toutes.map(contenuDe));
  const nPerm = toutes.filter((e) => e.type === "permanente").length;
  const nEph = toutes.length - nPerm;
  rendre(
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Expositions" }]),
    el("header", { class: "ouverture" },
      el("p", { class: "surtitre-page" }, el("span", {}, "Le musée"), el("span", {}, "03 · Expositions")),
      el("h1", { class: "ouverture__titre" }, `${EN_LETTRES[nPerm] ?? nPerm} permanente${nPerm > 1 ? "s" : ""}, `, serif(`${(EN_LETTRES[nEph] ?? String(nEph)).toLowerCase()} éphémère${nEph > 1 ? "s" : ""}`), "."),
      el("p", { class: "ouverture__chapeau" },
        "La collection complète du musée, et des sélections le temps d'une saison. Chaque affiche donne ses dates : entrez, puis laissez l'exposition se dérouler au fil du scroll.")),
    toutes.map((e, i) => {
      const liste = listes[i];
      const sombre = e.type === "permanente";
      return el("section", { class: `affiche${sombre ? " affiche--sombre" : ""}`, "aria-labelledby": `titre-${e.id}`, "data-revele": "" },
        el("div", { class: "affiche__texte" },
          el("p", { class: "affiche__statut apparait" }, el("span", { class: "pastille" }, sombre ? "Exposition permanente" : "Exposition éphémère"), el("span", {}, statut(e))),
          el("p", { class: "affiche__dates apparait" }, dates(e)),
          el("h2", { id: `titre-${e.id}`, class: "apparait" }, el("a", { href: `/expositions.html?id=${e.id}` }, e.titre)),
          el("p", { class: "chapitre__meta apparait" }, `${pluriel(liste.length, "invention")}, ${etendue(liste)}`),
          el("a", { class: "bouton apparait", href: `/expositions.html?id=${e.id}` }, "Visiter l'exposition", el("span", { "aria-hidden": "true" }, "→"),
            el("span", { class: "visuellement-cache" }, ` ${e.titre}`))),
        mosaique(liste));
    }),
    ensuite("expositions"),
  );
}

async function exposition(id, toutes, contenuDe, toutesSalles) {
  const e = toutes.find((x) => x.id === id);
  if (!e) return message("Cette exposition n'existe pas.");
  const liste = (await contenuDe(e)).sort(parAnnee);
  titrePage(e.titre);
  const permanente = e.type === "permanente";
  let corps;
  let etapes = [];
  if (permanente) {
    const annees = Map.groupBy(liste, (i) => i.annee);
    corps = el("ol", { class: "annees-expo", id: "parcours-expo", tabindex: "-1", "aria-label": "Les inventions, année par année" },
      [...annees].map(([a, invs]) => el("li", { class: "annee-expo", id: `annee-${a}` },
        el("h2", {}, String(a)),
        el("ul", { class: "vitrines" }, invs.map((inv) => el("li", { class: "vitrine", id: inv.id, "data-revele": "" },
          photo(inv),
          el("p", { class: "station__meta" }, badge(inv.nature)),
          el("h3", {}, el("a", { href: ficheUrl(inv.id) }, inv.titre)),
          el("p", {}, inv.resume)))))));
  } else {
    corps = el("ol", { class: "frise-v", id: "parcours-expo", tabindex: "-1", "aria-label": `Les inventions de l'exposition, de la plus ancienne à la plus récente` },
      liste.map((inv) => station(inv, toutesSalles)));
    etapes = [...corps.children].map((li, k) => ({ el: li, libelle: liste[k].titre }));
  }
  const entrer = el("a", { class: "bouton", href: "#parcours-expo" }, "Entrer dans l'exposition", el("span", { "aria-hidden": "true" }, "↓"));
  entrer.addEventListener("click", (ev) => (ev.preventDefault(), allerA(corps)));
  const autres = toutes.filter((x) => x.id !== e.id);
  rendre(
    etapes.length && progression(etapes, "Invention"),
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Expositions", href: "/expositions.html" }, { texte: e.titre }]),
    el("header", { class: "ouverture ouverture--image" },
      el("div", {},
        el("p", { class: "surtitre-page" }, el("span", {}, permanente ? "Exposition permanente" : "Exposition éphémère"), el("span", {}, statut(e))),
        el("p", { class: "affiche__dates" }, dates(e)),
        el("h1", { class: "ouverture__titre" }, e.titre),
        el("p", { class: "ouverture__chapeau" }, permanente
          ? `${pluriel(liste.length, "invention")}, ${etendue(liste)} : toute la collection, année par année.`
          : `${pluriel(liste.length, "invention")} réunies, ${etendue(liste)}. Du ${dateFr(e.debut)} au ${dateFr(e.fin)}.`),
        el("p", { style: "margin:2rem 0 0" }, entrer)),
      el("div", { class: "planche", "aria-hidden": "true" }, liste.slice(0, 6).map((inv) => photo(inv, { classe: "cadre--carre", chargement: "eager" })))),
    !permanente && liste.length > 1 && recit(
      `Tout commence en ${liste[0].annee} avec ${liste[0].titre}, et le fil mène jusqu'en ${liste.at(-1).annee}, à ${liste.at(-1).titre}.`,
      `Le fil de l'exposition ${e.titre}`),
    permanente && el("nav", { class: "sommaire", "aria-label": "Aller à une année" },
      el("ol", {}, [...new Set(liste.map((i) => i.annee))].map((a) => el("li", {}, el("a", { href: `#annee-${a}` }, String(a)))))),
    corps,
    autres.length && el("nav", { class: "appartient", "aria-labelledby": "titre-autres" },
      el("h2", { class: "section-titre", id: "titre-autres" }, "Les autres ", serif("expositions")),
      el("ul", {}, autres.map((x) => el("li", {}, el("a", { href: `/expositions.html?id=${x.id}` }, x.titre, el("small", {}, `${dates(x)} · ${statut(x)}`)))))),
    ensuite("expositions-detail"),
  );
}

// ═════════════════════════ FICHE INVENTION ═════════════════════════
async function invention() {
  const id = param("id");
  if (!id) return message("Aucune invention demandée.");
  const inv = await api(`/inventions/${encodeURIComponent(id)}`).catch((e) => (message(e.message), null));
  if (!inv) return;
  const [toutesSalles, memeNature, tousParcours, toutesExpos] = await Promise.all([
    api("/salles"), api(`/inventions?nature=${inv.nature === "anticipation" ? "anticipation" : "historique"}`).catch(() => []),
    api("/parcours"), api("/expositions")]);
  titrePage(inv.titre);
  const fiction = inv.nature === "anticipation";
  // Les salles n'exposent que les faits réels : une fiche d'anticipation renvoie au futur, pas à une salle.
  const salle = fiction ? null : toutesSalles.find((s) => s.id === inv.salle_id);
  const numSalle = toutesSalles.indexOf(salle) + 1;
  const ordre = [...memeNature].sort(parAnnee);
  const pos = ordre.findIndex((i) => i.id === inv.id);
  const prec = pos > 0 ? ordre[pos - 1] : null;
  const suiv = pos >= 0 && pos < ordre.length - 1 ? ordre[pos + 1] : null;
  const dansSalle = salle ? ordre.filter((i) => i.salle_id === salle.id) : [];
  const rangSalle = dansSalle.findIndex((i) => i.id === inv.id);
  const visites = tousParcours.map((p) => ({ p, k: p.inventions.findIndex((i) => i.id === inv.id) })).filter((x) => x.k >= 0);
  const expos = toutesExpos.filter((e) => e.inventions.includes(inv.id));
  const nbImages = creditsDe(inv.id).length;

  const voisin = (v, sens, classe) => el("a", { class: `voisin ${classe}`, href: ficheUrl(v.id) },
    photo(v, { classe: "" }),
    el("span", {}, el("span", { class: "voisin__sens" }, sens),
      el("span", { class: "voisin__titre" }, v.titre),
      el("span", { class: "voisin__annee" }, `${v.annee} · ${v.nature === "anticipation" ? "fiction" : "fait réel"}`)));

  rendre(
    ariane(salle
      ? [{ texte: "Accueil", href: "/" }, { texte: "Salles", href: "/salles.html" }, { texte: salle.nom, href: `/salles.html?id=${salle.id}` }, { texte: inv.titre }]
      : [{ texte: "Accueil", href: "/" }, fiction ? { texte: "Le futur", href: "/futur.html" } : { texte: "Frise", href: "/#frise-annees" }, { texte: inv.titre }]),
    el("header", { class: "fiche-tete" },
      el("div", {},
        el("p", { class: "surtitre-page" }, badge(inv.nature), salle && el("span", {}, `Salle ${deux(numSalle)} · ${salle.nom}`)),
        el("span", { class: "fiche-tete__annee", "aria-hidden": "true" }, String(inv.annee)),
        el("h1", { class: "ouverture__titre" }, inv.titre),
        el("p", { class: "ouverture__chapeau" }, inv.resume)),
      el("nav", { class: "guidance__item", "aria-label": "Où suis-je dans le musée" },
        el("span", { class: "guidance__num" }, "Vous êtes ici"),
        salle && rangSalle >= 0 && el("p", {}, `Invention ${rangSalle + 1} sur ${dansSalle.length} de la salle « ${salle.nom} ».`),
        salle && el("a", { class: "lien-fleche", href: `/salles.html?id=${salle.id}#${inv.id}` }, "Revenir à la salle ", el("span", { "aria-hidden": "true" }, "→")),
        !fiction && el("a", { class: "lien-fleche", href: `/#annee-${inv.annee}` }, `Revoir ${inv.annee} sur la frise `, el("span", { "aria-hidden": "true" }, "→")),
        fiction && el("a", { class: "lien-fleche", href: "/futur.html" }, "Retour au futur (fiction) ", el("span", { "aria-hidden": "true" }, "→")))),
    el("div", { class: "fiche-image" }, photo(inv, { decorative: false, legende: true, chargement: "eager", classe: "" })),
    el("div", { class: "fiche-corps" },
      el("div", { class: "fiche-corps__texte" },
        inv.description && el("p", {}, inv.description),
        inv.impact && el("figure", { class: "fiche-citation" }, el("blockquote", { style: "margin:0" }, el("p", {}, inv.impact)), el("figcaption", {}, "Ce qui a changé")),
        inv.sources?.length > 0 && el("details", { class: "sources" }, el("summary", {}, "Sources"),
          el("ul", {}, inv.sources.map((s) => el("li", {}, el("a", { href: s, rel: "noopener", target: "_blank" }, s)))))),
      el("aside", { class: "cartel", "aria-labelledby": "titre-cartel" },
        el("h2", { id: "titre-cartel" }, "Cartel"),
        el("dl", {},
          el("dt", {}, "Année"), el("dd", {}, String(inv.annee)),
          el("dt", {}, "Nature"), el("dd", {}, badge(inv.nature)),
          salle && [el("dt", {}, "Salle"), el("dd", {}, el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom))],
          inv.origine && [el("dt", {}, "Origine"), el("dd", {}, ORIGINES[inv.origine] ?? inv.origine)],
          inv.acteurs?.length > 0 && [el("dt", {}, "Acteurs"), el("dd", {}, inv.acteurs.join(", "))],
          inv.lieu && [el("dt", {}, "Lieu"), el("dd", {}, inv.lieu)],
          inv.tags?.length > 0 && [el("dt", {}, "Mots-clés"), el("dd", {}, el("ul", { class: "mots-cles" }, inv.tags.map((t) => el("li", {}, t))))]))),
    nbImages > 1 && el("section", { class: "galerie", "aria-labelledby": "titre-galerie" },
      el("h2", { class: "section-titre", id: "titre-galerie" }, "En ", serif("images")),
      el("ul", { class: "galerie__liste" }, Array.from({ length: nbImages - 1 }, (_, k) =>
        el("li", { "data-revele": "" }, photo(inv, { rang: k + 1, decorative: false, legende: true, classe: "cadre--43" }))))),
    (visites.length || expos.length) && el("section", { class: "appartient", "aria-labelledby": "titre-appartient" },
      el("h2", { class: "section-titre", id: "titre-appartient" }, "Retrouvez-la ", serif("aussi"), " dans"),
      el("ul", {},
        visites.map(({ p, k }) => el("li", {}, el("a", { href: `/parcours.html?id=${p.id}#etape-${k + 1}` }, p.titre,
          el("small", {}, `Visite guidée · étape ${k + 1} sur ${p.inventions.length} · ${p.duree_min} min`)))),
        expos.map((e) => el("li", {}, el("a", { href: `/expositions.html?id=${e.id}#${inv.id}` }, e.titre,
          el("small", {}, `Exposition ${e.type === "permanente" ? "permanente" : `éphémère · ${statut(e)}`}`)))))),
    (prec || suiv) && el("nav", { class: "voisins", "aria-label": "Inventions voisines dans le temps" },
      prec ? voisin(prec, "← Invention précédente", "voisin--precedent") : el("span"),
      suiv ? voisin(suiv, "Invention suivante →", "voisin--suivant") : el("span")),
    ensuite("invention"),
  );
}

const PAGES = { salles, invention, parcours, expositions };
activerAnimations();
const nom = document.body.dataset.page;
chargerCredits()
  .then(() => PAGES[nom]?.())
  .catch((e) => {
    console.error(e);
    message(`Impossible de charger la page : ${e.message}`);
  });
