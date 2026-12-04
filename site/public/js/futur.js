// Le Pari 2046 (anticipation / fiction, 2027-2046) — défi CGI (« All in sur l'expérience utilisateur »).
// Jeu narratif ultra-minimaliste centré sur 1 colonne (sans images, sans cotes, sans traits) :
// 1 seule vraie Histoire canonique (2029 → 2046), 3 points de vie, pilule All-in (×2 pts / -2 vies),
// grands contextes au scroll mot par mot, timer « Les souvenirs s'effacent » (25 s, Pause/+15 s),
// Game Over « Mémoire effacée », fin unique 2046 et analyse IA DocAgent.
// Texte des données inséré via textContent uniquement (el()).
import { api, el } from "./musee.js";
import { sprite, SPRITES_CRISES, transitionBlocs, confettis, compterScore, formatScore, immobile } from "./pixels.js";

const DOCAGENT_RUN = "https://musee-docagent.vercel.app/api/docagent/run";
const NUMEROS = ["01", "02", "03"];
const VIES_MAX = 3;
const DUREE_DECISION = 25;

// La seule véritable Histoire canonique de 2029 à 2046.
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
  "epoque-4": {
    id: "c4-humain",
    pontSuivant: "",
  },
};

const $ = (id) => document.getElementById(id);
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const finPeriode = (ep) => Number(String(ep.periode).split(/[-–]/).at(-1));
const aLaCrise = (t) => (/^le\s/i.test(t) ? `au ${t.slice(3)}` : /^les\s/i.test(t) ? `aux ${t.slice(4)}` : `à ${t.charAt(0).toLowerCase()}${t.slice(1)}`);
const formatTemps = (s) => {
  const n = Math.max(0, Math.ceil(s));
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
};

let nettoyerScroll = null;
function arreterScrollRecit() {
  if (nettoyerScroll) { nettoyerScroll(); nettoyerScroll = null; }
}
let nettoyerTimer = null;
function arreterTimer() {
  if (nettoyerTimer) { nettoyerTimer(); nettoyerTimer = null; }
}

const jeu = {
  epoques: [],
  tronc: [],
  vies: VIES_MAX,
  score: 0,
  allIn: false,
  index: 0,
  vue: "chargement", // "ouverture" | "crise" | "suite" | "fin" | "gameover"
  resultats: [],
  actionSuite: null,
  toggleAllIn: null,
  scoreAffiche: 0,
};

// Mnémo, le robot pixel qui réagit aux choix (décoratif, aria-hidden).
function scenePixel(...sprites) {
  return el("div", { class: "pixel-scene", "aria-hidden": "true" }, ...sprites.map((s) => s.el));
}
const spriteCrise = (i, options) => sprite(SPRITES_CRISES[i % SPRITES_CRISES.length], options);

// Confettis depuis un élément, une fois l'écran posé.
function confettisDepuis(noeud, options = {}) {
  requestAnimationFrame(() => {
    const r = noeud.getBoundingClientRect();
    confettis({ x: r.left + r.width / 2, y: r.top + r.height / 2, ...options });
  });
}

function vraieCarte(ep) {
  const canonId = CANON[ep.id]?.id;
  return ep.cartes.find((c) => c.id === canonId) ?? ep.cartes[0];
}

function motsAnimes(phrase, depart = 0, italique = false) {
  const noeuds = [];
  const mots = phrase.split(" ");
  mots.forEach((m, idx) => {
    noeuds.push(el("span", { class: "mot", style: `--i: ${depart + idx}` }, italique ? el("em", {}, m) : m));
    if (idx < mots.length - 1) noeuds.push(" ");
  });
  return noeuds;
}

function creerCoeur(plein, vientDePerdre = false) {
  const etat = vientDePerdre ? "brise" : plein ? "plein" : "vide";
  return sprite("coeur", { taille: 2, etat, entree: false, classe: "coeur" }).el;
}

