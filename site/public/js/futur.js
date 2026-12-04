// Le futur, 2027-2046 (anticipation). Même direction artistique que l'accueil :
//  - seuil : le « 2026 » roule en « 2027 » (case masquée comme la grande année de la frise) ;
//  - frise du tronc commun : même frise que l'accueil (règle graduée en arc, grande année qui roule,
//    défilement piloté par le scroll [AMP]/[KAT]), reprise de accueil.js ; pas d'image dans le futur : aplats ;
//  - « La Table des futurs » (défi CGI, sans argent ni jetons) : 4 crises, 3 cartes, fin calculée par l'API.
// Données : /api/salles, /api/inventions?nature=anticipation, /api/futur/epoques, POST /api/futur/fin.
// Texte des données inséré via textContent uniquement (el()).
import { api, el } from "./musee.js";

const THEMES = ["violet", "noir", "beige", "vert", "violet", "jaune"];
const AXES = {
  tech: { libelle: "Technologie", theme: "violet" },
  planete: { libelle: "Planète", theme: "vert" },
  humain: { libelle: "Humain", theme: "jaune" },
};
const LETTRES = ["A", "B", "C"];
const racine = document.documentElement;
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const borne = (min, max, v) => Math.min(max, Math.max(min, v));
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));
const EASE_OUT_EXPO = (() => {
  const v = `linear(${Array.from({ length: 21 }, (_, i) => easeOutExpo(i / 20).toFixed(4)).join(", ")})`;
  return CSS.supports("transition-timing-function", v) ? v : "cubic-bezier(.16,1,.3,1)";
})();
const anime = (cible, images, options) => (cible?.animate ? cible.animate(images, { fill: "forwards", ...options }) : null);
const $ = (id) => document.getElementById(id);

/* ───────────── 1. Seuil : 2026 → 2027 ───────────── */

/* ───────────── Grande année qui roule (reprise de accueil.js, [KAT] CurrentYear) ───────────── */
function creerGrandeAnnee(classe = "frise__grande-annee") {
  const noeud = el("p", { class: classe, "aria-hidden": "true" });
  let valeur = "", minuterie = 0;
  const poser = (texte) => {
    clearTimeout(minuterie);
    noeud.replaceChildren(...[...texte].map((c) => el("span", { class: "chiffre" }, el("span", { class: "glyphe" }, c))));
    valeur = texte;
  };
  const changer = (texte) => {
    if (texte === valeur) return;
    if (!valeur || mouvementReduit.matches || texte.length !== valeur.length) return poser(texte);
    const sens = Number(texte) < Number(valeur) ? -1 : 1;
    poser(valeur);
    [...noeud.children].forEach((chiffre, i) => {
      if (texte[i] === valeur[i]) return;
      const ancienne = chiffre.firstChild;
      const nouvelle = el("span", { class: "glyphe" }, texte[i]);
      chiffre.append(nouvelle);
      const options = { duration: 1000, easing: EASE_OUT_EXPO, delay: 50 + i * 60 };
      anime(ancienne, [{ transform: "translateY(0)" }, { transform: `translateY(${-120 * sens}%)` }], options);
      anime(nouvelle, [{ transform: `translateY(${120 * sens}%)` }, { transform: "translateY(0)" }], { ...options, delay: i * 60, fill: "both" });
    });
    const cible = texte;
    valeur = texte;
    minuterie = setTimeout(() => valeur === cible && poser(cible), 1300);
  };
  return { noeud, changer, poser, valeur: () => valeur };
}

{
  const seuil = creerGrandeAnnee("seuil__annee");
  document.getElementById("seuil-annee").replaceWith(seuil.noeud);
  if (racine.classList.contains("bascule-attente")) {
    seuil.changer("2026");
    setTimeout(() => {
      seuil.changer("2027");
      racine.classList.remove("bascule-attente");
    }, 900);
  } else seuil.changer("2027");
}

