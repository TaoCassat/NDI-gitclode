// Le Pari 2046 (anticipation / fiction, 2027-2046) — défi CGI (« All in sur l'expérience utilisateur »).
// Jeu narratif centré sur 1 colonne : 1 seule vraie Histoire canonique (2029 → 2046), 3 points de vie,
// pilule All-in (×2 pts / -2 vies), timer « Les souvenirs s'effacent » (25 s, Pause/+15 s).
// Couche casino (js/futur-casino.js, sans argent réel) : jetons gagnés en lisant les fiches, croupier IA
// (DocAgent) qui donne un indice ou bluffe, cotes, mode aléatoire tiré à la roulette, sons coupés par
// défaut, code secret. La fin affichée vient de POST /api/futur/fin (règle §4.5 du cahier des charges).
// Texte des données inséré via textContent uniquement (el()).
import { api, el, badgeNature } from "./musee.js";
import { sprite, SPRITES_CRISES, transitionBlocs, confettis, compterScore, formatScore, immobile } from "./pixels.js";
import {
  jouer, sonActif, basculerSon, consulterCroupier, analyserPartie, PISTES,
  tournerRoulette, REGLE_NORMALE, melanger, codeSecret,
} from "./futur-casino.js";

const NUMEROS = ["01", "02", "03"];
const VIES_MAX = 3;
const JETONS_MAX = 9;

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
  jetons: REGLE_NORMALE.jetons,
  regle: REGLE_NORMALE,   // règle de la partie (le mode aléatoire en tire une à la roulette)
  aleatoire: false,
  croupier: null,         // conseil du croupier pour la crise en cours
  consulter: null,        // raccourci clavier C
  fichesLues: new Set(),  // une fiche lue = +1 jeton, une seule fois
  jackpot: false,
};

/** Ajoute ou retire des jetons (jamais d'argent réel) et met à jour le HUD. */
function changerJetons(delta) {
  jeu.jetons = Math.max(0, Math.min(JETONS_MAX, jeu.jetons + delta));
  const zone = $("hud-jetons");
  if (!zone) return;
  const piece = sprite("jeton", { taille: 2, etat: delta > 0 ? "gagne" : "base", entree: false });
  zone.replaceChildren(piece.el, el("span", { class: "hud__jetons-val" }, String(jeu.jetons)),
    el("span", { class: "visuellement-cache" }, ` jeton${jeu.jetons > 1 ? "s" : ""}`));
  if (delta > 0) jouer("jeton");
}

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
  if (!$("hud-jetons").childElementCount) changerJetons(0);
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

  const annee0 = jeu.epoques[0]?.crise.annee ?? 2029;
  // Deux façons de jouer, côte à côte et bien séparées : classique ou roulette.
  const btnEntrer = el("button", { type: "button", class: "bouton-pari" }, `Jouer en classique →`);
  btnEntrer.addEventListener("click", () => lancer());
  const modeClassique = el("section", { class: "mode", "aria-labelledby": "mode-classique" },
    el("p", { class: "mode__num", "aria-hidden": "true" }, "01"),
    el("h3", { class: "mode__titre", id: "mode-classique" }, "Partie ", el("em", {}, "classique")),
    el("p", { class: "mode__texte" }, `Les règles de base : 3 vies, 25 secondes par crise, 2 jetons pour le croupier IA. On commence en ${annee0}.`),
    btnEntrer);

  const btnTuto = el("button", { type: "button", class: "fin__lien-salles tuto__revoir" }, "Comment jouer ?");
  btnTuto.addEventListener("click", () => transitionBlocs(() => afficherTuto(null)));

  // Mode aléatoire : la roulette tire une règle, les cartes sont mélangées.
  const rouleau = el("p", { class: "mode__rouleau", "aria-hidden": "true" }, "? ? ?");
  const annonce = el("span", { class: "visuellement-cache", role: "status" });
  const texteRoulette = el("p", { class: "mode__texte" },
    "La roulette tire une règle surprise : croupier honnête ou filou, chrono éclair, banque généreuse. Cartes mélangées.");
  const btnRoulette = el("button", { type: "button", class: "bouton-pari bouton-pari--secondaire" }, "Lancer la roulette");
  let tiree = null;
  btnRoulette.addEventListener("click", async () => {
    if (tiree) { lancer(tiree); return; }
    btnRoulette.disabled = true;
    btnRoulette.textContent = "La roulette tourne…";
    tiree = await tournerRoulette((nom) => { rouleau.textContent = nom; }, immobile());
    btnRoulette.disabled = false;
    rouleau.textContent = tiree.nom;
    rouleau.classList.add("est-tire");
    texteRoulette.textContent = tiree.detail;
    btnRoulette.textContent = "Jouer avec cette règle →";
    btnRoulette.classList.remove("bouton-pari--secondaire");
    annonce.textContent = `La roulette a tiré : ${tiree.nom}. ${tiree.detail}`;
    jouer("mise");
    btnRoulette.focus();
  });
  const modeRoulette = el("section", { class: "mode mode--roulette", "aria-labelledby": "mode-roulette" },
    el("p", { class: "mode__num", "aria-hidden": "true" }, "02"),
    el("h3", { class: "mode__titre", id: "mode-roulette" }, "Partie ", el("em", {}, "roulette")),
    rouleau, texteRoulette, btnRoulette, annonce);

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
        "Quatre crises ont failli briser le monde entre 2029 et 2043. Retrouvez les inventions qui ont sauvé l'Humanité, avec l'aide (ou les bluffs) d'un croupier IA. Choisissez votre partie :",
      ),
      el("div", { class: "modes" }, modeClassique, el("p", { class: "modes__ou", "aria-hidden": "true" }, "ou"), modeRoulette),
      el("p", { class: "ouverture__actions" }, btnTuto,
        el("a", { class: "fin__lien-salles", href: "/futur-recit.html" }, "Lire tout le scénario sans jouer →")),
    ),
  );
}

