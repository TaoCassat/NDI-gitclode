/** Transport Streamable HTTP (sans état) contre le mock, et aide de contrôle du jeton. */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { MuseeApi } from "../src/api.js";
import { creerServeurHttp, TAILLE_MAX_CORPS } from "../src/handler.js";
import { jetonValide } from "../src/auth.js";

const mock = createMockApi();
let serveur: Server;
let url: string;

async function ecouter(s: Server): Promise<number> {
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  return (s.address() as AddressInfo).port;
}

before(async () => {
  const portMock = await ecouter(mock);
  serveur = creerServeurHttp(new MuseeApi({ baseUrl: `http://127.0.0.1:${portMock}` }));
  url = `http://127.0.0.1:${await ecouter(serveur)}/mcp`;
});
after(() => {
  serveur.close();
  mock.close();
});

const EN_TETES = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };

describe("transport Streamable HTTP", () => {
  it("un client MCP liste les 7 outils et en appelle un", async () => {
    const client = new Client({ name: "test-http", version: "0.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(url)));
    try {
      const { tools } = await client.listTools();
      assert.equal(tools.length, 7);
      const r = (await client.callTool({ name: "consulter_invention", arguments: { id: "inv-2012-01" } })) as any;
      assert.equal(r.isError, undefined);
      assert.match(r.structuredContent.invention.titre, /CRISPR/);
      assert.equal(r.structuredContent.nature, "historique");
    } finally {
      await client.close();
    }
  });

  it("body JSON invalide → 400, erreur JSON-RPC", async () => {
    const r = await fetch(url, { method: "POST", headers: EN_TETES, body: "{pas du json" });
    assert.equal(r.status, 400);
    assert.match(r.headers.get("content-type") ?? "", /application\/json/);
    const corps = await r.json();
    assert.equal(corps.error.code, -32700);
    assert.equal(corps.id, null);
  });

  it("body trop volumineux → 413", async () => {
    const r = await fetch(url, { method: "POST", headers: EN_TETES, body: "x".repeat(TAILLE_MAX_CORPS + 1) });
    assert.equal(r.status, 413);
    assert.ok((await r.json()).error.message);
  });

  it("GET, DELETE, OPTIONS → 405 avec Allow: POST, sans CORS", async () => {
    for (const method of ["GET", "DELETE", "OPTIONS"]) {
      const r = await fetch(url, { method, headers: { Origin: "https://exemple.org" } });
      assert.equal(r.status, 405, method);
      assert.equal(r.headers.get("allow"), "POST");
      assert.equal(r.headers.get("access-control-allow-origin"), null);
      assert.equal((await r.json()).error.code, -32000);
    }
  });

  it("autre chemin → 404", async () => {
    const r = await fetch(url.replace("/mcp", "/autre"), { method: "POST", headers: EN_TETES, body: "{}" });
    assert.equal(r.status, 404);
    await r.body?.cancel();
  });
});

describe("jetonValide (pour un futur outil qui écrit)", () => {
  it("accepte le bon jeton Bearer, schéma insensible à la casse", () => {
    assert.equal(jetonValide("Bearer s3cret", "s3cret"), true);
    assert.equal(jetonValide("bearer s3cret", "s3cret"), true);
    assert.equal(jetonValide(["Bearer s3cret"], "s3cret"), true);
  });
  it("refuse un mauvais jeton, un autre schéma ou un en-tête absent", () => {
    assert.equal(jetonValide("Bearer s3cre", "s3cret"), false);
    assert.equal(jetonValide("Bearer s3cret2", "s3cret"), false);
    assert.equal(jetonValide("Basic s3cret", "s3cret"), false);
    assert.equal(jetonValide("s3cret", "s3cret"), false);
    assert.equal(jetonValide(undefined, "s3cret"), false);
  });
  it("refuse tout si MCP_TOKEN n'est pas configuré", () => {
    assert.equal(jetonValide("Bearer ", ""), false);
    assert.equal(jetonValide("Bearer x", undefined), false);
  });
});
