/** MCP Apps (étapes 18, 22) : ressource ui://, `_meta.ui` sur 3 outils, interrupteur MCP_APPS, contrat inchangé. */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { FICHIER_GENERE, sourceGeneree } from "../dev/construire-ui.js";
import { MuseeApi } from "../src/api.js";
import { appsDepuisEnv, ORIGINE_IMAGES, TYPE_MIME_VUE, URI_VUE } from "../src/apps.js";
import { creerServeurHttp } from "../src/handler.js";
import { creerServeur } from "../src/server.js";
import { DESCRIPTIONS } from "../src/tools.js";

const mock = createMockApi();
let api: MuseeApi;

async function connecter(apps?: boolean): Promise<Client> {
  const server = creerServeur(api, undefined, apps === undefined ? {} : { apps });
  const client = new Client({ name: "test", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

let avec: Client;
let sans: Client;

before(async () => {
  await new Promise<void>((r) => mock.listen(0, "127.0.0.1", r));
  api = new MuseeApi({ baseUrl: `http://127.0.0.1:${(mock.address() as AddressInfo).port}` });
  avec = await connecter(); // défaut : activé (MCP_APPS non défini)
  sans = await connecter(false);
});
after(async () => {
  await Promise.all([avec.close(), sans.close()]);
  mock.close();
});

const AVEC_VUE = ["consulter_futur", "consulter_invention", "rechercher_inventions"]; // + frise (étape 22)

describe("MCP Apps", () => {
  it("interrupteur MCP_APPS : activé par défaut, off/0/false/non le coupe", () => {
    assert.equal(appsDepuisEnv({}), true);
    assert.equal(appsDepuisEnv({ MCP_APPS: "" }), true);
    assert.equal(appsDepuisEnv({ MCP_APPS: "on" }), true);
    for (const v of ["off", "OFF", " off ", "0", "false", "non"]) assert.equal(appsDepuisEnv({ MCP_APPS: v }), false, v);
  });

  it("_meta.ui.resourceUri sur consulter_futur, consulter_invention et rechercher_inventions seulement", async () => {
    const { tools } = await avec.listTools();
    for (const t of tools) {
      const meta = t._meta as any;
      if (AVEC_VUE.includes(t.name)) {
        assert.equal(meta?.ui?.resourceUri, URI_VUE, t.name);
        assert.equal(meta?.["ui/resourceUri"], URI_VUE, t.name); // clé historique ajoutée par le helper
      } else assert.equal(meta, undefined, t.name);
    }
  });

  it("contrat inchangé : mêmes outils, descriptions §6.4, schémas, annotations", async () => {
    const [a, s] = [(await avec.listTools()).tools, (await sans.listTools()).tools];
    const sansMeta = (l: typeof a) => l.map(({ _meta, ...t }) => t);
    assert.deepEqual(sansMeta(a), sansMeta(s));
    for (const nom of AVEC_VUE) assert.equal(a.find((t) => t.name === nom)?.description, (DESCRIPTIONS as any)[nom]);
  });

  it("la ressource est listée et lisible : HTML autonome, type MIME MCP Apps, CSP images du site", async () => {
    assert.equal(TYPE_MIME_VUE, "text/html;profile=mcp-app");
    const { resources } = await avec.listResources();
    assert.deepEqual(resources.map((r) => r.uri), [URI_VUE]);
    assert.equal(resources[0].mimeType, TYPE_MIME_VUE);
    const { contents } = await avec.readResource({ uri: URI_VUE });
    assert.equal(contents.length, 1);
    const c = contents[0] as any;
    assert.equal(c.mimeType, TYPE_MIME_VUE);
    assert.deepEqual(c._meta.ui.csp, { resourceDomains: [ORIGINE_IMAGES] });
    const html: string = c.text;
    assert.match(html, /^<!doctype html>/i);
    assert.match(html, /Anticipation : contenu de fiction/);
    assert.match(html, /obtenir_fin_du_futur/);
    assert.match(html, /frise-retour__bouton/); // bouton « Retour à la frise » de rechercher_inventions (étape 22)
    assert.match(html, /\.frise-frontiere/); // ui/frise.css inliné
    // Rien de chargé d'ailleurs : ni script ni feuille de style externes.
    assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|@import/i);
    // Seules URL de CSS externes : les polices du site du musée (même origine, déclarée dans la CSP).
    const urlsCss = [...html.matchAll(/url\(\s*["']?(https?:[^"')\s]+)/gi)].map((m) => m[1]);
    assert.ok(urlsCss.length > 0);
    for (const u of urlsCss) assert.match(u, new RegExp(`^${ORIGINE_IMAGES.replace(/\./g, "\\.")}/fonts/[A-Za-z-]+\\.woff2$`));
    // Seule origine externe citée dans le code : celle du site (images et polices, déclarée dans la CSP).
    const origines = new Set(html.match(/https:\/\/[a-z0-9.-]+\.vercel\.app/g));
    assert.deepEqual([...origines], [ORIGINE_IMAGES]);
    // Jamais d'innerHTML écrit par notre code (ui/app.ts, ui/frise.ts).
    for (const f of ["app.ts", "frise.ts"])
      assert.doesNotMatch(await readFile(new URL(`../ui/${f}`, import.meta.url), "utf8"), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, f);
  });

  it("MCP_APPS=off : aucun _meta, aucune ressource (comportement d'avant)", async () => {
    const { tools } = await sans.listTools();
    assert.ok(tools.every((t) => t._meta === undefined));
    assert.equal(sans.getServerCapabilities()?.resources, undefined);
    await assert.rejects(sans.listResources());
  });

  it("JSON des outils identique avec et sans interface", async () => {
    const appels: [string, Record<string, unknown>][] = [
      ["consulter_futur", {}],
      ["consulter_futur", { epoque_id: "epoque-2" }],
      ["consulter_invention", { id: "inv-2012-01" }],
      ["consulter_invention", { id: "fut-2030" }],
      ["consulter_invention", { id: "inv-1999-01" }],
      ["obtenir_fin_du_futur", { choix: ["c1-humain", "c2-tech", "c3-humain", "c4-planete"] }],
      ["rechercher_inventions", { q: "Lépine" }],
      ["rechercher_inventions", {}],
      ["rechercher_inventions", { q: "santé", nature: "historique" }],
      ["rechercher_inventions", { nature: "anticipation", annee_min: 2027, annee_max: 2046, limit: 50 }],
      ["rechercher_inventions", { annee_min: 2030, annee_max: 2010 }], // erreur 400
    ];
    for (const [name, args] of appels) {
      const [a, s] = await Promise.all([avec.callTool({ name, arguments: args }), sans.callTool({ name, arguments: args })]);
      assert.deepEqual(a, s, name);
      assert.equal((a as any)._meta, undefined, name);
    }
  });

  it("en HTTP (comme Vercel) : ressource et _meta servis", async () => {
    const serveur = creerServeurHttp(api);
    await new Promise<void>((r) => serveur.listen(0, "127.0.0.1", r));
    const url = new URL(`http://127.0.0.1:${(serveur.address() as AddressInfo).port}/mcp`);
    const c = new Client({ name: "test", version: "0.0.0" });
    try {
      await c.connect(new StreamableHTTPClientTransport(url));
      const { tools } = await c.listTools();
      assert.equal((tools.find((t) => t.name === "consulter_futur")?._meta as any)?.ui?.resourceUri, URI_VUE);
      const { contents } = await c.readResource({ uri: URI_VUE });
      assert.equal(contents[0].mimeType, TYPE_MIME_VUE);
    } finally {
      await c.close();
      serveur.close();
    }
  });

  it("src/ui/vue-html.ts est à jour (npm run build:ui)", async () => {
    assert.equal(await readFile(FICHIER_GENERE, "utf8"), await sourceGeneree(), "Relancer : npm run build:ui");
  });
});
