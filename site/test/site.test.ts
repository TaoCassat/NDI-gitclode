import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { creerServeur } from "../src/serveur.js";

let base = "";
const serveur = creerServeur();
before(() => new Promise<void>((ok) => serveur.listen(0, () => ((base = `http://localhost:${(serveur.address() as AddressInfo).port}`), ok()))));
after(() => new Promise<void>((ok) => serveur.close(() => ok())));

const get = (chemin: string, init?: RequestInit) => fetch(base + chemin, init);

test("GET /api/salles renvoie les 6 salles", async () => {
  const r = await get("/api/salles");
  assert.equal(r.status, 200);
  assert.equal((await r.json()).length, 6);
});

test("GET /api/inventions?nature=historique : 63 inventions, toutes historiques", async () => {
  const inv = await (await get("/api/inventions?nature=historique")).json();
  assert.equal(inv.length, 63);
  assert.ok(inv.every((i: any) => i.nature === "historique"));
});

test("recherche sans accents : « lepine » trouve le Concours Lépine", async () => {
  const inv = await (await get("/api/inventions?q=lepine")).json();
  assert.ok(inv.length >= 5);
});

test("erreurs propres : 400 et 404 au format { erreur }", async () => {
  const r400 = await get("/api/inventions?salle_id=cuisine");
  assert.equal(r400.status, 400);
  assert.ok((await r400.json()).erreur);
  const r404 = await get("/api/inventions/inv-1999-01");
  assert.equal(r404.status, 404);
  assert.ok((await r404.json()).erreur);
});

test("expo permanente : la phrase des données devient une liste d'ids", async () => {
  const expos = await (await get("/api/expositions")).json();
  const perm = expos.find((e: any) => e.type === "permanente");
  assert.ok(Array.isArray(perm.inventions) && perm.inventions.length === 63);
});

test("POST /api/futur/fin applique la règle du §4.5", async () => {
  const epoques = await (await get("/api/futur/epoques")).json();
  const choix = epoques.map((e: any) => e.cartes.find((c: any) => c.axe === "humain").id);
  const r = await get("/api/futur/fin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ choix }) });
  const corps = await r.json();
  assert.equal(r.status, 200);
  assert.equal(corps.nature, "anticipation");
  assert.equal(corps.fin.axe, "humain");
});

test("pages statiques servies, 404 HTML, pas de sortie du dossier", async () => {
  assert.equal((await get("/")).status, 200);
  assert.equal((await get("/invention.html")).status, 200);
  assert.equal((await get("/nexiste-pas")).status, 404);
  assert.equal((await get("/..%2f..%2fdata%2fmusee_data.json")).status, 404);
});