/* ───────────── 2. Frise du tronc commun (même frise que l'accueil) ───────────── */
// Les 20 inventions du tronc commun servent à la frise et aux conséquences du jeu.
const troncCommun = api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee));
function carteInvention(inv, k, salle) {
  const lien = `/invention.html?id=${encodeURIComponent(inv.id)}`;
  const variante = [["invention--haut-1"], ["invention--haut-2", "invention--h4"], ["invention--haut-1", "invention--h4"]][k % 3];
  return el("li", { class: ["invention", ...variante].join(" "), "data-couleur": THEMES[k % THEMES.length], "data-id": inv.id },
    // Pas d'image dans le futur : l'aplat de l'accueil (année + titre) tient lieu de visuel.
    el("figure", { class: "invention__galerie" },
      el("div", { class: "invention__cadre" },
        el("div", { class: "invention__sans-image", "aria-hidden": "true" },
          el("span", { class: "annee-aplat" }, String(inv.annee)),
          el("span", { class: "titre-aplat" }, inv.titre),
        ),
      ),
    ),
    el("div", { class: "invention__corps" },
      el("p", { class: "invention__nature petites-capitales" }, `Anticipation (fiction)${salle ? ` · ${salle.nom}` : ""}`),
      el("h4", { class: "invention__titre" }, el("a", { href: lien }, inv.titre),
        el("span", { class: "visuellement-cache" }, ` (${inv.annee}, anticipation, fiction)`)),
      el("p", { class: "invention__resume" }, inv.resume),
      el("a", { class: "invention__lien", href: lien, "aria-label": `Voir la fiche : ${inv.titre}` }, "Voir la fiche"),
    ),
  );
}

async function construireFrise() {
  const conteneur = $("frise-futur");
  const statut = el("p", { class: "message", role: "status" }, "Chargement de la frise…");
  conteneur.replaceChildren(statut);
  let inventions, salles;
  try {
    [inventions, salles] = await Promise.all([troncCommun, api("/salles").catch(() => [])]);
    inventions = [...inventions];
  } catch (e) {
    statut.textContent = `Impossible de charger la frise (${e.message}).`;
    return null;
  }
  const sallesParId = new Map(salles.map((s) => [s.id, s]));
  const parAnnee = Map.groupBy(inventions.sort((a, b) => a.annee - b.annee || a.id.localeCompare(b.id)), (i) => i.annee);
  const annees = [...parAnnee.keys()];
  const grande = creerGrandeAnnee();
  const SOUS_TRAITS = 5, DEBORD = 7;
  const index = el("nav", { class: "frise__index", "aria-label": "Aller à une année", style: `--n: ${annees.length}` },
    el("div", { class: "frise__graduations", "aria-hidden": "true" },
      Array.from({ length: (annees.length - 1 + 2 * DEBORD) * SOUS_TRAITS + 1 }, (_, j) => j - DEBORD * SOUS_TRAITS)
        .filter((j) => j % SOUS_TRAITS || j < 0 || j > (annees.length - 1) * SOUS_TRAITS)
        .map((j) => el("span", { class: j % SOUS_TRAITS ? "" : "majeur", style: `--i: ${j / SOUS_TRAITS}` })),
    ),
    el("ol", {}, annees.map((a, i) => el("li", { "data-annee": a, style: `--i: ${i}` },
      el("a", { href: `#annee-${a}` }, el("span", { class: "frise__trait", "aria-hidden": "true" }), el("span", { class: "frise__libelle" }, String(a)))))),
  );
  // Une seule piste horizontale pour les vingt années (une invention par an) : la grande année et la règle
  // suivent la carte au centre de l'écran, comme les trois inventions d'une année sur l'accueil.
  const cartes = inventions.map((inv, k) => {
    const li = carteInvention(inv, k, sallesParId.get(inv.salle_id));
    li.id = `annee-${inv.annee}`;
    li.dataset.annee = inv.annee;
    return li;
  });
  const sections = [
    el("section", { class: "annee", id: "tronc", "aria-labelledby": "titre-tronc-annees" },
      el("div", { class: "annee__scene" },
        el("h3", { class: "annee__titre", id: "titre-tronc-annees", tabindex: "-1" }, `${annees[0]}–${annees.at(-1)}`),
        el("div", { class: "annee__fenetre" }, el("ol", { class: "annee__piste" }, cartes)),
      ),
    ),
  ];
  conteneur.replaceChildren(
    el("div", { class: "frise__calque" }, el("div", { class: "frise__collant" }, index, grande.noeud)),
    el("div", { class: "frise__annees" }, sections),
  );
  return { conteneur, sections, index, grande };
}

