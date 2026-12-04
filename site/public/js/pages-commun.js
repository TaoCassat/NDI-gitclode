// Briques communes des pages intérieures (Salles, Visites guidées, Expositions, fiche Invention) :
// images avec crédits, révélations au scroll, récit mot à mot (comme l'accueil), fil d'Ariane, « Et ensuite ? ».
// Le texte des données est toujours inséré via textContent (el() de musee.js), jamais innerHTML.
import { credits, el } from "./musee.js";

export const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const borne = (min, max, v) => Math.min(max, Math.max(min, v));
export const deux = (n) => String(n).padStart(2, "0");
export const ficheUrl = (id) => `/invention.html?id=${encodeURIComponent(id)}`;

/** Animations seulement hors « mouvement réduit » : sans la classe, tout est visible. */
export function activerAnimations() {
  const maj = () => document.documentElement.classList.toggle("pages-anime", !mouvementReduit.matches);
  maj();
  mouvementReduit.addEventListener("change", maj);
}

// ───────── Images et crédits ─────────
let tousCredits = {};
export async function chargerCredits() {
  tousCredits = (await credits()) ?? {};
  return tousCredits;
}
export const creditsDe = (id) =>
  (tousCredits[id]?.images ?? [])
    .filter((i) => /^images\/inventions\/[\w.-]+\/[\w.-]+$/.test(i.chemin ?? ""))
    .sort((a, b) => a.chemin.localeCompare(b.chemin));

export const lienSur = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};

/** « Image : auteur, licence (lien), source (lien) » : obligatoire pour CC BY et CC BY-SA. */
export function ligneCredit(c) {
  const licence = lienSur(c.licence_url);
  const source = lienSur(c.page);
  return [
    `Image : ${c.auteur || "auteur inconnu"}, `,
    licence ? el("a", { href: licence, rel: "license noopener", target: "_blank" }, c.licence || "licence") : c.licence || "licence inconnue",
    source ? [", ", el("a", { href: source, rel: "noopener", target: "_blank" }, "source")] : "",
  ];
}

// Crédits des images réellement affichées, listés en bas de page (comme l'accueil).
const affichees = new Map();
let listeCredits = null;
function noterCredit(inv, c) {
  if (!c || affichees.has(c.chemin)) return;
  affichees.set(c.chemin, true);
  if (!listeCredits) return;
  listeCredits.append(el("li", {}, `${inv.annee} · ${inv.titre} : `, ...ligneCredit(c)));
  listeCredits.closest("section").hidden = false;
}
export function sectionCredits() {
  listeCredits = el("ul", { class: "credits__liste" });
  return el("section", { class: "credits enveloppe", "aria-labelledby": "titre-credits", hidden: "" },
    el("h2", { id: "titre-credits", class: "section-titre" }, "Crédits des images"), listeCredits);
}

/**
 * Photo d'une invention dans un cadre (overflow hidden : la parallaxe commune s'y applique).
 * rang : 0 = image 01, 1 = 02… ; alt vide si décorative (le titre suit) ; légende = crédit sous l'image.
 */
export function photo(inv, { rang = 0, classe = "cadre--32", decorative = true, legende = false, chargement = "lazy" } = {}) {
  const liste = creditsDe(inv.id);
  const credit = liste[rang] ?? (rang === 0 ? null : undefined);
  const cadre = el("div", { class: `cadre ${classe}` });
  const aplat = () => el("div", { class: "aplat", "aria-hidden": "true" }, String(inv.annee ?? ""));
  if (credit === undefined || (!liste.length && Object.keys(tousCredits).length)) {
    cadre.append(aplat());
    return legende ? el("figure", { class: "figure" }, cadre) : cadre;
  }
  const src = credit ? `/${credit.chemin}` : `/images/inventions/${encodeURIComponent(inv.id)}/01.webp`;
  const alt = decorative ? "" : credit?.description ? `${inv.titre} : ${credit.description}`.slice(0, 240) : `${inv.titre} (${inv.annee})`;
  const img = el("img", { src, alt, loading: chargement, decoding: "async" });
  const fig = legende ? el("figure", { class: "figure" }, cadre) : null;
  img.addEventListener("error", () => img.replaceWith(aplat()), { once: true });
  img.addEventListener("load", () => {
    noterCredit(inv, credit);
    if (fig && credit) fig.append(el("figcaption", { class: "legende" }, ...ligneCredit(credit)));
  }, { once: true });
  cadre.append(img);
  return fig ?? cadre;
}

export function badge(nature) {
  return el("span", { class: `nature nature--${nature}` }, nature === "anticipation" ? "Anticipation (fiction)" : "Historique (fait réel)");
}

// ───────── Guidance ─────────
/** Fil d'Ariane « où suis-je ». items : [{ texte, href? }], le dernier est la page courante. */
export function ariane(items) {
  return el("nav", { class: "ariane", "aria-label": "Vous êtes ici" },
    el("ol", {}, items.map((it, i) =>
      el("li", {}, i === items.length - 1 || !it.href ? el("span", { "aria-current": "page" }, it.texte) : el("a", { href: it.href }, it.texte)))));
}

const RUBRIQUES = [
  { page: "accueil", href: "/", titre: "La frise 2006-2026", detail: "Vingt ans d'inventions, année par année", image: "inv-2026-01" },
  { page: "salles", href: "/salles.html", titre: "Les salles", detail: "Six thèmes à parcourir librement", image: "inv-2021-01" },
  { page: "parcours", href: "/parcours.html", titre: "Les visites guidées", detail: "Un fil, des étapes, une durée", image: "inv-2018-03" },
  { page: "expositions", href: "/expositions.html", titre: "Les expositions", detail: "Permanente et éphémères", image: "inv-2019-01" },
  { page: "futur", href: "/futur.html", titre: "Le futur 2027-2046", detail: "Anticipation (fiction) : jouez l'avenir", image: "inv-2017-02" },
];