function majHud(visible = true, etapeTexte = "", viesPerdues = 0) {
  const hud = $("hud");
  hud.hidden = !visible;
  $("jeu").classList.toggle("est-crise", jeu.vue === "crise");
  if (!visible) return;

  const coeurs = Array.from({ length: VIES_MAX }, (_, idx) => {
    const plein = idx < jeu.vies;
    const perduMaintenant = !plein && viesPerdues > 0 && idx < jeu.vies + viesPerdues;
    return creerCoeur(plein, perduMaintenant);
  });
  $("vies").replaceChildren(...coeurs, el("span", { class: "visuellement-cache" }, `${jeu.vies} vies sur ${VIES_MAX}`));
  $("hud-etape").textContent = etapeTexte;
  const affiche = $("hud-score-val");
  const gain = jeu.score - jeu.scoreAffiche;
  compterScore(affiche, jeu.scoreAffiche, jeu.score);
  if (gain > 0 && !immobile()) {
    const bonus = el("span", { class: "hud__bonus", "aria-hidden": "true" }, `+${gain}`);
    bonus.addEventListener("animationend", () => bonus.remove());
    $("hud-score").append(bonus);
  }
  jeu.scoreAffiche = jeu.score;
  $("hud-score-lu").textContent = `${jeu.score} points`;
}

/* ───────────── Prologue épuré centré ───────────── */
function afficherOuverture() {
  arreterScrollRecit();
  arreterTimer();
  jeu.vue = "ouverture";
  jeu.actionSuite = () => demarrer(true);
  jeu.toggleAllIn = null;
  majHud(false);

  const p1 = "De 2006 à 2026, l'Humanité a prouvé de quoi elle était capable.";
  const p2 = "De 2027 à 2046, rien n'est encore écrit. À vous d'écrire la suite.";
  const n1 = p1.split(" ").length;

  const btnEntrer = el("button", { type: "button", class: "bouton-pari" }, `Entrer dans ${jeu.epoques[0]?.crise.annee ?? 2029} →`);
  btnEntrer.addEventListener("click", () => demarrer(true));

  $("scene").replaceChildren(
    el("div", { class: "vue" },
      scenePixel(
        ...jeu.epoques.slice(0, 2).map((_, k) => spriteCrise(k, { taille: 3, classe: "pixel--crise" })),
        sprite("robot", { taille: 4, etat: "repos" }),
        ...jeu.epoques.slice(2, 4).map((_, k) => spriteCrise(k + 2, { taille: 3, classe: "pixel--crise" })),
      ),
      el("h2", { class: "ouverture__recit" },
        ...motsAnimes(p1, 0, false),
        " ",
        ...motsAnimes(p2, n1 + 1, true),
      ),
      el("p", { class: "ouverture__contexte" },
        "Quatre crises ont failli briser le monde entre 2029 et 2043. Vous avez 3 points de vie pour retrouver les véritables inventions qui ont sauvé l'Humanité avant que les souvenirs ne s'effacent.",
      ),
      el("div", { class: "ouverture__actions" }, btnEntrer),
      el("p", { class: "ouverture__actions" }, el("a", { class: "fin__lien-salles", href: "/futur-recit.html" }, "Lire tout le scénario sans jouer →")),
    ),
  );
}

/* ───────────── Boucle de jeu : 4 crises en 1 colonne centrée ───────────── */
function demarrer(focus = true) {
  arreterScrollRecit();
  arreterTimer();
  jeu.vies = VIES_MAX;
  jeu.score = 0;
  jeu.allIn = false;
  jeu.index = 0;
  jeu.resultats = [];
  jeu.actionSuite = null;
  jeu.scoreAffiche = 0;
  transitionBlocs(() => afficherCrise(0, focus));
}