// Défilement : vertical entre années, horizontal dans l'année [AMP] (repris de accueil.js).
function animerFrise({ conteneur, sections, index, grande }) {
  const horizontal = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
  const liensIndex = new Map([...index.querySelectorAll("li")].map((li) => [li.dataset.annee, li]));
  let mesures = [];
  let anneeCourante = null, themeCourant = null, themeVise = null, minuterieTheme = 0, enCours = false;
  const viserTheme = (theme) => {
    themeVise = theme;
    clearTimeout(minuterieTheme);
    minuterieTheme = setTimeout(() => {
      if (themeVise && themeVise !== themeCourant) {
        conteneur.dataset.theme = themeVise;
        themeCourant = themeVise;
      }
    }, 350);
  };
  const mesurer = () => {
    const vh = innerHeight;
    mesures = sections.map((s) => {
      const piste = s.querySelector(".annee__piste");
      const fenetre = s.querySelector(".annee__fenetre");
      const cartes = [...piste.children];
      piste.style.transform = "";
      if (horizontal.matches) {
        const largeur = fenetre.clientWidth;
        const distance = Math.max(0, piste.scrollWidth - largeur);
        s.style.height = `${vh + distance}px`;
        return { s, piste, fenetre, cartes, distance, largeur, x: 0, cible: 0, centres: cartes.map((c) => c.offsetLeft + c.offsetWidth / 2) };
      }
      s.style.height = "";
      return { s, piste, fenetre, cartes, distance: 0, largeur: 0, x: 0, cible: 0, centres: [] };
    });
    mesures.forEach((m) => (m.haut = m.s.getBoundingClientRect().top + scrollY));
    calculer(true);
  };
  const calculer = (immediat = false) => {
    const milieu = scrollY + innerHeight / 2;
    let active = mesures[0], grandSaut = false;
    for (const m of mesures) {
      const p = m.distance ? borne(0, 1, (scrollY - m.haut) / m.distance) : 0;
      m.cible = -p * m.distance;
      if (!immediat && horizontal.matches && Math.abs(m.cible - m.x) > Math.max(m.largeur * 1.5, innerWidth)) grandSaut = true;
      if (m.haut <= milieu) active = m;
    }
    const caler = immediat || grandSaut;
    if (caler) {
      for (const m of mesures) {
        m.x = m.cible;
        if (horizontal.matches) m.piste.style.transform = `translate3d(${m.x.toFixed(2)}px, 0, 0)`;
      }
    }
    if (!active) return;
    const enTransition = mesures.some((m) => {
      const haut = m.haut - scrollY;
      return haut > 1 && haut < innerHeight - 1;
    });
    grande.noeud.classList.toggle("est-masquee", enTransition);
    // Année = carte la plus proche du milieu de l'écran (en mode simple : dernière carte passée au milieu).
    let meilleure = 0, ecart = Infinity;
    if (horizontal.matches) {
      active.centres.forEach((c, i) => {
        const d = Math.abs(c + active.cible - active.largeur / 2);
        if (d < ecart) [ecart, meilleure] = [d, i];
      });
    } else {
      active.cartes.forEach((c, i) => { if (c.getBoundingClientRect().top < innerHeight / 2) meilleure = i; });
    }
    const annee = active.cartes[meilleure]?.dataset.annee;
    if (annee && annee !== anneeCourante) {
      liensIndex.get(anneeCourante)?.classList.remove("est-courante");
      liensIndex.get(anneeCourante)?.querySelector("a").removeAttribute("aria-current");
      liensIndex.get(annee)?.classList.add("est-courante");
      liensIndex.get(annee)?.querySelector("a").setAttribute("aria-current", "true");
      anneeCourante = annee;
    }
    // Le roulement des chiffres ne part qu'une fois l'année calée et visible (fix b7b7980) ; posé directement sur grand saut.
    if (anneeCourante && (!enTransition || !grande.valeur())) {
      if (caler) grande.poser(anneeCourante);
      else grande.changer(anneeCourante);
    }
    if (horizontal.matches) {
      const theme = active.cartes[meilleure]?.dataset.couleur;
      if (theme) viserTheme(theme);
    }
  };
  const boucle = () => {
    let bouge = false;
    for (const m of mesures) {
      const d = m.cible - m.x;
      if (Math.abs(d) > 0.5) {
        m.x += d * 0.14;
        bouge = true;
      } else m.x = m.cible;
      m.piste.style.transform = `translate3d(${m.x.toFixed(2)}px, 0, 0)`;
    }
    enCours = bouge;
    if (bouge) requestAnimationFrame(boucle);
  };
  const relancer = () => {
    calculer();
    if (!enCours) {
      enCours = true;
      requestAnimationFrame(boucle);
    }
  };
  const appliquerMode = () => {
    conteneur.classList.toggle("frise--horizontale", horizontal.matches);
    if (!horizontal.matches) delete conteneur.dataset.theme;
    clearTimeout(minuterieTheme);
    themeCourant = themeVise = null;
    mesurer();
  };
  addEventListener("scroll", () => (horizontal.matches ? relancer() : calculer()), { passive: true });
  addEventListener("resize", () => mesurer());
  horizontal.addEventListener("change", appliquerMode);
  appliquerMode();

  // Le jeu (#table) est au-dessus de la frise et change de hauteur à chaque époque : garder m.haut à jour.
  if (typeof ResizeObserver !== "undefined") {
    const tableEl = $("table");
    if (tableEl) {
      new ResizeObserver(() => {
        mesures.forEach((m) => (m.haut = m.s.getBoundingClientRect().top + scrollY));
        calculer(true);
        if (horizontal.matches) mesures.forEach((m) => (m.piste.style.transform = `translate3d(${m.x.toFixed(2)}px, 0, 0)`));
      }).observe(tableEl);
    }
  }

  // Clavier : la carte qui reçoit le focus est amenée à l'écran.
  const amenerCarte = (carte) => {
    const m = mesures.find((x) => x.cartes.includes(carte));
    if (!m) return;
    m.s.querySelector(".annee__scene").scrollLeft = 0;
    m.fenetre.scrollLeft = 0;
    const i = m.cartes.indexOf(carte);
    const cible = borne(0, m.distance, m.centres[i] - m.largeur / 2);
    scrollTo({ top: m.haut + cible, behavior: "instant" });
    calculer(true);
    m.piste.style.transform = `translate3d(${m.x}px, 0, 0)`;
  };
  conteneur.addEventListener("focusin", (e) => {
    const carte = horizontal.matches && e.target.closest(".invention");
    if (carte) setTimeout(() => amenerCarte(carte), 0);
  });
  index.addEventListener("click", (e) => {
    const lien = e.target.closest("a[href^='#annee-']");
    const carte = lien && document.getElementById(lien.hash.slice(1));
    if (!carte || !horizontal.matches) return; // mode simple : l'ancre suffit
    e.preventDefault();
    const m = mesures.find((x) => x.cartes.includes(carte));
    const i = m.cartes.indexOf(carte);
    scrollTo({ top: m.haut + borne(0, m.distance, m.centres[i] - m.largeur / 2), behavior: "smooth" });
    history.replaceState(null, "", lien.hash);
    carte.querySelector(".invention__titre a")?.focus({ preventScroll: true });
  });
  // Révélation des aplats au premier passage [AMP].
  const observateur = new IntersectionObserver(
    (entrees) => entrees.forEach((en) => en.isIntersecting && (en.target.classList.add("est-vue"), observateur.unobserve(en.target))),
    { threshold: 0, rootMargin: "0px 15% 0px 0px" },
  );
  conteneur.querySelectorAll(".invention").forEach((c) => observateur.observe(c));
}

