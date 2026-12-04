// Fonctions partagées : appels à l'API (§5), rendu des cartes, images et crédits.
// Le texte des données est toujours inséré via textContent (jamais innerHTML).

export const SALLES_ICONES = { chip: "◆", rocket: "▲", heart: "♥", atom: "✻", leaf: "❦", wrench: "✚" };
export const ORIGINES = {
  entreprise: "Entreprise",
  labo: "Laboratoire",
  inventeur_independant: "Inventeur indépendant",
  collectif: "Collectif",
  agence_spatiale: "Agence spatiale",
  concours_lepine: "Concours Lépine",
  hasard_heureux: "Hasard heureux",
  futur: "Futur",
};

export async function api(chemin, options) {
  const rep = await fetch(`/api${chemin}`, options);
  const corps = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(corps.erreur ?? `Erreur ${rep.status}`);
  return corps;
}

export const param = (nom) => new URLSearchParams(location.search).get(nom);

/** Petit créateur d'éléments : el("p", { class: "x" }, "texte", enfant). */
export function el(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v);
  for (const e of enfants.flat()) if (e !== undefined && e !== null && e !== false) n.append(e instanceof Node ? e : String(e));
  return n;
}

export function badgeNature(nature) {
  const libelle = nature === "anticipation" ? "Anticipation (fiction)" : "Historique (fait réel)";
  return el("span", { class: `nature nature--${nature}` }, libelle);
}

// Banque d'images : images/inventions/<id>/01.jpg, 02.jpg… ; crédits dans images/credits.json.
let creditsPromesse;
export function credits() {
  creditsPromesse ??= fetch("/images/credits.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return creditsPromesse;
}

/** Image principale d'une invention, ou un encart neutre si elle manque. */
export function imageInvention(inv, { classe = "carte__image", numero = "01" } = {}) {
  const repli = () => el("div", { class: "carte__sans-image", "aria-hidden": "true" }, String(inv.annee ?? ""));
  const essais = ["jpg", "png", "webp"].map((ext) => `/images/inventions/${inv.id}/${numero}.${ext}`);
  const img = el("img", {
    class: classe,
    src: essais.shift(),
    alt: "", // décorative dans une carte : le titre suit juste après
    loading: "lazy",
    decoding: "async",
  });
  img.addEventListener("error", () => (essais.length ? (img.src = essais.shift()) : img.replaceWith(repli())));
  return img;
}

export function carteInvention(inv) {
  return el(
    "li",
    { class: "carte" },
    el("div", { class: "carte__media" }, imageInvention(inv)),
    el("div", { class: "carte__meta" }, badgeNature(inv.nature), el("span", {}, String(inv.annee)), el("span", {}, ORIGINES[inv.origine] ?? inv.origine)),
    el("h3", { class: "carte__titre" }, el("a", { href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre)),
    el("p", {}, inv.resume),
  );
}

export function grille(inventions) {
  return el("ul", { class: "grille" }, inventions.map(carteInvention));
}

/** Remplace le contenu de #contenu par un message (erreur, chargement…). */
export function message(texte) {
  const cible = document.getElementById("contenu");
  cible.replaceChildren(el("p", { class: "message", role: "status" }, texte));
}

export function titrePage(titre) {
  document.title = `${titre} · Musée des réussites de l'Humanité`;
}
