import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import handler from "../api/index.js";

// La fonction Vercel, branchée telle quelle sur un serveur Node : même req/res que sur Vercel.
async function avecFonction(f: (base: string) => Promise<void>) {
  const s = createServer((req, res) => void handler(req, res));
  await new Promise<void>((ok) => s.listen(0, ok));
  try {
    await f(`http://localhost:${(s.address() as AddressInfo).port}`);
  } finally {
    await new Promise<void>((ok) => s.close(() => ok()));
  }
}

test("fonction Vercel : GET /api/salles et POST /api/futur/fin (corps lu par data/end)", () =>
  avecFonction(async (base) => {
    assert.equal((await (await fetch(`${base}/api/salles`)).json()).length, 6);
    const r = await fetch(`${base}/api/futur/fin`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ choix: ["c1-tech", "c2-tech", "c3-humain", "c4-planete"] }),
    });
    const corps = await r.json();
    assert.equal(r.status, 200);
    assert.equal(corps.fin.axe, "tech");
  }));

test("fonction Vercel : corps déjà analysé par le runtime (req.body)", () =>
  avecFonction(async () => {
    const { creerApi } = await import("../src/api.js");
    const { repondreApi } = await import("../src/http-api.js");
    let statut = 0, sortie = "";
    const req = Object.assign(Object.create(null), {
      url: "/api/futur/fin", method: "POST", headers: {},
      body: { choix: ["c1-tech", "c2-tech", "c3-humain", "c4-planete"] },
    });
    const res = { setHeader() {}, writeHead(s: number) { statut = s; return this; }, end(t: string) { sortie = t; } };
    await repondreApi(creerApi(), req, res as any);
    assert.equal(statut, 200);
    assert.equal(JSON.parse(sortie).fin.axe, "tech");
  }));
