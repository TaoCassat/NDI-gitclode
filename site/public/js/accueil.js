// Accueil animé 2006-2026.
//  - Chargement (≈ 4 s) : le « 40 » en photos se forme (vingt.js) pendant que le compteur de The Immortals
//    (inspirations/1/miroir/main.js : « 19 | 30 » qui se rejoint, easeOutCubic 700 ms, easeInOutCubic pour le rapprochement)
//    défile de 2046 à 2006 ; puis le titre, le texte, le logo et le menu apparaissent.
//  - Frise : index des années + grande année qui « roule » de 20 years of Kategora (_nuxt/C967Uxrq.js : CurrentYear,
//    durée 1 s, expo.out, décalage 0,06 s) ; défilement horizontal piloté par le scroll vertical d'Appelle Moi Papa
//    (inertie 0,075 de app.*.js).
// Le texte des données est inséré via textContent uniquement.
import { api, credits, el } from "./musee.js";
import { animerVingt } from "./vingt.js";

const ANNEE_MIN = 2006;
const ANNEE_MAX = 2026;
const THEMES = ["beige", "jaune", "noir", "vert", "violet", "gris"];
// Pauses éditoriales de storytelling insérées tous les ~5 ans dans la frise (après l'année clé indiquée).
const JALONS_FRISE = new Map([
  [2010, {
    id: "jalon-2011",
    label: "Récit 2006 à 2010",
    texte: "Cinq ans pour mettre Internet dans chaque poche, ouvrir le cloud à tous les créateurs et lancer les premiers regards vers les exoplanètes. L'outil numérique cesse d'être un bureau : il devient un lien permanent.",
  }],
  [2015, {
    id: "jalon-2016",
    label: "Récit 2011 à 2015",
    texte: "Des ciseaux génétiques CRISPR aux ondes gravitationnelles, la science franchit l'invisible. On se pose sur une comète, on fait revenir une fusée sur Terre, et l'ingéniosité du quotidien s'invite dans chaque atelier.",
  }],
  [2020, {
    id: "jalon-2021",
    label: "Récit 2016 à 2020",
    texte: "Les architectures Transformer ouvrent une nouvelle ère pour l'intelligence artificielle. On photographie un trou noir, on prédit le repliement des protéines et les vaccins à ARN messager protègent la planète en un temps record.",
  }],
  [2026, {
    id: "jalon-2026",
    label: "Récit 2021 à 2026",
    texte: "Du télescope James Webb au retour autour de la Lune avec Artemis II, de la fusion nucléaire aux thérapies géniques sur mesure, vingt ans d'audace nous mènent au seuil des vingt prochaines années.",
    lien: { href: "/futur.html", libelle: "Explorer 2027 — 2046 (anticipation)" },
  }],
]);
const racine = document.documentElement;
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");

// Easings repris tels quels des sources.
const easeOutCubic = (t) => 1 - (1 - t) ** 3; // [IMM]
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // [IMM]
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)); // [IMM] = expo.out de GSAP [KAT]
const borne = (min, max, v) => Math.min(max, Math.max(min, v));
/** Fonction CSS linear() échantillonnée depuis un easing JS (repli : cubic-bezier équivalent). */
function easingCss(f, repli) {
  const points = Array.from({ length: 21 }, (_, i) => f(i / 20).toFixed(4)).join(", ");
  const valeur = `linear(${points})`;
  return CSS.supports("transition-timing-function", valeur) ? valeur : repli;
}
const EASE_OUT_CUBIC = easingCss(easeOutCubic, "cubic-bezier(.33,1,.68,1)");
const EASE_IN_OUT_CUBIC = easingCss(easeInOutCubic, "cubic-bezier(.65,0,.35,1)");
const EASE_OUT_EXPO = easingCss(easeOutExpo, "cubic-bezier(.16,1,.3,1)");

const anime = (cible, images, options) =>
  cible?.animate ? cible.animate(images, { fill: "forwards", ...options }) : null;

// ───────────── Images : chemins de credits.json (01 d'abord), sinon 01.jpg → .png → .webp, puis aplat ─────────────
/**
 * Sources à essayer pour une invention, chacune avec son crédit.
 * - credits.json connaît des images : leurs `chemin`, 01 en premier (une image manquante passe à la suivante) ;
 * - credits.json est chargé mais l'invention n'a pas encore d'image : aucun essai (aplat direct, pas de 404) ;
 *   l'image apparaît d'elle-même au prochain chargement, dès que credits.json la référence ;
 * - credits.json absent : 01.jpg → .png → .webp (comme imageInvention de musee.js).
 */