function afficherCrise(i, focus = true) {
  arreterScrollRecit();
  arreterTimer();
  const ep = jeu.epoques[i];
  jeu.index = i;
  jeu.vue = "crise";
  jeu.allIn = false;
  jeu.actionSuite = null;
  majHud(true, `${ep.crise.annee} · ${i + 1} / ${jeu.epoques.length}`);
  scrollTo({ top: 0, behavior: "instant" });

  // 1. Grand contexte au scroll mot par mot (continuité de la vraie Histoire)
  const pont = i > 0 ? CANON[jeu.epoques[i - 1].id]?.pontSuivant : "";
  const texteRecit = pont ? `${pont} ${ep.crise.texte}` : ep.crise.texte;
  const mots = texteRecit.split(" ");
  const spansMots = [];
  const contenuRecit = [];
  mots.forEach((m, idx) => {
    const s = el("span", { class: "crise-recit__mot" }, m);
    spansMots.push(s);
    contenuRecit.push(s);
    if (idx < mots.length - 1) contenuRecit.push(" ");
  });

  const blocDecision = el("div", { class: "crise-decision", id: `decision-${ep.id}` });
  const btnScrollez = el("button", { type: "button", class: "crise-recit__suite" }, "À votre avis, qu'est-ce qui a sauvé l'Humanité ? ↓");
  btnScrollez.addEventListener("click", () => {
    blocDecision.scrollIntoView({ behavior: mouvementReduit.matches ? "instant" : "smooth", block: "start" });
  });

  const repere = el("p", { class: "crise-recit__repere", tabindex: "-1" },
    el("span", { class: "crise-recit__annee" }, String(ep.crise.annee)),
    el("span", { class: "visuellement-cache" }, " · "),
    el("span", { class: "crise-recit__nom" }, ep.crise.titre));
  const robot = sprite("robot", { taille: 3, etat: "repos" });
  const blocRecit = el("div", { class: "crise-recit" },
    el("div", { class: "crise-recit__collant" },
      el("div", { class: "crise-recit__haut" }, scenePixel(spriteCrise(i, { taille: 4 })), repere),
      el("p", { class: "crise-recit__texte" }, contenuRecit),
      btnScrollez,
    ),
  );

  // 2. Timer 25 s + pilule All-in (déclenché quand le choix entre à l'écran)
  let total = DUREE_DECISION, restant = DUREE_DECISION, enPause = false, demarre = false, intervalle = 0, observateur = null;
  const tempsEl = el("span", { class: "memoire__temps" }, formatTemps(restant));
  const barreEl = el("span", { class: "memoire__barre", style: "width: 100%" });
  const btnPause = el("button", { type: "button", class: "pilule-btn", "aria-pressed": "false" }, "Pause");
  const btnPlus = el("button", { type: "button", class: "pilule-btn", "aria-label": "Ajouter 15 secondes" }, "+15 s");
  const btnAllIn = el("button", { type: "button", class: "pilule-btn pilule-btn--allin", "aria-pressed": "false" }, "All-in");
  const noteMise = el("p", { class: "mise__note" }, "Mise normale · +100 pts si juste · -1 vie si erreur");

  const majTimerUI = () => {
    tempsEl.textContent = formatTemps(restant);
    barreEl.style.width = `${Math.max(0, Math.min(100, (restant / total) * 100)).toFixed(1)}%`;
    const effacement = demarre && !enPause && restant <= 6 && restant > 0;
    blocDecision.classList.toggle("est-effacement", effacement);
    robot.etat(effacement ? "panique" : "repos");
  };
  btnPause.addEventListener("click", () => {
    enPause = !enPause;
    btnPause.setAttribute("aria-pressed", String(enPause));
    btnPause.textContent = enPause ? "Reprendre" : "Pause";
    majTimerUI();
  });
  btnPlus.addEventListener("click", () => {
    restant = Math.min(99, restant + 15);
    total = Math.max(total, restant);
    majTimerUI();
  });
  const basculerAllIn = () => {
    jeu.allIn = !jeu.allIn;
    btnAllIn.setAttribute("aria-pressed", String(jeu.allIn));
    btnAllIn.textContent = jeu.allIn ? "All-in ×2" : "All-in";
    noteMise.classList.toggle("est-allin", jeu.allIn);
    noteMise.textContent = jeu.allIn
      ? "All-in activé · +200 pts si juste · -2 vies si erreur"
      : "Mise normale · +100 pts si juste · -1 vie si erreur";
  };
  btnAllIn.addEventListener("click", basculerAllIn);
  jeu.toggleAllIn = basculerAllIn;

  const lancerTimer = () => {
    if (demarre) return;
    demarre = true;
    intervalle = setInterval(() => {
      if (enPause || document.documentElement.classList.contains("menu-ouvert")) return;
      restant = Math.max(0, +(restant - 0.25).toFixed(2));
      majTimerUI();
      if (restant <= 0) {
        arreterTimer();
        choisir(i, null, { impose: true });
      }
    }, 250);
  };
  if (typeof IntersectionObserver !== "undefined") {
    observateur = new IntersectionObserver((entrees) => {
      if (entrees.some((e) => e.isIntersecting)) {
        observateur.disconnect();
        observateur = null;
        lancerTimer();
      }
    }, { threshold: 0.35 });
    observateur.observe(blocDecision);
  } else {
    lancerTimer();
  }
  nettoyerTimer = () => {
    if (intervalle) clearInterval(intervalle);
    if (observateur) observateur.disconnect();
    blocDecision.classList.remove("est-effacement");
  };

  const barreJeu = el("div", { class: "barre-jeu", role: "timer", "aria-label": "Temps restant pour décider" },
    el("div", { class: "barre-jeu__ligne" },
      el("p", { class: "memoire__label" }, el("span", {}, "Les souvenirs s'effacent ·"), tempsEl),
      el("div", { class: "barre-jeu__controles" }, btnPause, btnPlus, btnAllIn),
    ),
    el("span", { class: "memoire__rail", "aria-hidden": "true" }, barreEl),
  );

  // 3. Grande question + 3 choix doux arrondis
  const grandeQuestion = el("h2", { class: "crise__grande-question", tabindex: "-1" }, "À votre avis, qu'est-ce qui a sauvé l'Humanité ?");
  const liste = el("ol", { class: "choix", "aria-label": ep.question },
    ep.cartes.map((carte, k) => {
      const btn = el("button", { type: "button", class: "choix__btn", "data-index": String(k) },
        el("span", { class: "choix__num", "aria-hidden": "true" }, NUMEROS[k]),
        el("span", { class: "choix__corps" },
          el("span", { class: "choix__titre" }, carte.titre),
          el("span", { class: "choix__resume" }, carte.resume),
        ),
        el("span", { class: "choix__fleche", "aria-hidden": "true" }, "→"),
      );
      btn.addEventListener("click", () => choisir(i, carte));
      return el("li", { class: "choix__item", style: `--k: ${k}` }, btn);
    }),
  );

  blocDecision.append(
    el("div", { class: "vue" },
      barreJeu,
      scenePixel(robot),
      grandeQuestion,
      el("p", { class: "crise__question" }, ep.question),
      noteMise,
      liste,
    ),
  );

  $("scene").replaceChildren(blocRecit, blocDecision);

  // Révélation progressive des mots au fil du scroll
  if (mouvementReduit.matches) {
    spansMots.forEach((s) => s.style.setProperty("--p", "1"));
    btnScrollez.style.setProperty("--suite-p", "1");
  } else {
    let raf = 0;
    const majMots = () => {
      raf = 0;
      const rect = blocRecit.getBoundingClientRect();
      const plage = Math.max(1, blocRecit.offsetHeight - innerHeight);
      const p = Math.min(1, Math.max(0, -rect.top / plage));
      const n = spansMots.length;
      spansMots.forEach((s, idx) => {
        const debut = (idx / n) * 0.82;
        const fin = debut + 0.18;
        const v = Math.min(1, Math.max(0, (p - debut) / (fin - debut)));
        s.style.setProperty("--p", (0.14 + v * 0.86).toFixed(3));
      });
      const vSuite = Math.min(1, Math.max(0, (p - 0.65) / 0.35));
      btnScrollez.style.setProperty("--suite-p", (0.35 + vSuite * 0.65).toFixed(3));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(majMots); };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    majMots();
    nettoyerScroll = () => {
      if (raf) cancelAnimationFrame(raf);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }
  if (focus) repere.focus({ preventScroll: true });
}

function choisir(i, carte, { impose = false } = {}) {
  if (jeu.resultats[i]) return;
  arreterTimer();
  arreterScrollRecit();
  jeu.toggleAllIn = null;

  const ep = jeu.epoques[i];
  const canon = vraieCarte(ep);
  const juste = !impose && carte?.id === canon.id;
  const allIn = jeu.allIn;
  let perte = 0, gain = 0;

  if (juste) {
    gain = allIn ? 200 : 100;
    jeu.score += gain;
  } else {
    perte = allIn ? 2 : 1;
    jeu.vies = Math.max(0, jeu.vies - perte);
  }
  jeu.resultats[i] = { trouve: juste, choixId: carte?.id ?? null, choixTitre: carte?.titre ?? null, impose, allIn };

  transitionBlocs(() => {
    if (jeu.vies <= 0) afficherGameOver(i, carte, { impose, perte, canon });
    else afficherSuite(i, carte, { juste, impose, gain, perte, allIn, canon });
  });
}

function afficherSuite(i, carte, { juste, impose, gain, perte, allIn, canon }) {
  const ep = jeu.epoques[i];
  jeu.vue = "suite";
  const debut = ep.crise.annee + 1, fin = finPeriode(ep);
  const suites = jeu.tronc.filter((inv) => inv.annee >= debut && inv.annee <= fin).slice(0, 2);
  const derniere = i === jeu.epoques.length - 1;
  const suivant = () => transitionBlocs(derniere ? () => afficherFin() : () => afficherCrise(i + 1, true));
  jeu.actionSuite = suivant;

  majHud(true, `${ep.crise.annee} · ${i + 1} / ${jeu.epoques.length}`, perte);
  scrollTo({ top: 0, behavior: "instant" });

  const libelleVerdict = juste
    ? (allIn ? `All-in réussi · +${gain} pts` : `Souvenir retrouvé · +${gain} pts`)
    : impose
      ? `Temps écoulé · -${perte} ${perte > 1 ? "vies" : "vie"}`
      : allIn
        ? `All-in manqué · -${perte} vies`
        : "Faux souvenir · -1 vie";

  const accroche = juste
    ? `La véritable histoire de ${ep.crise.annee} est intacte :`
    : impose
      ? `Le temps a effacé le souvenir de ${ep.crise.annee}, mais l'Histoire continue. Voici ce qui a réellement sauvé le monde :`
      : `Ce n'était pas « ${carte.titre} » — mais l'Histoire continue. Voici ce qui a réellement sauvé ${ep.crise.annee} :`;

  const titre = el("h2", { class: "conseq__titre", tabindex: "-1" }, `${canon.titre} a répondu ${aLaCrise(ep.crise.titre)}.`);
  const btnSuite = el("button", { type: "button", class: "bouton-pari" },
    derniere ? "Découvrir 2046 →" : `Continuer l'histoire (${jeu.epoques[i + 1].crise.annee}) →`,
  );
  btnSuite.addEventListener("click", suivant);

  const verdict = el("p", { class: `verdict ${juste ? "est-juste" : "est-faux"}` },
    el("span", { class: "verdict__point", "aria-hidden": "true" }),
    el("span", {}, libelleVerdict),
  );
  $("scene").replaceChildren(
    el("div", { class: `vue${juste ? "" : " est-faux"}` },
      scenePixel(sprite("robot", { taille: 3, etat: juste ? "joie" : "triste", entree: false }), spriteCrise(i, { taille: 3, entree: false })),
      verdict,
      el("p", { class: "conseq__accroche" }, accroche),
      titre,
      el("p", { class: "conseq__desc" }, canon.description),
      suites.length ? el("ol", { class: "conseq__suites", "aria-label": `Inventions de ${debut} à ${fin}` },
        suites.map((inv) => el("li", {},
          el("span", { class: "conseq__an" }, String(inv.annee)),
          el("a", { class: "conseq__lien", href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre),
          el("p", {}, inv.resume),
        )),
      ) : null,
      btnSuite,
    ),
  );
  titre.focus({ preventScroll: true });
  if (juste) confettisDepuis(verdict, { n: allIn ? 48 : 28, force: allIn ? 1.2 : 0.9 });
}

/* ───────────── Game Over « Mémoire effacée » ───────────── */
function afficherGameOver(i, carte, { impose, perte, canon }) {
  const ep = jeu.epoques[i];
  jeu.vue = "gameover";
  jeu.actionSuite = () => demarrer(true);
  majHud(true, `Arrêt en ${ep.crise.annee}`, perte);
  scrollTo({ top: 0, behavior: "instant" });

  const nbTrouves = jeu.resultats.filter((r) => r.trouve).length;
  const titre = el("h2", { class: "fin__titre fin__titre--glitch", tabindex: "-1" }, el("em", {}, "Mémoire effacée."));
  const btnRejouer = el("button", { type: "button", class: "bouton-pari" }, "Rejouer depuis 2029 →");
  btnRejouer.addEventListener("click", () => demarrer(true));

  const raison = impose
    ? `Le temps s'est écoulé en ${ep.crise.annee} (${ep.crise.titre}). La véritable réponse était « ${canon.titre} ».`
    : `En ${ep.crise.annee} (${ep.crise.titre}), ce n'était pas « ${carte.titre} » mais « ${canon.titre} ».`;

  $("scene").replaceChildren(
    el("article", { class: "vue est-faux" },
      scenePixel(sprite("memoire", { taille: 4 }), sprite("robot", { taille: 3, etat: "eteint", entree: false })),
      el("p", { class: "verdict est-faux" }, el("span", { class: "verdict__point", "aria-hidden": "true" }), el("span", {}, "0 vie restante")),
      titre,
      el("p", { class: "fin__texte" }, `Vos 3 points de vie sont épuisés avant 2046. ${raison}`),
      el("ul", { class: "bilan" },
        el("li", {}, el("span", { class: "bilan__label" }, "Souvenirs retrouvés"), el("span", { class: "bilan__val" }, `${nbTrouves} / ${jeu.epoques.length}`)),
        el("li", {}, el("span", { class: "bilan__label" }, "Score"), el("span", { class: "bilan__val" }, `${jeu.score} pts`)),
        el("li", {}, el("span", { class: "bilan__label" }, "Arrêt en"), el("span", { class: "bilan__val" }, String(ep.crise.annee))),
      ),
      el("div", { class: "fin__actions" },
        btnRejouer,
        el("a", { class: "fin__lien-salles", href: "/salles.html" }, "Explorer les salles →"),
        el("a", { class: "fin__lien-salles", href: "/futur-recit.html" }, "Lire tout le scénario sans jouer →"),
      ),
    ),
  );
  titre.focus({ preventScroll: true });
}

/* ───────────── Fin unique 2046 + Analyse IA DocAgent ───────────── */
function syntheseLocale(nbTrouves) {
  const recit = jeu.epoques.map((ep) => `${ep.crise.annee} (${vraieCarte(ep).titre})`).join(", ");
  const perf = nbTrouves === jeu.epoques.length
    ? "Sans-faute remarquable : vous avez restitué toute la chronologie de 2029 à 2043."
    : `Vous avez retrouvé ${nbTrouves} souvenir${nbTrouves > 1 ? "s" : ""} sur ${jeu.epoques.length} et atteint 2046 avec ${jeu.vies} vie${jeu.vies > 1 ? "s" : ""} restante${jeu.vies > 1 ? "s" : ""} (${jeu.score} pts).`;
  return `Dans cette anticipation (fiction), la véritable Histoire relie ${recit}. ${perf} En 2046, le musée fête ses 40 ans en rappelant que l'ingéniosité humaine ne cède jamais face aux crises.`;
}

async function analyserParcoursIA(nbTrouves, bouton, zone) {
  bouton.disabled = true;
  bouton.textContent = "Analyse en cours…";
  zone.hidden = false;
  zone.replaceChildren(
    el("span", { class: "fin__ia-meta" }, "DocAgent · Analyse de votre parcours"),
    el("span", {}, "Analyse de votre partie par DocAgent…"),
  );

  const documentTexte = [
    "Parcours joué dans Le Pari 2046 (anticipation / fiction) du Musée des réussites de l'Humanité :",
    ...jeu.epoques.map((ep, i) => {
      const r = jeu.resultats[i];
      const canon = vraieCarte(ep);
      return `- ${ep.crise.annee} (${ep.crise.titre}) : vraie solution « ${canon.titre} » — joueur : ${r.trouve ? "trouvé" : (r.impose ? "temps écoulé" : `parié sur « ${r.choixTitre} »`)}${r.allIn ? " [All-in]" : ""}.`;
    }),
    `Bilan final 2046 : ${nbTrouves}/${jeu.epoques.length} souvenirs retrouvés, ${jeu.vies}/${VIES_MAX} vies restantes, ${jeu.score} points.`,
  ].join("\n");

  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), 22000);
  try {
    const rep = await fetch(DOCAGENT_RUN, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controleur.signal,
      body: JSON.stringify({
        document: documentTexte,
        instruction: "Fais un retour personnalisé en 3 phrases courtes maximum sur le parcours du joueur (ses bons paris, ses prises de risque All-in) et sur l'histoire de 2029 à 2046, en rappelant que c'est une anticipation (fiction).",
        mode: "synthese",
      }),
    });
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    const data = await rep.json();
    const texte = data?.synthese?.resumeExecutif || data?.resumeSynthese || data?.synthese?.pointsCles?.slice(0, 2).join(" ");
    if (!texte) throw new Error("Réponse vide");
    zone.replaceChildren(
      el("span", { class: "fin__ia-meta" }, "DocAgent · Analyse IA (anticipation / fiction)"),
      el("span", {}, texte),
    );
    bouton.textContent = "Analyse IA affichée";
  } catch {
    zone.replaceChildren(
      el("span", { class: "fin__ia-meta" }, "Synthèse de votre parcours (anticipation / fiction)"),
      el("span", {}, syntheseLocale(nbTrouves)),
    );
    bouton.textContent = "Analyser à nouveau";
    bouton.disabled = false;
  } finally {
    clearTimeout(minuterie);
  }
}