/* ───────────── Tuto : 4 cartes avant la première partie (comme dans tout jeu) ───────────── */
const CLE_TUTO = "pari2046-tuto-vu";
const tutoVu = () => { try { return localStorage.getItem(CLE_TUTO) === "1"; } catch { return false; } };

/** Lance une partie ; la toute première fois, le tuto passe avant. */
function lancer(regle = null) {
  if (tutoVu()) demarrer(true, regle);
  else transitionBlocs(() => afficherTuto(regle));
}

function afficherTuto(regle = null, etape = 0) {
  arreterScrollRecit();
  arreterTimer();
  majHud(false);
  jeu.vue = "tuto";
  const r = regle ?? REGLE_NORMALE;
  const ETAPES = [
    {
      visuel: () => [creerCoeur(true), creerCoeur(true), creerCoeur(true)],
      titre: "3 vies, 4 crises",
      texte: `À chaque crise, choisissez la carte qui a vraiment sauvé l'Humanité. Bonne réponse : +${100 + r.bonus} points. Erreur : -1 vie. Vous avez ${r.duree} secondes.`,
    },
    {
      visuel: () => [el("span", { class: "tuto__pilule" }, "All-in")],
      titre: "All-in : quitte ou double",
      texte: "Le bouton All-in, au-dessus des cartes, double les points… mais une erreur coûte alors 2 vies. Touche A.",
    },
    {
      visuel: () => [sprite("robot", { taille: 3, etat: "repos" }).el, sprite("jeton", { taille: 3, entree: false }).el],
      titre: "Le croupier IA",
      texte: `Juste au-dessus des cartes, payez 1 jeton pour un indice de l'IA (touche C). Elle ne donne jamais la réponse et dit vrai ${r.bluff === 0 ? "à chaque fois" : r.bluff >= 0.5 ? "1 fois sur 2" : "2 fois sur 3"} : elle peut bluffer.`,
    },
    {
      visuel: () => [sprite("jeton", { taille: 3, etat: "gagne", entree: false }).el],
      titre: "Apprendre rapporte des jetons",
      texte: `Vous commencez avec ${r.jetons} jetons. Après chaque crise, lisez une fiche d'invention : +1 jeton. Aucun argent réel.`,
    },
  ];
  const e = ETAPES[etape];
  const derniere = etape === ETAPES.length - 1;
  const finir = () => {
    try { localStorage.setItem(CLE_TUTO, "1"); } catch { /* rien */ }
    demarrer(true, regle);
  };
  const suivant = () => (derniere ? finir() : afficherTuto(regle, etape + 1));
  jeu.actionSuite = suivant;
  jeu.passerTuto = finir;

  const titre = el("h2", { class: "tuto__titre", tabindex: "-1" }, e.titre);
  const btnSuivant = el("button", { type: "button", class: "bouton-pari" }, derniere ? "C'est parti →" : "Suivant →");
  btnSuivant.addEventListener("click", suivant);
  const btnPasser = el("button", { type: "button", class: "lien-texte" }, "Passer le tuto");
  btnPasser.addEventListener("click", finir);
  const points = el("ol", { class: "tuto__points", "aria-label": `Étape ${etape + 1} sur ${ETAPES.length}` },
    ETAPES.map((_, k) => el("li", { class: k === etape ? "est-actif" : "", "aria-current": k === etape ? "step" : null })));

  $("scene").replaceChildren(
    el("div", { class: "vue tuto" },
      el("p", { class: "tuto__surtitre" }, `Comment jouer · ${etape + 1} / ${ETAPES.length}`),
      el("div", { class: "tuto__visuel", "aria-hidden": "true" }, ...e.visuel()),
      titre,
      el("p", { class: "tuto__texte" }, e.texte),
      points,
      el("div", { class: "ouverture__actions" }, btnSuivant, derniere ? null : btnPasser),
    ),
  );
  titre.focus({ preventScroll: true });
}

