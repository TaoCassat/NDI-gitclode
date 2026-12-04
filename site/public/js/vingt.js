// Grand « 40 » (2006 → 2046) dessiné par des photos qui glissent le long de son tracé, derrière le titre de l'accueil.
// Portage en Canvas 2D de la scène « scene-header » de 20 years of Kategora (inspirations/3/miroir/_nuxt/j_ni1uFH.js) :
// même « 0 » (le « 2 » est remplacé par un « 4 »), mêmes paramètres (300 vignettes, cycle de 180 s, profil de taille le long du tracé, bruit,
// survol qui agrandit, ordre de dessin), même enchaînement d'entrée (amas qui éclate le long du tracé).
// Seul écart : pas de flou de profondeur (shader WebGL), remplacé par l'opacité.
// Décoratif : le canvas est aria-hidden, et il ne s'anime pas en « mouvement réduit » (image fixe).

// « 40 » géométrique et symétrique autour du logo NDI (centre de l'écran) : un « 4 » (hampe, diagonale, barre)
// et un « 0 » elliptique, tous deux larges de 380 et hauts de 195 (proportion plus large et moins haute),
// séparés par 200 pour le logo. Deux sous-tracés : les vignettes sautent du 4 au 0 sans traverser le logo.
const TRACE = "M300,195L300,0L0,134L380,134"
  + "M770,0A190,97.5 0 1,1 770,195A190,97.5 0 1,1 770,0";
const VB = { x: 0, y: 0, l: 960, h: 195 };
// Taille des vignettes le long du tracé (fraction de la hauteur du tracé) [KAT If]
const PROFIL = [
  { at: 0, size: .09 }, { at: .07, size: .01 }, { at: .12, size: .1 }, { at: .2, size: .06 }, { at: .3, size: .02 },
  { at: .34, size: .1 }, { at: .45, size: .02 }, { at: .48, size: .01 }, { at: .51, size: .1 }, { at: .6, size: .08 },
  { at: .67, size: .01 }, { at: .74, size: .09 }, { at: .85, size: .08 }, { at: .93, size: .01 }, { at: 1, size: .1 },
];
const BUREAU = { duration: 180, scale: .76, offsetX: 0, offsetY: -.25, tuiles: 2.15, count: 300, spread: 1, pathDeviation: .03, sizeDeviation: .35, noiseSpeed: .2, fadeIn: .02, fadeOut: .1, mouseToCycle: 2.5, mouseToPath: 1, mouseToNoise: 2, hoverSize: .4, hoverRange: .15, hoverSmoothing: .3, highlightThreshold: .7, depth: 0 };
const MOBILE = { ...BUREAU, scale: .8, offsetX: 0, offsetY: -.26, fadeOut: .05, mouseToCycle: .01, mouseToPath: .01, mouseToNoise: .01, hoverSize: .3, hoverRange: 0, hoverSmoothing: 0 };
const INTRO_F = { mouseToPath: 0, mouseToNoise: .7, hoverSize: .25, hoverRange: 0, hoverSmoothing: .5 }; // [KAT _f]
const MAX = 500, DEPART = 150; // [KAT hf, gf]
const FOCALE = 267, PROF = 200, Z_REPOS = 2 / (PROF / 2), DELTA_TANGENTE = .1; // [KAT yf, bf, wf, jf]

const lisse = (a, b, x) => { if (b <= a) return +(x >= a); const r = Math.min(Math.max((x - a) / (b - a), 0), 1); return r * r * (3 - 2 * r); };
const amorti = (dt, t) => (t > 0 ? 1 - Math.exp(-dt / t) : 1);
const bruit = (t, ph, fr, o) => Math.sin(t * fr[o] + ph[o]) * .5 + Math.sin(t * fr[o + 1] * 2.3 + ph[o + 1]) * .3 + Math.sin(t * fr[o + 2] * 4.1 + ph[o + 2]) * .2;
function taille(t) {
  const a = PROFIL[0], z = PROFIL[PROFIL.length - 1];
  if (t <= a.at) return a.size;
  if (t >= z.at) return z.size;
  const r = PROFIL.findIndex((p) => p.at >= t), p = PROFIL[r - 1], q = PROFIL[r];
  return p.size + (q.size - p.size) * (t - p.at) / (q.at - p.at);
}
// Easings GSAP
const E = {
  "power2.out": (t) => 1 - (1 - t) ** 3,
  "power2.in": (t) => t ** 3,
  "power2.inOut": (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  "power3.inOut": (t) => (t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2),
  "expo.out": (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)),
};

