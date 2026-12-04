// Couche pixel du Pari 2046 (anticipation / fiction) : petits sprites animés, transition en blocs,
// confettis et score d'arcade. Même technique que les « pixels » de KEM, en JavaScript sans framework :
// chaque sprite est une grille peinte image par image avec des lettres d'une palette, puis rendue dans
// un canvas net (un pixel du dessin = un carré entier d'écran). À sa première apparition il se dessine
// carré par carré, ensuite il s'anime.
// Tout est décoratif (aria-hidden), s'arrête quand l'onglet est caché ou le sprite hors écran,
// et reste immobile avec prefers-reduced-motion. Aucun clignotement.

const reduit = matchMedia("(prefers-reduced-motion: reduce)");
export const immobile = () => reduit.matches;

// Familles de couleurs, aux couleurs du musée : chaque pixel tire sa nuance selon sa position.
const PALETTE = {
  w: ["#1b1b1b"], // encre
  W: ["#2b2b30", "#34343a"], // encre douce
  q: ["#62626c", "#6c6c76"], // gris texte
  s: ["#cfc9be", "#d6d0c6"], // gris vide
  l: ["#eceae4", "#f1efea"], // papier ombré
  k: ["#ffffff"], // blanc
  r: ["#b3261e", "#bf3027"], // rouge
  R: ["#e0645c", "#e8766e"], // rouge clair
  g: ["#1f5f3f", "#27704b", "#2d7a52"], // vert
  G: ["#5fae84", "#6dbb90"], // vert clair
  o: ["#9a4a1a", "#a85a25"], // orange alerte
  y: ["#e9b949", "#f0c75e"], // jaune
  b: ["#3f6fb5", "#4a7cc4"], // bleu
  B: ["#8fb3e6", "#9cbdea"], // bleu clair
  c: ["#6b4a2b", "#7a5533"], // bois
};

const hash = (x, y) => {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const couleur = (lettre, x, y) => {
  const famille = PALETTE[lettre] ?? PALETTE.w;
  return famille[Math.floor(hash(x, y) * famille.length)];
};

// Une grille vide et de quoi peindre dedans.
function grille(w, h) {
  const cells = new Array(w * h).fill(null);
  const g = {
    w, h, cells,
    px(x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (c && c !== "." && x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = c;
    },
    efface(x, y) { if (x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = null; },
    rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) g.px(x + i, y + j, c); },
    art(x, y, rangs) { rangs.forEach((ligne, j) => [...ligne].forEach((c, i) => g.px(x + i, y + j, c))); },
    disque(cx, cy, r, c) {
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) g.px(cx + x, cy + y, c);
    },
    ligne(x0, y0, x1, y1, c) { segment(x0, y0, x1, y1).forEach(([x, y]) => g.px(x, y, c)); },
    at: (x, y) => cells[y * w + x],
  };
  return g;
}

function segment(x0, y0, x1, y1) {
  const pts = [];
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return pts;
}

/* ───────────── Les sprites ───────────── */

// Cœur de vie : plein, vide, ou qui se brise (fissure, puis deux moitiés qui tombent).
const COEUR = [
  ".rr...rr.",
  "rRrr.rrrr",
  "rRrrrrrrr",
  "rrrrrrrrr",
  ".rrrrrrr.",
  "..rrrrr..",
  "...rrr...",
  "....r....",
];
const COEUR_VIDE = COEUR.map((r) => r.replace(/[rR]/g, "s"));
const FISSURE = [4, 4, 5, 4, 3, 4, 4, 4];
const coeur = {
  w: 11, h: 11, fps: 14,
  etats: { plein: { frames: 1 }, vide: { frames: 1 }, brise: { frames: 9, boucle: false } },
  draw(g, f, etat) {
    if (etat === "plein" || (etat === "brise" && f === 0)) return g.art(1, 1, COEUR);
    if (etat === "vide" || f >= 8) return g.art(1, 1, COEUR_VIDE);
    if (f === 1) {
      g.art(1, 1, COEUR);
      FISSURE.forEach((x, y) => g.px(1 + x, 1 + y, y ? "k" : null));
      return;
    }
    g.art(1, 1, COEUR_VIDE);
    const t = f - 1;
    const teinte = t > 4 ? "R" : "r";
    COEUR.forEach((rang, y) => [...rang].forEach((c, x) => {
      if (c === ".") return;
      if (x < FISSURE[y]) g.px(1 + x - 1, 1 + y + t - 1, teinte);
      else if (x > FISSURE[y]) g.px(1 + x + 1, 1 + y + t - 1, teinte);
    }));
  },
};