function sourcesImage(id, tousCredits) {
  if (!tousCredits || !Object.keys(tousCredits).length) {
    return ["jpg", "png", "webp"].map((ext) => ({ src: `/images/inventions/${encodeURIComponent(id)}/01.${ext}`, credit: null }));
  }
  const images = (tousCredits[id]?.images ?? []).filter((i) => /^images\/inventions\/[\w.-]+\/[\w.-]+$/.test(i.chemin ?? ""));
  const rang = (i) => (/\/01\.\w+$/.test(i.chemin) ? 0 : 1);
  return images.sort((a, b) => rang(a) - rang(b)).map((credit) => ({ src: `/${credit.chemin}`, credit }));
}

/** <img> qui essaie chaque source puis se remplace par `repli()` ; `surSucces(credit)` appelé si une image charge. */
function imageAvecRepli(sources, { alt = () => "", repli, surSucces, chargement = "lazy" }) {
  const essais = [...sources];
  if (!essais.length) return repli();
  let courant = essais.shift();
  const img = el("img", { src: courant.src, alt: alt(courant.credit), loading: chargement, decoding: "async" });
  img.addEventListener("error", () => {
    if (!essais.length) return img.replaceWith(repli());
    courant = essais.shift();
    img.alt = alt(courant.credit);
    img.src = courant.src;
  });
  if (surSucces) img.addEventListener("load", () => surSucces(courant.credit), { once: true });
  return img;
}

const lienSur = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};

// ───────────── Chargement : compteur d'années par-dessus l'entrée du « 40 » ─────────────
/**
 * Seule animation de chargement : pendant que les photos forment le « 40 » (vingt.js), le compteur [IMM]
 * « 20 | 46 » monte, défile de 2046 à 2006 en se rejoignant au centre, puis sort par le haut.
 * `depart` : promesse résolue quand l'entrée du « 40 » commence. Échap passe directement à la fin.
 */
function jouerCompteur(depart) {
  const compteur = document.querySelector(".hero__compteur");
  if (!racine.classList.contains("avec-intro") || !compteur) return Promise.resolve();

  const page = document.getElementById("page");
  page.inert = true;

  const gauche = compteur.querySelector(".l-counter.gauche"), droite = compteur.querySelector(".l-counter.droite");
  const moveG = gauche.querySelector(".l-move"), moveD = droite.querySelector(".l-move");
  const chiffresG = moveG.querySelector("span"), chiffresD = moveD.querySelector("span");
  // Compteur : de 2046 (le futur d'où l'on revient) jusqu'à 2006.
  const ANNEE_DEPART = 2046;
  const ANNEES = ANNEE_DEPART - ANNEE_MIN + 1;

  return new Promise((fin) => {
    let termine = false, debut = null;
    const terminer = () => {
      if (termine) return;
      termine = true;
      compteur.remove();
      racine.classList.remove("avec-intro");
      page.inert = false;
      fin();
    };
    document.addEventListener("keydown", (e) => e.key === "Escape" && terminer(), { once: true });

    const lancer = () => {
      if (debut !== null || termine) return;
      // Distances de rapprochement (measureMerge de [IMM]), mesurées une fois le compteur affiché.
      const boite = compteur.getBoundingClientRect();
      const centre = boite.left + boite.width / 2;
      const distG = centre - gauche.getBoundingClientRect().right;
      const distD = droite.getBoundingClientRect().left - centre;
      debut = performance.now();
      // Entrées [IMM] showCounters, puis sortie par le haut une fois 2006 atteint.
      const monte = [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }];
      const sort = [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }];
      anime(chiffresG, monte, { duration: 700, delay: 300, easing: EASE_OUT_CUBIC });
      anime(chiffresD, monte, { duration: 700, delay: 400, easing: EASE_OUT_CUBIC });
      anime(chiffresG, sort, { duration: 500, delay: 3300, easing: EASE_IN_OUT_CUBIC, composite: "replace" });
      anime(chiffresD, sort, { duration: 500, delay: 3350, easing: EASE_IN_OUT_CUBIC, composite: "replace" });
      setTimeout(terminer, 3850); // ne dépend pas de requestAnimationFrame

      let derniereAnnee = -1;
      const image = (t) => {
        if (termine) return;
        const ecoule = t - debut;
        // Compteur 2046 → 2006 + rapprochement (setTournament / setMerge de [IMM])
        const e = borne(0, 1, (ecoule - 1000) / 2000);
        const indice = Math.min(ANNEES - 1, Math.floor(e * ANNEES));
        if (indice !== derniereAnnee) {
          const annee = String(ANNEE_DEPART - indice);
          chiffresG.textContent = annee.slice(0, 2);
          chiffresD.textContent = annee.slice(2);
          derniereAnnee = indice;
        }
        const r = easeInOutCubic(borne(0, 1, (e - 0.08) / 0.92));
        moveG.style.transform = `translate3d(${distG * r * 0.9}px, 0, 0)`;
        moveD.style.transform = `translate3d(${-distD * r * 1.03}px, 0, 0)`;
        requestAnimationFrame(image);
      };
      requestAnimationFrame(image);
    };
    // Calé sur le début de l’entrée du « 40 », sans attendre plus de 1,5 s (images lentes ou absentes).
    depart.then(lancer);
    setTimeout(lancer, 1500);
  });
}