/* ───────────── Son (coupé par défaut ; généré dans le navigateur, sans fichier) ───────────── */
const son = {
  actif: false, ctx: null, ambiance: null,
  contexte() {
    this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  bruit(duree) {
    const ctx = this.contexte();
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duree), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  },
  note(freq, debut, duree, volume, type, sortie) {
    const ctx = this.contexte();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, debut);
    g.gain.linearRampToValueAtTime(volume, debut + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    o.connect(g).connect(sortie ?? ctx.destination);
    o.start(debut);
    o.stop(debut + duree + 0.05);
  },
  carte() {
    if (!this.actif) return;
    const ctx = this.contexte();
    const s = ctx.createBufferSource();
    s.buffer = this.bruit(0.15);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 2200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14);
    s.connect(f).connect(g).connect(ctx.destination);
    s.start();
  },
  // Ambiance de la fin (champ `ambiance` des données) : néons/électronique, nature, foule.
  jouerAmbiance(axe) {
    this.arreterAmbiance();
    if (!this.actif || !axe) return;
    const ctx = this.contexte();
    const sortie = ctx.createGain();
    sortie.gain.setValueAtTime(0, ctx.currentTime);
    sortie.gain.linearRampToValueAtTime(1, ctx.currentTime + 2);
    sortie.connect(ctx.destination);
    const sources = [], minuteries = [];
    const nappe = (freq, q, volume) => {
      const s = ctx.createBufferSource();
      s.buffer = this.bruit(4);
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = volume;
      s.connect(f).connect(g).connect(sortie);
      s.start();
      sources.push(s);
    };
    if (axe === "tech") {
      const notes = [220, 277.18, 329.63, 440, 329.63, 277.18];
      const boucle = () => notes.forEach((f, i) => this.note(f, ctx.currentTime + 0.05 + i * 0.4, 0.7, 0.035, "triangle", sortie));
      boucle();
      minuteries.push(setInterval(boucle, 2400));
    } else if (axe === "planete") {
      nappe(400, 0.5, 0.06);
      const oiseau = () => {
        const t0 = ctx.currentTime + 0.05;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.setValueAtTime(2400 + Math.random() * 800, t0);
        o.frequency.exponentialRampToValueAtTime(3600, t0 + 0.12);
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.02, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
        o.connect(g).connect(sortie);
        o.start(t0);
        o.stop(t0 + 0.2);
      };
      minuteries.push(setInterval(oiseau, 1700));
    } else {
      nappe(700, 0.9, 0.06);
      nappe(1300, 1.2, 0.025);
      const accord = () => [196, 246.94, 293.66].forEach((f) => this.note(f, ctx.currentTime + 0.05, 3.6, 0.02, "sine", sortie));
      accord();
      minuteries.push(setInterval(accord, 3500));
    }
    this.ambiance = { sortie, sources, minuteries };
  },
  arreterAmbiance() {
    if (!this.ambiance) return;
    const { sortie, sources, minuteries } = this.ambiance;
    minuteries.forEach(clearInterval);
    const t = this.ctx.currentTime;
    sortie.gain.cancelScheduledValues(t);
    sortie.gain.setValueAtTime(sortie.gain.value, t);
    sortie.gain.linearRampToValueAtTime(0, t + 0.6);
    setTimeout(() => { sources.forEach((s) => { try { s.stop(); } catch {} }); sortie.disconnect(); }, 700);
    this.ambiance = null;
  },
};

