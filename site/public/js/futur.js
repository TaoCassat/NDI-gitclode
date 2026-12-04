// Le Pari 2046 (anticipation / fiction, 2027-2046) — défi CGI (« All in sur l'expérience utilisateur »).
// Reprend les codes visuels du site : ouverture storytelling mot par mot (.recit--intro),
// cadres photo éditoriaux WebP avec zoom doux, 2 colonnes 100svh, 3 lignes éditoriales 01/02/03,
// cotes en direct §4.5 sans argent réel, clavier 100 % (1/2/3, Entrée, R) et analyse IA DocAgent.
// Texte des données inséré via textContent uniquement (el()).
import { api, el } from "./musee.js";

const DOCAGENT_RUN = "https://musee-docagent.vercel.app/api/docagent/run";
const AXES = {
  tech: { libelle: "Technologie" },
  planete: { libelle: "Planète" },
  humain: { libelle: "Humain" },
};
const AXE_CLES = Object.keys(AXES);
const NUMEROS = ["01", "02", "03"];

// Images WebP vérifiées du musée, associées thématiquement à l'ouverture, aux 4 crises et aux 3 fins.
const VISUELS = {
  ouverture: {
    src: "/images/inventions/inv-2021-01/01.webp",
    alt: "Télescope spatial James Webb tourné vers l'horizon cosmique",
    legende: "Horizon 2027–2046 · Anticipation (fiction)",
  },
  epoques: {
    "epoque-1": { src: "/images/inventions/inv-2019-02/01.webp", alt: "Infrastructure informatique et processeur de pointe" },
    "epoque-2": { src: "/images/inventions/inv-2009-03/01.webp", alt: "Solar Impulse, l'avion solaire face au climat" },
    "epoque-3": { src: "/images/inventions/inv-2020-01/01.webp", alt: "Recherche médicale sur les vaccins à ARN messager" },
    "epoque-4": { src: "/images/inventions/inv-2018-02/01.webp", alt: "Sonde solaire Parker face aux éruptions du Soleil" },
  },
  fins: {
    tech: { src: "/images/inventions/inv-2026-01/01.webp", alt: "Mission spatiale Artemis II, symbole de l'alliance Homme-Machine" },
    planete: { src: "/images/inventions/inv-2022-02/01.webp", alt: "Énergie propre et sobriété pour une planète réparée" },
    humain: { src: "/images/inventions/inv-2026-03/01.webp", alt: "Intelligence collective et partage, symbole du Siècle des Communs" },
  },
};

const $ = (id) => document.getElementById(id);
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const JSON_POST = (corps) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
const finPeriode = (ep) => Number(String(ep.periode).split(/[-–]/).at(-1));
const aLaCrise = (t) => (/^le\s/i.test(t) ? `au ${t.slice(3)}` : /^les\s/i.test(t) ? `aux ${t.slice(4)}` : `à ${t.charAt(0).toLowerCase()}${t.slice(1)}`);
const CAP_STABILISE = {
  tech: "Réseau rétabli · Cap Technologie",
  planete: "Écosystème stabilisé · Cap Planète",
  humain: "Entraide mobilisée · Cap Humain",
};
let nettoyerScroll = null;
function arreterScrollRecit() {
  if (nettoyerScroll) { nettoyerScroll(); nettoyerScroll = null; }
}
let nettoyerTimer = null;
function arreterTimer() {
  if (nettoyerTimer) { nettoyerTimer(); nettoyerTimer = null; }
}
const DUREE_DECISION = 25;
const formatTemps = (s) => {
  const n = Math.max(0, Math.ceil(s));
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
};