/* ───────────── Boucle de jeu : 4 crises en 1 colonne centrée ───────────── */
function demarrer(focus = true, regle = null) {
  arreterScrollRecit();
  arreterTimer();
  jeu.regle = regle ?? REGLE_NORMALE;
  jeu.aleatoire = Boolean(regle);
  jeu.vies = VIES_MAX;
  jeu.score = 0;
  jeu.allIn = false;
  jeu.index = 0;
  jeu.resultats = [];
  jeu.actionSuite = null;
  jeu.scoreAffiche = 0;
  jeu.jetons = jeu.regle.jetons;
  jeu.fichesLues = new Set();
  jeu.jackpot = false;
  $("hud-jetons")?.replaceChildren();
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
  jeu.croupier = null;
  const DUREE_DECISION = jeu.regle.duree;
  const cartes = jeu.aleatoire ? melanger(ep.cartes) : ep.cartes;
  jeu.cartesAffichees = cartes;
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
  const gainBase = () => (100 + jeu.regle.bonus) * (jeu.allIn ? 2 : 1) / (jeu.croupier?.paye === "moitie" ? 2 : 1);
  const majNote = () => {
    noteMise.classList.toggle("est-allin", jeu.allIn);
    noteMise.textContent = `${jeu.allIn ? "All-in activé" : "Mise normale"} · +${gainBase()} pts si juste · -${jeu.allIn ? 2 : 1} ${jeu.allIn ? "vies" : "vie"} si erreur`;
  };
  const basculerAllIn = () => {
    jeu.allIn = !jeu.allIn;
    btnAllIn.setAttribute("aria-pressed", String(jeu.allIn));
    btnAllIn.textContent = jeu.allIn ? "All-in ×2" : "All-in";
    majNote();
    jouer("mise");
  };
  btnAllIn.addEventListener("click", basculerAllIn);
  jeu.toggleAllIn = basculerAllIn;
  majNote();

  // Croupier IA : payé 1 jeton (ou la moitié du gain sans jeton), une fois par crise.
  // Un bloc bien visible juste au-dessus des cartes : qui il est, ce qu'il coûte, le bouton.
  const libelleCroupier = () => (jeu.jetons > 0 ? "Demander un indice · 1 jeton" : "Demander un indice · gain ÷2");
  const btnCroupier = el("button", { type: "button", class: "bouton-pari croupier__btn", "aria-describedby": `croupier-regle-${ep.id}` }, libelleCroupier());
  const corpsCroupier = el("div", { class: "croupier__corps", "aria-live": "polite" });
  const zoneCroupier = el("section", { class: "croupier", "aria-label": "Croupier IA" },
    el("div", { class: "croupier__tete" },
      scenePixel(sprite("robot", { taille: 2, etat: "repos", entree: false })),
      el("div", { class: "croupier__qui" },
        el("p", { class: "croupier__nom" }, "Le croupier IA ", el("kbd", {}, "C")),
        el("p", { class: "croupier__regle", id: `croupier-regle-${ep.id}` },
          `Il donne un indice, jamais la réponse. Il dit vrai ${jeu.regle.bluff === 0 ? "à chaque fois" : jeu.regle.bluff >= 0.5 ? "1 fois sur 2" : "2 fois sur 3"}.`)),
      btnCroupier),
    corpsCroupier);
  const consulter = async () => {
    if (jeu.croupier || jeu.resultats[i]) return;
    const paye = jeu.jetons > 0 ? "jeton" : "moitie";
    jeu.croupier = { paye, attente: true };
    if (paye === "jeton") changerJetons(-1);
    jouer("mise");
    btnCroupier.disabled = true;
    btnCroupier.textContent = "Le croupier réfléchit…";
    const pauseAvant = enPause;
    enPause = true;
    corpsCroupier.replaceChildren(el("p", { class: "croupier__texte" }, "Le croupier observe la table…"));
    const conseil = await consulterCroupier(ep, canon, { chanceBluff: jeu.regle.bluff });
    if (jeu.resultats[i] || jeu.index !== i || jeu.vue !== "crise") return;
    enPause = pauseAvant;
    jeu.croupier = { ...conseil, paye };
    btnCroupier.textContent = paye === "jeton" ? "Indice payé · 1 jeton" : "Indice payé · gain ÷2";
    majNote();
    corpsCroupier.replaceChildren(
      el("p", { class: "croupier__meta" }, conseil.source === "ia" ? "Croupier IA · DocAgent · peut bluffer" : "Croupier · indice de secours · peut bluffer"),
      el("p", { class: "croupier__texte" }, conseil.texte),
    );
    // Cotes du croupier sur chaque carte (sa favorite est cotée 1,5).
    liste.querySelectorAll(".choix__btn").forEach((btn) => {
      const k = ep.cartes.findIndex((c) => c.id === btn.dataset.id);
      const cote = conseil.cotes[k];
      btn.querySelector(".choix__cote")?.remove();
      btn.querySelector(".choix__corps").append(
        el("span", { class: `choix__cote${cote === 1.5 ? " est-favori" : ""}` }, `Cote du croupier ${String(cote).replace(".", ",")} contre 1${cote === 1.5 ? " · sa favorite" : ""}`));
    });
    majTimerUI();
  };
  const canon = vraieCarte(ep);
  btnCroupier.addEventListener("click", consulter);
  jeu.consulter = consulter;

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
    cartes.map((carte, k) => {
      const btn = el("button", { type: "button", class: "choix__btn", "data-index": String(k), "data-id": carte.id },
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
      zoneCroupier,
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

  const croupier = jeu.croupier && !jeu.croupier.attente ? jeu.croupier : null;
  jeu.consulter = null;
  if (juste) {
    gain = (100 + jeu.regle.bonus) * (allIn ? 2 : 1) / (croupier?.paye === "moitie" ? 2 : 1);
    jeu.score += gain;
    jouer("gain");
  } else {
    perte = allIn ? 2 : 1;
    jeu.vies = Math.max(0, jeu.vies - perte);
    jouer("perte");
  }
  jeu.resultats[i] = {
    trouve: juste, choixId: carte?.id ?? null, choixTitre: carte?.titre ?? null, choixAxe: carte?.axe ?? null, impose, allIn,
    croupier: croupier ? { bluff: croupier.bluff, suivi: carte?.id === croupier.cible.id } : null,
  };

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
  const r = jeu.resultats[i];
  const revelation = r.croupier
    ? el("p", { class: "croupier__revelation" },
      r.croupier.bluff
        ? `Le croupier IA bluffait${r.croupier.suivi ? ", et vous l'avez suivi" : ", et vous ne l'avez pas suivi"}. Une IA se vérifie toujours.`
        : `Le croupier IA disait vrai${r.croupier.suivi ? ", et vous l'avez écouté" : ", mais vous ne l'avez pas écouté"}.`)
    : null;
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
      revelation,
      suites.length ? el("ol", { class: "conseq__suites", "aria-label": `Inventions de ${debut} à ${fin}` },
        suites.map((inv) => el("li", {},
          el("span", { class: "conseq__an" }, String(inv.annee)),
          boutonFiche(inv),
          el("p", {}, inv.resume),
        )),
      ) : null,
      btnSuite,
    ),
  );
  titre.focus({ preventScroll: true });
  if (juste) confettisDepuis(verdict, { n: allIn ? 48 : 28, force: allIn ? 1.2 : 0.9 });
}

/* ───────────── Fiches à lire : apprendre rapporte des jetons ───────────── */
function boutonFiche(inv) {
  const deja = jeu.fichesLues.has(inv.id);
  const btn = el("button", { type: "button", class: "conseq__lien conseq__fiche" },
    inv.titre, el("span", { class: "conseq__gain" }, deja ? " · fiche lue" : " · lire la fiche, +1 jeton"));
  btn.addEventListener("click", () => ouvrirFiche(inv, btn));
  return btn;
}

let dialogueFiche = null;
async function ouvrirFiche(resume, bouton) {
  if (!dialogueFiche) {
    dialogueFiche = el("dialog", { class: "fiche-dialogue", "aria-labelledby": "fiche-titre" });
    dialogueFiche.addEventListener("click", (e) => { if (e.target === dialogueFiche) dialogueFiche.close(); });
    dialogueFiche.addEventListener("close", () => bouton?.isConnected && bouton.focus());
    document.body.append(dialogueFiche);
  }
  const fermer = el("button", { type: "button", class: "pilule-btn fiche-dialogue__fermer" }, "Fermer");
  fermer.addEventListener("click", () => dialogueFiche.close());
  dialogueFiche.replaceChildren(el("p", { class: "fiche-dialogue__texte" }, "Ouverture de la fiche…"));
  dialogueFiche.showModal();
  let inv = resume;
  try { inv = await api(`/inventions/${encodeURIComponent(resume.id)}`); } catch { /* on garde le résumé */ }
  const premiere = !jeu.fichesLues.has(inv.id);
  if (premiere) {
    jeu.fichesLues.add(inv.id);
    changerJetons(+1);
    if (bouton) bouton.querySelector(".conseq__gain").textContent = " · fiche lue";
  }
  dialogueFiche.replaceChildren(...[
    el("p", { class: "fiche-dialogue__meta" }, badgeNature(inv.nature ?? "anticipation"), el("span", {}, String(inv.annee))),
    el("h2", { class: "fiche-dialogue__titre", id: "fiche-titre" }, inv.titre),
    el("p", { class: "fiche-dialogue__texte" }, inv.description ?? inv.resume),
    inv.impact ? el("p", { class: "fiche-dialogue__impact" }, el("em", {}, "Impact"), " · ", inv.impact) : null,
    el("p", { class: "fiche-dialogue__gain", role: "status" }, premiere ? "Lecture récompensée : +1 jeton." : "Fiche déjà lue : pas de jeton cette fois."),
    el("p", { class: "fiche-dialogue__actions" }, fermer,
      el("a", { class: "lien-texte", href: `/invention.html?id=${encodeURIComponent(inv.id)}`, target: "_blank", rel: "noopener" }, "Fiche complète (nouvel onglet) →")),
  ].filter(Boolean));
  fermer.focus();
}

/* ───────────── Game Over « Mémoire effacée » ───────────── */
// Frise typographique fine des quatre crises (fin et Game Over) : année en serif italique, réponse, état.
function friseFin(jusqua = jeu.epoques.length - 1) {
  return el("ol", { class: "frise-fin", "aria-label": "La véritable chronologie, de 2029 à 2043" },
    jeu.epoques.map((ep, i) => {
      const r = jeu.resultats[i];
      const etat = i > jusqua ? "non jouée" : r?.trouve ? "retrouvée" : "révélée";
      return el("li", { class: `frise-fin__jalon${r?.trouve ? " est-trouve" : ""}` },
        el("span", { class: "frise-fin__an" }, String(ep.crise.annee)),
        el("span", { class: "frise-fin__titre" }, vraieCarte(ep).titre),
        el("span", { class: "frise-fin__etat" }, etat),
      );
    }));
}

/** Actions sobres : Rejouer (aplat), l'analyse IA et le récit (liens typographiques). */
function actionsFin(btnRejouer, ...autres) {
  return el("div", { class: "fin-ed__actions" }, btnRejouer, ...autres,
    el("a", { class: "lien-texte", href: "/futur-recit.html" }, "Lire tout le scénario →"));
}

function afficherGameOver(i, carte, { impose, perte, canon }) {
  const ep = jeu.epoques[i];
  jeu.vue = "gameover";
  jeu.actionSuite = () => demarrer(true);
  majHud(true, `Arrêt en ${ep.crise.annee}`, perte);
  scrollTo({ top: 0, behavior: "instant" });

  const nbTrouves = jeu.resultats.filter((r) => r.trouve).length;
  const titre = el("h2", { class: "fin-ed__titre", tabindex: "-1" }, "Mémoire ", el("em", {}, "effacée."));
  const btnRejouer = el("button", { type: "button", class: "bouton-pari" }, "Rejouer depuis 2029 →");
  btnRejouer.addEventListener("click", () => demarrer(true));
  const raison = impose
    ? `Le temps s'est écoulé en ${ep.crise.annee} (${ep.crise.titre}). La véritable réponse était « ${canon.titre} ».`
    : `En ${ep.crise.annee} (${ep.crise.titre}), ce n'était pas « ${carte.titre} » mais « ${canon.titre} ».`;

  $("scene").replaceChildren(
    el("article", { class: "vue fin-ed fin-ed--perdu" },
      el("div", { class: "fin-ed__texte" },
        el("p", { class: "fin-ed__surtitre" }, "Anticipation · fiction · Plus aucune vie"),
        el("p", { class: "fin-ed__annee", "aria-hidden": "true" }, String(ep.crise.annee)),
        titre,
        el("p", { class: "fin-ed__phrase" }, `Vos trois vies sont épuisées avant 2046. ${raison}`),
        el("p", { class: "fin-ed__bilan" },
          el("em", {}, `${nbTrouves} sur ${jeu.epoques.length}`), " souvenirs retrouvés · ",
          el("em", {}, String(jeu.score)), " points · arrêt en ", el("em", {}, String(ep.crise.annee))),
        friseFin(i),
        actionsFin(btnRejouer),
      ),
    ),
  );
  titre.focus({ preventScroll: true });
}

function syntheseLocale(nbTrouves) {
  const recit = jeu.epoques.map((ep) => `${ep.crise.annee} (${vraieCarte(ep).titre})`).join(", ");
  const perf = nbTrouves === jeu.epoques.length
    ? "Sans-faute remarquable : vous avez restitué toute la chronologie de 2029 à 2043."
    : `Vous avez retrouvé ${nbTrouves} souvenir${nbTrouves > 1 ? "s" : ""} sur ${jeu.epoques.length} et atteint 2046 avec ${jeu.vies} vie${jeu.vies > 1 ? "s" : ""} restante${jeu.vies > 1 ? "s" : ""} (${jeu.score} pts).`;
  return `Dans cette anticipation (fiction), la véritable Histoire relie ${recit}. ${perf} En 2046, le musée fête ses 40 ans en rappelant que l'ingéniosité humaine ne cède jamais face aux crises.`;
}

async function analyserParcoursIA(nbTrouves, bouton, zone) {
  bouton.disabled = true;
  bouton.textContent = "Le croupier fait les comptes…";
  zone.hidden = false;
  zone.replaceChildren(
    el("span", { class: "fin__ia-meta" }, "Croupier IA · DocAgent"),
    el("span", {}, "Analyse de votre partie…"),
  );
  const consultes = jeu.resultats.filter((r) => r?.croupier);
  const bluffsDejoues = consultes.filter((r) => r.croupier.bluff && !r.croupier.suivi).length;
  const resume = [
    "Jeu Le Pari 2046 (anticipation, fiction). Tu es le croupier : fais au joueur un bilan bienveillant en 3 phrases courtes, tutoie-le, rappelle que c'est de la fiction, et conseille-lui une salle du musée à visiter.",
    `Bilan : ${nbTrouves}/${jeu.epoques.length} bonnes réponses, ${jeu.vies} vies, ${jeu.score} points, ${jeu.fichesLues.size} fiches lues.`,
    `Croupier consulté ${consultes.length} fois, bluffs déjoués : ${bluffsDejoues}. All-in : ${jeu.resultats.filter((r) => r?.allIn).length}.`,
    `Pistes jouées : ${jeu.resultats.map((r) => PISTES[r?.choixAxe]?.nom ?? "temps écoulé").join(", ")}.`,
  ].join(" ");
  const { texte, source, inventions } = await analyserPartie(resume, syntheseLocale(nbTrouves));
  zone.replaceChildren(
    el("span", { class: "fin__ia-meta" }, source === "ia" ? "Croupier IA · DocAgent · anticipation (fiction)" : "Synthèse de votre parcours · anticipation (fiction)"),
    el("span", {}, texte),
    inventions.length ? el("span", { class: "fin__ia-liens" }, "À voir : ",
      ...inventions.flatMap((inv, k) => [k ? " · " : "", el("a", { href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre)])) : "",
  );
  bouton.textContent = source === "ia" ? "Bilan IA affiché" : "Analyser à nouveau";
  bouton.disabled = source === "ia";
}

/** Fin calculée par l'API (§4.5) : celle de vos paris, et celle de la véritable histoire. */
async function finsDepuisApi() {
  const poster = (choix) => api("/futur/fin", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choix }),
  });
  const vrais = jeu.epoques.map((ep) => vraieCarte(ep).id);
  // Temps écoulé : aucune carte pariée, on garde la véritable pour cette époque.
  const paris = jeu.epoques.map((ep, i) => jeu.resultats[i]?.choixId ?? vrais[i]);
  const [canon, joueur] = await Promise.all([poster(vrais), poster(paris)]);
  return { canon: canon.fin, joueur: joueur.fin, decompte: joueur.decompte };
}

