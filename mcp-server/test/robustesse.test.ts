/**
 * Relecture finale (étape 12) : `nature` dans toutes les réponses (erreurs comprises), erreurs au
 * format JSON même quand le SDK refuse les arguments, et API défaillante (lente, non JSON, 500,
 * forme inattendue). Un faux serveur programmable joue l'API défaillante.
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { MuseeApi } from "../src/api.js";
import { creerServeur } from "../src/server.js";

async function connecter(api: MuseeApi): Promise<Client> {
  const client = new Client({ name: "robustesse", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([creerServeur(api).connect(a), client.connect(b)]);
  return client;
}

async function appeler(client: Client, name: string, args: Record<string, unknown> = {}) {
  const r = (await client.callTool({ name, arguments: args })) as any;
  return { isError: Boolean(r.isError), data: r.structuredContent as any, text: r.content?.[0]?.text as string };
}

describe("réponses : nature partout, erreurs propres (mock §5)", () => {
  const mock = createMockApi();
  let client: Client;
  before(async () => {
    await new Promise<void>((r) => mock.listen(0, "127.0.0.1", r));
    client = await connecter(new MuseeApi({ baseUrl: `http://127.0.0.1:${(mock.address() as AddressInfo).port}` }));
  });
  after(async () => {
    await client.close();
    mock.close();
  });

  it("arguments refusés par le schéma : erreur JSON structurée, avec la nature", async () => {
    for (const limit of [0, 51]) {
      const r = await appeler(client, "rechercher_inventions", { limit });
      assert.equal(r.isError, true);
      assert.match(r.data.erreur, /limit/);
      assert.doesNotMatch(r.data.erreur, /^MCP error/);
      assert.deepEqual(r.data.natures, []);
      assert.deepEqual(JSON.parse(r.text), r.data);
    }
    const fin = await appeler(client, "obtenir_fin_du_futur", { choix: ["c1-humain", "c2-humain", "c3-humain"] });
    assert.equal(fin.isError, true);
    assert.equal(fin.data.nature, "anticipation");
    const inconnu = await appeler(client, "lister_salles", { x: 1 });
    assert.match(inconnu.data.erreur, /Unrecognized key/);
    assert.deepEqual(inconnu.data.natures, []);
    const futur = await appeler(client, "consulter_futur", { epoque_id: "epoque-9" });
    assert.equal(futur.data.nature, "anticipation");
  });

  it("plafond d'éléments dans les arguments", async () => {
    const args = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`k${i}`, i]));
    const r = await appeler(client, "rechercher_inventions", args);
    assert.equal(r.isError, true);
    assert.match(r.data.erreur, /maximum of 50/);
  });

  it("rechercher_inventions : q vide = pas de mot-clé ; natures en tête de liste", async () => {
    for (const q of ["", "   "]) {
      const r = await appeler(client, "rechercher_inventions", { q, limit: 50 });
      assert.equal(r.isError, false, q);
      assert.equal(r.data.total, 83);
      assert.deepEqual(r.data.natures, ["historique"]); // les 50 premières sont historiques
    }
    const fut = await appeler(client, "rechercher_inventions", { nature: "anticipation" });
    assert.deepEqual(fut.data.natures, ["anticipation"]);
    const vide = await appeler(client, "rechercher_inventions", { q: "zzzintrouvable" });
    assert.deepEqual(vide.data.natures, []);
  });

  it("annee_min > annee_max et id inexistant : erreur 400 / 404 avec natures", async () => {
    const annees = await appeler(client, "rechercher_inventions", { annee_min: 2030, annee_max: 2010 });
    assert.equal(annees.data.code_http, 400);
    assert.deepEqual(annees.data.natures, []);
    const absent = await appeler(client, "consulter_invention", { id: "inv-9999-99" });
    assert.equal(absent.isError, true);
    assert.equal(absent.data.code_http, 404);
    assert.deepEqual(absent.data.natures, []);
  });

  it("lister_parcours : natures en tête de liste", async () => {
    const r = await appeler(client, "lister_parcours");
    assert.ok(Array.isArray(r.data.natures) && r.data.natures.length > 0);
    assert.equal(r.data.natures.includes("anticipation"), Boolean(r.data.avertissement));
  });
});

/** Faux serveur d'API dont chaque route est programmée par le test. */
type Route = (req: IncomingMessage, res: ServerResponse) => void;
const json = (status: number, corps: unknown): Route => (_req, res) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(corps));
};

