// Menu de navigation commun à toutes les pages : bouton burger fixe en haut à droite + panneau.
// Inclus par chaque page (<script type="module" src="/js/menu.js">) avec /css/menu.css.
// Sans JavaScript, la navigation de l'en-tête (.entete .nav) reste affichée.
// Accessibilité : vrai <button> (aria-expanded, aria-controls, nom « Menu »), Échap ferme,
// focus piégé dans le menu ouvert puis rendu au bouton, page courante marquée aria-current="page".

const LIENS = [
  { href: "/", texte: "Accueil", page: "accueil" },
  { href: "/salles.html", texte: "Salles", page: "salles" },
  { href: "/parcours.html", texte: "Parcours", page: "parcours" },
  { href: "/expositions.html", texte: "Expositions", page: "expositions" },
  { href: "/futur.html", texte: "Futur (2027-2046)", page: "futur" },
];

function creer(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...enfants);
  return n;
}

const pageCourante = document.body.dataset.page ?? "";
document.documentElement.classList.add("avec-menu");

const bouton = creer("button", { type: "button", class: "menu-bouton", "aria-expanded": "false", "aria-controls": "menu-principal" },
  creer("span", { class: "menu-bouton__traits", "aria-hidden": "true" }, creer("span"), creer("span")),
  creer("span", { class: "menu-bouton__libelle" }, "Menu"),
);
const liste = creer("ul", { class: "menu__liste" }, ...LIENS.map((l) => {
  const a = creer("a", { href: l.href }, l.texte);
  if (l.page === pageCourante) a.setAttribute("aria-current", "page");
  return creer("li", {}, a);
}));
const panneau = creer("nav", { class: "menu", id: "menu-principal", "aria-label": "Navigation principale", hidden: "" }, liste);
const voile = creer("div", { class: "menu-voile", hidden: "" });
document.body.append(voile, panneau, bouton);

const focusables = () => [bouton, ...panneau.querySelectorAll("a[href]")];
let ouvert = false;

function ouvrir() {
  ouvert = true;
  panneau.hidden = false;
  voile.hidden = false;
  bouton.setAttribute("aria-expanded", "true");
  document.documentElement.classList.add("menu-ouvert");
  requestAnimationFrame(() => panneau.classList.add("est-visible"));
  (panneau.querySelector('[aria-current="page"]') ?? panneau.querySelector("a"))?.focus();
}

function fermer({ rendreFocus = true } = {}) {
  if (!ouvert) return;
  ouvert = false;
  bouton.setAttribute("aria-expanded", "false");
  document.documentElement.classList.remove("menu-ouvert");
  panneau.classList.remove("est-visible");
  panneau.hidden = true;
  voile.hidden = true;
  if (rendreFocus) bouton.focus();
}

bouton.addEventListener("click", () => (ouvert ? fermer() : ouvrir()));
voile.addEventListener("click", () => fermer());
panneau.addEventListener("click", (e) => {
  if (e.target.closest("a")) fermer({ rendreFocus: false });
});

document.addEventListener("keydown", (e) => {
  if (!ouvert) return;
  if (e.key === "Escape") {
    e.preventDefault();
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
