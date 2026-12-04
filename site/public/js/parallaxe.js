// Parallaxe fluide sur les images éditoriales du site.
// Chargé une seule fois via menu.js sur toutes les pages.
// Exclut logos, SVG, vignettes du menu et images en position fixed.
// Utilise uniquement les propriétés CSS individuelles (translate / scale) dans un cadre overflow: hidden
// pour ne jamais créer de bord blanc ni écraser les transitions :hover existantes.

const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)");
const images = new Set();
let raf = 0;
let rafScan = 0;

function borne(min, max, v) {
  return v < min ? min : v > max ? max : v;
}

function estExclue(img) {
  if (!(img instanceof HTMLImageElement)) return true;
  if (img.matches(".menu__image, .pied__logo, [data-no-parallax]")) return true;
  if (img.closest(".menu, .logo-ndi, .pied, [data-no-parallax]")) return true;
  const src = (img.getAttribute("src") || img.currentSrc || "").toLowerCase();
  if (src.endsWith(".svg") || src.includes(".svg?")) return true;
  const parent = img.parentElement;
  if (!parent) return true;
  const styleParent = getComputedStyle(parent);
  const clip = styleParent.overflow === "hidden" || styleParent.overflow === "clip"
    || (styleParent.overflowX === "hidden" && styleParent.overflowY === "hidden")
    || (styleParent.overflowX === "clip" && styleParent.overflowY === "clip");
  if (!clip) return true;
  for (let el = img; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).position === "fixed") return true;
  }
  return false;
}

function enregistrer(racine = document.body) {
  if (!racine) return;
  if (mouvementReduit.matches) return;
  const candidates = racine instanceof HTMLImageElement ? [racine] : racine.querySelectorAll("img");
  for (const img of candidates) {
    if (images.has(img) || estExclue(img)) continue;
    img.classList.add("parallax-img");
    images.add(img);
  }
  planifier();
}

function nettoyer() {
  for (const img of images) {
    img.classList.remove("parallax-img");
    img.style.removeProperty("--px-x");
    img.style.removeProperty("--px-y");
  }
  images.clear();
}

function mettreAJour() {
  raf = 0;
  if (mouvementReduit.matches) return;
  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;

  for (const img of images) {
    if (!img.isConnected) {
      images.delete(img);
      continue;
    }
    const cadre = img.parentElement;
    if (!cadre) continue;
    const rect = cadre.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (rect.bottom < -120 || rect.top > vh + 120 || rect.right < -120 || rect.left > vw + 120) continue;

    if (cadre.closest(".frise--horizontale")) {
      const px = borne(-1, 1, (rect.left + rect.width / 2 - vw / 2) / (vw / 2 + rect.width / 2));
      const maxX = Math.min(34, rect.width * 0.055);
      img.style.setProperty("--px-x", `${(-px * maxX).toFixed(2)}px`);
      img.style.setProperty("--px-y", "0px");
    } else {
      const py = borne(-1, 1, (rect.top + rect.height / 2 - vh / 2) / (vh / 2 + rect.height / 2));
      const maxY = Math.min(28, rect.height * 0.055);
      img.style.setProperty("--px-x", "0px");
      img.style.setProperty("--px-y", `${(py * maxY).toFixed(2)}px`);
    }
  }
}

function planifier() {
  if (!raf && !mouvementReduit.matches) raf = requestAnimationFrame(mettreAJour);
}

function planifierScan() {
  if (!rafScan && !mouvementReduit.matches) {
    rafScan = requestAnimationFrame(() => {
      rafScan = 0;
      enregistrer(document.body);
    });
  }
}

export function initialiserParallaxe() {
  if (!document.body) return;
  if (!mouvementReduit.matches) enregistrer(document.body);

  window.addEventListener("scroll", planifier, { passive: true });
  window.addEventListener("resize", planifier, { passive: true });
  window.addEventListener("load", planifier, { passive: true });

  const observateur = new MutationObserver((mutations) => {
    if (mouvementReduit.matches) return;
    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        planifierScan();
        break;
      }
    }
  });
  observateur.observe(document.body, { childList: true, subtree: true });

  mouvementReduit.addEventListener("change", () => {
    if (mouvementReduit.matches) {
      nettoyer();
    } else {
      enregistrer(document.body);
    }
  });
}