// Mnémo, le robot gardien des souvenirs : il attend, saute de joie, s'attriste, panique ou s'éteint.
const SAUT = [0, -1, -3, -4, -3, -1, 0, -1, -2, -3, -2, 0];
const robot = {
  w: 16, h: 23, fps: 6,
  etats: {
    repos: { frames: 16 },
    joie: { frames: 12, boucle: false, fps: 12 },
    triste: { frames: 6, boucle: false, fps: 6 },
    panique: { frames: 4, fps: 8 },
    eteint: { frames: 1 },
  },
  draw(g, f, etat) {
    const dy = etat === "joie" ? SAUT[f] : 0;
    const dx = etat === "panique" ? (f % 2 ? 1 : -1) : 0;
    const ox = 2 + dx, oy = 6 + dy;
    const eteint = etat === "eteint";
    // Ombre au sol, plus petite quand il saute.
    const ombre = dy <= -3 ? 6 : dy < 0 ? 8 : 10;
    g.rect(2 + (12 - ombre) / 2, 22, ombre, 1, "l");
    // Antenne.
    if (etat === "triste" && f >= 2) { g.px(ox + 7, oy - 1, "w"); g.px(ox + 8, oy - 1, "q"); }
    else { g.px(ox + 6, oy - 1, "w"); g.px(ox + 6, oy - 2, eteint ? "s" : etat === "panique" ? "o" : "r"); }
    // Tête, plaque et écran.
    g.rect(ox, oy, 12, 9, "w");
    g.rect(ox + 1, oy + 1, 10, 7, "l");
    g.rect(ox + 2, oy + 2, 8, 5, "w");
    // Visage sur l'écran.
    if (eteint) {
      g.rect(ox + 3, oy + 4, 2, 1, "q"); g.rect(ox + 7, oy + 4, 2, 1, "q");
    } else if (etat === "joie") {
      g.rect(ox + 3, oy + 3, 2, 1, "G"); g.rect(ox + 7, oy + 3, 2, 1, "G");
      g.px(ox + 3, oy + 5, "G"); g.px(ox + 8, oy + 5, "G"); g.rect(ox + 4, oy + 6, 4, 1, "G");
    } else if (etat === "triste") {
      g.rect(ox + 3, oy + 4, 2, 1, "B"); g.rect(ox + 7, oy + 4, 2, 1, "B");
      g.rect(ox + 4, oy + 5, 4, 1, "B"); g.px(ox + 3, oy + 6, "B"); g.px(ox + 8, oy + 6, "B");
    } else if (etat === "panique") {
      g.rect(ox + 3, oy + 3, 2, 2, "y"); g.rect(ox + 7, oy + 3, 2, 2, "y");
      g.rect(ox + 5, oy + 5, 2, 2, "o");
    } else {
      const cligne = f === 12 || f === 13;
      if (cligne) { g.rect(ox + 3, oy + 4, 2, 1, "G"); g.rect(ox + 7, oy + 4, 2, 1, "G"); }
      else { g.rect(ox + 3, oy + 3, 2, 2, "G"); g.rect(ox + 7, oy + 3, 2, 2, "G"); }
      g.rect(ox + 4, oy + 6, 4, 1, "G");
    }
    // Cou, corps, voyant de poitrine.
    g.rect(ox + 5, oy + 9, 2, 1, "q");
    g.rect(ox + 2, oy + 10, 8, 5, "w");
    g.rect(ox + 3, oy + 11, 6, 3, "l");
    g.rect(ox + 5, oy + 12, 2, 1, eteint ? "s" : "r");
    // Bras : levés de joie, sinon le long du corps.
    if (etat === "joie" && f < 11) {
      g.px(ox + 1, oy + 11, "w"); g.px(ox, oy + 10, "w"); g.px(ox - 1, oy + 9, "w");
      g.px(ox + 10, oy + 11, "w"); g.px(ox + 11, oy + 10, "w"); g.px(ox + 12, oy + 9, "w");
    } else {
      const bas = etat === "triste" || eteint ? 1 : 0;
      g.rect(ox + 1, oy + 11 + bas, 1, 3, "w"); g.rect(ox + 10, oy + 11 + bas, 1, 3, "w");
    }
    // Jambes.
    g.rect(ox + 3, oy + 15, 2, 1, "w"); g.rect(ox + 7, oy + 15, 2, 1, "w");
  },
};

