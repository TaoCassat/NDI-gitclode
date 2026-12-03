// Build Vercel : copie data/musee_data.json (racine du dépôt, source unique) dans site/data/,
// pour que la fonction api/index.ts l'embarque. Échoue clairement si la source manque.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const source = new URL("../../data/musee_data.json", import.meta.url);
const cible = new URL("../data/musee_data.json", import.meta.url);
if (!existsSync(source)) {
  if (existsSync(cible)) {
    console.log("data/musee_data.json introuvable à la racine : on garde la copie existante de site/data/.");
    process.exit(0);
  }
  console.error("Erreur : data/musee_data.json introuvable (ni à la racine du dépôt, ni dans site/data/).");
  process.exit(1);
}
mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
copyFileSync(source, cible);
console.log("Données copiées dans site/data/musee_data.json");
// Module généré embarqué dans la fonction Vercel (le traçage de fichiers n'emporte pas le JSON).
writeFileSync(
  new URL("../data/donnees.ts", import.meta.url),
  `// Généré par scripts/copier-donnees.mjs : ne pas modifier.
export default JSON.parse(${JSON.stringify(readFileSync(cible, "utf8"))}) as unknown;
`,
);

// Banque d'images : si IMAGES_SOURCE pointe vers un dossier (ex. le dossier images/ partagé de l'équipe),
// on le copie dans public/images/ pour qu'il parte en statique avec le site.
import { cpSync } from "node:fs";
if (process.env.IMAGES_SOURCE) {
  if (!existsSync(process.env.IMAGES_SOURCE)) {
    console.error(`Erreur : IMAGES_SOURCE=${process.env.IMAGES_SOURCE} introuvable.`);
    process.exit(1);
  }
  cpSync(process.env.IMAGES_SOURCE, new URL("../public/images/", import.meta.url), { recursive: true });
  console.log("Images copiées dans site/public/images/");
}
