// Le Pari 2046 : retour « hit » quand on répond.
// Mauvaise réponse : l'écran prend un coup, un voile rouge (vignette) pendant 0,5 s.
// Bonne réponse : le même effet en vert. Un seul flash par réponse (rien qui clignote en boucle).
// Avec prefers-reduced-motion : pas de flash.
// Module indépendant de futur.js : il réagit au verdict affiché (.verdict.est-juste / .est-faux).

const scene = document.getElementById("scene");
const calme = matchMedia("(prefers-reduced-motion: reduce)");

const voile = document.createElement("div");
voile.className = "impact";
voile.setAttribute("aria-hidden", "true");
document.body.append(voile);

function impact(type) {
  if (calme.matches) return;
  voile.classList.remove("impact--degats", "impact--soin");
  void voile.offsetWidth; // relance l'animation si deux réponses s'enchaînent
  voile.classList.add(type === "faux" ? "impact--degats" : "impact--soin");
}

voile.addEventListener("animationend", () => voile.classList.remove("impact--degats", "impact--soin"));

if (scene) {
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (!(n instanceof Element)) continue;
        // Verdict d'une réponse ou d'un Game Over, porté par l'écran qui vient d'apparaître.
        const verdict = n.matches(".vue") ? n.querySelector(":scope > .verdict, :scope .verdict") : null;
        if (!verdict) continue;
        if (verdict.classList.contains("est-faux")) impact("faux");
        else if (verdict.classList.contains("est-juste")) impact("juste");
        return;
      }
    }
  }).observe(scene, { childList: true, subtree: true });
}