/* ───────────── 3. La Table des futurs ───────────── */
// Le jeu se lit comme un récit : chaque époque jouée reste sur la page, avec ses conséquences,
// et la suivante s'ajoute dessous jusqu'à 2046.
const jeu = { epoques: [], choix: [], fin: null, tronc: [], fins: {} };
const scene = () => $("scene");
const JSON_POST = (corps) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
const finPeriode = (ep) => Number(String(ep.periode).split(/[-–]/).at(-1));
const aLaCrise = (titre) => (/^le\s/i.test(titre) ? `au ${titre.slice(3)}` : /^les\s/i.test(titre) ? `aux ${titre.slice(4)}` : `à ${titre.charAt(0).toLowerCase()}${titre.slice(1)}`);

function puceAxe(axe, texte = AXES[axe].libelle) {
  return el("span", { class: `axe axe--${axe}` }, el("span", { class: "axe__pastille", "aria-hidden": "true" }), texte ? el("span", {}, texte) : null);
}
function bouton(texte, action) {
  const b = el("button", { type: "button", class: "bouton-futur" }, texte);
  b.addEventListener("click", action);
  return b;
}
function focaliser(n, bloc = "start", repere = n) {
  if (!n.hasAttribute("tabindex")) n.setAttribute("tabindex", "-1");
  n.focus({ preventScroll: true });
  const haut = repere.getBoundingClientRect().top + scrollY - 64; // sous le bandeau « fiction »
  if (bloc === "start") scrollTo({ top: haut, behavior: mouvementReduit.matches ? "instant" : "smooth" });
  else n.scrollIntoView({ block: "nearest", behavior: mouvementReduit.matches ? "instant" : "smooth" });
}

/** Axe vers lequel penche la partie : même règle que l'API (§4.5), appliquée aux cartes déjà jouées. */
function tendance() {
  const compte = { tech: 0, planete: 0, humain: 0 };
  jeu.choix.forEach((c) => compte[c.axe]++);
  const max = Math.max(...Object.values(compte));
  const enTete = Object.keys(compte).filter((a) => compte[a] === max);
  return enTete.length === 1 ? enTete[0] : jeu.choix.at(-1).axe;
}

