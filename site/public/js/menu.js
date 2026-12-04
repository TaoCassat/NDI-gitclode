// Menu de navigation commun à toutes les pages : bouton burger fixe en haut à droite + menu plein écran
// « galerie » (une vignette numérotée par rubrique, façon cartel de musée).
// Inclus par chaque page (<script type="module" src="/js/menu.js">) avec /css/menu.css.
// Sans JavaScript, la navigation de l'en-tête (.entete .nav) reste affichée.
// Accessibilité : vrai <button> (aria-expanded, aria-controls, nom « Menu »), Échap ferme,
// focus piégé dans le menu ouvert puis rendu au bouton, reste de la page inerte et immobile,
// page courante marquée aria-current="page". Les illustrations (dessins au trait, SVG en ligne) sont décoratives (aria-hidden) : le lien porte le texte.

import { initialiserParallaxe } from "./parallaxe.js";

const LIENS = [
  { href: "/", texte: "Accueil", detail: "La frise 2006-2026", page: "accueil", dessin: "frise" },
  { href: "/salles.html", texte: "Salles", detail: "Par thème", page: "salles", dessin: "salles" },
  { href: "/parcours.html", texte: "Parcours", detail: "Visites guidées", page: "parcours", dessin: "parcours" },
  { href: "/expositions.html", texte: "Expositions", detail: "Sélections", page: "expositions", dessin: "expositions" },
  { href: "/futur.html", texte: "Futur", detail: "2027-2046", page: "futur", dessin: "futur", fiction: true },
];

// Illustrations au trait encre, façon croquis au crayon (même esprit que img/futur/alliance-humains-robots.webp).
// Chaînes constantes du code (aucune donnée externe). Cadre 240 × 320. Classes : .trait (se dessine à l'ouverture),
// .pointille (chemin en pointillés, apparaît en fondu), .hachure (ombres au crayon, plus claires).
const DESSINS = {
  frise: `
    <text class="trait-texte" x="120" y="165" text-anchor="middle">40</text>
    <path class="trait" d="M22 214 H218"/>
    <path class="trait" d="M30 206 V222 M50 209 V219 M70 209 V219 M90 209 V219 M110 206 V222 M130 209 V219 M150 209 V219 M170 209 V219 M190 209 V219 M210 206 V222"/>
    <circle class="trait" cx="30" cy="214" r="5"/><circle class="trait" cx="210" cy="214" r="5"/>
    <text class="trait-petit" x="30" y="246" text-anchor="middle">2006</text>
    <text class="trait-petit" x="210" y="246" text-anchor="middle">2026</text>
    <path class="hachure" d="M40 228 l8 -8 M60 228 l8 -8 M80 228 l8 -8 M100 228 l8 -8 M140 228 l8 -8 M160 228 l8 -8 M180 228 l8 -8"/>
    <path class="trait" d="M120 70 V50 M120 50 L140 56 L120 62"/>`,
  salles: `
    <path class="trait" d="M120 50 V34 L138 40 L120 46"/>
    <path class="trait" d="M30 110 L120 55 L210 110 Z"/>
    <circle class="trait" cx="120" cy="92" r="8"/>
    <path class="trait" d="M30 110 H210 V124 H30 Z"/>
    <path class="trait" d="M48 124 V230 M62 124 V230 M90 124 V230 M104 124 V230 M136 124 V230 M150 124 V230 M178 124 V230 M192 124 V230"/>
    <path class="trait" d="M30 230 H210 V242 H30 Z M20 242 H220 V254 H20 Z M10 254 H230 V266 H10 Z"/>
    <path class="hachure" d="M62 106 l14 -9 M78 106 l22 -14 M140 106 l22 -14 M162 106 l14 -9 M66 130 V226 M108 130 V226 M154 130 V226 M196 130 V226"/>`,
  parcours: `
    <path class="pointille" d="M40 292 C120 272 40 214 116 194 S206 128 152 92"/>
    <circle class="trait" cx="40" cy="292" r="6"/>
    <path class="trait" d="M152 92 V40 M152 40 L188 50 L152 60"/>
    <path class="trait" d="M62 150 V246 M62 160 H104 L112 168 L104 176 H62 M62 186 H30 L22 194 L30 202 H62"/>
    <path class="hachure" d="M70 164 l8 8 M82 164 l8 8 M94 164 l8 8 M36 190 l8 8 M48 190 l8 8 M52 246 H74"/>`,
  expositions: `
    <circle class="trait" cx="120" cy="34" r="4"/>
    <path class="trait" d="M120 34 L62 82 M120 34 L178 82"/>
    <path class="trait" d="M50 82 H190 V182 H50 Z M62 94 H178 V170 H62 Z"/>
    <path class="trait" d="M68 166 L98 128 L116 150 L134 122 L172 166"/>
    <circle class="trait" cx="152" cy="110" r="9"/>
    <path class="trait" d="M100 262 V232 Q100 208 120 208 Q140 208 140 232 V262"/>
    <path class="trait" d="M114 262 L111 246 Q120 236 129 246 L126 262"/>
    <path class="trait" d="M90 262 H150 M96 262 V300 M144 262 V300 M86 300 H154"/>
    <path class="hachure" d="M190 90 l6 6 V190 H58 l-6 -6 M102 270 V296 M110 270 V296 M106 218 q4 -6 10 -6"/>`,
  futur: `
    <path class="trait" d="M120 110 V82"/><circle class="trait" cx="120" cy="75" r="7"/>
    <path class="trait" d="M164 62 V82 M154 72 H174 M68 56 V68 M62 62 H74 M184 112 V120 M180 116 H188"/>
    <path class="trait" d="M77 110 H163 Q175 110 175 122 V183 Q175 195 163 195 H77 Q65 195 65 183 V122 Q65 110 77 110 Z"/>
    <circle class="trait" cx="100" cy="145" r="11"/><circle class="trait" cx="140" cy="145" r="11"/>
    <circle class="plein" cx="102" cy="146" r="3.5"/><circle class="plein" cx="142" cy="146" r="3.5"/>
    <path class="trait" d="M98 174 H142 M107 169 V179 M116 169 V179 M125 169 V179 M134 169 V179"/>
    <path class="trait" d="M55 134 H65 V166 H55 Z M175 134 H185 V166 H175 Z"/>
    <path class="trait" d="M104 195 V212 M136 195 V212 M48 292 Q50 214 120 212 Q190 214 192 292"/>
    <circle class="trait" cx="120" cy="252" r="11"/>
    <path class="hachure" d="M70 186 l10 -10 M70 174 l10 -10 M160 186 l10 -10 M56 286 q4 -40 30 -60 M184 286 q-4 -40 -30 -60"/>`,
};
const SVG_NS = "http://www.w3.org/2000/svg";
function illustration(nom) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "menu__dessin");
  svg.setAttribute("viewBox", "0 0 240 320");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = `<g filter="url(#menu-crayon)">${DESSINS[nom]}</g>`;
  for (const t of svg.querySelectorAll(".trait")) t.setAttribute("pathLength", "1");
  return svg;
}
// Filtre « crayon » commun : léger tremblé du trait.
const filtreCrayon = document.createElementNS(SVG_NS, "svg");
filtreCrayon.setAttribute("class", "menu__filtres");
filtreCrayon.setAttribute("aria-hidden", "true");
filtreCrayon.innerHTML = `<filter id="menu-crayon" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/>
  <feDisplacementMap in="SourceGraphic" scale="3"/></filter>`;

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
  creer("span", { class: "menu-bouton__traits", "aria-hidden": "true" }, creer("span"), creer("span"), creer("span")),
  creer("span", { class: "menu-bouton__libelle" }, "Menu"),
);

