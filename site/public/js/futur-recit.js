// Le récit 2027-2046 (anticipation / fiction) : le scénario du Pari 2046 à lire sans jouer.
// Même histoire canonique que le jeu (js/futur.js) : crises et cartes de /api/futur/epoques,
// inventions du tronc commun de /api/inventions?nature=anticipation, ponts narratifs du jeu.
// Révélation au scroll : uniquement visuelle (le texte complet reste dans le DOM pour les lecteurs
// d'écran), pilotée par IntersectionObserver + requestAnimationFrame, et coupée hors écran.
// Avec prefers-reduced-motion : tout est visible tout de suite, sans animation.
// Texte des données inséré via textContent uniquement (el()).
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

const $ = (id) => document.getElementById(id);
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const bornes = (ep) => String(ep.periode).split(/[-–]/).map(Number);
const vraieCarte = (ep) => ep.cartes.find((c) => c.id === CANON[ep.id]?.id) ?? ep.cartes[0];

/** Texte révélé mot à mot : copie lisible (lecteurs d'écran) + copie animée (aria-hidden). */
function texteRevele(texte, classe) {
  const mots = texte.split(" ");
  const visuel = el("span", { class: "revele__visuel", "aria-hidden": "true" },
    mots.flatMap((m, i) => [el("span", { class: "revele__mot" }, m), i < mots.length - 1 ? " " : null]),
  );
  return el("p", { class: `revele ${classe}` }, el("span", { class: "visuellement-cache" }, texte), visuel);
}

function inventionsPeriode(tronc, debut, fin) {
  return tronc.filter((inv) => inv.annee >= debut && inv.annee <= fin);
}

