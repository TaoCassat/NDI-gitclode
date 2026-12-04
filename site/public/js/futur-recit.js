// Le récit 2027-2046 (anticipation / fiction) : le scénario du Pari 2046 à lire sans jouer.
// Même histoire canonique que le jeu (js/futur.js) : crises et cartes de /api/futur/epoques,
// inventions du tronc commun de /api/inventions?nature=anticipation, ponts narratifs du jeu.
// Même système que la page futur : chaque écran (.ecran) tient dans 100 % de la fenêtre,
// sous l'en-tête et au-dessus de la frise ; un écran trop haut est réduit avec `zoom` (60 % min.).
// Le scroll passe d'un écran au suivant (scroll-snap). Révélation à l'entrée de chaque écran
// (IntersectionObserver), purement visuelle : le texte complet reste lu par les lecteurs d'écran.
// Avec prefers-reduced-motion : tout est visible tout de suite. Texte inséré via textContent (el()).
import { api, el } from "./musee.js";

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
const AXES = { tech: "Technologie", planete: "Planète", humain: "Humain" };
const ROMAINS = ["I", "II", "III", "IV"];
const ZOOM_MIN = 0.6;

const $ = (id) => document.getElementById(id);
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const bornes = (ep) => String(ep.periode).split(/[-–]/).map(Number);
const vraieCarte = (ep) => ep.cartes.find((c) => c.id === CANON[ep.id]?.id) ?? ep.cartes[0];

/** Un écran plein : 100svh, contenu centré entre l'en-tête et la frise. */
const ecran = (classe, ...enfants) => el("div", { class: `ecran ${classe}` }, el("div", { class: "ecran__contenu" }, ...enfants));

/** Texte révélé mot à mot : copie lisible (lecteurs d'écran) + copie animée (aria-hidden). */
function texteRevele(texte, classe) {
  const mots = texte.split(" ");
  const visuel = el("span", { class: "revele__visuel", "aria-hidden": "true" },
    mots.flatMap((m, i) => [el("span", { class: "revele__mot", style: `--i: ${i}` }, m), i < mots.length - 1 ? " " : null]),
  );
  return el("p", { class: `revele ${classe}` }, el("span", { class: "visuellement-cache" }, texte), visuel);
}

