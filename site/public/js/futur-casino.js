// Le Pari 2046 · couche casino (sans argent réel) : sons de jetons, croupier IA, roulette du mode
// aléatoire et code secret « jackpot ». Utilisé par js/futur.js.
//
// Croupier IA : il donne un indice sur la PISTE de la bonne carte (technique, vivant ou collectif),
// jamais son titre. Une fois sur trois (annoncé au joueur), il bluffe et pousse vers une mauvaise piste :
// l'IA est utile, mais il faut la vérifier. Route DocAgent publique et rapide (~1,5 s) ; si elle échoue
// ou si sa réponse cite une carte, un indice local prend le relais.

const DOCAGENT_QUESTION = "https://musee-docagent.vercel.app/api/docagent/question";

/* ───────────── Sons (coupés par défaut, synthétisés : aucun fichier) ───────────── */
const CLE_SON = "pari2046-son";
let actif = false;
try { actif = localStorage.getItem(CLE_SON) === "1"; } catch { /* stockage indisponible */ }
let ctx = null;

export const sonActif = () => actif;
export function basculerSon() {
  actif = !actif;
  try { localStorage.setItem(CLE_SON, actif ? "1" : "0"); } catch { /* rien */ }
  if (actif) jouer("jeton");
  return actif;
}

const PARTITIONS = {
  jeton: [[1320, 0, 0.05, "square"], [1760, 0.06, 0.06, "square"]],
  mise: [[880, 0, 0.05, "square"], [660, 0.05, 0.05, "square"], [990, 0.1, 0.07, "square"]],
  gain: [[523, 0, 0.1, "triangle"], [659, 0.09, 0.1, "triangle"], [784, 0.18, 0.18, "triangle"]],
  perte: [[330, 0, 0.14, "sawtooth"], [247, 0.13, 0.22, "sawtooth"]],
  jackpot: [523, 659, 784, 1047, 784, 1047, 1319].map((f, k) => [f, k * 0.07, 0.09, "square"]),
  roulette: Array.from({ length: 14 }, (_, k) => [1500, 0.03 * k + 0.0025 * k * k, 0.02, "square"]),
};

/** Joue un petit son d'arcade, seulement si le joueur a activé le son. */
export function jouer(nom) {
  if (!actif || !PARTITIONS[nom]) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    for (const [freq, debut, duree, forme] of PARTITIONS[nom]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = forme;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + debut);
      gain.gain.exponentialRampToValueAtTime(0.05, t0 + debut + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + debut + duree);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + debut);
      osc.stop(t0 + debut + duree + 0.02);
    }
  } catch { /* audio indisponible : on reste silencieux */ }
}

/* ───────────── Croupier IA ───────────── */
export const PISTES = {
  tech: { nom: "technique", phrase: "une machine, un réseau ou une découverte scientifique" },
  planete: { nom: "vivant", phrase: "une solution qui s'appuie sur la nature et le vivant" },
  humain: { nom: "collectif", phrase: "une solution collective, portée par les gens eux-mêmes" },
};

const normaliser = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const MOTS_VIDES = new Set(["les", "des", "une", "dans", "chaque", "ville", "pour", "seule"]);

/** Vrai si le texte cite une carte (son titre, ou deux mots forts de son titre) : on refuse alors l'indice. */
function citeUneCarte(texte, cartes) {
  const t = ` ${normaliser(texte)} `;
  return cartes.some((c) => {
    const titre = normaliser(c.titre).replace(/^(l|le|la|les|un|une) /, "");
    if (t.includes(` ${titre} `)) return true;
    const forts = titre.split(" ").filter((m) => m.length >= 5 && !MOTS_VIDES.has(m));
    return forts.filter((m) => t.includes(` ${m} `)).length >= 2;
  });
}

function indiceLocal(ep, cible) {
  const piste = PISTES[cible.axe];
  return `En ${ep.crise.annee}, moi je miserais sur ${piste.phrase}. À toi de voir quelle carte correspond à cette piste.`;
}

/** Cotes affichées par le croupier : sa carte favorite est cotée bas, les autres plus haut. */
function cotes(cartes, cible) {
  const autres = [2.5, 4];
  if (Math.random() < 0.5) autres.reverse();
  let k = 0;
  return cartes.map((c) => (c.id === cible.id ? 1.5 : autres[k++]));
}

/**
 * Consulte le croupier pour une époque.
 * @returns {Promise<{ texte, source: "ia"|"local", bluff, cible, cotes: number[] }>}
 */