function afficherFin() {
  arreterScrollRecit();
  arreterTimer();
  jeu.vue = "fin";
  jeu.actionSuite = null;
  majHud(true, "2046 · Fin");
  scrollTo({ top: 0, behavior: "instant" });

  const nbTrouves = jeu.resultats.filter((r) => r.trouve).length;
  const titre = el("h2", { class: "fin-ed__titre", tabindex: "-1" }, "L'Humanité a ", el("em", {}, "tenu bon."));
  const phrase = el("p", { class: "fin-ed__phrase" },
    "Des réseaux auto-réparants de 2029 aux ateliers Lépine de 2043, en passant par les forêts-éponges et le vaccin en 48 heures, l'Humanité a traversé vingt ans de tempêtes.");
  const vosParis = el("p", { class: "fin-ed__paris", hidden: "" });
  finsDepuisApi().then(({ canon, joueur, decompte }) => {
    if (!canon || !joueur) return;
    phrase.replaceChildren(el("em", {}, canon.titre.replace(/^2046\s*[–-]\s*/, "")), " · ", canon.texte);
    const nb = decompte[joueur.axe];
    vosParis.hidden = false;
    vosParis.replaceChildren(joueur.id === canon.id
      ? `Vos paris menaient au même 2046 que la véritable histoire (piste ${PISTES[joueur.axe].nom}, ${nb} cartes sur 4).`
      : `Vos paris dessinaient un autre 2046 : « ${joueur.titre.replace(/^2046\s*[–-]\s*/, "")} » (piste ${PISTES[joueur.axe].nom}, ${nb} cartes sur 4). Rejouez pour l'explorer.`);
  }).catch(() => { /* la fin éditoriale reste affichée */ });

  const zoneIA = el("div", { class: "fin__ia", "aria-live": "polite", hidden: "" });
  const btnIA = el("button", { type: "button", class: "lien-texte" }, "Bilan du croupier IA");
  btnIA.addEventListener("click", () => analyserParcoursIA(nbTrouves, btnIA, zoneIA));
  const btnRejouer = el("button", { type: "button", class: "bouton-pari" }, "Rejouer →");
  btnRejouer.addEventListener("click", () => demarrer(true));

  $("scene").replaceChildren(
    el("article", { class: "vue fin-ed" },
      el("div", { class: "fin-ed__texte" },
        el("p", { class: "fin-ed__surtitre" }, "Anticipation · fiction · Le musée a 40 ans"),
        el("p", { class: "fin-ed__annee", "aria-hidden": "true" }, "2046"),
        titre,
        phrase,
        vosParis,
        el("p", { class: "fin-ed__bilan" },
          el("em", {}, `${nbTrouves} sur ${jeu.epoques.length}`), " souvenirs · ",
          el("em", {}, `${jeu.vies} sur ${VIES_MAX}`), " vies · ",
          el("em", {}, String(jeu.jetons)), ` jeton${jeu.jetons > 1 ? "s" : ""} · `,
          el("em", {}, String(jeu.score)), " points"),
        friseFin(),
        zoneIA,
        actionsFin(btnRejouer, btnIA),
      ),
      el("figure", { class: "fin-ed__figure" },
        el("img", {
          src: "/img/futur/alliance-humains-robots.webp",
          alt: "Dessin au crayon : une main robotique et une main humaine en manchette se serrent la main.",
          width: "1376", height: "768", decoding: "async",
        }),
        el("figcaption", {}, el("em", {}, "2046"), " · L'alliance des humains et des robots (anticipation, fiction)"),
      ),
    ),
  );
  titre.focus({ preventScroll: true });
  if (nbTrouves === jeu.epoques.length) { jouer("jackpot"); confettisDepuis(titre, { n: 60, force: 1.3 }); }
}