function majMain() {
  $("main-jeu").querySelector(".main-jeu__cases").replaceChildren(...jeu.epoques.map((ep, i) => {
    const c = jeu.choix[i];
    return el("li", { class: c ? "case est-remplie" : "case" },
      el("span", { class: "case__epoque" }, `${ep.crise.annee} · Époque ${i + 1}`),
      c ? el("span", { class: "case__titre" }, puceAxe(c.axe, ""), el("span", {}, c.titre, el("span", { class: "visuellement-cache" }, ` (axe ${AXES[c.axe].libelle})`)))
        : el("span", { class: "case__titre" }, "À jouer"),
    );
  }));
}

function ecranDepart() {
  scene().replaceChildren(
    el("div", { class: "depart" },
      el("p", { class: "depart__regle" },
        "À chaque crise, jouez la carte qui, selon vous, a sauvé l'Humanité : elle se retourne, et vous voyez aussitôt ses conséquences dans les années qui suivent. ",
        "Chaque carte appartient à un axe ; l'axe que vous jouez le plus décide du monde de 2046 (en cas d'égalité, votre carte de 2043 tranche)."),
      el("ul", { class: "axes", "aria-label": "Les trois axes" }, Object.keys(AXES).map((a) => el("li", {}, puceAxe(a)))),
      bouton("Prendre place", demarrer),
    ),
  );
}

function demarrer() {
  son.arreterAmbiance();
  delete $("table").dataset.theme;
  jeu.choix = [];
  jeu.fin = null;
  scene().replaceChildren(el("ol", { class: "recit", id: "recit", "aria-label": "Votre partie, époque par époque" }));
  $("main-jeu").hidden = false;
  ajouterEpoque(0);
}

function ajouterEpoque(i) {
  const ep = jeu.epoques[i];
  const idQuestion = `question-${ep.id}`;
  const titreCrise = el("h3", { class: "crise__titre", tabindex: "-1" }, ep.crise.titre);
  const suite = el("div", { class: "epoque__suite" });
  const cartes = el("ul", { class: "cartes", "aria-labelledby": idQuestion });
  const etape = el("li", { class: "etape" });
  ep.cartes.forEach((carte, k) => {
    const lettre = LETTRES[k];
    const recto = el("button", { type: "button", class: "carte-jeu__recto" },
      el("span", { class: "carte-jeu__lettre", "aria-hidden": "true" }, lettre),
      el("span", { class: "visuellement-cache" }, `Carte ${lettre} : `),
      el("span", { class: "carte-jeu__titre" }, carte.titre),
      el("span", { class: "carte-jeu__resume" }, carte.resume),
      el("span", { class: "carte-jeu__appel petites-capitales" }, "Jouer cette carte"),
    );
    const verso = el("div", { class: `carte-jeu__verso axe--${carte.axe}`, "aria-hidden": "true" },
      el("p", { class: "petites-capitales" }, `Axe ${AXES[carte.axe].libelle}`),
      el("p", { class: "carte-jeu__titre" }, carte.titre),
      el("p", {}, carte.description),
    );
    const li = el("li", { class: "carte-jeu" }, el("div", { class: "carte-jeu__interieur" }, recto, verso));
    recto.addEventListener("click", () => jouer(i, carte, { etape, li, cartes, suite }));
    cartes.append(li);
  });
  etape.append(
    el("p", { class: "epoque__progression petites-capitales" }, `Époque ${i + 1} sur ${jeu.epoques.length} · ${ep.periode}`),
    el("div", { class: "epoque__haut" },
      el("p", { class: "crise__annee", "aria-hidden": "true" }, String(ep.crise.annee)),
      el("div", { class: "crise__corps" },
        el("p", { class: "petites-capitales" }, `La crise de ${ep.crise.annee}`),
        titreCrise,
        el("p", { class: "crise__texte" }, ep.crise.texte),
      ),
    ),
    el("h4", { class: "question", id: idQuestion }, ep.question),
    el("p", { class: "consigne" }, "Lisez les trois cartes, puis jouez-en une : elle se retournera et ses conséquences apparaîtront dessous."),
    cartes,
  );
  etape.append(suite);
  $("recit").append(etape);
  majMain();
  focaliser(titreCrise, "start", etape);
}

/** Les conséquences d'une carte, composées des données : sa description, les inventions du tronc commun
 *  des années qui suivent la crise, et le futur vers lequel la partie penche désormais. */