function echantillonner() {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("style", "position:absolute;width:0;height:0;visibility:hidden");
  p.setAttribute("d", TRACE);
  svg.append(p);
  document.body.append(svg);
  const n = 1000, l = p.getTotalLength(), pts = new Float32Array((n + 1) * 2);
  for (let i = 0; i <= n; i++) {
    const q = p.getPointAtLength(i / n * l);
    pts[i * 2] = q.x; pts[i * 2 + 1] = q.y;
  }
  svg.remove();
  // Saut entre deux sous-tracés (du « 4 » au « 0 ») : segment à ne jamais peupler.
  pts.sauts = [];
  for (let i = 0; i < n; i++) if (Math.hypot(pts[i * 2 + 2] - pts[i * 2], pts[i * 2 + 3] - pts[i * 2 + 1]) > 20) pts.sauts.push(i / n, (i + 1) / n);
  return pts;
}
function point(pts, t, o) {
  const n = pts.length / 2 - 1, i = Math.min(Math.max(t, 0), 1) * n, a = Math.min(Math.floor(i), n - 1), f = i - a;
  o.x = pts[a * 2] + (pts[a * 2 + 2] - pts[a * 2]) * f;
  o.y = pts[a * 2 + 1] + (pts[a * 2 + 3] - pts[a * 2 + 1]) * f;
  return o;
}
const A = { x: 0, y: 0 }, B = { x: 0, y: 0 };
function tangente(pts, t, o) {
  point(pts, t - DELTA_TANGENTE, A); point(pts, t + DELTA_TANGENTE, B);
  const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1;
  o.x = dx / l; o.y = dy / l;
  return o;
}

/**
 * Charge les images en vignettes de 256 px (une seule fois), en ignorant celles qui échouent.
 * Rend la liste dès que `assez` vignettes sont prêtes (ou que tout est fini) : la scène démarre sans attendre
 * les 63 décodages, et les vignettes suivantes s'ajoutent à la même liste au fil de l'eau.
 */
function vignettes(urls, assez = 12) {
  const liste = [];
  let finies = 0;
  if (!urls.length) return Promise.resolve(liste);
  return new Promise((pret) => urls.forEach(async (u) => {
    const v = await vignette(u);
    finies++;
    if (v) liste.push(v);
    if (liste.length >= assez || finies === urls.length) pret(liste);
  }));
}
async function vignette(u) {
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = u;
    await img.decode();
    const r = img.naturalWidth / img.naturalHeight;
    const l = r >= 1 ? 256 : Math.round(256 * r), h = r >= 1 ? Math.round(256 / r) : 256;
    const bmp = await createImageBitmap(img, { resizeWidth: l, resizeHeight: h, resizeQuality: "medium" });
    return { bmp, r };
  } catch {
    return null;
  }
}

/**
 * Lance la scène dans `hero` avec les images `urls`. `depart` : promesse résolue quand l’entrée peut commencer.
 * `surDepart` : appelé au début de l’entrée (l’accueil y cale le compteur d’années). Retourne une fonction d’arrêt.
 */