// 2029 · Le réseau maillé qui se répare tout seul : un lien rompu se recoud, puis un paquet circule.
const NOEUDS = [[2, 3], [9, 1], [16, 4], [4, 11], [11, 9], [17, 13], [9, 14]];
const LIENS = [[0, 1], [1, 2], [0, 3], [2, 4], [3, 4], [4, 5], [3, 6], [6, 5], [2, 5]];
const ROMPU = [1, 4];
const reseau = {
  w: 20, h: 16, fps: 8,
  etats: { base: { frames: 20, pose: 19 } },
  draw(g, f) {
    LIENS.forEach(([a, b]) => g.ligne(...NOEUDS[a], ...NOEUDS[b], "s"));
    const pts = segment(...NOEUDS[ROMPU[0]], ...NOEUDS[ROMPU[1]]);
    const repare = Math.max(0, Math.min(pts.length, f - 5));
    pts.forEach(([x, y], k) => {
      const milieu = k > 2 && k < pts.length - 3;
      if (!milieu) g.px(x, y, "s");
      else if (k < 3 + repare) g.px(x, y, f >= 12 ? "s" : "G");
    });
    if (f < 5) pts.forEach(([x, y], k) => { if (k === 3 || k === pts.length - 4) g.px(x, y, "o"); });
    if (f >= 12) { const [x, y] = pts[Math.min(pts.length - 1, Math.round(((f - 12) / 7) * (pts.length - 1)))]; g.px(x, y, "y"); }
    NOEUDS.forEach(([x, y]) => g.rect(x - 1, y - 1, 2, 2, "b"));
  },
};

// 2033 · La forêt-éponge : la pluie tombe et disparaît dans le feuillage.
const GOUTTES = [[2, 0], [6, 5], [14, 9], [18, 3], [11, 12]];
const foret = {
  w: 20, h: 16, fps: 8,
  etats: { base: { frames: 14 } },
  draw(g, f) {
    g.rect(1, 15, 18, 1, "G");
    g.rect(9, 9, 2, 6, "c"); g.px(8, 14, "c"); g.px(11, 14, "c");
    g.disque(10, 6, 5, "g");
    g.disque(5, 9, 2, "g"); g.disque(15, 9, 2, "g");
    g.px(8, 3, "G"); g.px(7, 4, "G"); g.px(12, 5, "G"); g.px(10, 8, "G"); g.px(4, 8, "G");
    GOUTTES.forEach(([x, decal]) => {
      const y = (f + decal) % 14;
      for (const yy of [y, y + 1]) if (yy < 15 && !g.at(x, yy)) g.px(x, yy, "B");
    });
  },
};

