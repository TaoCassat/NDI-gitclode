// Menu de navigation commun à toutes les pages : bouton burger fixe en haut à droite + menu plein écran
// « galerie » (une vignette numérotée par rubrique, façon cartel de musée).
// Inclus par chaque page (<script type="module" src="/js/menu.js">) avec /css/menu.css.
// Sans JavaScript, la navigation de l'en-tête (.entete .nav) reste affichée.
// Accessibilité : vrai <button> (aria-expanded, aria-controls, nom « Menu »), Échap ferme,
// focus piégé dans le menu ouvert puis rendu au bouton, reste de la page inerte et immobile,
// page courante marquée aria-current="page". Les vignettes sont décoratives (alt="") : le lien porte le texte.

const LIENS = [
  { href: "/", texte: "Accueil", detail: "La frise 2006-2026", page: "accueil", image: "inv-2026-01" },
  { href: "/salles.html", texte: "Salles", detail: "Par thème", page: "salles", image: "inv-2021-01" },
  { href: "/parcours.html", texte: "Parcours", detail: "Visites guidées", page: "parcours", image: "inv-2018-03" },
  { href: "/expositions.html", texte: "Expositions", detail: "Sélections", page: "expositions", image: "inv-2019-01" },
  { href: "/futur.html", texte: "Futur", detail: "2027-2046", page: "futur", image: "inv-2017-02", fiction: true },
];
// Crédits des vignettes (images/credits.json) : affichés en pied de menu.
const CREDITS = "Images : NASA/Josh Valcarcel (DP), NASA/MSFC (DP), SpaceX (CC0), Event Horizon Telescope (CC BY 4.0), University of Warwick/Mark Garlick (CC BY 4.0).";

function creer(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...enfants);
  return n;
}

const pageCourante = document.body.dataset.page ?? "";
const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)");
document.documentElement.classList.add("avec-menu");

const bouton = creer("button", { type: "button", class: "menu-bouton", "aria-expanded": "false", "aria-controls": "menu-principal" },
  creer("span", { class: "menu-bouton__traits", "aria-hidden": "true" }, creer("span"), creer("span")),
  creer("span", { class: "menu-bouton__libelle" }, "Menu"),
);

const liste = creer("ol", { class: "menu__liste" }, ...LIENS.map((l, i) => {
  const a = creer("a", { href: l.href, class: "menu__lien" },
    creer("span", { class: "menu__numero", "aria-hidden": "true" }, String(i + 1).padStart(3, "0")),
    creer("span", { class: "menu__titre" }, l.texte),
    creer("span", { class: "menu__detail" }, l.detail),
    creer("span", { class: "menu__cadre" },
      creer("img", { class: "menu__image", "data-src": `/images/inventions/${l.image}/01.webp`, alt: "", loading: "lazy", decoding: "async", width: "300", height: "400" })),
  );
  if (l.fiction) a.append(creer("span", { class: "menu__fiction" }, "Anticipation (fiction)"));
  if (l.page === pageCourante) a.setAttribute("aria-current", "page");
  const li = creer("li", { class: "menu__item" }, a);
  li.style.setProperty("--i", String(i));
  return li;
}));

const panneau = creer("nav", { class: "menu", id: "menu-principal", "aria-label": "Navigation principale", hidden: "" },
  creer("div", { class: "menu__haut" },
    creer("p", { class: "menu__marque" }, "Musée des réussites de l'Humanité"),
    creer("p", { class: "menu__dates" }, "2006 — 2046"),
  ),
  liste,
  creer("div", { class: "menu__pied" },
    creer("p", {}, "Nuit de l'Info 2026", creer("br"), "Équipe Git Clode"),
    creer("p", {}, "De 2006 à 2026, des faits réels.", creer("br"), "De 2027 à 2046, de l'anticipation (fiction)."),
    creer("p", { class: "menu__credits" }, CREDITS),
  ),
);
document.body.append(panneau, bouton);

// Widget DocAgent (bulle « ✦ DocAgent » en bas à droite), chargé ici une seule fois pour les pages intérieures.
// Il se place à gauche de la colonne --reserve-menu ; menu.css le masque sous le menu ouvert.
const WIDGET_DOCAGENT = "https://musee-docagent.vercel.app/widget.js";
// Pas de widget sur l'accueil (page épurée, décision de l'équipe) : seulement sur les 6 autres pages.
if (pageCourante !== "accueil" && !document.querySelector(`script[src="${WIDGET_DOCAGENT}"]`)) {
  document.body.append(creer("script", { src: WIDGET_DOCAGENT, async: "" }));
}

// Les vignettes ne se chargent qu'à l'approche du bouton (survol, focus) ou à l'ouverture.
function chargerVignettes() {
  for (const img of panneau.querySelectorAll("img[data-src]")) {
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  }
}
for (const ev of ["pointerenter", "focus", "touchstart"]) bouton.addEventListener(ev, chargerVignettes, { once: true, passive: true });

const focusables = () => [bouton, ...panneau.querySelectorAll("a[href]")];
let ouvert = false;
let minuteur = 0;
let rendusInertes = [];

// Le reste de la page devient inerte (lecteurs d'écran, clic, tabulation) tant que le menu est ouvert.
function rendreInerte(oui) {
  if (oui) {
    rendusInertes = [...document.body.children].filter((n) => n !== panneau && n !== bouton && !n.inert);
    for (const n of rendusInertes) n.inert = true;
  } else {
    for (const n of rendusInertes) n.inert = false;
    rendusInertes = [];
  }
}

function ouvrir() {
  ouvert = true;
  clearTimeout(minuteur);
  chargerVignettes();
  panneau.hidden = false;
  bouton.setAttribute("aria-expanded", "true");
  document.documentElement.classList.add("menu-ouvert");
  rendreInerte(true);
  void panneau.offsetWidth; // applique l'état de départ avant la transition d'entrée
  panneau.classList.add("est-visible");
  (panneau.querySelector('[aria-current="page"]') ?? panneau.querySelector("a"))?.focus();
}

function fermer({ rendreFocus = true } = {}) {
  if (!ouvert) return;
  ouvert = false;
  bouton.setAttribute("aria-expanded", "false");
  document.documentElement.classList.remove("menu-ouvert");
  rendreInerte(false);
  panneau.classList.remove("est-visible");
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { if (!ouvert) panneau.hidden = true; }, mouvementReduit.matches ? 0 : 400);
  if (rendreFocus) bouton.focus();
}

bouton.addEventListener("click", () => (ouvert ? fermer() : ouvrir()));
panneau.addEventListener("click", (e) => {
  if (e.target.closest("a")) fermer({ rendreFocus: false });
});

document.addEventListener("keydown", (e) => {
  if (!ouvert) return;
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopImmediatePropagation(); // Échap ferme le menu seulement, pas aussi le panneau DocAgent dessous
    fermer();
    return;
  }
  if (e.key !== "Tab") return;
  // Piège du focus : bouton (pour refermer) + liens du menu.
  const f = focusables();
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && (i <= 0)) {
    e.preventDefault();
    f[f.length - 1].focus();
  } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) {
    e.preventDefault();
    f[0].focus();
  }
});