function afficherFin() {
  arreterScrollRecit();
  arreterTimer();
  jeu.vue = "fin";
  jeu.actionSuite = null;
  majHud(true, "2046 · Fin");
  scrollTo({ top: 0, behavior: "instant" });

  const nbTrouves = jeu.resultats.filter((r) => r.trouve).length;
  const titre = el("h2", { class: "fin__titre", tabindex: "-1" },
    el("em", {}, "2046"),
    " — L'Humanité a tenu bon.",
  );

  const zoneIA = el("div", { class: "fin__ia", "aria-live": "polite", hidden: "" });
  const btnIA = el("button", { type: "button", class: "bouton-pari bouton-pari--secondaire" }, "Analyser mon parcours avec l'IA");
  btnIA.addEventListener("click", () => analyserParcoursIA(nbTrouves, btnIA, zoneIA));

  const btnRejouer = el("button", { type: "button", class: "bouton-pari" }, "Rejouer →");
  btnRejouer.addEventListener("click", () => demarrer(true));

  $("scene").replaceChildren(
    el("article", { class: "vue" },
      scenePixel(
        ...jeu.epoques.slice(0, 2).map((_, k) => spriteCrise(k, { taille: 3, classe: "pixel--crise" })),
        sprite("robot", { taille: 4, etat: "joie" }),
        ...jeu.epoques.slice(2, 4).map((_, k) => spriteCrise(k + 2, { taille: 3, classe: "pixel--crise" })),
      ),
      el("p", { class: "verdict est-juste" }, el("span", { class: "verdict__point", "aria-hidden": "true" }), el("span", {}, "Mémoire préservée · 40 ans du Musée")),
      titre,
      el("p", { class: "fin__texte" },
        "Des réseaux auto-réparants de 2029 aux ateliers Lépine de 2043, en passant par les forêts-éponges et le vaccin en 48 heures : l'Humanité a traversé vingt ans de tempêtes. En 2046, vos souvenirs restent intacts.",
      ),
      el("ul", { class: "bilan" },
        el("li", {}, el("span", { class: "bilan__label" }, "Souvenirs retrouvés"), el("span", { class: "bilan__val" }, `${nbTrouves} / ${jeu.epoques.length}`)),
        el("li", {}, el("span", { class: "bilan__label" }, "Vies restantes"), el("span", { class: "bilan__val" }, `${jeu.vies} / ${VIES_MAX}`)),
        el("li", {}, el("span", { class: "bilan__label" }, "Score"), el("span", { class: "bilan__val" }, `${jeu.score} pts`)),
      ),
      el("ol", { class: "recap-histoire", "aria-label": "La véritable chronologie de 2029 à 2043" },
        jeu.epoques.map((ep, i) => {
          const r = jeu.resultats[i];
          const canon = vraieCarte(ep);
          return el("li", {},
            el("span", { class: "recap-histoire__gauche" },
              el("span", { class: "recap-histoire__an" }, String(ep.crise.annee)),
              el("span", {}, canon.titre),
            ),
            el("span", { class: `recap-histoire__etat ${r?.trouve ? "est-juste" : "est-faux"}` }, r?.trouve ? "Retrouvé" : "Révélé"),
          );
        }),
      ),
      zoneIA,
      el("div", { class: "fin__actions" },
        btnRejouer,
        btnIA,
        el("a", { class: "fin__lien-salles", href: "/salles.html" }, "Explorer les salles →"),
        el("a", { class: "fin__lien-salles", href: "/futur-recit.html" }, "Lire tout le scénario sans jouer →"),
      ),
      el("figure", { class: "fin__alliance" },
        el("img", {
          src: "/img/futur/alliance-humains-robots.webp",
          alt: "Dessin au crayon : une main robotique et une main humaine en manchette se serrent la main.",
          width: "1376", height: "768", loading: "lazy", decoding: "async",
        }),
        el("figcaption", {}, el("em", {}, "2046"), " · L'alliance des humains et des robots (anticipation, fiction)"),
      ),
    ),
  );
  titre.focus({ preventScroll: true });
  confettis({ x: innerWidth / 2, y: innerHeight * 0.3, n: 110, force: 1.35 });
}

