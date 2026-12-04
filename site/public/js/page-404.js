// Page 404 « Mauvaise mise » : une roulette pixel tourne une fois et la bille s'arrête sur le zéro.
// Le lien « au hasard » tire une invention réelle via l'API du site (une seule source de données).
import { sprite } from "./pixels.js";
import { api } from "./musee.js";

const roue = document.getElementById("roue");
if (roue) roue.append(sprite("roulette", { taille: 4 }).el);

const hasard = document.getElementById("hasard");
if (hasard) {
  hasard.hidden = true;
  api("/inventions")
    .then((liste) => {
      if (!Array.isArray(liste) || !liste.length) return;
      const inv = liste[Math.floor(Math.random() * liste.length)];
      hasard.href = `/invention.html?id=${encodeURIComponent(inv.id)}`;
      hasard.hidden = false;
    })
    .catch(() => {});
}
