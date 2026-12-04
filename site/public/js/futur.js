// La Table des futurs, 2027-2046 (anticipation / fiction) — défi CGI, sans argent ni jetons.
// Entrée directe dans le jeu (Époque 1) : 4 crises, 3 cartes, conséquences (avec les inventions 2027-2046),
// récit qui s'empile/se replie, et 3 fins possibles en 2046 calculées par l'API.
// Données : /api/inventions?nature=anticipation, /api/futur/epoques, POST /api/futur/fin.
// Texte des données inséré via textContent uniquement (el()).
import { api, el } from "./musee.js";

const AXES = {
  tech: { libelle: "Technologie" },
  planete: { libelle: "Planète" },
  humain: { libelle: "Humain" },
};
const LETTRES = ["A", "B", "C"];
const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));
const EASE_OUT_EXPO = (() => {
  const v = `linear(${Array.from({ length: 21 }, (_, i) => easeOutExpo(i / 20).toFixed(4)).join(", ")})`;
  return CSS.supports("transition-timing-function", v) ? v : "cubic-bezier(.16,1,.3,1)";
})();
const anime = (cible, images, options) => (cible?.animate ? cible.animate(images, { fill: "forwards", ...options }) : null);
const $ = (id) => document.getElementById(id);

/* ───────────── Odomètre d'année pour la révélation 2043 → 2046 ───────────── */
function creerGrandeAnnee(classe = "revelation__annee") {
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
  return { noeud, changer, poser };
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

/* ───────────── La Table des futurs ───────────── */
const jeu = { epoques: [], choix: [], fin: null, tronc: [], fins: {} };
const scene = () => $("scene");
const JSON_POST = (corps) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
const finPeriode = (ep) => Number(String(ep.periode).split(/[-–]/).at(-1));
const aLaCrise = (titre) => (/^le\s/i.test(titre) ? `au ${titre.slice(3)}` : /^les\s/i.test(titre) ? `aux ${titre.slice(4)}` : `à ${titre.charAt(0).toLowerCase()}${titre.slice(1)}`);

function decalageHaut() {
  const bandeau = document.querySelector(".bandeau-fiction");
  return (bandeau ? Math.max(0, bandeau.getBoundingClientRect().bottom) : 0) + 20;
}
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
  const haut = Math.max(0, repere.getBoundingClientRect().top + scrollY - decalageHaut());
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

function demarrer(defilement = true) {
  son.arreterAmbiance();
  jeu.choix = [];
  jeu.fin = null;
  scene().replaceChildren(el("ol", { class: "recit", id: "recit", "aria-label": "Votre partie, époque par époque" }));
  $("main-jeu").hidden = false;
  ajouterEpoque(0, defilement);
}

function ajouterEpoque(i, defilement = true) {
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
    el("p", { class: "consigne" }, "Choisissez l'une des trois cartes : elle se retourne et ses conséquences apparaissent dessous."),
    cartes,
    suite,
  );
  $("recit").append(etape);
  majMain();
  if (defilement) focaliser(titreCrise, "start", etape);
}

/** Conséquences d'une carte : sa description, les inventions 2027-2046 qui suivent la crise, et la tendance. */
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
  focaliser(bloc, "nearest", bloc);
  const derniere = i === jeu.epoques.length - 1;
  suite.replaceChildren(bouton(derniere ? "Découvrir votre 2046" : `Passer à ${jeu.epoques[i + 1]?.crise.annee ?? ""}`, () => {
    etape.classList.add("est-passee");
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
      el("div", { class: "fin__actions" }, bouton("Réessayer", () => revelation(etape)), bouton("Rejouer", () => demarrer(true))),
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
  $("main-jeu").hidden = true; // les quatre époques jouées restent visibles au-dessus
  const [annee, ...reste] = fin.titre.split(" – ");
  const titre = el("h3", { class: "fin__titre", id: "titre-fin", tabindex: "-1" }, reste.length ? reste.join(" – ") : fin.titre,
    el("span", { class: "visuellement-cache" }, ` (${annee})`));
  const max = Math.max(...Object.values(decompte));
  const egalite = Object.values(decompte).filter((v) => v === max).length > 1;
  const autres = Object.values(jeu.fins).filter((f) => f.axe !== fin.axe);
  etape.replaceChildren(
    el("article", { class: `fin axe--${fin.axe}`, "aria-labelledby": "titre-fin" },
      el("p", { class: "fin__etiquette petites-capitales" },
        el("span", {}, "Votre futur · Anticipation (fiction)"),
        el("span", { class: "fin__badge" }, `Axe ${AXES[fin.axe].libelle}`),
      ),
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
        bouton("Rejouer", () => demarrer(true)),
        el("a", { href: "/salles.html" }, "Explorer les salles du musée"),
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
    const [epoques, tronc] = await Promise.all([
      api("/futur/epoques"),
      api("/inventions?nature=anticipation").then((liste) => liste.sort((a, b) => a.annee - b.annee)),
    ]);
    jeu.epoques = epoques;
    jeu.tronc = tronc;
    const fins = await Promise.all(Object.keys(AXES).map((axe) =>
      api("/futur/fin", JSON_POST({ choix: jeu.epoques.map((ep) => ep.cartes.find((c) => c.axe === axe).id) })).then((r) => r.fin).catch(() => null)));
    fins.filter(Boolean).forEach((f) => (jeu.fins[f.axe] = f));
    demarrer(false);
  } catch (e) {
    scene().replaceChildren(el("p", { class: "message", role: "status" }, `Impossible de charger le jeu : ${e.message}`));
  }
}

table();