// 2038 · Le virus et le vaccin en 48 h : le virus pulse, une bulle monte dans la fiole.
const virus = {
  w: 20, h: 16, fps: 5,
  etats: { base: { frames: 8 } },
  draw(g, f) {
    const long = f % 2 ? 3 : 2;
    [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].forEach(([dx, dy]) => {
      for (let k = 4; k < 4 + long; k++) g.px(7 + dx * k, 8 + dy * k, k === 3 + long ? "R" : "r");
    });
    g.disque(7, 8, 4, "r");
    g.px(6, 7, "R"); g.px(8, 9, "w"); g.px(5, 9, "w"); g.px(9, 6, "w");
    // Fiole.
    g.rect(15, 3, 4, 1, "q");
    g.rect(15, 4, 4, 10, "s");
    g.rect(16, 4, 2, 10, "k");
    g.rect(16, 8, 2, 6, "G");
    const bulle = 13 - (f % 6);
    if (bulle >= 8) g.px(16 + (f % 2), bulle, "k");
  },
};

// 2043 · La tempête solaire : le Soleil rayonne, un bouclier protège la Terre.
const soleil = {
  w: 20, h: 16, fps: 3,
  etats: { base: { frames: 4 } },
  draw(g, f) {
    const droits = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const diag = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
    (f % 2 ? diag : droits).forEach(([dx, dy]) => {
      const d = f % 2 ? 5 : 6;
      g.px(7 + dx * d, 8 + dy * d, "y"); g.px(7 + dx * (d + 1), 8 + dy * (d + 1), "o");
    });
    g.disque(7, 8, 4, "y");
    g.px(6, 6, "k"); g.px(9, 10, "o"); g.px(5, 10, "o");
    if (f >= 2) { g.px(12, 6, "o"); g.px(13, 7, "o"); g.px(13, 8, f === 3 ? "o" : "y"); }
    // Terre et bouclier.
    g.disque(17, 12, 2, "b");
    g.px(16, 11, "G"); g.px(18, 13, "G");
    [[14, 10], [14, 11], [14, 12], [14, 13], [15, 9], [15, 14]].forEach(([x, y]) => g.px(x, y, "B"));
  },
};

// Game Over · La cartouche mémoire se désagrège colonne par colonne, sans clignoter.
function cartouche(g) {
  g.rect(1, 1, 16, 14, "w");
  g.efface(1, 1); g.efface(16, 1);
  g.rect(5, 1, 8, 5, "q");
  g.rect(9, 2, 2, 3, "w");
  g.rect(3, 8, 12, 6, "k");
  g.rect(4, 9, 10, 1, "s");
  g.rect(4, 11, 7, 1, "s");
  g.rect(11, 12, 3, 1, "r");
}
const memoire = {
  w: 18, h: 20, fps: 12,
  etats: { base: { frames: 28, boucle: false, pose: 14 } },
  draw(g, f) {
    const base = grille(18, 16);
    cartouche(base);
    const p = f / 27;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 18; x++) {
      const c = base.at(x, y);
      if (!c) continue;
      const t0 = (x / 18) * 0.62 + hash(x, y) * 0.24;
      if (p <= t0) g.px(x, y, c);
      else if (p < t0 + 0.12) g.px(x, y + Math.round(((p - t0) / 0.12) * 3), "s");
      else g.px(x, y, "l"); // il ne reste qu'un fantôme pâle
    }
  },
};

// Jeton de casino (sans argent réel) : il tourne sur lui-même quand on en gagne.
const LARGEURS_JETON = [7, 5, 3, 1, 3, 5, 7, 7];
const jeton = {
  w: 9, h: 9, fps: 14,
  etats: { base: { frames: 1 }, gagne: { frames: 8, boucle: false } },
  draw(g, f, etat) {
    const l = etat === "gagne" ? LARGEURS_JETON[f] : 7;
    const x0 = Math.round((9 - l) / 2);
    for (let y = 1; y < 8; y++) {
      const marge = y === 1 || y === 7 ? 1 : 0;
      for (let x = x0 + marge; x < x0 + l - marge; x++) {
        const bord = y === 1 || y === 7 || x === x0 + marge || x === x0 + l - marge - 1;
        g.px(x, y, bord ? "o" : "y");
      }
    }
    if (l >= 5) { g.px(4, 3, "o"); g.px(4, 4, "w"); g.px(4, 5, "o"); }
  },
};

