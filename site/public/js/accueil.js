// Accueil animé 2006-2026.
//  - Intro (4 s) : préchargeur de The Immortals (inspirations/1/miroir/main.js : compteur « 19 | 30 » qui se rejoint,
//    easeOutCubic 700 ms, easeInOutCubic pour le rapprochement, fondu final 800 ms).
//  - Frise : index des années + grande année qui « roule » de 20 years of Kategora (_nuxt/C967Uxrq.js : CurrentYear,
//    durée 1 s, expo.out, décalage 0,06 s) ; défilement horizontal piloté par le scroll vertical d'Appelle Moi Papa
//    (inertie 0,075 de app.*.js).
// Le texte des données est inséré via textContent uniquement.
import { api, credits, el } from "./musee.js";
import { animerVingt } from "./vingt.js";

const ANNEE_MIN = 2006;
const ANNEE_MAX = 2026;
const THEMES = ["beige", "jaune", "noir", "vert", "violet", "gris"];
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

// ───────────── Intro ─────────────
function jouerIntro(tousCredits) {
  const intro = document.getElementById("intro");
  if (!racine.classList.contains("avec-intro") || !intro) return Promise.resolve();

  const page = document.getElementById("page");
  page.inert = true;

  const q = (s) => intro.querySelector(s);
  const gauche = q(".l-counter.gauche"), droite = q(".l-counter.droite");
  const moveG = gauche.querySelector(".l-move"), moveD = droite.querySelector(".l-move");
  const chiffresG = moveG.querySelector("span"), chiffresD = moveD.querySelector("span");
  const titre = q(".intro__titre");
  const diapo = q(".intro__diapo");
  const TEXTE = "Musée des réussites de l'Humanité";
  // Compteur : de 2046 (le futur d'où l'on revient) jusqu'à 2006.
  const ANNEE_DEPART = 2046;
  const ANNEES = ANNEE_DEPART - ANNEE_MIN + 1;
  const PAS_DIAPO = 350; // ms par image : moins de 3 changements par seconde (seuil de clignotement WCAG 2.3.1)

  // Diaporama plein écran : toutes les inventions qui ont une image, dans l'ordre, en commençant par Twitter (inv-2006-01).
  const ids = tousCredits && Object.keys(tousCredits).length
    ? Object.keys(tousCredits).filter((id) => /^inv-\d{4}-\d{2}$/.test(id) && tousCredits[id]?.images?.length).sort()
    : ["inv-2006-01", "inv-2006-02", "inv-2006-03"];
  const vues = ids.map((id) => imageAvecRepli(sourcesImage(id, tousCredits), { repli: () => el("span", { hidden: "" }), chargement: "eager" }));
  diapo.replaceChildren(...vues);
  const prete = (v) => v.tagName === "IMG" && v.complete && v.naturalWidth > 0;

  // Distances de rapprochement (measureMerge de [IMM]).
  const scene = q(".intro__scene").getBoundingClientRect();
  const centre = scene.left + scene.width / 2;
  const distG = centre - gauche.getBoundingClientRect().right;
  const distD = droite.getBoundingClientRect().left - centre;

  return new Promise((fin) => {
    let termine = false;
    const debut = performance.now();
    const terminer = (immediat) => {
      if (termine) return;
      termine = true;
      intro.classList.add("est-finie");
      const retirer = () => {
        intro.remove();
        racine.classList.remove("avec-intro");
        page.inert = false;
        fin();
      };
      if (immediat) return retirer();
      const a = anime(intro, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, easing: EASE_IN_OUT_CUBIC });
      a ? (a.onfinish = retirer) : retirer();
      setTimeout(retirer, 900);
    };
    document.addEventListener("keydown", (e) => e.key === "Escape" && terminer(true), { once: true });
    setTimeout(() => terminer(false), 3200); // + 800 ms de fondu = 4 s ; ne dépend pas de requestAnimationFrame

    // Entrées [IMM] playIntro / showCounters / hideIntroCopy (durées resserrées pour tenir en 4 s).
    const monte = [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }];
    anime(q(".l-txt span"), monte, { duration: 700, easing: EASE_OUT_CUBIC });
    anime(chiffresG, monte, { duration: 700, delay: 300, easing: EASE_OUT_CUBIC });
    anime(chiffresD, monte, { duration: 700, delay: 400, easing: EASE_OUT_CUBIC });
    anime(q(".l-txt span"), [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-40px)", opacity: 0 }], {
      duration: 600, delay: 900, easing: EASE_IN_OUT_CUBIC, composite: "replace",
    });
    anime(q(".l-txt-fin span"), [{ transform: "translateY(60%)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], {
      duration: 600, delay: 1000, easing: EASE_OUT_CUBIC,
    });

    let derniereAnnee = -1, dernierPas = -1, vue = -1;
    const image = (t) => {
      if (termine) return;
      const ecoule = t - debut;
      // Diaporama : une nouvelle image tous les PAS_DIAPO ms, en sautant celles pas encore chargées.
      const pas = Math.floor(ecoule / PAS_DIAPO);
      // On commence toujours par la première image (Twitter) : on l'attend jusqu'à 0,8 s.
      const attendPremiere = vue === -1 && vues.length && !prete(vues[0]) && ecoule < 800;
      if (pas !== dernierPas && vues.length && !attendPremiere) {
        dernierPas = pas;
        for (let i = 1; i <= vues.length; i++) {
          const k = (vue + i) % vues.length;
          if (prete(vues[k])) {
            // Fondu enchaîné : l'image courante passe dessous (« précédente »), la nouvelle apparaît par-dessus.
            diapo.querySelector(".est-precedente")?.classList.remove("est-precedente");
            vues[vue]?.classList.replace("est-active", "est-precedente");
            vues[k].classList.add("est-active");
            vue = k;
            break;
          }
        }
      }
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
      // Titre qui s'écrit lettre à lettre (1,1 s → 2,9 s)
      const n = Math.round(borne(0, 1, (ecoule - 1100) / 1800) * TEXTE.length);
      if (titre.textContent.length !== n) titre.textContent = TEXTE.slice(0, n);
      requestAnimationFrame(image);
    };
    requestAnimationFrame(image);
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
  return { noeud, changer };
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
  const sections = annees.map((a) =>
    el("section", { class: "annee", id: `annee-${a}`, "data-annee": a, "aria-labelledby": `titre-${a}` },
      el("div", { class: "annee__scene" },
        el("h3", { class: "annee__titre", id: `titre-${a}`, tabindex: "-1" }, String(a)),
        el("div", { class: "annee__fenetre" },
          el("ol", { class: "annee__piste" }, parAnnee.get(a).map((inv) => carteInvention(inv, k++, sallesParId.get(inv.salle_id), tousCredits, listeCredits))),
        ),
      ),
    ),
  );
  conteneur.replaceChildren(
    el("div", { class: "frise__calque" }, el("div", { class: "frise__collant" }, index, grande.noeud)),
    el("div", { class: "frise__annees" }, sections),
  );
  return { conteneur, sections, index, grande };
}

