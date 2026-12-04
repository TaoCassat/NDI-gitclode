// Pages intérieures du musée, dans le style de la page futur : une colonne centrée, titres en serif,
// rangées de choix, boutons pilules, robot pixel. La page est choisie par <body data-page="...">.
// Données : uniquement l'API du site (api() de musee.js). Texte inséré via textContent (el()), jamais innerHTML.
import { api, el, message, ORIGINES, param, titrePage } from "./musee.js";
import {
  activerAnimations, allerA, animerRecits, ariane, badge, chargerCredits, creditsDe, deux, ensuite, etendue, ficheUrl,
  ouverture, photo, pluriel, progression, rang, recit, reveler, sectionCredits,
} from "./pages-commun.js";
import { sprite } from "./pixels.js";

const contenu = () => document.getElementById("contenu");
const em = (t) => el("em", {}, t);
const parAnnee = (a, b) => a.annee - b.annee || a.id.localeCompare(b.id);
const natureCourte = (inv) => (inv.nature === "anticipation" ? "anticipation (fiction)" : "fait réel");
const annees = (liste) => etendue(liste).replace(/^de /, "").replace(" à ", "-").replace(/^en /, "");
const fleche = (t) => [t, " ", el("span", { "aria-hidden": "true" }, "↓")];

/** Rangée vers la fiche d'une invention : vignette, titre, année et nature, résumé. */
function rangInvention(inv, num) {
  const li = rang({
    href: ficheUrl(inv.id), num, titre: inv.titre,
    resume: `${inv.annee} · ${natureCourte(inv)}. ${inv.resume}`,
    vignette: photo(inv, { classe: "" }),
  });
  li.id = inv.id;
  return li;
}