// Roulette pixel (page 404) : la roue tourne une fois, ralentit, et la bille s'arrête sur le 0.
const CASES_ROULETTE = 12;
const roulette = {
  w: 33, h: 33, fps: 16,
  etats: { base: { frames: 40, boucle: false } },
  draw(g, f) {
    const c = 16;
    const p = f / 39;
    const tour = (1 - (1 - p) ** 3) * Math.PI * 6; // décélère jusqu'à l'arrêt
    for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) {
      const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
      if (d > 15.6) continue;
      if (d > 14.2) { g.px(x, y, "c"); continue; }
      if (d < 4.2) { g.px(x, y, d < 2 ? "y" : "q"); continue; }
      let a = Math.atan2(dy, dx) - tour;
      a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const k = Math.floor((a / (2 * Math.PI)) * CASES_ROULETTE);
      g.px(x, y, k === 0 ? "g" : k % 2 ? "w" : "r");
    }
    // La bille tourne en sens inverse, puis se pose dans la case verte (le 0).
    const angleBille = Math.PI / CASES_ROULETTE - (1 - p) ** 2 * Math.PI * 10;
    const rayon = 12 - Math.round(p * 2);
    const bx = c + Math.cos(angleBille) * rayon, by = c + Math.sin(angleBille) * rayon;
    g.rect(Math.round(bx) - 1, Math.round(by) - 1, 2, 2, "k");
  },
};

const SPRITES = { coeur, robot, reseau, foret, virus, soleil, memoire, jeton, roulette };
/** Un sprite par crise, dans l'ordre des époques (2029, 2033, 2038, 2043). */
export const SPRITES_CRISES = ["reseau", "foret", "virus", "soleil"];

const cache = new Map();
function images(nom, etat) {
  const cle = `${nom}:${etat}`;
  if (!cache.has(cle)) {
    const def = SPRITES[nom];
    cache.set(cle, Array.from({ length: def.etats[etat].frames }, (_, f) => {
      const g = grille(def.w, def.h);
      def.draw(g, f, etat);
      return g.cells;
    }));
  }
  return cache.get(cle);
}

/* ───────────── Une seule boucle requestAnimationFrame pour tous les sprites ───────────── */
const actifs = new Set();
let raf = 0;
function boucle(maintenant) {
  raf = 0;
  for (const s of actifs) {
    if (!s.el.isConnected) { s.arreter(); continue; }
    if (!s.tick(maintenant)) actifs.delete(s);
  }
  reveiller();
}
function reveiller() {
  if (!raf && actifs.size && !document.hidden) raf = requestAnimationFrame(boucle);
}
document.addEventListener("visibilitychange", reveiller);

const PAS_ENTREE = 9; // ms entre deux carrés à l'entrée
const DUREE_CARRE = 220; // ms pour qu'un carré atteigne sa taille
const ease = (t) => 1 - (1 - t) ** 3;

/**
 * Crée un sprite pixel décoratif.
 *   sprite("robot", { taille: 3, etat: "repos" })  → { el, etat(nouvel), }
 * `taille` = pixels CSS par pixel du dessin. `entree: false` saute le dessin carré par carré.
 */