// ───────────── Grande année qui roule [KAT] CurrentYear ─────────────
function creerGrandeAnnee() {
  const noeud = el("p", { class: "frise__grande-annee", "aria-hidden": "true" });
  let valeur = "";
  const poser = (texte) => {
    noeud.replaceChildren(...[...texte].map((c) => el("span", { class: "chiffre" }, el("span", { class: "glyphe" }, c))));
    valeur = texte;
  };
  const changer = (texte) => {
    if (texte === valeur) return;
    if (!valeur || mouvementReduit.matches || texte.length !== valeur.length) return poser(texte);
    const sens = Number(texte) < Number(valeur) ? -1 : 1;
    // On repart d'un état propre (une seule glyphe par case) pour enchaîner sans accumuler.
    poser(valeur);
    [...noeud.children].forEach((chiffre, i) => {
      const ancienne = chiffre.firstChild;
      const nouvelle = el("span", { class: "glyphe" }, texte[i]);
      chiffre.append(nouvelle);
      const options = { duration: 1000, easing: EASE_OUT_EXPO, delay: 50 + i * 60 };
      anime(ancienne, [{ transform: "translateY(0)" }, { transform: `translateY(${-100 * sens}%)` }], options);
      const a = anime(nouvelle, [{ transform: `translateY(${100 * sens}%)` }, { transform: "translateY(0)" }], { ...options, delay: i * 60, fill: "both" });
      // Fin de la dernière case : on revient à une glyphe par case (si aucune autre année n'a pris le relais).
      if (a && i === texte.length - 1) a.onfinish = () => valeur === texte && poser(texte);
    });
    valeur = texte;
  };
  return { noeud, changer, valeur: () => valeur };
}