/* ───────────── Son (coupé par défaut ; Web Audio sans fichier externe) ───────────── */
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
  clic() {
    if (!this.actif) return;
    const ctx = this.contexte();
    const s = ctx.createBufferSource();
    s.buffer = this.bruit(0.11);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 2100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
    s.connect(f).connect(g).connect(ctx.destination);
    s.start();
  },
  jouerAmbiance(axe) {
    this.arreterAmbiance();
    if (!this.actif || !axe) return;
    const ctx = this.contexte();
    const sortie = ctx.createGain();
    sortie.gain.setValueAtTime(0, ctx.currentTime);
    sortie.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.8);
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
    sortie.gain.linearRampToValueAtTime(0, t + 0.5);
    setTimeout(() => { sources.forEach((s) => { try { s.stop(); } catch {} }); sortie.disconnect(); }, 600);
    this.ambiance = null;
  },
};

/* ───────────── État du jeu & cotes exactes (§4.5) ───────────── */
const jeu = {
  epoques: [],
  tronc: [],
  fins: {},
  choix: [],
  index: 0,
  vue: "chargement", // "ouverture" | "crise" | "consequences" | "fin"
  fin: null,
  actionSuite: null,
};

function axeGagnant(quatreAxes) {
  const compte = { tech: 0, planete: 0, humain: 0 };
  quatreAxes.forEach((a) => compte[a]++);
  const max = Math.max(compte.tech, compte.planete, compte.humain);
  const tete = AXE_CLES.filter((a) => compte[a] === max);
  return tete.length === 1 ? tete[0] : quatreAxes[quatreAxes.length - 1];
}

/** Cotes exactes en temps réel : énumère les 3^(4-k) suites possibles selon la règle du §4.5. */
function calculerCotes() {
  const total = jeu.epoques.length || 4;
  const faits = jeu.choix.map((c) => c.axe);
  const compte = { tech: 0, planete: 0, humain: 0 };
  let combinaisons = 0;
  const explorer = (suite) => {
    if (suite.length === total) {
      compte[axeGagnant(suite)]++;
      combinaisons++;
      return;
    }
    for (const a of AXE_CLES) explorer([...suite, a]);
  };
  explorer(faits);
  return Object.fromEntries(AXE_CLES.map((a) => [a, combinaisons ? Math.round((compte[a] / combinaisons) * 100) : 33]));
}

function tendanceCourante() {
  if (!jeu.choix.length) return null;
  return axeGagnant(jeu.choix.map((c) => c.axe));
}

function puceAxe(axe, texte = AXES[axe].libelle) {
  return el("span", { class: `axe axe--${axe}` }, el("span", { class: "axe__pastille", "aria-hidden": "true" }), texte ? el("span", {}, texte) : null);
}

/** Découpe une phrase en mots animés en cascade (style .recit--intro de l'accueil). */
function motsAnimes(phrase, depart = 0, italique = false) {
  const noeuds = [];
  const mots = phrase.split(" ");
  mots.forEach((m, idx) => {
    const span = el("span", { class: "mot", style: `--i: ${depart + idx}` }, italique ? el("em", {}, m) : m);
    noeuds.push(span);
    if (idx < mots.length - 1) noeuds.push(" ");
  });
  return noeuds;
}

function blocVisuel(visuel, meta, texte = null, classeCadre = "") {
  return el("figure", { class: "visuel" },
    el("div", { class: `visuel__cadre${classeCadre ? ` ${classeCadre}` : ""}` },
      el("img", { class: "visuel__img", src: visuel.src, alt: visuel.alt, decoding: "async" }),
    ),
    el("figcaption", { class: "visuel__legende" },
      el("span", { class: "visuel__meta" }, meta),
      texte ? el("p", { class: "visuel__texte" }, texte) : null,
    ),
  );
}