export function sprite(nom, { taille = 3, etat, entree = true, classe = "" } = {}) {
  const def = SPRITES[nom];
  const canvas = document.createElement("canvas");
  canvas.className = `pixel ${classe}`.trim();
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.width = `${def.w * taille}px`;
  canvas.style.height = `${def.h * taille}px`;
  const echelle = Math.max(1, Math.round(taille * (devicePixelRatio || 1)));
  canvas.width = def.w * echelle;
  canvas.height = def.h * echelle;
  const ctx = canvas.getContext("2d");
  const dureeEntree = def.w * 2 * PAS_ENTREE + def.h * PAS_ENTREE + DUREE_CARRE;

  const s = {
    el: canvas,
    etat: etat ?? Object.keys(def.etats)[0],
    image: 0,
    dernier: 0,
    fini: false,
    debut: entree && !immobile() ? null : -Infinity,
    visible: false,
  };
  const info = () => def.etats[s.etat];
  const pose = () => info().pose ?? (info().boucle === false ? info().frames - 1 : 0);
  if (immobile()) s.image = pose();

  const peindre = (maintenant) => {
    const cells = images(nom, s.etat)[s.image];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      const lettre = cells[y * def.w + x];
      if (!lettre) continue;
      let k = 1;
      if (s.debut === null) k = 0;
      else if (maintenant - s.debut < dureeEntree) {
        k = ease(Math.min(1, Math.max(0, (maintenant - s.debut - (x * 2 + y) * PAS_ENTREE) / DUREE_CARRE)));
      }
      if (k <= 0) continue;
      ctx.fillStyle = couleur(lettre, x, y);
      const c = echelle * k;
      ctx.fillRect(x * echelle + (echelle - c) / 2, y * echelle + (echelle - c) / 2, c, c);
    }
  };

  s.tick = (maintenant) => {
    if (!s.visible) return false;
    const entre = s.debut !== null && maintenant - s.debut < dureeEntree;
    const i = info();
    const anime = !immobile() && !entre && !s.fini && i.frames > 1;
    if (anime && maintenant - s.dernier >= 1000 / (i.fps ?? def.fps)) {
      s.dernier = maintenant;
      if (s.image + 1 >= i.frames) {
        if (i.boucle === false) s.fini = true;
        else s.image = 0;
      } else s.image += 1;
    }
    peindre(maintenant);
    return entre || (anime && !s.fini);
  };

  const io = new IntersectionObserver(([e]) => {
    s.visible = e.isIntersecting;
    if (s.visible && s.debut === null) s.debut = performance.now();
    if (s.visible) { actifs.add(s); reveiller(); }
  });
  io.observe(canvas);
  s.arreter = () => { io.disconnect(); actifs.delete(s); };

  peindre(performance.now());
  return {
    el: canvas,
    /** Change d'état (joie, triste…) et rejoue l'animation depuis le début. */
    etat(nouvel) {
      if (!def.etats[nouvel] || nouvel === s.etat) return;
      s.etat = nouvel;
      s.fini = false;
      s.dernier = 0;
      s.image = immobile() ? pose() : 0;
      peindre(performance.now());
      if (s.visible) { actifs.add(s); reveiller(); }
    },
  };
}

/* ───────────── Transition : un rideau de blocs pixel qui se forme puis se dissout ───────────── */
let enTransition = false;
const BLOCS = ["#fffcf8", "#f6f4f2", "#1b1b1b"]; // papier, papier ombré, encre

/** Change d'écran derrière un rideau de blocs (≈ 0,55 s). Sans animation si mouvement réduit. */
export function transitionBlocs(changer) {
  if (enTransition) return;
  if (immobile() || document.hidden) { changer(); return; }
  enTransition = true;
  const dpr = devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.className = "pixel-rideau";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.ceil(innerWidth * dpr);
  canvas.height = Math.ceil(innerHeight * dpr);
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const bloc = Math.round((innerWidth < 600 ? 22 : 30) * dpr);
  const cols = Math.ceil(canvas.width / bloc), rangs = Math.ceil(canvas.height / bloc);
  const seuils = [];
  for (let y = 0; y < rangs; y++) for (let x = 0; x < cols; x++) {
    seuils.push({ x, y, t: ((x + y) / (cols + rangs)) * 0.55 + hash(x, y) * 0.45, c: BLOCS[Math.floor(hash(y, x) * 3)] });
  }
  const ENTREE = 240, SORTIE = 320;
  let debut = 0, change = false;
  const dessiner = (p, couvre) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const b of seuils) {
      if (couvre ? b.t <= p : b.t > p) { ctx.fillStyle = b.c; ctx.fillRect(b.x * bloc, b.y * bloc, bloc, bloc); }
    }
  };
  const etape = (maintenant) => {
    if (!debut) debut = maintenant;
    const t = maintenant - debut;
    if (t < ENTREE) { dessiner(t / ENTREE, true); requestAnimationFrame(etape); return; }
    if (!change) {
      change = true;
      dessiner(1, true);
      try { changer(); } catch (e) { console.error(e); }
    }
    const p = (t - ENTREE) / SORTIE;
    if (p < 1) { dessiner(p, false); requestAnimationFrame(etape); return; }
    canvas.remove();
    enTransition = false;
  };
  requestAnimationFrame(etape);
  // Filet de sécurité : si le navigateur ne peint plus (onglet en arrière-plan, fenêtre réduite),
  // requestAnimationFrame ne tourne pas ; on change quand même d'écran et on libère la transition.
  setTimeout(() => {
    if (!change) { change = true; try { changer(); } catch (e) { console.error(e); } }
    if (enTransition) { canvas.remove(); enTransition = false; }
  }, ENTREE + SORTIE + 400);
}