// ───────────── Construction de la frise ─────────────
function carteInvention(inv, k, salle, tousCredits, listeCredits) {
  const theme = THEMES[k % THEMES.length];
  const legende = el("figcaption", { class: "invention__credit", hidden: "" });
  const morceauxCredit = (credit) => {
    const licence = lienSur(credit.licence_url);
    const source = lienSur(credit.page);
    return [
      `Image : ${credit.auteur || "auteur inconnu"}, `,
      licence ? el("a", { href: licence, rel: "license noopener", target: "_blank" }, credit.licence || "licence") : credit.licence || "licence inconnue",
      source ? " · " : null,
      source ? el("a", { href: source, rel: "noopener", target: "_blank" }, "source") : null,
    ].filter(Boolean);
  };
  // La ligne de la liste finale est réservée tout de suite pour garder l'ordre chronologique.
  const ligneCredit = el("li", { hidden: "" });
  listeCredits.append(ligneCredit);

  const aplat = () =>
    el("div", { class: "invention__sans-image", "aria-hidden": "true" },
      el("span", { class: "annee-aplat" }, String(inv.annee)),
      el("span", { class: "titre-aplat" }, inv.titre),
    );
  const img = imageAvecRepli(sourcesImage(inv.id, tousCredits), {
    alt: (credit) => (credit?.description ? `${inv.titre} : ${credit.description}` : inv.titre),
    repli: aplat,
    // Images de la frise chargées d'avance (le défilement horizontal est piloté en JS : le chargement
    // différé du navigateur les chargeait trop tard quand on fait défiler vite).
    chargement: "eager",
    surSucces: (credit) => {
      if (!credit) return;
      legende.replaceChildren(...morceauxCredit(credit));
      ligneCredit.replaceChildren(`${inv.annee} · ${inv.titre} — `, ...morceauxCredit(credit));
      legende.hidden = false;
      ligneCredit.hidden = false;
      document.getElementById("credits").hidden = false;
    },
  });

  const variante = [["invention--haut-1"], ["invention--haut-2", "invention--h4"], ["invention--haut-1", "invention--h4"]][k % 3];
  const lien = `/invention.html?id=${encodeURIComponent(inv.id)}`;
  return el("li", { class: ["invention", ...variante].join(" "), "data-couleur": theme, "data-id": inv.id },
    el("figure", { class: "invention__galerie" }, el("div", { class: "invention__cadre" }, img), legende),
    el("div", { class: "invention__corps" },
      // Pas de ligne badge/année/salle (demande de l'humain) : la nature reste dite aux lecteurs d'écran.
      el("h4", { class: "invention__titre" }, el("a", { href: lien }, inv.titre),
        el("span", { class: "visuellement-cache" }, ` (${inv.annee}, ${inv.nature === "anticipation" ? "anticipation, fiction" : "fait historique réel"})`)),
      el("p", { class: "invention__resume" }, inv.resume),
      el("a", { class: "invention__lien", href: lien, "aria-label": `Voir la fiche : ${inv.titre}` }, "Voir la fiche"),
    ),
  );
}

async function construireFrise() {
  const conteneur = document.getElementById("frise-annees");
  const statut = el("p", { class: "message", role: "status" }, "Chargement de la frise…");
  conteneur.replaceChildren(statut);

  let inventions, salles, tousCredits;
  try {
    [inventions, salles, tousCredits] = await Promise.all([api("/inventions?nature=historique"), api("/salles"), credits()]);
  } catch (e) {
    statut.replaceChildren(`Impossible de charger la frise (${e.message}). Parcourez les `,
      el("a", { href: "/salles.html" }, "salles"), " ou les ", el("a", { href: "/parcours.html" }, "visites guidées"), ".");
    return null;
  }

  const sallesParId = new Map(salles.map((s) => [s.id, s]));
  const parAnnee = Map.groupBy(
    inventions.filter((i) => i.annee >= ANNEE_MIN && i.annee <= ANNEE_MAX).sort((a, b) => a.annee - b.annee || a.id.localeCompare(b.id)),
    (i) => i.annee,
  );
  const annees = [...parAnnee.keys()];
  const listeCredits = document.getElementById("liste-credits");

  const grande = creerGrandeAnnee();
  // Index en règle graduée disposée en arc de cercle (un grand trait par année, quatre petits entre deux années).
  const SOUS_TRAITS = 5, DEBORD = 7;
  const index = el("nav", { class: "frise__index", "aria-label": "Aller à une année", style: `--n: ${annees.length}` },
    el("div", { class: "frise__graduations", "aria-hidden": "true" },
      // La règle continue au-delà de 2006 et 2026 (DEBORD années de chaque côté) et sort de l'écran.
      Array.from({ length: (annees.length - 1 + 2 * DEBORD) * SOUS_TRAITS + 1 }, (_, j) => j - DEBORD * SOUS_TRAITS)
        .filter((j) => j % SOUS_TRAITS || j < 0 || j > (annees.length - 1) * SOUS_TRAITS)
        .map((j) => el("span", { class: j % SOUS_TRAITS ? "" : "majeur", style: `--i: ${j / SOUS_TRAITS}` })),
    ),
    el("ol", {}, annees.map((a, i) => el("li", { "data-annee": a, style: `--i: ${i}` },
      el("a", { href: `#annee-${a}` }, el("span", { class: "frise__trait", "aria-hidden": "true" }), el("span", { class: "frise__libelle" }, String(a)))))),
  );
  let k = 0;
  const sections = [];
  const pauses = [];
  const flux = [];
  for (const a of annees) {
    const section = el("section", { class: "annee", id: `annee-${a}`, "data-annee": a, "aria-labelledby": `titre-${a}` },
      el("div", { class: "annee__scene" },
        el("h3", { class: "annee__titre", id: `titre-${a}`, tabindex: "-1" }, String(a)),
        el("div", { class: "annee__fenetre" },
          el("ol", { class: "annee__piste" }, parAnnee.get(a).map((inv) => carteInvention(inv, k++, sallesParId.get(inv.salle_id), tousCredits, listeCredits))),
        ),
      ),
    );
    sections.push(section);
    flux.push(section);

    const jalon = JALONS_FRISE.get(a);
    if (jalon) {
      const pause = el("section", { class: "recit recit--jalon", id: jalon.id, "aria-label": jalon.label },
        el("div", { class: "recit__collant" },
          el("div", { class: "recit__contenu" },
            el("p", { class: "recit__texte", "data-recit-progressif": "" }, jalon.texte),
            jalon.lien ? el("a", { class: "recit__lien", href: jalon.lien.href }, jalon.lien.libelle) : null,
          ),
        ),
      );
      pauses.push(pause);
      flux.push(pause);
    }
  }
  conteneur.replaceChildren(
    el("div", { class: "frise__calque" }, el("div", { class: "frise__collant" }, index, grande.noeud)),
    el("div", { class: "frise__annees" }, flux),
  );
  return { conteneur, sections, pauses, index, grande };
}

