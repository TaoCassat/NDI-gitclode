// Le Pari 2046 : chaque écran du jeu tient dans 100 % de la fenêtre.
// Filet de sécurité indépendant de futur.js : quand un écran (.vue) est plus haut que la place
// disponible (en-tête, HUD et mention fiction déduits), on le réduit avec `zoom`, jamais sous 60 %.
// Le récit qui défile avant chaque crise (.crise-recit) est volontairement exclu : il se lit au scroll.

const scene = document.getElementById("scene");
const jeu = document.getElementById("jeu");
const ZOOM_MIN = 0.6;

const px = (v) => Number.parseFloat(v) || 0;

function hauteurDisponible(vue) {
  const cs = getComputedStyle(jeu);
  const gap = px(cs.rowGap);
  const hud = document.getElementById("hud");
  const fiction = jeu.querySelector(".jeu__fiction");
  const hHud = hud && !hud.hidden ? hud.getBoundingClientRect().height + gap : 0;
  const hFiction = fiction ? fiction.getBoundingClientRect().height + gap : 0;
  const entete = px(getComputedStyle(document.body).getPropertyValue("--hauteur-header")) || 88;
  // Écran ordinaire : .jeu fait 100svh, la scène reçoit exactement la place restante.
  if (!vue.closest(".crise-decision")) return scene.clientHeight;
  // Écran de décision d'une crise : placé sous le récit, on lui donne la fenêtre moins l'en-tête.
  return innerHeight - entete - 16 - px(cs.paddingBottom) - hHud - hFiction;
}

let enCours = false;
// Chaque écran est suivi : son contenu peut grandir après l'affichage (conséquences, analyse IA).
const vues = new WeakSet();
const suivi = new ResizeObserver(() => ajuster());
function ajuster() {
  if (enCours || !scene || !jeu) return;
  enCours = true;
  requestAnimationFrame(() => {
    enCours = false;
    for (const vue of scene.querySelectorAll(":scope > .vue, .crise-decision > .vue")) {
      if (!vues.has(vue)) { vues.add(vue); suivi.observe(vue); }
      vue.style.zoom = "";
      const naturelle = vue.getBoundingClientRect().height;
      const dispo = hauteurDisponible(vue);
      if (naturelle > dispo && dispo > 0) {
        vue.style.zoom = String(Math.max(ZOOM_MIN, Math.floor((dispo / naturelle) * 1000) / 1000));
      }
    }
  });
}

if (scene && jeu) {
  new MutationObserver(ajuster).observe(scene, { childList: true, subtree: true });
  addEventListener("resize", ajuster, { passive: true });
  document.fonts?.ready.then(ajuster);
  // Les zones qui grandissent après coup (analyse IA, conséquences) déclenchent aussi un recalcul.
  new ResizeObserver(ajuster).observe(scene);
  ajuster();
}