/** « Et ensuite ? » : cartes pleine largeur vers les autres rubriques (images décoratives, le lien porte le texte). */
export function ensuite(pageCourante, titre = "Et ensuite ?") {
  const autres = RUBRIQUES.filter((r) => r.page !== pageCourante);
  return el("nav", { class: "ensuite", "aria-labelledby": "titre-ensuite" },
    el("h2", { class: "section-titre", id: "titre-ensuite" }, titre),
    el("ol", { class: "ensuite__liste", style: `--n:${autres.length}` }, autres.map((r, i) =>
      el("li", {}, el("a", { class: "ensuite__carte", href: r.href },
        el("img", { src: `/images/inventions/${r.image}/01.webp`, alt: "", loading: "lazy", decoding: "async", "data-no-parallax": "" }),
        el("span", { class: "ensuite__num", "aria-hidden": "true" }, deux(i + 1)),
        el("span", { class: "ensuite__titre" }, r.titre),
        el("span", { class: "ensuite__detail" }, r.detail),
      )))));
}

// ───────── Révélations au scroll ─────────
let observateur = null;
export function reveler(racine = document) {
  const cibles = racine.querySelectorAll("[data-revele]:not(.est-vue)");
  if (!("IntersectionObserver" in window)) return cibles.forEach((c) => c.classList.add("est-vue"));
  observateur ??= new IntersectionObserver((entrees) => {
    for (const e of entrees) if (e.isIntersecting) { e.target.classList.add("est-vue"); observateur.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  cibles.forEach((c) => observateur.observe(c));
}

/** Section de récit : grand texte centré dont les mots s'éclairent au scroll (repris de l'accueil). */
export function recit(texte, label) {
  const p = el("p", { class: "recit-page__texte" });
  const mots = texte.trim().split(/\s+/);
  mots.forEach((m, i) => p.append(el("span", { class: "mot" }, m), i < mots.length - 1 ? " " : ""));
  return el("section", { class: "recit-page", "aria-label": label }, el("div", { class: "recit-page__collant" }, p));
}
export function animerRecits() {
  const sections = [...document.querySelectorAll(".recit-page")];
  if (!sections.length) return;
  let raf = 0;
  const maj = () => {
    raf = 0;
    const vh = innerHeight;
    for (const s of sections) {
      const mots = s.querySelectorAll(".mot");
      if (mouvementReduit.matches) { mots.forEach((m) => m.style.setProperty("--p", "1")); continue; }
      const r = s.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 1.5) continue;
      const depart = vh * 0.3;
      const course = Math.max(1, s.offsetHeight - vh);
      const p = borne(0, 1, (depart - r.top) / Math.max(1, depart + course * 0.8));
      const n = mots.length || 1;
      mots.forEach((m, i) => m.style.setProperty("--p", (0.14 + 0.86 * borne(0, 1, (p - (i / n) * 0.86) / 0.14)).toFixed(3)));
    }
  };
  addEventListener("scroll", () => (raf ||= requestAnimationFrame(maj)), { passive: true });
  addEventListener("resize", maj);
  mouvementReduit.addEventListener("change", maj);
  maj();
}

/**
 * Barre de progression collante : « Étape 3 sur 10 — Titre ». etapes : [{ el, libelle }].
 * Apparaît quand on entre dans la première étape, disparaît après la dernière.
 */
export function progression(etapes, prefixe) {
  const texte = el("span", { class: "progression__texte" });
  const barre = el("span", { class: "progression__barre", "aria-hidden": "true" });
  const bandeau = el("div", { class: "progression", hidden: "" }, texte, barre);
  let raf = 0;
  const maj = () => {
    raf = 0;
    const repere = innerHeight * 0.4;
    let courant = -1;
    etapes.forEach((e, i) => { if (e.el.getBoundingClientRect().top <= repere) courant = i; });
    const derniere = etapes.at(-1)?.el.getBoundingClientRect();
    const visible = courant >= 0 && !(derniere && derniere.bottom < repere * 0.5);
    bandeau.hidden = !visible;
    document.body.classList.toggle("avec-progression", visible);
    if (!visible) return;
    texte.replaceChildren(el("b", {}, deux(courant + 1)), `${prefixe} ${courant + 1} sur ${etapes.length} · ${etapes[courant].libelle}`);
    barre.style.setProperty("--avance", ((courant + 1) / etapes.length).toFixed(3));
  };
  addEventListener("scroll", () => (raf ||= requestAnimationFrame(maj)), { passive: true });
  addEventListener("resize", maj);
  requestAnimationFrame(maj);
  return bandeau;
}

/** Défilement vers une ancre en respectant « mouvement réduit », puis focus sur la cible. */
export function allerA(cible) {
  if (!cible) return;
  cible.scrollIntoView({ behavior: mouvementReduit.matches ? "instant" : "smooth", block: "start" });
  if (!cible.hasAttribute("tabindex")) cible.setAttribute("tabindex", "-1");
  cible.focus({ preventScroll: true });
}

/** Phrase « 22 inventions, de 2006 à 2025 ». */
export function etendue(inventions) {
  const annees = inventions.map((i) => i.annee).filter(Number.isFinite);
  if (!annees.length) return "";
  const min = Math.min(...annees), max = Math.max(...annees);
  return min === max ? `en ${min}` : `de ${min} à ${max}`;
}
export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