// ───────────── Défilement : vertical entre années, horizontal dans l'année [AMP] ─────────────
function animerFrise({ conteneur, sections, pauses = [], index, grande }) {
  const horizontal = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
  const liensIndex = new Map([...index.querySelectorAll("li")].map((li) => [li.dataset.annee, li]));
  let mesures = [];
  let anneeCourante = null, themeCourant = null, themeVise = null, minuterieTheme = 0;
  // La couleur de fond ne change qu'une fois le défilement arrêté depuis DELAI_THEME ms (pas de rafale de couleurs).
  const DELAI_THEME = 350;
  const viserTheme = (theme) => {
    themeVise = theme;
    clearTimeout(minuterieTheme);
    minuterieTheme = setTimeout(() => {
      if (themeVise && themeVise !== themeCourant) {
        conteneur.dataset.theme = themeVise;
        themeCourant = themeVise;
      }
    }, DELAI_THEME);
  };
  let enCours = false;

  const mesurer = () => {
    const vh = innerHeight;
    mesures = sections.map((s) => {
      const piste = s.querySelector(".annee__piste");
      const fenetre = s.querySelector(".annee__fenetre");
      const cartes = [...piste.children];
      if (horizontal.matches) {
        piste.style.transform = "";
        const largeur = fenetre.clientWidth;
        const distance = Math.max(0, piste.scrollWidth - largeur);
        s.style.height = `${vh + distance}px`;
        return { s, piste, fenetre, cartes, distance, largeur, x: 0, cible: 0, centres: cartes.map((c) => c.offsetLeft + c.offsetWidth / 2) };
      }
      s.style.height = "";
      piste.style.transform = "";
      return { s, piste, fenetre, cartes, distance: 0, largeur: 0, x: 0, cible: 0, centres: [] };
    });
    mesures.forEach((m) => (m.haut = m.s.getBoundingClientRect().top + scrollY));
    calculer(true);
  };

  const calculer = (immediat = false) => {
    const milieu = scrollY + innerHeight / 2;
    let active = mesures[0];
    for (const m of mesures) {
      const p = m.distance ? borne(0, 1, (scrollY - m.haut) / m.distance) : 0;
      m.cible = -p * m.distance;
      if (immediat) m.x = m.cible;
      if (m.haut <= milieu) active = m;
    }
    if (!active) return;
    // Pendant le passage d'une année à l'autre (ou sur un jalon blanc), la grande année s'efface :
    // elle ne réapparaît qu'une fois la nouvelle année calée, sans jamais croiser les images ni les textes.
    const enTransition = mesures.some((m) => {
      const haut = m.haut - scrollY;
      return haut > 1 && haut < innerHeight - 1;
    });
    const enPause = pauses.some((p) => {
      const r = p.getBoundingClientRect();
      return r.top < innerHeight - 1 && r.bottom > 1;
    });
    grande.noeud.classList.toggle("est-masquee", enTransition || enPause);
    const annee = active.s.dataset.annee;
    if (annee !== anneeCourante) {
      liensIndex.get(anneeCourante)?.classList.remove("est-courante");
      liensIndex.get(anneeCourante)?.querySelector("a").removeAttribute("aria-current");
      liensIndex.get(annee)?.classList.add("est-courante");
      liensIndex.get(annee)?.querySelector("a").setAttribute("aria-current", "true");
      anneeCourante = annee;
    }
    // Le roulement des chiffres ne part qu'une fois l'année calée et la grande année de nouveau visible :
    // lancé pendant le masquage, il était encore à mi-course (chiffres coupés, deux années mêlées) au retour.
    if ((!enTransition && !enPause) || !grande.valeur()) grande.changer(anneeCourante);
    if (horizontal.matches) {
      // Invention dont le centre est le plus proche du milieu de l'écran → couleur de fond.
      let meilleure = 0, ecart = Infinity;
      active.centres.forEach((c, i) => {
        const d = Math.abs(c + active.cible - active.largeur / 2);
        if (d < ecart) [ecart, meilleure] = [d, i];
      });
      const theme = active.cartes[meilleure]?.dataset.couleur;
      if (theme) viserTheme(theme);
    }
  };

  // Inertie de la piste (lerp 0,075 [AMP]).
  const boucle = () => {
    let bouge = false;
    for (const m of mesures) {
      const d = m.cible - m.x;
      if (Math.abs(d) > 0.5) {
        m.x += d * 0.075;
        bouge = true;
      } else m.x = m.cible;
      m.piste.style.transform = `translate3d(${m.x.toFixed(2)}px, 0, 0)`;
    }
    enCours = bouge;
    if (bouge) requestAnimationFrame(boucle);
  };
  const relancer = () => {
    if (!horizontal.matches) return;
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
    if (horizontal.matches) for (const m of mesures) m.piste.style.transform = `translate3d(${m.x}px, 0, 0)`;
  };

  addEventListener("scroll", () => (horizontal.matches ? relancer() : calculer()), { passive: true });
  addEventListener("resize", () => mesurer());
  horizontal.addEventListener("change", appliquerMode);
  appliquerMode();

  // Clavier : une carte qui reçoit le focus est amenée à l'écran (scroll vertical correspondant, sans inertie).
  // Le navigateur fait d'abord défiler la fenêtre (overflow: hidden) vers l'élément : on annule puis on
  // convertit ce déplacement en scroll vertical, après son propre défilement (setTimeout 0).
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
  // Index : défilement doux vers l'année (le CSS scroll-behavior: smooth gênerait le suivi du focus clavier).
  index.addEventListener("click", (e) => {
    const lien = e.target.closest("a[href^='#annee-']");
    const cible = lien && document.getElementById(lien.hash.slice(1));
    if (!cible || mouvementReduit.matches) return;
    e.preventDefault();
    const decalage = horizontal.matches ? 0 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hauteur-header")) || 64) + 16;
    scrollTo({ top: Math.max(0, cible.getBoundingClientRect().top + scrollY - decalage), behavior: "smooth" });
    history.replaceState(null, "", lien.hash);
    cible.querySelector(".annee__titre")?.focus({ preventScroll: true });
  });
  sections.forEach((s) => {
    const fenetre = s.querySelector(".annee__fenetre");
    fenetre.addEventListener("scroll", () => {
      if (!horizontal.matches || fenetre.scrollLeft === 0) return;
      const carte = document.activeElement?.closest?.(".invention");
      fenetre.scrollLeft = 0;
      if (carte && fenetre.contains(carte)) amenerCarte(carte);
    });
  });

  // Révélation des images au premier passage [AMP].
  const observateur = new IntersectionObserver(
    (entrees) => entrees.forEach((en) => en.isIntersecting && (en.target.classList.add("est-vue"), observateur.unobserve(en.target))),
    { threshold: 0, rootMargin: "0px 15% 0px 0px" }, // dès le premier pixel (et un peu avant), pour ne rien sauter
  );
  conteneur.querySelectorAll(".invention").forEach((c) => observateur.observe(c));
}