/* ───────────── Code secret « jackpot » (↑ ↑ ↓ ↓ ← → ← → B A) ───────────── */
function jackpot() {
  const annonce = $("annonce-casino");
  if (jeu.jackpot || !["crise", "suite"].includes(jeu.vue)) {
    if (annonce) annonce.textContent = "Jackpot ! (les jetons bonus ne tombent qu'une fois par partie, en cours de jeu)";
  } else {
    jeu.jackpot = true;
    changerJetons(+3);
    if (annonce) annonce.textContent = "Jackpot secret : +3 jetons pour consulter le croupier.";
  }
  jouer("jackpot");
  confettis({ x: innerWidth / 2, y: innerHeight / 2, n: 80, force: 1.4 });
  document.body.classList.add("est-jackpot");
  setTimeout(() => document.body.classList.remove("est-jackpot"), 2600);
}

/* ───────────── Clavier 100 % (1/2/3, A pour All-in, Entrée, R) ───────────── */
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.documentElement.classList.contains("menu-ouvert")) return;
  const tag = e.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
  if (codeSecret(e.key)) { e.preventDefault(); jackpot(); return; }
  if (dialogueFiche?.open) return;

  if (jeu.vue === "ouverture" && e.key === "Enter" && tag !== "A" && tag !== "BUTTON") {
    e.preventDefault();
    lancer();
  } else if (jeu.vue === "tuto" && (e.key === "Enter" || e.key === "ArrowRight") && tag !== "A" && tag !== "BUTTON") {
    e.preventDefault();
    jeu.actionSuite?.();
  } else if (jeu.vue === "tuto" && e.key === "Escape") {
    e.preventDefault();
    jeu.passerTuto?.();
  } else if (jeu.vue === "crise" && (e.key === "1" || e.key === "2" || e.key === "3")) {
    const idx = Number(e.key) - 1;
    const cartes = jeu.cartesAffichees ?? jeu.epoques[jeu.index]?.cartes ?? [];
    if (cartes[idx]) {
      e.preventDefault();
      choisir(jeu.index, cartes[idx]);
    }
  } else if (jeu.vue === "crise" && (e.key === "c" || e.key === "C")) {
    if (jeu.consulter) {
      e.preventDefault();
      jeu.consulter();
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
    const btnSon = $("son");
    const majSon = () => {
      btnSon.setAttribute("aria-pressed", String(sonActif()));
      btnSon.textContent = sonActif() ? "Son activé" : "Son coupé";
    };
    btnSon?.addEventListener("click", () => { basculerSon(); majSon(); });
    if (btnSon) { btnSon.hidden = false; majSon(); }
    afficherOuverture();
  } catch (e) {
    $("scene").replaceChildren(el("p", { class: "message", role: "alert" }, `Impossible de charger le jeu : ${e.message}`));
  }
}

init();
