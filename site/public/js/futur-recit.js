// Le récit 2027-2046 (anticipation / fiction) : le scénario du Pari 2046 à lire sans jouer.
// Mêmes écrans que le jeu (js/futur.js + css/futur.css + sprites de js/pixels.js), mais en lecture
// au scroll et sans questions : ouverture, puis pour chaque crise l'écran « crise » (pont + crise,
// révélés mot à mot) et l'écran « suite » (l'invention qui a sauvé l'Humanité), puis la fin 2046.
// Même histoire canonique : crises et cartes de /api/futur/epoques, inventions de
// /api/inventions?nature=anticipation, ponts narratifs du jeu.
// Chaque écran fait 100svh (scroll-snap) ; un écran trop haut est réduit avec `zoom` (60 % min.),
// comme js/futur-ajuste.js. Les animations démarrent quand l'écran entre dans la vue
// (IntersectionObserver) ; avec prefers-reduced-motion tout est visible et immobile.
// Texte inséré via textContent uniquement (el()).
import { api, el } from "./musee.js";
import { sprite, SPRITES_CRISES, confettis, immobile } from "./pixels.js";

// Copie fidèle de CANON (js/futur.js) : la vraie carte de chaque époque et le pont vers la suivante.
const CANON = {
  "epoque-1": {
    id: "c1-tech",
    pontSuivant: "Depuis que L'Internet maillé auto-réparant a sécurisé nos réseaux en 2029, le monde est resté connecté — mais le ciel se vide.",
  },
  "epoque-2": {
    id: "c2-planete",
    pontSuivant: "Grâce aux forêts-éponges replantées en 2033, les terres ont retrouvé leur souffle — jusqu'au jour où une menace invisible franchit les frontières.",
  },
  "epoque-3": {
    id: "c3-tech",
    pontSuivant: "Cinq ans après le vaccin conçu en 48 heures de 2038, la science semblait invincible — mais c'est du Soleil que vient l'ultime épreuve avant 2046.",
  },
  "epoque-4": { id: "c4-humain", pontSuivant: "" },
};
const ZOOM_MIN = 0.6;

const $ = (id) => document.getElementById(id);
const finPeriode = (ep) => Number(String(ep.periode).split(/[-–]/).at(-1));
const vraieCarte = (ep) => ep.cartes.find((c) => c.id === CANON[ep.id]?.id) ?? ep.cartes[0];
const aLaCrise = (t) => (/^le\s/i.test(t) ? `au ${t.slice(3)}` : /^les\s/i.test(t) ? `aux ${t.slice(4)}` : `à ${t.charAt(0).toLowerCase()}${t.slice(1)}`);

// Mêmes briques que le jeu
const scenePixel = (...sprites) => el("div", { class: "pixel-scene", "aria-hidden": "true" }, ...sprites.map((s) => s.el));
const spriteCrise = (i, options) => sprite(SPRITES_CRISES[i % SPRITES_CRISES.length], options);
function motsAnimes(phrase, depart = 0, italique = false) {
  const mots = phrase.split(" ");
  return mots.flatMap((m, idx) => [
    el("span", { class: "mot", style: `--i: ${depart + idx}` }, italique ? el("em", {}, m) : m),
    idx < mots.length - 1 ? " " : null,
  ]);
}

/** Un écran plein du récit : 100svh, une `.vue` du jeu centrée dedans. */
const ecran = (attrs, ...enfants) => el("section", { ...attrs, class: `ecran ${attrs.class ?? ""}`.trim() },
  el("div", { class: attrs.class === "ecran--fin" ? "vue fin-ed" : "vue" }, ...enfants));

function ecranOuverture(epoques) {
  const p1 = "De 2006 à 2026, l'Humanité a prouvé de quoi elle était capable.";
  const p2 = "De 2027 à 2046, voici comment elle a tenu bon.";
  return ecran({ class: "ecran--ouverture", "aria-label": "Prologue" },
    scenePixel(
      ...epoques.slice(0, 2).map((_, k) => spriteCrise(k, { taille: 3, classe: "pixel--crise" })),
      sprite("robot", { taille: 4, etat: "repos" }),
      ...epoques.slice(2, 4).map((_, k) => spriteCrise(k + 2, { taille: 3, classe: "pixel--crise" })),
    ),
    el("h2", { class: "ouverture__recit" }, ...motsAnimes(p1), " ", ...motsAnimes(p2, p1.split(" ").length + 1, true)),
    el("p", { class: "ouverture__contexte" },
      "Quatre crises ont failli briser le monde entre 2029 et 2043. Voici, sans jeu ni chronomètre, la véritable histoire et les inventions qui ont sauvé l'Humanité.",
    ),
    el("div", { class: "ouverture__actions fin__actions" },
      el("a", { class: "bouton-pari", href: `#an-${epoques[0]?.crise.annee ?? 2029}` }, "Lire le récit ↓"),
      el("a", { class: "fin__lien-salles", href: "/futur.html" }, "Jouer au Pari 2046 →"),
    ),
  );
}