// ───────────── Révélation progressive au scroll des sections blanches de storytelling ─────────────
function creerControleurRecits() {
  const recits = [];
  let raf = 0;

  const preparer = (section) => {
    const paragraphe = section?.querySelector("[data-recit-progressif]");
    if (!paragraphe || paragraphe.dataset.recitPret) return;
    paragraphe.dataset.recitPret = "1";
    const morceaux = (paragraphe.textContent ?? "").trim().split(/\s+/).filter(Boolean);
    const mots = [];
    const noeuds = [];
    morceaux.forEach((texte, i) => {
      const span = el("span", { class: "recit__mot" }, texte);
      mots.push(span);
      noeuds.push(span);
      if (i < morceaux.length - 1) noeuds.push(" ");
    });
    paragraphe.replaceChildren(...noeuds);
    recits.push({ section, mots, dernierP: -1 });
  };

  const mettreAJour = (forcer = false) => {
    raf = 0;
    const reduit = mouvementReduit.matches;
    const vh = innerHeight;
    for (const r of recits) {
      if (reduit) {
        if (r.dernierP !== 2) {
          for (const mot of r.mots) mot.style.setProperty("--p", "1");
          r.dernierP = 2;
        }
        continue;
      }
      const rect = r.section.getBoundingClientRect();
      if (!forcer && (rect.bottom < -vh || rect.top > vh * 1.5)) continue;
      const depart = vh * 0.25;
      const course = Math.max(1, r.section.offsetHeight - vh);
      const arrivee = -course * 0.82;
      const p = borne(0, 1, (depart - rect.top) / Math.max(1, depart - arrivee));
      if (!forcer && Math.abs(p - r.dernierP) < 0.002) continue;
      r.dernierP = p;
      const n = r.mots.length || 1;
      for (let i = 0; i < n; i++) {
        const d = (i / n) * 0.86;
        const alpha = 0.14 + 0.86 * borne(0, 1, (p - d) / 0.14);
        r.mots[i].style.setProperty("--p", alpha.toFixed(3));
      }
    }
  };

  const planifier = () => {
    if (!raf) raf = requestAnimationFrame(() => mettreAJour(false));
  };

  addEventListener("scroll", planifier, { passive: true });
  addEventListener("resize", () => mettreAJour(true));
  mouvementReduit.addEventListener("change", () => mettreAJour(true));

  return {
    ajouter(sections) {
      sections.forEach(preparer);
      mettreAJour(true);
    },
  };
}