function majPied(visible = true, deltas = null) {
  const pied = $("pari-pied");
  pied.hidden = !visible;
  $("pari").classList.toggle("est-ouverture", !visible);
  $("pari").classList.toggle("est-crise", jeu.vue === "crise");
  if (!visible) return;

  const cotes = calculerCotes();
  AXE_CLES.forEach((a) => {
    const li = $("cotes-liste").querySelector(`[data-axe="${a}"]`);
    if (!li) return;
    li.querySelector(".cote__val").textContent = `${cotes[a]} %`;
    li.querySelector(".cote__barre").style.width = `${cotes[a]}%`;
    const deltaEl = li.querySelector(".cote__delta");
    if (deltaEl) {
      const d = deltas ? deltas[a] : 0;
      deltaEl.className = "cote__delta";
      deltaEl.textContent = d > 0 ? `+${d} %` : d < 0 ? `${d} %` : "";
      if (d !== 0) {
        void deltaEl.offsetWidth;
        deltaEl.classList.add(d > 0 ? "est-hausse" : "est-baisse");
      }
    }
  });
  $("jalons").replaceChildren(...jeu.epoques.map((ep, i) => {
    const c = jeu.choix[i];
    const courant = jeu.vue !== "fin" && i === jeu.index;
    const classes = ["jalon", c ? `est-joue axe--${c.axe}` : "", courant ? "est-courant" : ""].filter(Boolean).join(" ");
    return el("li", { class: classes },
      el("span", { class: "jalon__point", "aria-hidden": "true" }),
      el("span", {}, String(ep.crise.annee)),
      c ? el("span", { class: "visuellement-cache" }, ` : ${c.titre} (${AXES[c.axe].libelle})`) : null,
    );
  }));
}

function majEtape(texte) {
  const etape = $("pari-etape");
  if (etape) etape.textContent = texte;
}

/* ───────────── Acte 0 : Ouverture Storytelling animée ───────────── */
function afficherOuverture() {
  jeu.vue = "ouverture";
  jeu.actionSuite = () => demarrer(true);
  majEtape("Prologue · 2027–2046");
  majPied(false);

  const p1 = "De 2006 à 2026, l'Humanité a prouvé de quoi elle était capable.";
  const p2 = "De 2027 à 2046, rien n'est encore écrit. À vous d'écrire la suite.";
  const n1 = p1.split(" ").length;

  const btnEntrer = el("button", { type: "button", class: "bouton-pari" }, `Entrer dans ${jeu.epoques[0]?.crise.annee ?? 2029} →`);
  btnEntrer.addEventListener("click", () => {
    son.clic();
    demarrer(true);
  });

  $("scene").replaceChildren(
    el("div", { class: "split ouverture" },
      blocVisuel(VISUELS.ouverture, VISUELS.ouverture.legende),
      el("div", { class: "ouverture__droite" },
        el("h2", { class: "ouverture__recit" },
          ...motsAnimes(p1, 0, false),
          " ",
          ...motsAnimes(p2, n1 + 1, true),
        ),
        el("p", { class: "ouverture__contexte" },
          "Quatre crises majeures menacent le monde entre 2029 et 2043. Avant que les souvenirs ne s'effacent, c'est à vous de deviner ce qui a sauvé l'Humanité — chaque décision fait basculer le monde de 2046.",
        ),
        el("div", { class: "ouverture__actions" }, btnEntrer),
      ),
    ),
  );
}

/* ───────────── Actes 1 à 4 : Crises & Conséquences (2 colonnes 100svh) ───────────── */
function demarrer(focus = true) {
  arreterTimer();
  son.arreterAmbiance();
  jeu.choix = [];
  jeu.index = 0;
  jeu.fin = null;
  jeu.actionSuite = null;
  afficherCrise(0, focus);
}

function pontNarratif(i) {
  if (i === 0) return "";
  const prec = jeu.choix[i - 1];
  const anneePrec = jeu.epoques[i - 1]?.crise.annee;
  if (!prec) return "";
  const lien = {
    tech: `Depuis que « ${prec.titre} » a sécurisé nos systèmes en ${anneePrec}, le monde mise sur l'ingénierie — mais une nouvelle faille s'ouvre.`,
    planete: `Après « ${prec.titre} » en ${anneePrec}, l'équilibre écologique est devenu la priorité — pourtant une nouvelle menace surgit.`,
    humain: `Portée par « ${prec.titre} » en ${anneePrec}, la solidarité a changé la société — mais elle va être mise à l'épreuve.`,
  }[prec.axe];
  if (i === jeu.epoques.length - 1) {
    const compte = { tech: 0, planete: 0, humain: 0 };
    jeu.choix.forEach((c) => compte[c.axe]++);
    const max = Math.max(compte.tech, compte.planete, compte.humain);
    const egalite = AXE_CLES.filter((a) => compte[a] === max).length > 1;
    const cap = egalite
      ? "Alors que tout reste encore indécis entre vos choix,"
      : `Alors que l'Histoire penche déjà vers ${AXES[tendanceCourante()].libelle},`;
    return `${lien} ${cap}`;
  }
  return lien;
}