function listeInventions(invs, libelle) {
  return ecran("ecran--pendant",
    el("h3", { class: "pendant__titre apparait" }, libelle),
    el("ol", { class: "pendant__liste" },
      invs.map((inv, k) => el("li", { class: "pendant__item apparait", style: `--k: ${k + 1}` },
        el("span", { class: "pendant__an" }, String(inv.annee)),
        el("span", { class: "pendant__corps" },
          el("a", { class: "pendant__lien", href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre),
          el("span", { class: "pendant__resume" }, inv.resume),
          el("span", { class: "pendant__nature" }, "Anticipation (fiction)"),
        ),
      )),
    ),
  );
}

function scene(ep, i, tronc, total) {
  const carte = vraieCarte(ep);
  const [debut, fin] = bornes(ep);
  const derniere = i === total - 1;
  const finListe = derniere ? fin - 1 : fin; // 2046 est réservé à l'épilogue
  const autres = tronc.filter((inv) => inv.annee >= debut && inv.annee <= finListe);
  const pont = CANON[ep.id]?.pontSuivant;

  return el("section", { class: "scene", id: `an-${ep.crise.annee}`, "data-annee": String(ep.crise.annee), "aria-labelledby": `titre-${ep.id}` },
    // 1. Grande année
    ecran("ecran--annee",
      el("p", { class: "scene__chapitre apparait" }, `Chapitre ${ROMAINS[i] ?? i + 1} · ${ep.periode}`),
      el("p", { class: "scene__annee apparait", "aria-hidden": "true", style: "--k: 1" }, String(ep.crise.annee)),
      el("h2", { class: "scene__titre apparait", id: `titre-${ep.id}`, style: "--k: 2" },
        el("span", { class: "visuellement-cache" }, `${ep.crise.annee} : `), ep.crise.titre),
    ),
    // 2. La crise, mot à mot
    ecran("ecran--crise",
      el("p", { class: "scene__etiquette" }, `La crise · ${ep.crise.annee}`),
      texteRevele(ep.crise.texte, "scene__crise-texte"),
      el("p", { class: "scene__question apparait", style: "--k: 6" }, ep.question),
    ),
    // 3. L'invention qui a sauvé l'Humanité
    ecran("ecran--sauvetage",
      el("article", { class: "sauvetage", "aria-labelledby": `sauve-${ep.id}` },
        el("div", { class: "sauvetage__visuel apparait", "aria-hidden": "true" },
          el("span", { class: "sauvetage__axe" }, AXES[carte.axe] ?? carte.axe),
          el("span", { class: "sauvetage__annee" }, String(ep.crise.annee)),
          el("span", { class: "sauvetage__numero" }, ROMAINS[i] ?? String(i + 1)),
        ),
        el("div", { class: "sauvetage__texte" },
          el("p", { class: "scene__etiquette apparait", style: "--k: 1" }, "Ce qui a sauvé l'Humanité"),
          el("h3", { class: "sauvetage__titre apparait", id: `sauve-${ep.id}`, style: "--k: 2" }, carte.titre),
          el("p", { class: "sauvetage__resume apparait", style: "--k: 3" }, carte.resume),
          el("p", { class: "sauvetage__desc apparait", style: "--k: 4" }, carte.description),
          el("p", { class: "sauvetage__nature apparait", style: "--k: 5" }, "Anticipation (fiction)"),
        ),
      ),
    ),
    // 4. Ce que l'époque a aussi inventé (API, tronc commun)
    autres.length ? listeInventions(autres, `Pendant ce temps, de ${debut} à ${finListe}`) : null,
    // 5. Le pont vers la suite
    pont ? ecran("ecran--pont", texteRevele(pont, "pont__texte")) : null,
  );
}

function finale(epoques, tronc) {
  const musee = tronc.find((inv) => inv.annee === 2046);
  return el("section", { class: "scene finale", id: "an-2046", "data-annee": "2046", "aria-labelledby": "titre-2046" },
    ecran("ecran--annee",
      el("p", { class: "scene__chapitre apparait" }, "Épilogue · 2046"),
      el("p", { class: "scene__annee apparait", "aria-hidden": "true", style: "--k: 1" }, "2046"),
      el("h2", { class: "scene__titre apparait", id: "titre-2046", style: "--k: 2" }, "L'Humanité a tenu bon."),
    ),
    ecran("ecran--crise",
      texteRevele("Des réseaux auto-réparants de 2029 aux ateliers Lépine de 2043, en passant par les forêts-éponges et le vaccin en 48 heures : l'Humanité a traversé vingt ans de tempêtes. En 2046, les souvenirs restent intacts.", "scene__crise-texte"),
    ),
    ecran("ecran--alliance",
      el("figure", { class: "finale__alliance apparait" },
        el("img", {
          src: "/img/futur/alliance-humains-robots.webp",
          alt: "Dessin au crayon : une main robotique et une main humaine en manchette se serrent la main.",
          width: "1376", height: "768", decoding: "async",
        }),
        el("figcaption", {}, el("em", {}, "2046"), " · L'alliance des humains et des robots (anticipation, fiction)"),
      ),
      musee ? el("p", { class: "finale__musee apparait", style: "--k: 2" },
        el("span", { class: "pendant__an" }, "2046"),
        el("a", { class: "pendant__lien", href: `/invention.html?id=${encodeURIComponent(musee.id)}` }, musee.titre),
        el("span", { class: "pendant__resume" }, musee.resume),
      ) : null,
    ),
    ecran("ecran--chrono",
      el("h3", { class: "pendant__titre apparait" }, "La véritable chronologie"),
      el("ol", { class: "chrono", "aria-label": "La véritable chronologie de 2029 à 2043" },
        epoques.map((ep, k) => el("li", { class: "apparait", style: `--k: ${k + 1}` },
          el("a", { class: "chrono__an", href: `#an-${ep.crise.annee}` }, String(ep.crise.annee)),
          el("span", { class: "chrono__crise" }, ep.crise.titre),
          el("span", { class: "chrono__fleche", "aria-hidden": "true" }, "→"),
          el("span", { class: "chrono__sauve" }, vraieCarte(ep).titre),
        )),
      ),
      el("div", { class: "finale__actions apparait", style: "--k: 6" },
        el("a", { class: "bouton-recit", href: "/futur.html" }, "Jouer au Pari 2046 →"),
        el("a", { class: "lien-jeu", href: "/salles.html" }, "Explorer les salles →"),
      ),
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
    for (const e of document.querySelectorAll(".ecran")) {
      const contenu = e.querySelector(":scope > .ecran__contenu");
      if (!contenu) continue;
      const cs = getComputedStyle(e);
      const dispo = innerHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      contenu.style.zoom = "";
      const naturelle = contenu.getBoundingClientRect().height;
      if (naturelle > dispo && dispo > 0) {
        contenu.style.zoom = String(Math.max(ZOOM_MIN, Math.floor((dispo / naturelle) * 1000) / 1000));
      }
    }
  });
}

/* ───────────── Frise collante ───────────── */
function construireFrise(annees) {
  $("frise-annees").replaceChildren(...annees.map((a) =>
    el("li", {}, el("a", { class: "frise-recit__an", href: `#an-${a}`, "data-annee": String(a) }, String(a))),
  ));
}

function animer() {
  const racine = document.documentElement;
  const liens = [...document.querySelectorAll(".frise-recit__an")];
  const barre = $("frise-barre");
  const anime = !mouvementReduit.matches && "IntersectionObserver" in window;
  racine.classList.toggle("recit-anime", anime);

  // Année active dans la frise
  const marquer = (annee) => liens.forEach((a) => {
    if (a.dataset.annee === annee) a.setAttribute("aria-current", "step");
    else a.removeAttribute("aria-current");
  });
  if ("IntersectionObserver" in window) {
    const obsScene = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (e.isIntersecting) marquer(e.target.dataset.annee);
        else if (liens.some((a) => a.dataset.annee === e.target.dataset.annee && a.hasAttribute("aria-current"))) marquer(null);
      }
    }, { rootMargin: "-50% 0px -50% 0px" });
    document.querySelectorAll(".scene[data-annee]").forEach((s) => obsScene.observe(s));
  }

  // Barre de progression (rAF, seulement quand on scrolle)
  let raf = 0;
  const maj = () => {
    raf = 0;
    const max = Math.max(1, racine.scrollHeight - innerHeight);
    barre.style.transform = `scaleX(${Math.min(1, scrollY / max).toFixed(4)})`;
  };
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(maj); }, { passive: true });
  maj();

  if (!anime) return;
  // Révélation à l'entrée de chaque écran, une seule fois (puis plus rien ne tourne).
  // Marge haute immense : un écran dépassé d'un saut (frise, ancre) est révélé lui aussi.
  const obsEcran = new IntersectionObserver((entrees) => {
    for (const e of entrees) if (e.isIntersecting) { e.target.classList.add("est-visible"); obsEcran.unobserve(e.target); }
  }, { rootMargin: "100000px 0px -35% 0px" });
  document.querySelectorAll(".ecran").forEach((n) => obsEcran.observe(n));
  document.addEventListener("focusin", (e) => e.target.closest?.(".ecran")?.classList.add("est-visible"));
  mouvementReduit.addEventListener?.("change", () => location.reload());
}

async function init() {
  try {
    const [epoques, tronc] = await Promise.all([
      api("/futur/epoques"),
      api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee)),
    ]);
    $("recit").replaceChildren(
      ...epoques.map((ep, i) => scene(ep, i, tronc, epoques.length)),
      finale(epoques, tronc),
    );
    construireFrise([...epoques.map((ep) => ep.crise.annee), 2046]);
    animer();
    ajuster();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch (e) {
    $("recit").replaceChildren(el("p", { class: "message", role: "alert" }, `Impossible de charger le récit : ${e.message}`));
  }
}

addEventListener("resize", ajuster, { passive: true });
document.fonts?.ready.then(ajuster);
addEventListener("load", ajuster);
ajuster();
init();