// ───────────── Démarrage ─────────────
const hero = document.querySelector(".hero");
const avecIntro = racine.classList.contains("avec-intro");
if (avecIntro) hero?.classList.add("est-cachee");
// Carte centrale du hero : défilement doux vers la section storytelling / découverte du musée.
document.querySelector(".rubrique--scroll")?.addEventListener("click", (e) => {
  const cible = document.getElementById("recit-intro");
  if (!cible) return;
  e.preventDefault();
  scrollTo({ top: cible.getBoundingClientRect().top + scrollY, behavior: mouvementReduit.matches ? "instant" : "smooth" });
});
const recits = creerControleurRecits();
recits.ajouter([...document.querySelectorAll(".recit")]);
const frisePrete = construireFrise();
// Grand « 40 » en photos derrière le titre [KAT scene-header] : première image de chaque invention illustrée.
// Son entrée est la seule animation de chargement ; le compteur d'années se cale dessus.
let surDepartVingt;
const departVingt = new Promise((r) => (surDepartVingt = r));
credits().then((tous) => {
  const urls = Object.keys(tous ?? {}).filter((id) => /^inv-\d{4}-\d{2}$/.test(id)).sort()
    .map((id) => sourcesImage(id, tous)[0]?.src).filter(Boolean);
  if (hero && urls.length) animerVingt(hero, urls, Promise.resolve(), surDepartVingt);
}).catch(() => {});
await jouerCompteur(departVingt);
// Après un premier rendu sans .avec-intro (transition jouée), même dans un onglet en arrière-plan.
setTimeout(() => hero?.classList.remove("est-cachee"), 30);
// Fin de l'intro : on ramène le focus au début du contenu.
if (avecIntro && (!document.activeElement || document.activeElement === document.body)) {
  document.getElementById("principal").focus({ preventScroll: true });
}
const frise = await frisePrete;
if (frise) {
  recits.ajouter(frise.pauses);
  animerFrise(frise);
  // Lien entrant du type /#annee-2010 (ex. « Retour à 2010 » sur une fiche) : la section n'existait pas au chargement.
  const cible = /^#annee-\d{4}$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  if (cible) scrollTo({ top: cible.getBoundingClientRect().top + scrollY, behavior: "instant" });
}