/** Une invention racontée au fil du scroll, sur une colonne. */
function station(inv, { repere, id = inv.id, salles, suite } = {}) {
  const salle = salles?.find((s) => s.id === inv.salle_id);
  return el("li", { class: "station colonne", id, "data-revele": "" },
    repere && el("p", { class: "station__repere" }, repere),
    el("p", { class: "station__annee", "aria-hidden": "true" }, String(inv.annee)),
    el("h2", { class: "station__titre" }, el("a", { href: ficheUrl(inv.id) }, inv.titre)),
    el("p", { class: "station__meta" }, badge(inv.nature), el("span", {}, String(inv.annee)),
      inv.origine && el("span", {}, ORIGINES[inv.origine] ?? inv.origine),
      inv.lieu && el("span", {}, inv.lieu),
      salle && el("span", {}, "Salle ", el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom))),
    el("div", { class: "station__media" }, photo(inv, { decorative: false })),
    el("p", { class: "station__resume" }, inv.resume),
    inv.impact && el("p", { class: "station__impact" }, inv.impact),
    el("p", { class: "actions" }, suite,
      el("a", { class: suite ? "lien-discret" : "bouton bouton--secondaire", href: ficheUrl(inv.id) }, "Lire la fiche",
        el("span", { class: "visuellement-cache" }, ` : ${inv.titre}`))),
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

/** Bouton qui fait défiler jusqu'à une cible (et y place le focus). */
function boutonVers(cible, texte, classe = "bouton") {
  const a = el("a", { class: classe, href: `#${cible.id}` }, ...fleche(texte));
  a.addEventListener("click", (e) => (e.preventDefault(), allerA(cible)));
  return a;
}

// ═════════════════════════ SALLES ═════════════════════════
async function salles() {
  const id = param("id");
  const [toutesSalles, inventions, parcours] = await Promise.all([api("/salles"), api("/inventions?nature=historique"), api("/parcours")]);
  const dansSalle = (s) => inventions.filter((i) => i.salle_id === s.id).sort(parAnnee);
  if (id) return salle(id, toutesSalles, dansSalle);

  titrePage("Salles");
  const express = [...parcours].sort((a, b) => a.duree_min - b.duree_min)[0];
  const liste = el("section", { class: "colonne bloc", id: "salles", tabindex: "-1", "aria-labelledby": "titre-salles" },
    el("h2", { class: "titre-bloc", id: "titre-salles" }, `${toutesSalles.length} `, em("salles")),
    el("ol", { class: "rangs" }, toutesSalles.map((s, i) => {
      const invs = dansSalle(s);
      return rang({
        href: `/salles.html?id=${s.id}`, num: deux(i + 1), titre: s.nom,
        resume: `${s.description} ${pluriel(invs.length, "invention")}, ${etendue(invs)}.`,
        vignette: invs[0] ? photo(invs[0], { classe: "" }) : null,
      });
    })));
  rendre(
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Salles" }]),
    ouverture(
      el("h1", { class: "ouverture__titre" }, "Les ", em("salles")),
      el("p", { class: "ouverture__chapeau" }, "Une salle par thème. Dans chacune, les inventions vont de la plus ancienne à la plus récente."),
      el("p", { class: "ouverture__meta" }, `${toutesSalles.length} salles · ${inventions.length} inventions · ${annees(inventions)}`),
      el("p", { class: "actions" }, boutonVers(liste, "Voir les salles"))),
    el("section", { class: "colonne bloc", "aria-labelledby": "titre-guidance" },
      el("h2", { class: "titre-bloc", id: "titre-guidance" }, "Par où ", em("commencer"), " ?"),
      el("ol", { class: "rangs" },
        express && rang({ href: `/parcours.html?id=${express.id}`, num: "01", titre: `Vous avez ${express.duree_min} minutes`,
          resume: `Suivez la visite « ${express.titre} », en ${pluriel(express.inventions.length, "étape")}.` }),
        rang({ href: "#salles", num: "02", titre: "Un thème vous intéresse", resume: "Choisissez une salle dans la liste plus bas." }),
        rang({ href: "/#frise-annees", num: "03", titre: "Vous préférez l'ordre des années", resume: "La frise de l'accueil montre trois inventions par année." }))),
    recit(`${toutesSalles.length} salles, ${inventions.length} inventions réelles. Chaque salle se lit dans l'ordre des années.`, "Comment lire les salles"),
    liste,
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
  const recits = el("ol", { class: "recits", id: "inventions", tabindex: "-1", "aria-label": `Les inventions de la salle ${s.nom}, de la plus ancienne à la plus récente` },
    liste.map((inv, k) => station(inv, { repere: `Invention ${k + 1} sur ${liste.length}` })));
  const voisine = (salleV, sens) => {
    const premiere = dansSalle(salleV)[0];
    return rang({ href: `/salles.html?id=${salleV.id}`, num: deux(toutesSalles.indexOf(salleV) + 1), titre: `${sens} : ${salleV.nom}`,
      resume: salleV.description, vignette: premiere ? photo(premiere, { classe: "" }) : null });
  };
  rendre(
    progression([...recits.children].map((li, k) => ({ el: li, libelle: liste[k].titre }))),
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Salles", href: "/salles.html" }, { texte: s.nom }]),
    ouverture(
      el("p", { class: "ouverture__meta" }, `Salle ${deux(i + 1)} / ${deux(toutesSalles.length)} · ${pluriel(liste.length, "invention")} · ${annees(liste)}`),
      el("h1", { class: "ouverture__titre" }, s.nom),
      el("p", { class: "ouverture__chapeau" }, s.description),
      liste.length > 0 && el("p", { class: "actions" }, boutonVers(recits, "Commencer la visite de la salle"))),
    liste.length > 1 && recit(
      `La salle commence en ${liste[0].annee} avec ${liste[0].titre}. Elle se termine en ${liste.at(-1).annee} avec ${liste.at(-1).titre}.`,
      `Le fil de la salle ${s.nom}`),
    recits,
    el("nav", { class: "colonne bloc", "aria-labelledby": "titre-voisines" },
      el("h2", { class: "titre-bloc", id: "titre-voisines" }, "Une autre ", em("salle"), " ?"),
      el("ol", { class: "rangs" }, voisine(precedente, "Salle précédente"), voisine(suivante, "Salle suivante"))),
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
  const liste = el("section", { class: "colonne bloc", id: "visites", tabindex: "-1", "aria-labelledby": "titre-visites" },
    el("h2", { class: "titre-bloc", id: "titre-visites" }, "Choisissez une ", em("visite")),
    el("ol", { class: "rangs" }, tous.map((p, i) => rang({
      href: `/parcours.html?id=${p.id}`, num: deux(i + 1), titre: p.titre,
      resume: `${p.duree_min} min · ${pluriel(p.inventions.length, "étape")} · public : ${p.public}. De ${p.inventions[0]?.titre ?? "…"} à ${p.inventions.at(-1)?.titre ?? "…"}.`,
      vignette: p.inventions[0] ? photo(p.inventions[0], { classe: "" }) : null,
    }))));
  rendre(
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Visites guidées" }]),
    ouverture(
      el("h1", { class: "ouverture__titre" }, "Visites ", em("guidées")),
      el("p", { class: "ouverture__chapeau" }, "Choisissez une visite, puis suivez les étapes dans l'ordre. Une pastille en bas de l'écran indique où vous en êtes."),
      el("p", { class: "ouverture__meta" }, `${pluriel(tous.length, "visite")} · ${Math.min(...durees)} à ${Math.max(...durees)} min`),
      el("p", { class: "actions" }, boutonVers(liste, "Voir les visites"))),
    liste,
    ensuite("parcours"),
  );
}

function visite(id, tous, toutesSalles) {
  const rangVisite = tous.findIndex((p) => p.id === id);
  if (rangVisite < 0) return message("Cette visite n'existe pas.");
  const p = tous[rangVisite];
  const n = p.inventions.length;
  titrePage(p.titre);
  const etapes = p.inventions.map((inv, k) => {
    const suivante = p.inventions[k + 1];
    const lien = el("a", { class: "bouton", href: suivante ? `#etape-${k + 2}` : "#fin" }, ...fleche(suivante ? "Étape suivante" : "Terminer la visite"));
    lien.addEventListener("click", (e) => (e.preventDefault(), allerA(document.getElementById(suivante ? `etape-${k + 2}` : "fin"))));
    return station(inv, { id: `etape-${k + 1}`, repere: `Étape ${k + 1} sur ${n}`, salles: toutesSalles, suite: lien });
  });
  const recits = el("ol", { class: "recits", "aria-label": "Les étapes de la visite" }, etapes);
  const autres = tous.filter((x) => x.id !== p.id);
  const robotFin = sprite("robot", { taille: 4, etat: "joie" }).el;
  rendre(
    progression(etapes.map((e, k) => ({ el: e, libelle: p.inventions[k].titre }))),
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Visites guidées", href: "/parcours.html" }, { texte: p.titre }]),
    ouverture(
      el("p", { class: "ouverture__meta" }, `${p.duree_min} min · ${pluriel(n, "étape")} · public : ${p.public}`),
      el("h1", { class: "ouverture__titre" }, p.titre),
      el("p", { class: "ouverture__chapeau" }, `${pluriel(n, "invention")}, ${etendue(p.inventions)}. Une pastille en bas de l'écran indique l'étape en cours.`),
      n > 0 && el("p", { class: "actions" }, boutonVers(etapes[0], "Commencer la visite"))),
    el("section", { class: "colonne bloc", "aria-labelledby": "titre-programme" },
      el("h2", { class: "titre-bloc", id: "titre-programme" }, "Le ", em("programme")),
      el("ol", { class: "rangs" }, p.inventions.map((inv, k) =>
        rang({ href: `#etape-${k + 1}`, num: deux(k + 1), titre: inv.titre, resume: `${inv.annee} · ${natureCourte(inv)}` })))),
    recits,
    el("section", { class: "colonne bloc fin", id: "fin", tabindex: "-1", "aria-labelledby": "titre-fin" },
      robotFin,
      el("h2", { class: "titre-bloc", id: "titre-fin", style: "margin:0" }, "Fin de la ", em("visite")),
      el("p", {}, `Vous avez vu ${pluriel(n, "invention")}, ${etendue(p.inventions)}.`),
      autres.length > 0 && el("p", { class: "actions" }, autres.map((x) =>
        el("a", { class: "bouton bouton--secondaire", href: `/parcours.html?id=${x.id}` }, `${x.titre} (${x.duree_min} min)`))),
      el("a", { class: "lien-discret", href: "/salles.html" }, "Ou parcourir les salles librement")),
    ensuite("parcours-detail"),
  );
}

// ═════════════════════════ EXPOSITIONS ═════════════════════════
const dateFr = (iso, opts = { day: "numeric", month: "long", year: "numeric" }) =>
  new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
function statut(e) {
  if (e.type === "permanente") return "toujours visible";
  const auj = new Date().toISOString().slice(0, 10);
  if (e.debut && auj < e.debut) return `à partir du ${dateFr(e.debut)}`;
  if (e.fin && auj > e.fin) return "terminée";
  return `jusqu'au ${dateFr(e.fin)}`;
}
const genre = (e) => (e.type === "permanente" ? "Exposition permanente" : "Exposition éphémère");
const dates = (e) => (e.type === "permanente" ? "" : `du ${dateFr(e.debut)} au ${dateFr(e.fin)}`);

async function expositions() {
  const id = param("id");
  const [toutes, historiques, toutesSalles] = await Promise.all([api("/expositions"), api("/inventions?nature=historique"), api("/salles")]);
  const parId = new Map(historiques.map((i) => [i.id, i]));
  const contenuDe = async (e) => (await Promise.all(e.inventions.map((i) => parId.get(i) ?? api(`/inventions/${encodeURIComponent(i)}`).catch(() => null)))).filter(Boolean);
  if (id) return exposition(id, toutes, contenuDe, toutesSalles);

  titrePage("Expositions");
  const listes = await Promise.all(toutes.map(contenuDe));
  const nEph = toutes.filter((e) => e.type !== "permanente").length;
  const liste = el("section", { class: "colonne bloc", id: "expositions", tabindex: "-1", "aria-labelledby": "titre-expos" },
    el("h2", { class: "titre-bloc", id: "titre-expos" }, "À ", em("voir")),
    el("ol", { class: "rangs" }, toutes.map((e, i) => rang({
      href: `/expositions.html?id=${e.id}`, num: deux(i + 1), titre: e.titre,
      resume: `${genre(e)}, ${e.type === "permanente" ? statut(e) : dates(e)}. ${pluriel(listes[i].length, "invention")}, ${etendue(listes[i])}.`,
      vignette: listes[i][0] ? photo(listes[i][0], { classe: "" }) : null,
    }))));
  rendre(
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Expositions" }]),
    ouverture(
      el("h1", { class: "ouverture__titre" }, "Les ", em("expositions")),
      el("p", { class: "ouverture__chapeau" }, `La collection complète, et ${pluriel(nEph, "sélection")} sur une période donnée. Les dates sont indiquées pour chacune.`),
      el("p", { class: "ouverture__meta" }, `${toutes.length - nEph} permanente · ${nEph} éphémère${nEph > 1 ? "s" : ""}`),
      el("p", { class: "actions" }, boutonVers(liste, "Voir les expositions"))),
    liste,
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
    const parAn = Map.groupBy(liste, (i) => i.annee);
    corps = el("div", { class: "colonne", id: "parcours-expo", tabindex: "-1" },
      [...parAn].map(([a, invs]) => el("section", { id: `annee-${a}`, "aria-labelledby": `titre-${a}`, "data-revele": "", style: "padding-block:1.75rem" },
        el("h2", { class: "station__annee", id: `titre-${a}`, style: "text-align:center;margin-bottom:1rem" }, String(a)),
        el("ol", { class: "rangs" }, invs.map((inv) => rangInvention(inv))))));
  } else {
    corps = el("ol", { class: "recits", id: "parcours-expo", tabindex: "-1", "aria-label": "Les inventions de l'exposition, de la plus ancienne à la plus récente" },
      liste.map((inv, k) => station(inv, { repere: `${k + 1} sur ${liste.length}`, salles: toutesSalles })));
    etapes = [...corps.children].map((li, k) => ({ el: li, libelle: liste[k].titre }));
  }
  const autres = toutes.filter((x) => x.id !== e.id);
  rendre(
    etapes.length > 0 && progression(etapes),
    ariane([{ texte: "Accueil", href: "/" }, { texte: "Expositions", href: "/expositions.html" }, { texte: e.titre }]),
    ouverture(
      el("p", { class: "ouverture__meta" }, `${genre(e)} · ${permanente ? statut(e) : dates(e)}`),
      el("h1", { class: "ouverture__titre" }, e.titre),
      el("p", { class: "ouverture__chapeau" }, permanente
        ? `${pluriel(liste.length, "invention")}, ${etendue(liste)}, classées par année.`
        : `${pluriel(liste.length, "invention")}, ${etendue(liste)}. Visible ${statut(e)}.`),
      liste.length > 0 && el("p", { class: "actions" }, boutonVers(corps, "Entrer dans l'exposition"))),
    !permanente && liste.length > 1 && recit(
      `L'exposition commence en ${liste[0].annee} avec ${liste[0].titre}. Elle se termine en ${liste.at(-1).annee} avec ${liste.at(-1).titre}.`,
      `Le fil de l'exposition ${e.titre}`),
    corps,
    autres.length > 0 && el("nav", { class: "colonne bloc", "aria-labelledby": "titre-autres" },
      el("h2", { class: "titre-bloc", id: "titre-autres" }, "Les autres ", em("expositions")),
      el("ol", { class: "rangs" }, autres.map((x, i) => rang({ href: `/expositions.html?id=${x.id}`, num: deux(i + 1), titre: x.titre,
        resume: `${genre(x)}, ${x.type === "permanente" ? statut(x) : dates(x)}.` })))),
    ensuite("expositions-detail"),
  );
}

// ═════════════════════════ FICHE INVENTION ═════════════════════════
async function invention() {
  const id = param("id");
  if (!id) return message("Aucune invention demandée.");
  const inv = await api(`/inventions/${encodeURIComponent(id)}`).catch((e) => (message(e.message), null));
  if (!inv) return;
  const fiction = inv.nature === "anticipation";
  const [toutesSalles, memeNature, tousParcours, toutesExpos] = await Promise.all([
    api("/salles"), api(`/inventions?nature=${fiction ? "anticipation" : "historique"}`).catch(() => []),
    api("/parcours"), api("/expositions")]);
  titrePage(inv.titre);
  // Les salles n'exposent que les faits réels : une fiche d'anticipation renvoie au futur, pas à une salle.
  const salle = fiction ? null : toutesSalles.find((s) => s.id === inv.salle_id);
  const ordre = [...memeNature].sort(parAnnee);
  const pos = ordre.findIndex((i) => i.id === inv.id);
  const prec = pos > 0 ? ordre[pos - 1] : null;
  const suiv = pos >= 0 && pos < ordre.length - 1 ? ordre[pos + 1] : null;
  const dansSalle = salle ? ordre.filter((i) => i.salle_id === salle.id) : [];
  const rangSalle = dansSalle.findIndex((i) => i.id === inv.id);
  const visites = tousParcours.map((p) => ({ p, k: p.inventions.findIndex((i) => i.id === inv.id) })).filter((x) => x.k >= 0);
  const expos = toutesExpos.filter((e) => e.inventions.includes(inv.id));
  const nbImages = creditsDe(inv.id).length;
  const voisine = (v, sens) => rang({ href: ficheUrl(v.id), titre: `${sens} : ${v.titre}`, resume: `${v.annee} · ${natureCourte(v)}`, vignette: photo(v, { classe: "" }) });

  rendre(
    ariane(salle
      ? [{ texte: "Accueil", href: "/" }, { texte: "Salles", href: "/salles.html" }, { texte: salle.nom, href: `/salles.html?id=${salle.id}` }, { texte: inv.titre }]
      : [{ texte: "Accueil", href: "/" }, fiction ? { texte: "Le futur", href: "/futur.html" } : { texte: "Frise", href: "/#frise-annees" }, { texte: inv.titre }]),
    ouverture(
      el("p", { class: "actions" }, badge(inv.nature)),
      el("p", { class: "grande-annee", "aria-hidden": "true" }, String(inv.annee)),
      el("h1", { class: "ouverture__titre" }, inv.titre),
      el("p", { class: "ouverture__chapeau" }, inv.resume),
      salle && rangSalle >= 0 && el("p", { class: "ouverture__meta" }, `${salle.nom} · invention ${rangSalle + 1} sur ${dansSalle.length}`)),
    el("div", { class: "colonne" }, photo(inv, { decorative: false, legende: true, chargement: "eager" })),
    el("div", { class: "colonne bloc" },
      el("div", { class: "fiche-texte" }, inv.description && el("p", {}, inv.description)),
      inv.impact && el("figure", { class: "citation" }, el("blockquote", {}, el("p", {}, inv.impact)), el("figcaption", {}, "Ce que cela a changé")),
      el("section", { class: "cartel", "aria-labelledby": "titre-cartel" },
        el("h2", { class: "visuellement-cache", id: "titre-cartel" }, "Cartel"),
        el("dl", {},
          el("dt", {}, "Année"), el("dd", {}, String(inv.annee)),
          el("dt", {}, "Nature"), el("dd", {}, badge(inv.nature)),
          salle && [el("dt", {}, "Salle"), el("dd", {}, el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom))],
          inv.origine && [el("dt", {}, "Origine"), el("dd", {}, ORIGINES[inv.origine] ?? inv.origine)],
          inv.acteurs?.length > 0 && [el("dt", {}, "Acteurs"), el("dd", {}, inv.acteurs.join(", "))],
          inv.lieu && [el("dt", {}, "Lieu"), el("dd", {}, inv.lieu)],
          inv.tags?.length > 0 && [el("dt", {}, "Mots-clés"), el("dd", {}, el("ul", { class: "mots-cles" }, inv.tags.map((t) => el("li", {}, t))))])),
      inv.sources?.length > 0 && el("details", { class: "sources" }, el("summary", {}, "Sources"),
        el("ul", {}, inv.sources.map((s) => el("li", {}, el("a", { href: s, rel: "noopener", target: "_blank" }, s)))))),
    nbImages > 1 && el("section", { class: "colonne bloc", "aria-labelledby": "titre-galerie", style: "padding-top:0" },
      el("h2", { class: "titre-bloc", id: "titre-galerie" }, "En ", em("images")),
      el("ul", { class: "galerie" }, Array.from({ length: nbImages - 1 }, (_, k) =>
        el("li", {}, photo(inv, { rang: k + 1, decorative: false, legende: true, classe: "cadre--43" }))))),
    (visites.length > 0 || expos.length > 0) && el("section", { class: "colonne bloc", "aria-labelledby": "titre-aussi", style: "padding-top:0" },
      el("h2", { class: "titre-bloc", id: "titre-aussi" }, "Aussi ", em("dans")),
      el("ol", { class: "rangs" },
        visites.map(({ p, k }) => rang({ href: `/parcours.html?id=${p.id}#etape-${k + 1}`, titre: p.titre,
          resume: `Visite guidée, étape ${k + 1} sur ${p.inventions.length} · ${p.duree_min} min` })),
        expos.map((e) => rang({ href: `/expositions.html?id=${e.id}#${e.type === "permanente" ? `annee-${inv.annee}` : inv.id}`, titre: e.titre,
          resume: `${genre(e)}, ${e.type === "permanente" ? statut(e) : dates(e)}` })))),
    el("nav", { class: "colonne bloc", "aria-labelledby": "titre-suite", style: "padding-top:0" },
      el("h2", { class: "titre-bloc", id: "titre-suite" }, "Avant, ", em("après")),
      el("ol", { class: "rangs" }, prec && voisine(prec, "Avant"), suiv && voisine(suiv, "Après")),
      el("p", { class: "actions", style: "margin-top:2rem" },
        salle && el("a", { class: "bouton bouton--secondaire", href: `/salles.html?id=${salle.id}#${inv.id}` }, `Revenir à la salle ${salle.nom}`),
        !fiction && el("a", { class: "bouton bouton--secondaire", href: `/#annee-${inv.annee}` }, `Revoir ${inv.annee} sur la frise`),
        fiction && el("a", { class: "bouton bouton--secondaire", href: "/futur.html" }, "Retour au futur (fiction)"))),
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
