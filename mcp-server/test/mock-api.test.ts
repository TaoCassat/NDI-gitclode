/** Le mock respecte-t-il le contrat §5 ? (routes, filtres, erreurs `{ erreur }`, écarts de données) */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createMockApi } from "../dev/mock-api/app.js";

const mock = createMockApi();
let base = "";
before(async () => {
  await new Promise<void>((r) => mock.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(mock.address() as AddressInfo).port}/api`;
});
after(() => mock.close());

async function get(path: string, init?: RequestInit) {
  const res = await fetch(base + path, init);
  return { status: res.status, body: (await res.json()) as any };
}
const post = (path: string, body: unknown) =>
  get(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

describe("mock API §5", () => {
  it("GET /salles", async () => {
    const { status, body } = await get("/salles");
    assert.equal(status, 200);
    assert.equal(body.length, 6);
  });

  it("GET /inventions sans nature : historique + tronc commun", async () => {
    const { body } = await get("/inventions");
    assert.equal(body.length, 63 + 20);
    assert.ok(body.every((i: any) => i.nature === "historique" || i.nature === "anticipation"));
  });

  it("filtres q (sans accents), salle, années, nature", async () => {
    assert.equal((await get("/inventions?q=lepine")).body.length, 5);
    const r = await get("/inventions?salle_id=espace&annee_min=2010&annee_max=2020&nature=historique");
    assert.ok(r.body.length > 0);
    assert.ok(r.body.every((i: any) => i.salle_id === "espace" && i.annee >= 2010 && i.annee <= 2020));
    assert.ok((await get("/inventions?nature=anticipation")).body.every((i: any) => i.id.startsWith("fut-")));
  });

  it("400 sur paramètre invalide", async () => {
    for (const qs of ["annee_min=abc", "nature=fiction", "salle_id=cuisine", "foo=1", "annee_min=2030&annee_max=2010"]) {
      const { status, body } = await get(`/inventions?${qs}`);
      assert.equal(status, 400, qs);
      assert.equal(typeof body.erreur, "string");
    }
  });

  it("GET /inventions/:id : 200, 400, 404", async () => {
    assert.equal((await get("/inventions/inv-2012-01")).body.titre.includes("CRISPR"), true);
    const fut = await get("/inventions/fut-2027");
    assert.equal(fut.body.nature, "anticipation");
    assert.equal((await get("/inventions/n-importe-quoi")).status, 400);
    const absent = await get("/inventions/inv-1999-01");
    assert.equal(absent.status, 404);
    assert.ok(absent.body.erreur);
  });

  it("expo-permanente : liste des ids historiques", async () => {
    const { body } = await get("/expositions");
    const perm = body.find((e: any) => e.id === "expo-permanente");
    assert.equal(perm.inventions.length, 63);
  });

  it("parcours avec inventions résolues", async () => {
    const { body } = await get("/parcours");
    assert.equal(body[0].inventions[0].id, "inv-2007-01");
    assert.ok(body[0].inventions[0].titre);
  });

  it("époques : crises avec nature anticipation", async () => {
    const { body } = await get("/futur/epoques");
    assert.equal(body.length, 4);
    assert.ok(body.every((e: any) => e.crise.nature === "anticipation" && e.cartes.length === 3));
  });

  it("POST /futur/fin : règle §4.5", async () => {
    const humain = await post("/futur/fin", { choix: ["c1-humain", "c2-humain", "c3-humain", "c4-humain"] });
    assert.equal(humain.status, 200);
    assert.equal(humain.body.fin.id, "fin-humain");
    assert.equal(humain.body.fin.nature, "anticipation");
    // égalité 2-2 : l'époque 4 décide
    const egalite = await post("/futur/fin", { choix: ["c1-tech", "c2-tech", "c3-planete", "c4-planete"] });
    assert.equal(egalite.body.fin.axe, "planete");
    // égalité 1-1-1-… impossible à 4 cartes sur 3 axes sauf 2-1-1 : majoritaire
    const majo = await post("/futur/fin", { choix: ["c1-tech", "c2-tech", "c3-planete", "c4-humain"] });
    assert.equal(majo.body.fin.axe, "tech");
  });

  it("POST /futur/fin : 400 sur mauvais choix, 405 sur GET", async () => {
    assert.equal((await post("/futur/fin", { choix: ["c2-tech", "c1-tech", "c3-tech", "c4-tech"] })).status, 400);
    assert.equal((await post("/futur/fin", { choix: ["c1-tech"] })).status, 400);
    assert.equal((await get("/futur/fin")).status, 405);
    assert.equal((await get("/nimporte")).status, 404);
  });
});