function ecransCrise(ep, i, epoques, tronc) {
  const canon = vraieCarte(ep);
  const derniere = i === epoques.length - 1;
  // 1. Écran crise : comme le récit du jeu, pont de l'époque précédente + texte de la crise
  const pont = i > 0 ? CANON[epoques[i - 1].id]?.pontSuivant : "";
  const texte = pont ? `${pont} ${ep.crise.texte}` : ep.crise.texte;
  const mots = texte.split(" ");
  const crise = ecran({ class: "ecran--crise", id: `an-${ep.crise.annee}`, "data-annee": String(ep.crise.annee), "data-etape": `${ep.crise.annee} · ${i + 1} / ${epoques.length}`, "aria-labelledby": `repere-${ep.id}` },
    el("div", { class: "crise-recit__haut" },
      scenePixel(spriteCrise(i, { taille: 4 })),
      el("h2", { class: "crise-recit__repere", id: `repere-${ep.id}` },
        el("span", { class: "crise-recit__annee" }, String(ep.crise.annee)),
        el("span", { class: "visuellement-cache" }, " · "),
        el("span", { class: "crise-recit__nom" }, ep.crise.titre)),
    ),
    el("p", { class: "crise-recit__texte" },
      el("span", { class: "visuellement-cache" }, texte),
      el("span", { "aria-hidden": "true" },
        mots.flatMap((m, idx) => [el("span", { class: "crise-recit__mot", style: `--i: ${idx}` }, m), idx < mots.length - 1 ? " " : null]),
      ),
    ),
  );

  // 2. Écran suite : l'invention qui a sauvé l'Humanité, et ce qui a suivi (comme l'écran « suite » du jeu)
  const debut = ep.crise.annee + 1, fin = finPeriode(ep);
  const suites = tronc.filter((inv) => inv.annee >= debut && inv.annee <= fin && inv.annee < 2046).slice(0, 2);
  const suite = ecran({ class: "ecran--suite", "data-annee": String(ep.crise.annee), "data-etape": `${ep.crise.annee} · ${i + 1} / ${epoques.length}`, "aria-labelledby": `sauve-${ep.id}` },
    scenePixel(sprite("robot", { taille: 3, etat: "joie" }), spriteCrise(i, { taille: 3 })),
    el("p", { class: "verdict est-juste" },
      el("span", { class: "verdict__point", "aria-hidden": "true" }),
      el("span", {}, `Ce qui a sauvé l'Humanité en ${ep.crise.annee}`),
    ),
    el("h3", { class: "conseq__titre", id: `sauve-${ep.id}` }, `${canon.titre} a répondu ${aLaCrise(ep.crise.titre)}.`),
    el("p", { class: "conseq__desc" }, `${canon.resume} ${canon.description}`),
    suites.length ? el("ol", { class: "conseq__suites", "aria-label": `Inventions de ${debut} à ${fin}` },
      suites.map((inv) => el("li", {},
        el("span", { class: "conseq__an" }, String(inv.annee)),
        el("a", { class: "conseq__lien", href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre),
        el("p", {}, inv.resume),
      )),
    ) : null,
    el("a", { class: "bouton-pari", href: derniere ? "#an-2046" : `#an-${epoques[i + 1].crise.annee}` },
      derniere ? "Découvrir 2046 ↓" : `Continuer l'histoire (${epoques[i + 1].crise.annee}) ↓`),
  );
  return [crise, suite];
}

function ecranFin(epoques) {
  // Même écran éditorial que la fin du jeu (fin-ed), sans score ni bouton Rejouer.
  return ecran({ class: "ecran--fin", id: "an-2046", "data-annee": "2046", "data-etape": "2046 · Fin", "aria-labelledby": "titre-2046" },
    el("div", { class: "fin-ed__texte" },
      el("p", { class: "fin-ed__surtitre" }, "Anticipation · fiction · Le musée a 40 ans"),
      el("p", { class: "fin-ed__annee", "aria-hidden": "true" }, "2046"),
      el("h2", { class: "fin-ed__titre", id: "titre-2046" }, "L'Humanité a ", el("em", {}, "tenu bon.")),
      el("p", { class: "fin-ed__phrase" },
        "Des réseaux auto-réparants de 2029 aux ateliers Lépine de 2043, en passant par les forêts-éponges et le vaccin en 48 heures, l'Humanité a traversé vingt ans de tempêtes. Les souvenirs restent intacts."),
      el("ol", { class: "frise-fin", "aria-label": "La véritable chronologie, de 2029 à 2043" },
        epoques.map((ep) => el("li", { class: "frise-fin__jalon est-trouve" },
          el("a", { class: "frise-fin__an", href: `#an-${ep.crise.annee}` }, String(ep.crise.annee)),
          el("span", { class: "frise-fin__titre" }, vraieCarte(ep).titre),
          el("span", { class: "frise-fin__etat" }, ep.crise.titre),
        ))),
      el("div", { class: "fin-ed__actions" },
        el("a", { class: "bouton-pari", href: "/futur.html" }, "Jouer au Pari 2046 →"),
        el("a", { class: "lien-texte", href: "/salles.html" }, "Explorer les salles →")),
    ),
    el("figure", { class: "fin-ed__figure" },
      el("img", {
        src: "/img/futur/alliance-humains-robots.webp",
        alt: "Dessin au crayon : une main robotique et une main humaine en manchette se serrent la main.",
        width: "1376", height: "768", decoding: "async",
      }),
      el("figcaption", {}, el("em", {}, "2046"), " · L'alliance des humains et des robots (anticipation, fiction)"),
    ),
  );
}

/* ───────────── Chaque écran tient dans la fenêtre (même principe que js/futur-ajuste.js) ───────────── */
const px = (v) => Number.parseFloat(v) || 0;
let ajustementPrevu = false;
function ajuster() {
  if (ajustementPrevu) return;
  ajustementPrevu = true;
  requestAnimationFrame(() => {
    ajustementPrevu = false;
    const bas = $("recit-bas");
    if (bas) document.body.style.setProperty("--hauteur-bas", `${Math.ceil(bas.getBoundingClientRect().height)}px`);
    for (const e of document.querySelectorAll(".ecran")) {
      const vue = e.querySelector(":scope > .vue");
      if (!vue) continue;
      const cs = getComputedStyle(e);
      const dispo = innerHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      vue.style.zoom = "";
      const naturelle = vue.getBoundingClientRect().height;
      if (naturelle > dispo && dispo > 0) {
        vue.style.zoom = String(Math.max(ZOOM_MIN, Math.floor((dispo / naturelle) * 1000) / 1000));
      }
    }
  });
}

/* ───────────── HUD du bas : chronologie et étape en cours ───────────── */
function construireHud(epoques) {
  const annees = [...epoques.map((ep) => ep.crise.annee), 2046];
  $("hud-annees").replaceChildren(...annees.map((a) =>
    el("li", {}, el("a", { class: "recit-hud__an", href: `#an-${a}`, "data-annee": String(a) }, String(a))),
  ));
}

function observer() {
  const liens = [...document.querySelectorAll(".recit-hud__an")];
  const etape = $("hud-etape");
  const marquer = (ecranCourant) => {
    const annee = ecranCourant?.dataset.annee ?? "";
    etape.textContent = ecranCourant?.dataset.etape ?? "Prologue";
    liens.forEach((a) => (a.dataset.annee === annee ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current")));
  };
  let finFetee = false;
  // L'écran qui occupe le milieu de la fenêtre est l'écran courant ; il lance ses animations.
  const obs = new IntersectionObserver((entrees) => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("est-visible");
      marquer(e.target);
      if (e.target.classList.contains("ecran--fin") && !finFetee && !immobile()) {
        finFetee = true;
        confettis({ x: innerWidth / 2, y: innerHeight * 0.3, n: 110, force: 1.35 });
      }
    }
  }, { rootMargin: "-49% 0px -49% 0px" });
  document.querySelectorAll(".ecran").forEach((n) => obs.observe(n));
  // Un écran atteint au clavier démarre aussi ses animations.
  document.addEventListener("focusin", (e) => e.target.closest?.(".ecran")?.classList.add("est-visible"));
}

async function init() {
  try {
    const [epoques, tronc] = await Promise.all([
      api("/futur/epoques"),
      api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee)),
    ]);
    $("recit").replaceChildren(
      ecranOuverture(epoques),
      ...epoques.flatMap((ep, i) => ecransCrise(ep, i, epoques, tronc)),
      ecranFin(epoques),
    );
    construireHud(epoques);
    // Une image chargée après coup (alliance 2046) change la hauteur de son écran : on réajuste.
    document.querySelectorAll(".ecran img").forEach((img) => img.complete || img.addEventListener("load", ajuster, { once: true }));
    observer();
    ajuster();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch (e) {
    $("recit").replaceChildren(el("p", { class: "message", role: "alert" }, `Impossible de charger le récit : ${e.message}`));
  }
}

addEventListener("resize", ajuster, { passive: true });
document.fonts?.ready.then(ajuster);
addEventListener("load", ajuster);
init();