function listeInventions(invs, libelle) {
  if (!invs.length) return null;
  return el("div", { class: "pendant apparait" },
    el("h3", { class: "pendant__titre" }, libelle),
    el("ol", { class: "pendant__liste" },
      invs.map((inv) => el("li", { class: "pendant__item" },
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
  const autres = inventionsPeriode(tronc, debut, derniere ? fin - 1 : fin);
  const pont = CANON[ep.id]?.pontSuivant;

  return el("section", { class: "scene", id: `an-${ep.crise.annee}`, "data-annee": String(ep.crise.annee), "aria-labelledby": `titre-${ep.id}` },
    // 1. Grande année
    el("header", { class: "scene__ouverture" },
      el("p", { class: "scene__chapitre apparait" }, `Chapitre ${ROMAINS[i] ?? i + 1} · ${ep.periode}`),
      el("p", { class: "scene__annee", "aria-hidden": "true" }, String(ep.crise.annee)),
      el("h2", { class: "scene__titre apparait", id: `titre-${ep.id}` },
        el("span", { class: "visuellement-cache" }, `${ep.crise.annee} : `), ep.crise.titre),
    ),
    // 2. La crise, mot à mot au scroll (bloc haut + contenu collant)
    el("div", { class: "scene__crise", "data-revele": "" },
      el("div", { class: "scene__crise-collant" },
        el("p", { class: "scene__etiquette" }, "La crise"),
        texteRevele(ep.crise.texte, "scene__crise-texte"),
        el("p", { class: "scene__question" }, ep.question),
      ),
    ),
    // 3. L'invention qui a sauvé l'Humanité
    el("article", { class: "sauvetage apparait", "aria-labelledby": `sauve-${ep.id}` },
      el("div", { class: "sauvetage__visuel", "aria-hidden": "true" },
        el("span", { class: "sauvetage__axe" }, AXES[carte.axe] ?? carte.axe),
        el("span", { class: "sauvetage__annee" }, String(ep.crise.annee)),
        el("span", { class: "sauvetage__numero" }, ROMAINS[i] ?? String(i + 1)),
      ),
      el("div", { class: "sauvetage__texte" },
        el("p", { class: "scene__etiquette" }, "Ce qui a sauvé l'Humanité"),
        el("h3", { class: "sauvetage__titre", id: `sauve-${ep.id}` }, carte.titre),
        el("p", { class: "sauvetage__resume" }, carte.resume),
        el("p", { class: "sauvetage__desc" }, carte.description),
        el("p", { class: "sauvetage__nature" }, "Anticipation (fiction)"),
      ),
    ),
    // 4. Ce que l'époque a aussi inventé (API, tronc commun)
    listeInventions(autres, `Pendant ce temps, de ${debut} à ${derniere ? fin - 1 : fin}`),
    // 5. Le pont vers la suite
    pont ? el("div", { class: "pont", "data-revele": "" },
      el("div", { class: "pont__collant" },
        texteRevele(pont, "pont__texte"),
      ),
    ) : null,
  );
}

function finale(epoques, tronc) {
  const musee = tronc.find((inv) => inv.annee === 2046);
  return el("section", { class: "finale", id: "an-2046", "data-annee": "2046", "aria-labelledby": "titre-2046" },
    el("p", { class: "scene__chapitre apparait" }, "Épilogue · 2046"),
    el("p", { class: "scene__annee", "aria-hidden": "true" }, "2046"),
    el("h2", { class: "finale__titre apparait", id: "titre-2046" }, el("em", {}, "2046"), " — L'Humanité a tenu bon."),
    el("div", { class: "scene__crise", "data-revele": "" },
      el("div", { class: "scene__crise-collant" },
        texteRevele("Des réseaux auto-réparants de 2029 aux ateliers Lépine de 2043, en passant par les forêts-éponges et le vaccin en 48 heures : l'Humanité a traversé vingt ans de tempêtes. En 2046, les souvenirs restent intacts.", "scene__crise-texte"),
      ),
    ),
    el("figure", { class: "finale__alliance apparait" },
      el("img", {
        src: "/img/futur/alliance-humains-robots.webp",
        alt: "Dessin au crayon : une main robotique et une main humaine en manchette se serrent la main.",
        width: "1376", height: "768", loading: "lazy", decoding: "async",
      }),
      el("figcaption", {}, el("em", {}, "2046"), " · L'alliance des humains et des robots (anticipation, fiction)"),
    ),
    musee ? el("p", { class: "finale__musee apparait" },
      el("span", { class: "pendant__an" }, "2046"),
      el("a", { class: "pendant__lien", href: `/invention.html?id=${encodeURIComponent(musee.id)}` }, musee.titre),
      el("span", { class: "pendant__resume" }, musee.resume),
    ) : null,
    el("ol", { class: "chrono apparait", "aria-label": "La véritable chronologie de 2029 à 2043" },
      epoques.map((ep) => el("li", {},
        el("a", { class: "chrono__an", href: `#an-${ep.crise.annee}` }, String(ep.crise.annee)),
        el("span", { class: "chrono__crise" }, ep.crise.titre),
        el("span", { class: "chrono__fleche", "aria-hidden": "true" }, "→"),
        el("span", { class: "chrono__sauve" }, vraieCarte(ep).titre),
      )),
    ),
    el("div", { class: "finale__actions apparait" },
      el("a", { class: "bouton-recit", href: "/futur.html" }, "Jouer au Pari 2046 →"),
      el("a", { class: "lien-jeu", href: "/salles.html" }, "Explorer les salles →"),
    ),
  );
}

/* ───────────── Frise collante ───────────── */
function construireFrise(annees) {
  $("frise-annees").replaceChildren(...annees.map((a) =>
    el("li", {}, el("a", { class: "frise-recit__an", href: `#an-${a}`, "data-annee": String(a) }, String(a))),
  ));
}

/* ───────────── Animations au scroll ───────────── */
function animer() {
  const racine = document.documentElement;
  const blocs = [...document.querySelectorAll("[data-revele]")];
  const sections = [...document.querySelectorAll("[data-annee]")].filter((n) => n.tagName === "SECTION");
  const liens = [...document.querySelectorAll(".frise-recit__an")];
  const barre = $("frise-barre");

  // Année active dans la frise (fonctionne aussi en mouvement réduit)
  const marquer = (annee) => liens.forEach((a) => {
    if (a.dataset.annee === annee) a.setAttribute("aria-current", "step");
    else a.removeAttribute("aria-current");
  });
  if ("IntersectionObserver" in window) {
    const obsSection = new IntersectionObserver((entrees) => {
      const visible = entrees.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) marquer(visible.target.dataset.annee);
    }, { rootMargin: "-45% 0px -45% 0px" });
    sections.forEach((s) => obsSection.observe(s));
  }

  // Barre de progression du récit (rAF, seulement quand on scrolle)
  let raf = 0;
  const actifs = new Set();
  const maj = () => {
    raf = 0;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    barre.style.transform = `scaleX(${Math.min(1, scrollY / max).toFixed(4)})`;
    if (mouvementReduit.matches) return;
    for (const bloc of actifs) majBloc(bloc);
  };
  const demander = () => { if (!raf) raf = requestAnimationFrame(maj); };
  addEventListener("scroll", demander, { passive: true });
  addEventListener("resize", demander);

  if (mouvementReduit.matches || !("IntersectionObserver" in window)) {
    racine.classList.remove("recit-anime");
    maj();
    return;
  }
  racine.classList.add("recit-anime");

  // Mots révélés selon la progression du bloc haut (seulement les blocs à l'écran)
  const motsDe = new Map(blocs.map((b) => [b, [...b.querySelectorAll(".revele__mot")]]));
  function majBloc(bloc) {
    const rect = bloc.getBoundingClientRect();
    const plage = Math.max(1, bloc.offsetHeight - innerHeight * 0.6);
    const p = Math.min(1, Math.max(0, (innerHeight * 0.55 - rect.top) / plage));
    const mots = motsDe.get(bloc);
    const n = mots.length;
    mots.forEach((m, idx) => {
      const debut = (idx / n) * 0.8;
      const v = Math.min(1, Math.max(0, (p - debut) / 0.2));
      m.style.setProperty("--p", (0.12 + v * 0.88).toFixed(3));
    });
  }
  const obsBlocs = new IntersectionObserver((entrees) => {
    for (const e of entrees) {
      if (e.isIntersecting) { actifs.add(e.target); majBloc(e.target); } else actifs.delete(e.target);
    }
  });
  blocs.forEach((b) => obsBlocs.observe(b));

  // Apparitions douces une seule fois (puis plus rien ne tourne)
  const obsApparait = new IntersectionObserver((entrees) => {
    for (const e of entrees) if (e.isIntersecting) { e.target.classList.add("est-visible"); obsApparait.unobserve(e.target); }
  }, { rootMargin: "100000px 0px -12% 0px" }); // marge haute : ce qu'on a dépassé d'un saut (frise) est révélé aussi
  document.querySelectorAll(".apparait").forEach((n) => obsApparait.observe(n));

  // Un lecteur qui arrive au clavier sur un lien caché le fait apparaître
  document.addEventListener("focusin", (e) => e.target.closest?.(".apparait")?.classList.add("est-visible"));
  mouvementReduit.addEventListener?.("change", () => location.reload());
  maj();
}

async function init() {
  try {
    const [epoques, tronc] = await Promise.all([
      api("/futur/epoques"),
      api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee)),
    ]);
    const conteneur = $("recit");
    conteneur.replaceChildren(
      ...epoques.map((ep, i) => scene(ep, i, tronc, epoques.length)),
      finale(epoques, tronc),
    );
    construireFrise([...epoques.map((ep) => ep.crise.annee), 2046]);
    animer();
    // Lien direct vers une année (#an-2038) : aller à la bonne scène une fois le récit construit
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch (e) {
    $("recit").replaceChildren(el("p", { class: "message", role: "alert" }, `Impossible de charger le récit : ${e.message}`));
  }
}

init();