function consequences(i, carte) {
  const ep = jeu.epoques[i];
  const debut = ep.crise.annee + 1, fin = finPeriode(ep);
  const suites = jeu.tronc.filter((inv) => inv.annee >= debut && inv.annee <= fin);
  const axe = tendance();
  const finVisee = jeu.fins[axe];
  const id = `consequences-${ep.id}`;
  return el("section", { class: "consequences", "aria-labelledby": id, tabindex: "-1" },
    el("h5", { class: "petites-capitales", id }, `Les conséquences · ${debut}-${fin}`),
    el("div", { class: "consequences__choix" },
      el("p", { class: "consequences__annee", "aria-hidden": "true" }, String(ep.crise.annee)),
      el("div", {},
        el("p", { class: "consequences__titre" }, puceAxe(carte.axe, ""), el("span", {}, `${carte.titre} répond ${aLaCrise(ep.crise.titre)}.`)),
        el("p", { class: "consequences__texte" }, carte.description),
      ),
    ),
    suites.length ? el("ol", { class: "consequences__suites" }, suites.map((inv) =>
      el("li", {},
        el("span", { class: "consequences__an" }, String(inv.annee)),
        el("div", {},
          el("a", { class: "consequences__invention", href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre),
          el("p", {}, inv.resume),
        ),
      ))) : null,
    el("p", { class: "consequences__tendance" },
      el("span", { class: "petites-capitales" }, i === jeu.epoques.length - 1 ? "Votre partie mène à" : "Si l'histoire s'arrêtait ici"),
      el("span", { class: "consequences__fin" }, puceAxe(axe, ""), el("span", {}, finVisee ? finVisee.titre : `l'axe ${AXES[axe].libelle}`)),
    ),
  );
}

function jouer(i, carte, { etape, li, cartes, suite }) {
  if (jeu.choix[i]) return;
  jeu.choix[i] = carte;
  son.carte();
  li.classList.add("est-jouee");
  cartes.classList.add("est-jouee");
  li.querySelector(".carte-jeu__verso").removeAttribute("aria-hidden");
  cartes.querySelectorAll(".carte-jeu__recto").forEach((b) => (b.disabled = true));
  li.querySelector(".carte-jeu__recto").setAttribute("aria-hidden", "true");
  majMain();
  const bloc = consequences(i, carte);
  etape.insertBefore(bloc, suite);
  focaliser(bloc, "nearest", bloc); // le lecteur d'écran lit les conséquences ; la carte retournée reste visible au-dessus
  const derniere = i === jeu.epoques.length - 1;
  suite.replaceChildren(bouton(derniere ? "Découvrir votre 2046" : `Passer à ${jeu.epoques[i + 1]?.crise.annee ?? ""}`, () => {
    etape.classList.add("est-passee"); // l'époque se replie : crise, carte jouée et conséquences restent
    suite.replaceChildren();
    derniere ? revelation() : ajouterEpoque(i + 1);
  }));
}

async function revelation(etapeExistante = null) {
  const annee = creerGrandeAnnee("revelation__annee");
  annee.changer(String(jeu.epoques.at(-1).crise.annee));
  const titre = el("h3", { class: "petites-capitales", tabindex: "-1" }, "Votre futur se décide…");
  const contenu = el("div", { class: "revelation" }, titre, annee.noeud);
  const etape = etapeExistante ?? el("li", { class: "etape etape--fin" });
  etape.replaceChildren(contenu);
  if (!etapeExistante) $("recit").append(etape);
  focaliser(titre, "start", etape);
  let resultat;
  try {
    resultat = await api("/futur/fin", JSON_POST({ choix: jeu.choix.map((c) => c.id) }));
  } catch (e) {
    etape.replaceChildren(
      el("p", { class: "message", role: "alert" }, `Impossible de calculer la fin : ${e.message}`),
      el("div", { class: "fin__actions" }, bouton("Réessayer", () => revelation(etape)), bouton("Rejouer", demarrer)),
    );
    return;
  }
  const montrer = () => ecranFin(resultat, etape);
  if (mouvementReduit.matches) return montrer();
  setTimeout(() => annee.changer("2046"), 300);
  setTimeout(montrer, 2000);
}

function ecranFin({ fin, decompte }, etape) {
  jeu.fin = fin;
  $("table").dataset.theme = AXES[fin.axe].theme;
  $("main-jeu").hidden = true; // les quatre époques jouées restent visibles au-dessus
  const [annee, ...reste] = fin.titre.split(" – ");
  const titre = el("h3", { class: "fin__titre", id: "titre-fin", tabindex: "-1" }, reste.length ? reste.join(" – ") : fin.titre,
    el("span", { class: "visuellement-cache" }, ` (${annee})`));
  const max = Math.max(...Object.values(decompte));
  const egalite = Object.values(decompte).filter((v) => v === max).length > 1;
  const autres = Object.values(jeu.fins).filter((f) => f.axe !== fin.axe);
  etape.replaceChildren(
    el("article", { class: "fin", "aria-labelledby": "titre-fin" },
      el("p", { class: "petites-capitales" }, `Votre futur · Anticipation (fiction) · Axe ${AXES[fin.axe].libelle}`),
      el("p", { class: "fin__annee", "aria-hidden": "true" }, annee),
      titre,
      el("p", { class: "fin__texte" }, fin.texte),
      el("p", { class: "fin__ambiance" }, `Ambiance : ${fin.ambiance}.`),
      el("div", { class: "fin__colonnes" },
        el("section", { class: "fin__bloc", "aria-labelledby": "titre-decompte" },
          el("h4", { class: "petites-capitales", id: "titre-decompte" }, "Le décompte"),
          el("ol", { class: "decompte" }, Object.keys(AXES).map((a) =>
            el("li", {},
              puceAxe(a),
              el("span", { class: "decompte__barre", "aria-hidden": "true" }, el("span", { style: `width: ${(decompte[a] / jeu.epoques.length) * 100}%` })),
              el("span", {}, el("span", { class: "visuellement-cache" }, " : "), String(decompte[a]), el("span", { class: "visuellement-cache" }, decompte[a] > 1 ? " cartes" : " carte")),
            ))),
          el("p", { class: "fin__regle" }, egalite
            ? `Égalité : votre carte de ${jeu.epoques.at(-1).crise.annee} (${AXES[jeu.choix.at(-1).axe].libelle}) a tranché.`
            : "L'axe que vous avez le plus joué décide de la fin."),
        ),
        autres.length ? el("section", { class: "fin__bloc", "aria-labelledby": "titre-autres" },
          el("h4", { class: "petites-capitales", id: "titre-autres" }, "Les autres futurs possibles"),
          el("ul", { class: "autres-fins" }, autres.map((f) => el("li", {}, el("h5", {}, puceAxe(f.axe, ""), el("span", {}, f.titre)), el("p", {}, f.texte)))),
        ) : null,
      ),
      el("div", { class: "fin__actions" },
        bouton("Rejouer", demarrer),
        el("a", { href: "#frise-futur" }, "Voir les 20 inventions, 2027-2046"),
      ),
    ),
  );
  son.jouerAmbiance(fin.axe);
  focaliser(titre, "start", etape);
}

function boutonSon() {
  const b = $("bouton-son");
  b.addEventListener("click", () => {
    son.actif = !son.actif;
    b.setAttribute("aria-pressed", String(son.actif));
    b.textContent = son.actif ? "Son : activé" : "Son : coupé";
    if (son.actif) {
      son.contexte();
      if (jeu.fin) son.jouerAmbiance(jeu.fin.axe);
    } else son.arreterAmbiance();
  });
}

async function table() {
  boutonSon();
  try {
    [jeu.epoques, jeu.tronc] = await Promise.all([api("/futur/epoques"), troncCommun]);
    // Les trois fins (pour la tendance et l'aperçu) : l'API donne la fin d'une main « pure » de chaque axe.
    const fins = await Promise.all(Object.keys(AXES).map((axe) =>
      api("/futur/fin", JSON_POST({ choix: jeu.epoques.map((ep) => ep.cartes.find((c) => c.axe === axe).id) })).then((r) => r.fin).catch(() => null)));
    fins.filter(Boolean).forEach((f) => (jeu.fins[f.axe] = f));
    ecranDepart();
  } catch (e) {
    scene().replaceChildren(el("p", { class: "message", role: "status" }, `Impossible de charger le jeu : ${e.message}`));
  }
}

table();
const frise = await construireFrise();
if (frise) {
  animerFrise(frise);
  const cible = /^#annee-\d{4}$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  if (cible) cible.querySelector(".invention__titre a")?.focus(); // amène la carte à l'écran (gestion du focus de la frise)
}
