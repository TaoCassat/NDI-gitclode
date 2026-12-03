/** Les 3 outils obligatoires, appelés par un vrai client MCP, contre le mock d'API. */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { MuseeApi } from "../src/api.js";
import { creerServeur } from "../src/server.js";
import { DESCRIPTIONS } from "../src/tools.js";

const mock = createMockApi();
const client = new Client({ name: "test", version: "0.0.0" });

before(async () => {
  await new Promise<void>((r) => mock.listen(0, "127.0.0.1", r));
  const { port } = mock.address() as AddressInfo;
  const server = creerServeur(new MuseeApi({ baseUrl: `http://127.0.0.1:${port}` }));
  const [cote1, cote2] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(cote1), client.connect(cote2)]);
});
after(async () => {
  await client.close();
  mock.close();
});

async function appeler(name: string, args: Record<string, unknown> = {}) {
  const r = (await client.callTool({ name, arguments: args })) as any;
  return { isError: Boolean(r.isError), data: r.structuredContent as any, text: r.content?.[0]?.text as string };
}

describe("outils MCP", () => {
  it("liste les 3 outils avec les descriptions du §6.4 mot pour mot", async () => {
    const { tools } = await client.listTools();
    for (const [nom, description] of Object.entries(DESCRIPTIONS)) {
      assert.equal(tools.find((t) => t.name === nom)?.description, description);
    }
    assert.match(DESCRIPTIONS.consulter_invention, /^Renvoie la fiche complète d'une invention à partir de son id \(ex\. inv-2012-01\)\./);
  });

  it("rechercher_inventions : démo « concours Lépine »", async () => {
    const { isError, data } = await appeler("rechercher_inventions", { q: "Lépine" });
    assert.equal(isError, false);
    assert.equal(data.total, 5);
    assert.ok(data.inventions.every((i: any) => i.nature === "historique"));
    assert.equal(data.avertissement, undefined);
  });

  it("rechercher_inventions : limit 20 par défaut et avertissement d'anticipation", async () => {
    const { data } = await appeler("rechercher_inventions", {});
    assert.equal(data.total, 83);
    assert.equal(data.affichees, 20);
    assert.ok(data.suite);
    const fut = await appeler("rechercher_inventions", { nature: "anticipation", limit: 50 });
    assert.equal(fut.data.total, 20);
    assert.match(fut.data.avertissement, /anticipation/);
  });

  it("rechercher_inventions : entrées invalides rejetées", async () => {
    assert.equal((await appeler("rechercher_inventions", { nature: "fiction" })).isError, true);
    assert.equal((await appeler("rechercher_inventions", { limit: 500 })).isError, true);
    assert.equal((await appeler("rechercher_inventions", { annee_min: 2030, annee_max: 2010 })).isError, true);
    const salle = await appeler("rechercher_inventions", { salle_id: "cuisine" });
    assert.equal(salle.isError, true);
    assert.equal(salle.data.code_http, 400);
  });

  it("consulter_invention : CRISPR, historique", async () => {
    const { isError, data } = await appeler("consulter_invention", { id: "inv-2012-01" });
    assert.equal(isError, false);
    assert.equal(data.nature, "historique");
    assert.match(data.invention.titre, /CRISPR/);
    assert.ok(data.invention.description);
  });

  it("consulter_invention : invention du futur signalée comme anticipation", async () => {
    const { data } = await appeler("consulter_invention", { id: "fut-2027" });
    assert.equal(data.nature, "anticipation");
    assert.equal(data.invention.nature, "anticipation");
    assert.match(data.avertissement, /anticipation/);
  });

  it("consulter_invention : id mal formé ou introuvable", async () => {
    assert.equal((await appeler("consulter_invention", { id: "../salles" })).isError, true);
    const absent = await appeler("consulter_invention", { id: "inv-1999-01" });
    assert.equal(absent.isError, true);
    assert.equal(absent.data.code_http, 404);
  });

  it("obtenir_fin_du_futur : cartes les plus humaines", async () => {
    const { isError, data } = await appeler("obtenir_fin_du_futur", {
      choix: ["c1-humain", "c2-humain", "c3-humain", "c4-humain"],
    });
    assert.equal(isError, false);
    assert.equal(data.nature, "anticipation");
    assert.equal(data.fin.id, "fin-humain");
    assert.equal(data.fin.nature, "anticipation");
    assert.deepEqual(data.decompte, { tech: 0, planete: 0, humain: 4 });
  });

  it("obtenir_fin_du_futur : ordre et taille vérifiés", async () => {
    for (const choix of [["c1-tech"], ["c2-tech", "c1-tech", "c3-tech", "c4-tech"], ["c1-x", "c2-y", "c3-z", "c4-w", "c1-tech"]]) {
      assert.equal((await appeler("obtenir_fin_du_futur", { choix })).isError, true, JSON.stringify(choix));
    }
    // format valide mais carte inexistante : rejeté par l'API (400)
    const inconnue = await appeler("obtenir_fin_du_futur", { choix: ["c1-licorne", "c2-tech", "c3-tech", "c4-tech"] });
    assert.equal(inconnue.isError, true);
    assert.equal(inconnue.data.code_http, 400);
  });

  it("API injoignable : erreur propre", async () => {
    const server = creerServeur(new MuseeApi({ baseUrl: "http://127.0.0.1:1", timeoutMs: 2000 }));
    const c = new Client({ name: "test2", version: "0.0.0" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(a), c.connect(b)]);
    const r = (await c.callTool({ name: "consulter_invention", arguments: { id: "inv-2012-01" } })) as any;
    assert.equal(r.isError, true);
    assert.match(r.content[0].text, /injoignable/);
    await c.close();
  });
});
