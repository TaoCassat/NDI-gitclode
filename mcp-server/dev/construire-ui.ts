/**
 * Construit l'interface MCP Apps (étape 18) en un seul HTML autonome : `ui/app.ts` (+ SDK
 * ext-apps) empaqueté par esbuild, `ui/style.css` et `ui/vue.html` inlinés. Écrit
 * `src/ui/vue-html.ts` (commité : le build Vercel et `tsc` n'ont pas besoin d'esbuild).
 * Usage : `npm run build:ui`. test/apps.test.ts vérifie que le fichier commité est à jour.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ici = (chemin: string) => fileURLToPath(new URL(`../${chemin}`, import.meta.url));
export const FICHIER_GENERE = ici("src/ui/vue-html.ts");

export async function construireHtml(): Promise<string> {
  const [gabarit, css, js] = await Promise.all([
    readFile(ici("ui/vue.html"), "utf8"),
    // style.css puis frise.css (étape 22, fichier séparé : la frise a ses propres règles).
    Promise.all([readFile(ici("ui/style.css"), "utf8"), readFile(ici("ui/frise.css"), "utf8")]).then((c) => c.join("\n")),
    build({
      entryPoints: [ici("ui/app.ts")],
      bundle: true,
      minify: true,
      format: "iife",
      platform: "browser",
      target: "es2020",
      legalComments: "none",
      write: false,
      logLevel: "silent",
    }).then((r) => r.outputFiles[0].text),
  ]);
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error("Balise fermante dans le code inliné.");
  // Fonctions de remplacement : les « $ » du code minifié ne sont pas interprétés.
  return gabarit.replace("/*__CSS__*/", () => css.trim()).replace("/*__JS__*/", () => js.trim());
}

export async function sourceGeneree(): Promise<string> {
  const html = await construireHtml();
  return (
    "// Généré par `npm run build:ui` (dev/construire-ui.ts) à partir de ui/ : ne pas modifier à la main.\n" +
    `export const HTML_VUE = ${JSON.stringify(html)};\n`
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const source = await sourceGeneree();
  await writeFile(FICHIER_GENERE, source);
  console.log(`Interface écrite : src/ui/vue-html.ts (${Math.round(source.length / 1024)} Kio)`);
}