// ───────────── Défilement : vertical entre années, horizontal dans l'année [AMP] ─────────────
function animerFrise({ conteneur, sections, index, grande }) {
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
    // Pendant le passage d'une année à l'autre (une section entre ou sort de l'écran), la grande année s'efface :
    // elle ne réapparaît qu'une fois la nouvelle année calée, sans jamais croiser les images.
    const enTransition = mesures.some((m) => {
      const haut = m.haut - scrollY;
      return haut > 1 && haut < innerHeight - 1;
    });
    grande.noeud.classList.toggle("est-masquee", enTransition);
    const annee = active.s.dataset.annee;
    if (annee !== anneeCourante) {
      liensIndex.get(anneeCourante)?.classList.remove("est-courante");
      liensIndex.get(anneeCourante)?.querySelector("a").removeAttribute("aria-current");
      liensIndex.get(annee)?.classList.add("est-courante");
      liensIndex.get(annee)?.querySelector("a").setAttribute("aria-current", "true");
      anneeCourante = annee;
      grande.changer(annee);
    }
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
    scrollTo({ top: cible.getBoundingClientRect().top + scrollY, behavior: "smooth" });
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

// ───────────── Démarrage ─────────────
const hero = document.querySelector(".hero");
const avecIntro = racine.classList.contains("avec-intro");
if (avecIntro) hero?.classList.add("est-cachee");
const frisePrete = construireFrise();
// credits.json sert à choisir les images du diaporama ; on ne l'attend pas plus de 400 ms.
const creditsIntro = avecIntro ? await Promise.race([credits(), new Promise((r) => setTimeout(() => r(null), 400))]) : null;
const introFinie = jouerIntro(creditsIntro);
// Grand « 40 » en photos derrière le titre [KAT scene-header] : première image de chaque invention illustrée.
credits().then((tous) => {
  const urls = Object.keys(tous ?? {}).filter((id) => /^inv-\d{4}-\d{2}$/.test(id)).sort()
    .map((id) => sourcesImage(id, tous)[0]?.src).filter(Boolean);
  if (hero && urls.length) animerVingt(hero, urls, introFinie);
}).catch(() => {});
await introFinie;
requestAnimationFrame(() => hero?.classList.remove("est-cachee"));
// Fin de l'intro : on ramène le focus au début du contenu.
if (avecIntro && (!document.activeElement || document.activeElement === document.body)) {
  document.getElementById("principal").focus({ preventScroll: true });
}
const frise = await frisePrete;
if (frise) {
  animerFrise(frise);
  // Lien entrant du type /#annee-2010 (ex. « Retour à 2010 » sur une fiche) : la section n'existait pas au chargement.
  const cible = /^#annee-\d{4}$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  if (cible) scrollTo({ top: cible.getBoundingClientRect().top + scrollY, behavior: "instant" });
}