export async function animerVingt(hero, urls, depart = Promise.resolve(), surDepart = () => {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "hero__vingt";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const images = await vignettes(urls);
  if (!images.length || !ctx) return canvas.remove();

  const reduit = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 743px)");
  const pts = echantillonner();
  const ref = () => (mobile.matches ? MOBILE : BUREAU);
  const s = { ...ref(), mouseInfluence: 1, zSpeed: Z_REPOS, fade: 0 };

  // État par vignette [KAT ip]
  const img = Uint16Array.from({ length: MAX }, () => Math.floor(Math.random() * urls.length)); // modulo la liste, qui grandit au chargement
  const profAlea = Float32Array.from({ length: MAX }, () => Math.random() * 2 - 1);
  const phases = Float32Array.from({ length: MAX * 6 }, () => Math.random() * Math.PI * 2);
  const freqs = Float32Array.from({ length: MAX * 6 }, () => .6 + Math.random() * .8);
  const survol = new Float32Array(MAX), px = new Float32Array(MAX), py = new Float32Array(MAX), cote = new Float32Array(MAX), opa = new Float32Array(MAX), prof = new Float32Array(MAX);
  let cycle = 0, temps = 0, z = 0;
  const p = { x: 0, y: 0 }, n = { x: 0, y: 0 };

  // Souris : position et vitesse (normalisée par la largeur d'écran, amortie)
  const souris = { x: 0, y: 0, dans: false, vitesse: 0, brute: 0, t: 0 };
  const surSouris = (e) => {
    const r = canvas.getBoundingClientRect(), now = performance.now();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (souris.dans && souris.t) {
      const dt = Math.max(now - souris.t, 1) / 1000;
      souris.brute = Math.min(Math.hypot(x - souris.x, y - souris.y) / innerWidth / dt, 2);
    }
    Object.assign(souris, { x, y, dans: true, t: now });
  };
  hero.addEventListener("pointermove", surSouris, { passive: true });
  hero.addEventListener("pointerleave", () => (souris.dans = false));
  const surMolette = (e) => (s.zSpeed = Math.min(s.zSpeed + Math.abs(e.deltaY) * 5e-4, 2));
  addEventListener("wheel", surMolette, { passive: true });

  // Taille du canvas
  let L = 0, H = 0, dpr = 1;
  const dimensionner = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    L = r.width; H = r.height;
    canvas.width = Math.round(L * dpr); canvas.height = Math.round(H * dpr);
  };
  dimensionner();
  new ResizeObserver(dimensionner).observe(canvas);
  const changerRef = () => Object.assign(s, ref());
  mobile.addEventListener("change", changerRef);

  // Entrée [KAT ap] : amas en profondeur qui apparaît (2 s), puis éclate le long du tracé.
  const tweens = [];
  const vers = (debut, duree, ease, props, depuis) => {
    for (const [k, v] of Object.entries(props)) tweens.push({ debut, duree, ease: E[ease], k, de: depuis?.[k], a: v });
  };
  if (!reduit.matches) {
    Object.assign(s, { zSpeed: 1.5, scale: ref().scale * 1.3 / .85, spread: -1, pathDeviation: .5, noiseSpeed: .02, fadeIn: 0, fadeOut: 0, sizeDeviation: 0, depth: 1, count: DEPART, ...INTRO_F });
    const R = ref();
    vers(.3, 2, "power2.out", { fade: 1 });
    // « Continuer » déclenché automatiquement à 1,2 s (pas de bouton Entrer sur notre accueil)
    const c = 1.2;
    vers(c, .5, "power2.out", { mouseInfluence: 0 });
    vers(c, 1.2, "power2.out", { depth: R.depth });
    vers(c, .7, "power2.in", { spread: 0, sizeDeviation: R.sizeDeviation, noiseSpeed: 5, fadeIn: 1, fadeOut: 1 }, { spread: -1, sizeDeviation: 0 });
    vers(c, .8, "power3.inOut", { pathDeviation: R.pathDeviation, scale: R.scale * .8 / .85 });
    tweens.push({ debut: c + .75, duree: 0, k: "count", a: R.count, ease: E["power2.out"] });
    vers(c + .75, 2.5, "expo.out", { spread: 1, fadeIn: R.fadeIn, fadeOut: R.fadeOut, scale: R.scale, noiseSpeed: R.noiseSpeed }, { spread: 0, fadeIn: .5, noiseSpeed: 5 });
    vers(c + .75, 2.5, "power2.inOut", { mouseInfluence: 1 }, { mouseInfluence: 0 });
    vers(c + .75, 2.5, "power2.inOut", Object.fromEntries(Object.keys(INTRO_F).map((k) => [k, R[k]])));
  } else s.fade = 1;

  const appliquerTweens = (t) => {
    for (const w of tweens) {
      if (t < w.debut) continue;
      if (w.depart === undefined) w.depart = w.de ?? s[w.k];
      const e = w.duree ? w.ease(Math.min((t - w.debut) / w.duree, 1)) : 1;
      s[w.k] = w.depart + (w.a - w.depart) * e;
      if (w.k === "count") s.count = w.a;
    }
  };

  const ordre = [], grands = [];
  function calculer(dt, vitesse, mx, my) {
    const S = Math.round(s.count), hP = VB.h;
    const dev = s.pathDeviation * hP * (1 + vitesse * s.mouseToPath);
    const tSurvol = s.hoverSize * hP, portee = s.hoverRange * hP, lissage = amorti(dt, s.hoverSmoothing);
    const cx = VB.x + VB.l / 2, cy = VB.y + VB.h / 2;
    for (let r = 0; r < S; r++) {
      const o = r * 6, b1 = bruit(temps, phases, freqs, o), b2 = bruit(temps, phases, freqs, o + 3);
      let t = cycle + (S > 1 ? r / (S - 1) : 0) * s.spread;
      t -= Math.floor(t);
      point(pts, t, p); tangente(pts, t, n);
      const M = b1 * dev, X = p.x - n.y * M, Y = p.y + n.x * M;
      const F = taille(t) * hP * s.tuiles * Math.max(1 + b2 * s.sizeDeviation, 0); // tuiles : trait plus épais que le « 20 » (tracé moins haut)
      const I = (((profAlea[r] + z + 1) % 2) + 2) % 2 - 1, ee = I * s.depth, te = FOCALE / (FOCALE - ee * PROF);
      let cible = 0;
      if (mx !== null && portee > 0) cible = 1 - lisse(0, portee, Math.hypot(X - mx, Y - my));
      survol[r] += (cible - survol[r]) * lissage;
      cote[r] = (F + (tSurvol - F) * survol[r]) * te;
      px[r] = cx + (X - cx) * te; py[r] = cy + (Y - cy) * te;
      prof[r] = I;
      let dansSaut = false;
      for (let j = 0; j < pts.sauts.length; j += 2) if (t >= pts.sauts[j] - .002 && t <= pts.sauts[j + 1] + .002) dansSaut = true;
      opa[r] = dansSaut ? 0 : lisse(0, s.fadeIn, t) * lisse(0, s.fadeOut, 1 - t) * (1 - lisse(.75, 1, Math.abs(ee)));
    }
    return S;
  }

  function dessiner(S) {
    const k = s.scale * L / VB.l; // pixels par unité du tracé : le « 20 » occupe scale × la largeur
    const ox = L / 2 + s.offsetX * L - (VB.x + VB.l / 2) * k, oy = H / 2 + s.offsetY * H - (VB.y + VB.h / 2) * k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L, H);
    // Colonne du bouton de menu laissée vide (le canvas reste centré sur la page, donc sur le logo).
    const reserve = parseFloat(getComputedStyle(canvas).getPropertyValue("--reserve-menu")) || 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, L - reserve, H);
    ctx.clip();
    // Ordre [KAT draw] : d'arrière en avant selon la profondeur, les petites d'abord, les grandes (survolées) par-dessus.
    ordre.length = 0; grands.length = 0;
    for (let i = 0; i < S; i++) ordre.push(i);
    if (s.depth > .001) ordre.sort((a, b) => prof[a] - prof[b] || a - b);
    const seuil = s.hoverSize * VB.h * s.highlightThreshold;
    const tracer = (i) => {
      const a = opa[i] * s.fade;
      if (a <= .003 || cote[i] <= 0) return;
      const { bmp, r } = images[img[i] % images.length];
      const l = (r >= 1 ? cote[i] : cote[i] * r) * k, h = (r >= 1 ? cote[i] / r : cote[i]) * k;
      ctx.globalAlpha = Math.min(a, 1);
      ctx.drawImage(bmp, ox + px[i] * k - l / 2, oy + py[i] * k - h / 2, l, h);
    };
    for (const i of ordre) cote[i] < seuil ? tracer(i) : grands.push(i);
    grands.sort((a, b) => cote[a] - cote[b] || a - b);
    for (const i of grands) tracer(i);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Boucle, en pause quand l'accueil n'est plus visible
  let visible = true, prec = null, debut = null, raf = 0, arret = false;
  function boucle(now) {
    raf = 0;
    if (arret || !visible) return;
    const dt = prec === null ? 0 : Math.min(Math.max((now - prec) / 1000, 0), .1);
    prec = now;
    if (debut === null) debut = now;
    appliquerTweens((now - debut) / 1000);
    souris.vitesse += (souris.brute - souris.vitesse) * amorti(dt, .25);
    souris.brute *= 1 - amorti(dt, .1);
    const v = souris.vitesse * s.mouseInfluence;
    cycle = (cycle + dt / (s.duration / (1 + v * s.mouseToCycle))) % 1;
    temps += dt * s.noiseSpeed * (1 + v * s.mouseToNoise);
    s.zSpeed += (Z_REPOS - s.zSpeed) * amorti(dt, 1.2);
    z += s.zSpeed * dt;
    let mx = null, my = null;
    if (souris.dans) {
      const k = s.scale * L / VB.l;
      mx = VB.x + VB.l / 2 + (souris.x - L / 2 - s.offsetX * L) / k;
      my = VB.y + VB.h / 2 + (souris.y - H / 2 - s.offsetY * H) / k;
    }
    dessiner(calculer(dt, v, mx, my));
    raf = requestAnimationFrame(boucle);
  }

  await depart;
  if (reduit.matches) {
    calculer(0, 0, null, null);
    dessiner(Math.round(s.count));
    return () => {};
  }
  performance.mark?.("vingt-depart");
  surDepart(); // l’entrée commence : l'accueil cale le compteur d'années dessus
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf && !arret) { prec = null; raf = requestAnimationFrame(boucle); }
  }).observe(hero);
  return () => {
    arret = true;
    cancelAnimationFrame(raf);
    removeEventListener("wheel", surMolette);
  };
}