describe("API défaillante : erreurs propres, sans pile ni URL interne", () => {
  const routes = new Map<string, Route>();
  const serveur = createServer((req, res) => {
    const route = routes.get(new URL(req.url ?? "/", "http://x").pathname);
    if (route) return route(req, res);
    json(404, { erreur: "Introuvable" })(req, res);
  });
  let base = "";
  let client: Client;
  before(async () => {
    await new Promise<void>((r) => serveur.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
    client = await connecter(new MuseeApi({ baseUrl: base, timeoutMs: 300 }));
  });
  after(async () => {
    await client.close();
    serveur.closeAllConnections();
    serveur.close();
  });

  it("corps qui n'arrive jamais : « délai dépassé » (le délai couvre aussi la lecture du corps)", async () => {
    routes.set("/api/salles", (_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.write("[");
    });
    routes.set("/api/inventions", json(200, []));
    const r = await appeler(client, "lister_salles");
    assert.equal(r.isError, true);
    assert.match(r.data.erreur, /injoignable \(délai dépassé\)/);
    assert.deepEqual(r.data.natures, []);
  });

  it("page HTML au lieu de JSON", async () => {
    routes.set("/api/expositions", (_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<!doctype html><p>Not found</p>");
    });
    const r = await appeler(client, "lister_expositions");
    assert.match(r.data.erreur, /non JSON/);
    assert.ok(!r.text.includes(base), "aucune URL interne");
  });

  it("erreur 500 de l'API : code et message bornés", async () => {
    routes.set("/api/futur/epoques", json(500, { erreur: "x".repeat(5000) }));
    const r = await appeler(client, "consulter_futur");
    assert.equal(r.data.code_http, 500);
    assert.equal(r.data.erreur.length, 300);
    assert.equal(r.data.nature, "anticipation");
  });

  it("forme inattendue (objet au lieu d'une liste, liste au lieu d'un objet)", async () => {
    routes.set("/api/inventions", json(200, { inventions: [] }));
    const liste = await appeler(client, "rechercher_inventions");
    assert.equal(liste.data.code_http, 502);
    assert.match(liste.data.erreur, /Réponse inattendue/);
    routes.set("/api/futur/fin", json(200, ["c1-humain"]));
    const fin = await appeler(client, "obtenir_fin_du_futur", { choix: ["c1-humain", "c2-humain", "c3-humain", "c4-humain"] });
    assert.equal(fin.data.code_http, 502);
    assert.equal(fin.data.nature, "anticipation");
  });

  it("parcours dont les inventions sont des ids : résumés avec nature", async () => {
    routes.set("/api/parcours", json(200, [{ id: "p", titre: "P", inventions: ["inv-2012-01", "fut-2030"] }]));
    const r = await appeler(client, "lister_parcours");
    assert.equal(r.isError, false);
    assert.deepEqual(r.data.parcours[0].inventions.map((i: any) => i.nature), ["historique", "anticipation"]);
    assert.deepEqual(r.data.natures, ["historique", "anticipation"]);
    assert.ok(r.data.avertissement);
  });
});

describe("configuration", () => {
  it("MUSEE_API_URL invalide : message sans la valeur (journaux de l'hébergeur)", () => {
    assert.throws(() => new MuseeApi({ baseUrl: "pas une url secrète" }), (e: Error) => !e.message.includes("secrète"));
    assert.throws(() => new MuseeApi({ baseUrl: "ftp://x" }), /http/);
  });
});