function afficherCrise(i, focus = true) {
  arreterScrollRecit();
  arreterTimer();
  const ep = jeu.epoques[i];
  const visuel = VISUELS.epoques[ep.id] ?? VISUELS.ouverture;
  jeu.index = i;
  jeu.vue = "crise";
  jeu.actionSuite = null;
  majEtape(`${String(i + 1).padStart(2, "0")} / ${String(jeu.epoques.length).padStart(2, "0")} · ${ep.crise.annee}`);
  majPied(true);
  scrollTo({ top: 0, behavior: "instant" });

  // 1. Contexte de la crise en très grand au scroll (avec continuité narrative des choix précédents)
  const pont = pontNarratif(i);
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

  const repere = el("p", { class: "crise-recit__repere", tabindex: "-1" }, `Crise ${i + 1} sur ${jeu.epoques.length} · ${ep.crise.annee} — ${ep.crise.titre}`);
  const blocRecit = el("div", { class: "crise-recit" },
    el("div", { class: "crise-recit__collant" },
      repere,
      el("p", { class: "crise-recit__texte" }, contenuRecit),
      btnScrollez,
    ),
  );

  // 2. Timer narratif « Les souvenirs s'effacent » (25 s, déclenché uniquement quand le choix entre à l'écran)
  let total = DUREE_DECISION, restant = DUREE_DECISION, enPause = false, demarre = false, intervalle = 0, observateur = null;
  const tempsEl = el("span", { class: "memoire__temps" }, formatTemps(restant));
  const barreEl = el("span", { class: "memoire__barre", style: "width: 100%" });
  const btnPause = el("button", { type: "button", class: "memoire__btn", "aria-pressed": "false" }, "Pause");
  const btnPlus = el("button", { type: "button", class: "memoire__btn", "aria-label": "Ajouter 15 secondes" }, "+15 s");

  const majTimerUI = () => {
    tempsEl.textContent = formatTemps(restant);
    barreEl.style.width = `${Math.max(0, Math.min(100, (restant / total) * 100)).toFixed(1)}%`;
    blocDecision.classList.toggle("est-effacement", demarre && !enPause && restant <= 6 && restant > 0);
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
  const lancerTimer = () => {
    if (demarre) return;
    demarre = true;
    intervalle = setInterval(() => {
      if (enPause || document.documentElement.classList.contains("menu-ouvert")) return;
      restant = Math.max(0, +(restant - 0.25).toFixed(2));
      majTimerUI();
      if (restant <= 0) {
        arreterTimer();
        const carteImposee = ep.cartes[Math.floor(Math.random() * ep.cartes.length)];
        choisir(i, carteImposee, { impose: true });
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

  const blocMemoire = el("div", { class: "memoire", role: "timer", "aria-label": "Temps restant pour décider" },
    el("div", { class: "memoire__haut" },
      el("p", { class: "memoire__label" }, el("span", {}, "Les souvenirs s'effacent ·"), tempsEl),
      el("div", { class: "memoire__controles" }, btnPause, btnPlus),
    ),
    el("span", { class: "memoire__rail", "aria-hidden": "true" }, barreEl),
  );

  // 3. Section 100svh du choix simple (photo WebP + timer + grande question + 3 choix 01/02/03)
  const grandeQuestion = el("h2", { class: "crise__grande-question", tabindex: "-1" }, "À votre avis, qu'est-ce qui a sauvé l'Humanité ?");
  const liste = el("ol", { class: "choix", "aria-label": ep.question },
    ep.cartes.map((carte, k) => {
      const btn = el("button", { type: "button", class: "choix__btn", "data-index": String(k) },
        el("span", { class: "choix__num", "aria-hidden": "true" }, NUMEROS[k]),
        el("span", { class: "choix__corps" },
          el("span", { class: "choix__titre" }, carte.titre),
          el("span", { class: "choix__resume" }, carte.resume),
        ),
        el("span", { class: `choix__axe axe axe--${carte.axe}` },
          el("span", { class: "axe__pastille", "aria-hidden": "true" }),
          el("span", {}, AXES[carte.axe].libelle),
        ),
        el("span", { class: "choix__fleche", "aria-hidden": "true" }, "→"),
      );
      btn.addEventListener("click", () => choisir(i, carte));
      return el("li", { class: "choix__item", style: `--k: ${k}` }, btn);
    }),
  );

  const heritage = i > 0
    ? el("p", { class: "crise__heritage" },
        el("span", { class: "crise__heritage-label" }, "Votre trajectoire · "),
        el("span", {}, jeu.choix.slice(0, i).map((c, idx) => `${jeu.epoques[idx].crise.annee} · ${c.titre}`).join(" → ")),
      )
    : null;

  blocDecision.append(
    el("div", { class: "split" },
      blocVisuel(visuel, `Anticipation · Fiction · ${ep.crise.annee}`),
      el("div", { class: "col-droite" },
        blocMemoire,
        el("p", { class: "crise__progression" }, `Crise ${i + 1} sur ${jeu.epoques.length} · ${ep.crise.annee} — ${ep.crise.titre}`),
        heritage,
        grandeQuestion,
        el("p", { class: "crise__question" }, ep.question),
        el("p", { class: "crise__guidance" }, "Choisissez une issue avant que la mémoire ne s'efface — sans argent, seul votre pari compte."),
        liste,
      ),
    ),
  );

  $("scene").replaceChildren(blocRecit, blocDecision);

  // Animation progressive des mots au fil du scroll via requestAnimationFrame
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
  if (jeu.choix[i]) return;
  arreterTimer();
  const cotesAvant = calculerCotes();
  const tendanceAvant = tendanceCourante();
  jeu.choix[i] = carte;
  const cotesApres = calculerCotes();
  const tendanceApres = tendanceCourante();
  const deltas = Object.fromEntries(AXE_CLES.map((a) => [a, cotesApres[a] - cotesAvant[a]]));

  // Détermine la dynamique : choix imposé par le temps, égalité en tête ou changement de cap = bascule ; sinon = stabilisation.
  const compte = { tech: 0, planete: 0, humain: 0 };
  jeu.choix.forEach((c) => compte[c.axe]++);
  const max = Math.max(compte.tech, compte.planete, compte.humain);
  const egalite = AXE_CLES.filter((a) => compte[a] === max).length > 1;
  const changementCap = Boolean(tendanceAvant && tendanceAvant !== tendanceApres);
  const dynamique = (impose || egalite || changementCap) ? "bascule" : "stabilise";

  son.clic();
  afficherConsequences(i, carte, { deltas, dynamique, impose });
}

function afficherConsequences(i, carte, { deltas = null, dynamique = "stabilise", impose = false } = {}) {
  arreterScrollRecit();
  arreterTimer();
  const ep = jeu.epoques[i];
  const visuel = VISUELS.epoques[ep.id] ?? VISUELS.ouverture;
  jeu.vue = "consequences";
  const debut = ep.crise.annee + 1, fin = finPeriode(ep);
  const suites = jeu.tronc.filter((inv) => inv.annee >= debut && inv.annee <= fin).slice(0, 2);
  const axe = tendanceCourante();
  const finVisee = jeu.fins[axe];
  const derniere = i === jeu.epoques.length - 1;
  const suivant = derniere ? () => chargerFin() : () => afficherCrise(i + 1, true);
  jeu.actionSuite = suivant;

  majEtape(`${String(i + 1).padStart(2, "0")} / ${String(jeu.epoques.length).padStart(2, "0")} · Conséquences ${debut}–${fin}`);
  majPied(true, deltas);
  scrollTo({ top: 0, behavior: "instant" });

  const libelleStatut = impose
    ? "Le temps a effacé le souvenir · choix imposé"
    : dynamique === "bascule" ? "Point de bascule · Tension sur les cotes" : CAP_STABILISE[carte.axe];
  const classeDyn = (impose || dynamique === "bascule") ? "est-bascule" : "est-stabilise";

  const prec = i > 0 ? jeu.choix[i - 1] : null;
  const accroche = impose
    ? `Le temps a tranché pour ${ep.crise.annee} · Voici ce qui s'est produit :`
    : prec
      ? prec.axe === carte.axe
        ? `Votre choix pour ${ep.crise.annee} confirme la trajectoire ${AXES[carte.axe].libelle} ouverte avec « ${prec.titre} » :`
        : `Votre choix pour ${ep.crise.annee} fait bifurquer la trajectoire engagée après « ${prec.titre} » vers ${AXES[carte.axe].libelle} :`
      : `Votre choix pour ${ep.crise.annee} · Voici comment le monde a basculé :`;

  const titre = el("h2", { class: "conseq__titre", tabindex: "-1" }, `${carte.titre} répond ${aLaCrise(ep.crise.titre)}.`);
  const btnSuite = el("button", { type: "button", class: "bouton-pari" },
    derniere ? "Découvrir votre monde de 2046 →" : `Passer à la crise suivante (${jeu.epoques[i + 1].crise.annee}) →`,
  );
  btnSuite.addEventListener("click", suivant);

  $("scene").replaceChildren(
    el("div", { class: `split${dynamique === "bascule" ? " est-bascule" : ""}` },
      blocVisuel(visuel, `Conséquences · ${debut}–${fin} · Axe ${AXES[carte.axe].libelle}`, null, classeDyn),
      el("div", { class: "col-droite" },
        el("p", { class: "conseq__accroche" }, accroche),
        el("p", { class: `statut-choix ${classeDyn}` },
          el("span", { class: "statut-choix__point", "aria-hidden": "true" }),
          el("span", {}, libelleStatut),
        ),
        titre,
        el("p", { class: "conseq__desc" }, carte.description),
        suites.length ? el("ol", { class: "conseq__suites", "aria-label": `Inventions de ${debut} à ${fin}` },
          suites.map((inv) => el("li", {},
            el("span", { class: "conseq__an" }, String(inv.annee)),
            el("div", {},
              el("a", { class: "conseq__lien", href: `/invention.html?id=${encodeURIComponent(inv.id)}` }, inv.titre),
              el("p", {}, inv.resume),
            ),
          )),
        ) : null,
        el("div", { class: "conseq__actions" },
          el("p", { class: "conseq__tendance" },
            el("span", {}, derniere ? "Cap final :" : "Tendance :"),
            puceAxe(axe, ""),
            el("strong", {}, finVisee ? finVisee.titre : AXES[axe].libelle),
          ),
          btnSuite,
        ),
      ),
    ),
  );
  titre.focus({ preventScroll: true });
}

/* ───────────── Fin 2046 + Analyse IA DocAgent ───────────── */
async function chargerFin() {
  jeu.vue = "fin";
  jeu.actionSuite = null;
  majEtape("2046 · Résultat");
  majPied(true);
  $("scene").replaceChildren(el("p", { class: "pari__chargement", role: "status" }, "Calcul de votre monde de 2046…"));
  try {
    const resultat = await api("/futur/fin", JSON_POST({ choix: jeu.choix.map((c) => c.id) }));
    afficherFin(resultat);
  } catch (e) {
    const retry = el("button", { type: "button", class: "bouton-pari" }, "Réessayer →");
    retry.addEventListener("click", chargerFin);
    const replay = el("button", { type: "button", class: "bouton-pari bouton-pari--secondaire" }, "Rejouer");
    replay.addEventListener("click", () => demarrer(true));
    $("scene").replaceChildren(
      el("div", { class: "col-droite" },
        el("p", { class: "message", role: "alert" }, `Impossible de calculer la fin : ${e.message}`),
        el("div", { class: "fin__actions" }, retry, replay),
      ),
    );
  }
}

function syntheseLocale(fin, decompte) {
  const resumeChoix = jeu.choix.map((c, i) => `${jeu.epoques[i].crise.annee} (${c.titre})`).join(", ");
  const max = Math.max(...Object.values(decompte));
  const egalite = Object.values(decompte).filter((v) => v === max).length > 1;
  const pivot = egalite
    ? `Votre ultime décision de ${jeu.epoques.at(-1).crise.annee} a tranché l'égalité vers l'axe ${AXES[fin.axe].libelle}.`
    : `En privilégiant l'axe ${AXES[fin.axe].libelle} (${decompte[fin.axe]}/${jeu.epoques.length} choix), vous avez dessiné une trajectoire cohérente.`;
  return `Ce scénario d'anticipation (fiction) relie vos quatre décisions : ${resumeChoix}. ${pivot} Il conduit à « ${fin.titre} », où l'innovation répond aux crises sans jamais perdre de vue le collectif.`;
}

async function analyserAvecIA(fin, decompte, bouton, zone) {
  bouton.disabled = true;
  bouton.textContent = "Analyse en cours…";
  zone.hidden = false;
  zone.replaceChildren(
    el("span", { class: "fin__ia-meta" }, "DocAgent · Analyse de votre scénario"),
    el("span", {}, "Analyse de vos quatre choix par DocAgent…"),
  );

  const documentTexte = [
    "Scénario d'anticipation (fiction) joué dans Le Pari 2046 du Musée des réussites de l'Humanité :",
    ...jeu.choix.map((c, i) => `- ${jeu.epoques[i].crise.annee} (${jeu.epoques[i].crise.titre}) : ${c.titre} [axe ${AXES[c.axe].libelle}] — ${c.resume}`),
    `Fin obtenue en 2046 : ${fin.titre}. ${fin.texte}`,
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
        instruction: "Analyse en 3 phrases courtes maximum les choix du joueur et ce qu'ils disent de ce futur de 2046, en rappelant explicitement qu'il s'agit d'anticipation (fiction).",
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
      el("span", { class: "fin__ia-meta" }, "Synthèse du scénario (anticipation / fiction)"),
      el("span", {}, syntheseLocale(fin, decompte)),
    );
    bouton.textContent = "Analyser à nouveau";
    bouton.disabled = false;
  } finally {
    clearTimeout(minuterie);
  }
}

function afficherFin({ fin, decompte }) {
  jeu.fin = fin;
  const visuel = VISUELS.fins[fin.axe] ?? VISUELS.ouverture;
  majEtape(`2046 · ${AXES[fin.axe].libelle}`);
  majPied(true);
  son.jouerAmbiance(fin.axe);

  const [annee, ...reste] = fin.titre.split(" – ");
  const titreTexte = reste.length ? reste.join(" – ") : fin.titre;
  const titre = el("h2", { class: "fin__titre", tabindex: "-1" },
    el("em", {}, annee),
    ` — ${titreTexte}`,
  );
  const max = Math.max(...Object.values(decompte));
  const egalite = Object.values(decompte).filter((v) => v === max).length > 1;
  const autres = Object.values(jeu.fins).filter((f) => f.axe !== fin.axe);

  const texteAutre = el("p", { class: "autres__texte" }, autres[0] ? autres[0].texte : "");
  const onglets = autres.map((f, idx) => {
    const b = el("button", { type: "button", class: "autres__btn", "aria-pressed": String(idx === 0) },
      puceAxe(f.axe, ""),
      el("span", {}, f.titre.replace(/^2046\s–\s/, "")),
    );
    b.addEventListener("click", () => {
      onglets.forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      texteAutre.textContent = f.texte;
    });
    return b;
  });

  const zoneIA = el("div", { class: "fin__ia", "aria-live": "polite", hidden: "" });
  const btnIA = el("button", { type: "button", class: "bouton-pari bouton-pari--secondaire" }, "Analyser mon futur avec l'IA");
  btnIA.addEventListener("click", () => analyserAvecIA(fin, decompte, btnIA, zoneIA));

  const btnRejouer = el("button", { type: "button", class: "bouton-pari" }, "Rejouer →");
  btnRejouer.addEventListener("click", () => demarrer(true));

  $("scene").replaceChildren(
    el("article", { class: `split axe--${fin.axe}` },
      el("div", { class: "col-droite" },
        blocVisuel(visuel, `2046 · Anticipation (fiction) · Axe ${AXES[fin.axe].libelle}`, `Ambiance : ${fin.ambiance}.`),
        el("div", { class: "fin__decompte-bloc" },
          el("h3", { class: "fin__bloc-titre" }, "Décompte de vos choix"),
          el("ol", { class: "fin__decompte" }, AXE_CLES.map((a) =>
            el("li", {}, puceAxe(a), el("strong", {}, `${decompte[a]}/${jeu.epoques.length}`)),
          )),
          el("p", { class: "fin__regle" }, egalite
            ? `Égalité tranchée par votre choix de ${jeu.epoques.at(-1).crise.annee} (${AXES[jeu.choix.at(-1).axe].libelle}).`
            : "L'axe majoritaire décide du monde de 2046."),
        ),
      ),
      el("div", { class: "col-droite" },
        el("div", { class: "fin__haut" },
          el("p", { class: "fin__surtitre" }, puceAxe(fin.axe), el("span", {}, "· Votre futur (anticipation, fiction)")),
          titre,
          el("p", { class: "fin__texte" }, fin.texte),
        ),
        autres.length ? el("div", { class: "autres" },
          el("h3", { class: "fin__bloc-titre" }, "Les 2 autres futurs possibles"),
          el("div", { class: "autres__onglets" }, onglets),
          texteAutre,
        ) : null,
        zoneIA,
        el("div", { class: "fin__actions" },
          btnRejouer,
          btnIA,
          el("a", { class: "fin__lien-salles", href: "/salles.html" }, "Explorer les salles →"),
        ),
      ),
    ),
  );
  titre.focus({ preventScroll: true });
}

/* ───────────── Clavier 100 % (1/2/3, Entrée, R) & Son ───────────── */
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.documentElement.classList.contains("menu-ouvert")) return;
  const tag = e.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;

  if (jeu.vue === "ouverture" && e.key === "Enter" && tag !== "A" && tag !== "BUTTON") {
    e.preventDefault();
    son.clic();
    demarrer(true);
  } else if (jeu.vue === "crise" && (e.key === "1" || e.key === "2" || e.key === "3")) {
    const idx = Number(e.key) - 1;
    const ep = jeu.epoques[jeu.index];
    if (ep?.cartes[idx]) {
      e.preventDefault();
      choisir(jeu.index, ep.cartes[idx]);
    }
  } else if (jeu.vue === "consequences" && e.key === "Enter" && tag !== "A" && tag !== "BUTTON") {
    if (jeu.actionSuite) {
      e.preventDefault();
      jeu.actionSuite();
    }
  } else if (jeu.vue === "fin" && (e.key === "r" || e.key === "R")) {
    e.preventDefault();
    demarrer(true);
  }
});

function initSon() {
  const b = $("bouton-son");
  if (!b) return;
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

async function init() {
  initSon();
  try {
    const [epoques, tronc] = await Promise.all([
      api("/futur/epoques"),
      api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee)),
    ]);
    jeu.epoques = epoques;
    jeu.tronc = tronc;
    const fins = await Promise.all(AXE_CLES.map((axe) =>
      api("/futur/fin", JSON_POST({ choix: jeu.epoques.map((ep) => ep.cartes.find((c) => c.axe === axe).id) })).then((r) => r.fin).catch(() => null)));
    fins.filter(Boolean).forEach((f) => (jeu.fins[f.axe] = f));
    afficherOuverture();
  } catch (e) {
    $("scene").replaceChildren(el("p", { class: "message", role: "alert" }, `Impossible de charger le jeu : ${e.message}`));
  }
}

init();