/* ───────────── Confettis pixel ───────────── */
const TEINTES = ["r", "g", "G", "y", "b", "o", "w"];

/** Gerbe de carrés pixel depuis (x, y) en coordonnées de la fenêtre. Rien si mouvement réduit. */
export function confettis({ x = innerWidth / 2, y = innerHeight / 3, n = 36, force = 1 } = {}) {
  if (immobile() || document.hidden) return;
  const dpr = devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.className = "pixel-confettis";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.ceil(innerWidth * dpr);
  canvas.height = Math.ceil(innerHeight * dpr);
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const parts = Array.from({ length: n }, (_, k) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.95;
    const v = (4 + Math.random() * 6) * force;
    const famille = PALETTE[TEINTES[k % TEINTES.length]];
    return {
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      t: [4, 6, 6, 8][k % 4], c: famille[k % famille.length],
    };
  });
  const DUREE = 1500;
  let debut = 0, avant = 0;
  const etape = (maintenant) => {
    if (!debut) { debut = maintenant; avant = maintenant; }
    const dt = Math.min(3, (maintenant - avant) / 16.7);
    avant = maintenant;
    const age = maintenant - debut;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - DUREE * 0.55) / (DUREE * 0.45));
    for (const p of parts) {
      p.vy += 0.32 * dt; p.vx *= 0.985 ** dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      // Accroché à une grille de 2 px : le mouvement reste « pixel ».
      const px = Math.round(p.x / 2) * 2, py = Math.round(p.y / 2) * 2;
      ctx.fillStyle = p.c;
      ctx.fillRect(px * dpr, py * dpr, p.t * dpr, p.t * dpr);
    }
    if (age < DUREE) requestAnimationFrame(etape);
    else canvas.remove();
  };
  requestAnimationFrame(etape);
}

/* ───────────── Score d'arcade ───────────── */
const format = (n) => String(Math.max(0, Math.round(n))).padStart(5, "0");

/** Fait défiler le score affiché de `de` à `a` comme les rouleaux d'une machine à sous :
 *  les chiffres qui changent tournent, puis s'arrêtent un par un de gauche à droite. */
export function compterScore(noeud, de, a) {
  if (noeud._compte) cancelAnimationFrame(noeud._compte);
  if (immobile() || de === a) { noeud.textContent = format(a); return; }
  const avant = format(de), apres = format(a);
  const duree = 900;
  let debut = 0, dernier = 0;
  noeud.classList.add("est-rouleau");
  const etape = (maintenant) => {
    if (!debut) debut = maintenant;
    const p = Math.min(1, (maintenant - debut) / duree);
    if (maintenant - dernier > 55 || p === 1) {
      dernier = maintenant;
      noeud.textContent = [...apres].map((ch, k) => {
        if (ch === avant[k] || p >= 0.35 + k * 0.13) return ch;
        return String(Math.floor(Math.random() * 10));
      }).join("");
    }
    if (p < 1) noeud._compte = requestAnimationFrame(etape);
    else { noeud._compte = 0; noeud.classList.remove("est-rouleau"); }
  };
  noeud._compte = requestAnimationFrame(etape);
}
export const formatScore = format;