/* ───────────── Clavier 100 % (1/2/3, A pour All-in, Entrée, R) ───────────── */
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.documentElement.classList.contains("menu-ouvert")) return;
  const tag = e.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;

  if (jeu.vue === "ouverture" && e.key === "Enter" && tag !== "A" && tag !== "BUTTON") {
    e.preventDefault();
    demarrer(true);
  } else if (jeu.vue === "crise" && (e.key === "1" || e.key === "2" || e.key === "3")) {
    const idx = Number(e.key) - 1;
    const ep = jeu.epoques[jeu.index];
    if (ep?.cartes[idx]) {
      e.preventDefault();
      choisir(jeu.index, ep.cartes[idx]);
    }
  } else if (jeu.vue === "crise" && (e.key === "a" || e.key === "A")) {
    if (jeu.toggleAllIn) {
      e.preventDefault();
      jeu.toggleAllIn();
    }
  } else if (jeu.vue === "suite" && e.key === "Enter" && tag !== "A" && tag !== "BUTTON") {
    if (jeu.actionSuite) {
      e.preventDefault();
      jeu.actionSuite();
    }
  } else if ((jeu.vue === "fin" || jeu.vue === "gameover") && (e.key === "r" || e.key === "R")) {
    e.preventDefault();
    demarrer(true);
  }
});

async function init() {
  try {
    const [epoques, tronc] = await Promise.all([
      api("/futur/epoques"),
      api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee)),
    ]);
    jeu.epoques = epoques;
    jeu.tronc = tronc;
    afficherOuverture();
  } catch (e) {
    $("scene").replaceChildren(el("p", { class: "message", role: "alert" }, `Impossible de charger le jeu : ${e.message}`));
  }
}

init();