export async function consulterCroupier(ep, canon, { chanceBluff = 1 / 3 } = {}) {
  const bluff = Math.random() < chanceBluff;
  const leurres = ep.cartes.filter((c) => c.id !== canon.id);
  const cible = bluff ? leurres[Math.floor(Math.random() * leurres.length)] : canon;
  const piste = PISTES[cible.axe];
  const question = [
    "Jeu « Le Pari 2046 » du musée (anticipation, fiction). Tu es le croupier, malicieux mais bref.",
    `Crise de ${ep.crise.annee} : ${ep.crise.titre}.`,
    `Paris possibles : ${ep.cartes.map((c) => c.titre).join(" ; ")}.`,
    `En 2 phrases courtes, tutoie le joueur et oriente-le vers la piste « ${piste.phrase} ».`,
    "Ne cite aucun titre de carte, aucun numéro, ne donne pas la réponse.",
  ].join(" ").slice(0, 600);

  let texte = "", source = "local";
  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), 7000);
  try {
    const rep = await fetch(DOCAGENT_QUESTION, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controleur.signal,
      body: JSON.stringify({ question }),
    });
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    const data = await rep.json();
    const brut = typeof data?.reponse === "string" ? data.reponse.trim().slice(0, 400) : "";
    if (brut && !citeUneCarte(brut, ep.cartes)) { texte = brut; source = "ia"; }
  } catch { /* repli local ci-dessous */ } finally {
    clearTimeout(minuterie);
  }
  if (!texte) texte = indiceLocal(ep, cible);
  return { texte, source, bluff, cible, cotes: cotes(ep.cartes, cible) };
}

/** Bilan de fin par la même route IA, avec un repli local. */
export async function analyserPartie(resume, repli) {
  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), 9000);
  try {
    const rep = await fetch(DOCAGENT_QUESTION, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controleur.signal,
      body: JSON.stringify({ question: resume.slice(0, 600) }),
    });
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    const data = await rep.json();
    const texte = typeof data?.reponse === "string" ? data.reponse.trim().slice(0, 700) : "";
    if (!texte) throw new Error("vide");
    return { texte, source: "ia", inventions: Array.isArray(data.inventions) ? data.inventions.slice(0, 3) : [] };
  } catch {
    return { texte: repli, source: "local", inventions: [] };
  } finally {
    clearTimeout(minuterie);
  }
}

/* ───────────── Mode aléatoire : la roulette tire une règle ───────────── */
export const VARIANTES = [
  { id: "honnete", nom: "Croupier honnête", detail: "Le croupier ne bluffe jamais. Cartes mélangées.", bluff: 0, jetons: 2, duree: 25, bonus: 0 },
  { id: "filou", nom: "Croupier filou", detail: "Il bluffe une fois sur deux, mais vous partez avec 4 jetons.", bluff: 0.5, jetons: 4, duree: 25, bonus: 0 },
  { id: "eclair", nom: "Chrono éclair", detail: "15 secondes pour décider, +50 points par bonne réponse.", bluff: 1 / 3, jetons: 2, duree: 15, bonus: 50 },
  { id: "banque", nom: "Banque généreuse", detail: "5 jetons au départ pour consulter le croupier.", bluff: 1 / 3, jetons: 5, duree: 25, bonus: 0 },
];
export const REGLE_NORMALE = { id: "normal", nom: "Partie classique", detail: "", bluff: 1 / 3, jetons: 2, duree: 25, bonus: 0 };

/**
 * Fait défiler les règles comme un rouleau, puis s'arrête sur l'une d'elles (aléatoire).
 * `afficher(nom)` est appelé à chaque cran ; renvoie la variante tirée.
 */
export function tournerRoulette(afficher, immobile) {
  const tiree = VARIANTES[Math.floor(Math.random() * VARIANTES.length)];
  if (immobile) { afficher(tiree.nom); return Promise.resolve(tiree); }
  jouer("roulette");
  const crans = 12 + VARIANTES.indexOf(tiree);
  return new Promise((ok) => {
    let k = 0;
    const suivant = () => {
      afficher(VARIANTES[k % VARIANTES.length].nom);
      if (k >= crans) { ok(tiree); return; }
      k += 1;
      setTimeout(suivant, 45 + k * k * 1.6);
    };
    suivant();
  });
}

/** Mélange (Fisher-Yates), sans toucher au tableau d'origine. */
export function melanger(liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

/* ───────────── Code secret : ↑ ↑ ↓ ↓ ← → ← → B A ───────────── */
const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
let progression = 0;
/** À appeler à chaque touche ; renvoie vrai quand le code vient d'être complété. */
export function codeSecret(touche) {
  const t = String(touche).toLowerCase();
  progression = t === KONAMI[progression] ? progression + 1 : t === KONAMI[0] ? 1 : 0;
  if (progression === KONAMI.length) { progression = 0; return true; }
  return false;
}