const liste = creer("ol", { class: "menu__liste" }, ...LIENS.map((l, i) => {
  const a = creer("a", { href: l.href, class: "menu__lien" },
    creer("span", { class: "menu__numero", "aria-hidden": "true" }, String(i + 1).padStart(3, "0")),
    creer("span", { class: "menu__titre" }, l.texte),
    creer("span", { class: "menu__detail" }, l.detail),
    creer("span", { class: "menu__cadre" }, illustration(l.dessin)),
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
);
panneau.prepend(filtreCrayon);
document.body.append(panneau, bouton);

// Widget DocAgent (mascotte flottante en bas à droite), chargé une seule fois sur toutes les pages du site.
// menu.css le masque pendant l'intro de l'accueil et sous le menu plein écran ouvert.
const WIDGET_DOCAGENT = "https://musee-docagent.vercel.app/widget.js";
if (!document.querySelector(`script[src="${WIDGET_DOCAGENT}"]`)) {
  document.body.append(creer("script", { src: WIDGET_DOCAGENT, async: "" }));
}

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

initialiserParallaxe();

// Accueil : les cartes 01-04 du hero reprennent en petit les illustrations du menu (à la place des photos).
const DESSIN_PAR_PAGE = Object.fromEntries(LIENS.map((l) => [l.href, l.dessin]));
for (const carte of document.querySelectorAll(".rubriques .rubrique[href]")) {
  const nom = DESSIN_PAR_PAGE[carte.getAttribute("href")];
  const img = carte.querySelector(".rubrique__image");
  if (!nom || !img) continue;
  const dessin = illustration(nom);
  dessin.classList.add("rubrique__dessin");
  img.replaceWith(dessin);
  carte.classList.add("rubrique--dessin");
}
if (document.querySelector(".rubrique__dessin") && !filtreCrayon.isConnected) document.body.append(filtreCrayon);
