/**
 * Étape 7 : jeton MCP_TOKEN sur `relire_fiche` (HTTP seulement) et notifications de
 * progression pendant l'appel à DocAgent (HTTP avec réponse SSE, et client en mémoire
 * qui suit le même chemin de protocole que stdio). Faux DocAgent, aucun LLM.
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Progress } from "@modelcontextprotocol/sdk/types.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { createMockDocAgent, type MockDocAgent } from "../dev/mock-docagent/app.js";
import { MuseeApi } from "../src/api.js";
import { DocAgent } from "../src/docagent.js";
import { creerServeurHttp } from "../src/handler.js";
import { creerServeur } from "../src/server.js";
import { DESCRIPTIONS, JETON_REQUIS } from "../src/tools.js";

const JETON = "jeton-de-test-7f3a9c";
const INTERVALLE = 40;
const DELAI_LENT = 300;

const mockApi = createMockApi();
const rapide = createMockDocAgent();
const lent = createMockDocAgent({ delaiMs: DELAI_LENT });
const lentKo = createMockDocAgent({ delaiMs: DELAI_LENT, echec: true });
const serveurs: Server[] = [mockApi, rapide, lent, lentKo];
const clients: Client[] = [];

let api: MuseeApi;
let urlLibre: string; // HTTP sans MCP_TOKEN
let urlProtege: string; // HTTP avec MCP_TOKEN
let urlLent: string; // HTTP, DocAgent lent, sans jeton
let urlLentKo: string;
const docagents = new Map<MockDocAgent, DocAgent>();

async function ecouter(s: Server): Promise<string> {
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
}

async function http(url: string, enTetes?: Record<string, string>): Promise<Client> {
  const c = new Client({ name: "test-etape7", version: "0.0.0" });
  await c.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: enTetes } }));
  clients.push(c);
  return c;
}

async function memoire(docagent: DocAgent): Promise<Client> {
  const c = new Client({ name: "test-etape7", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([creerServeur(api, docagent, { intervalleProgressionMs: INTERVALLE }).connect(a), c.connect(b)]);
  clients.push(c);
  return c;
}

async function relire(c: Client, options: Parameters<Client["callTool"]>[2] = {}) {
  const r = (await c.callTool({ name: "relire_fiche", arguments: { id: "inv-2012-01" } }, undefined, options)) as any;
  return { isError: Boolean(r.isError), data: r.structuredContent as any, text: JSON.stringify(r) };
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  api = new MuseeApi({ baseUrl: await ecouter(mockApi) });
  for (const m of [rapide, lent, lentKo]) docagents.set(m, new DocAgent({ baseUrl: await ecouter(m) }));
  const lancer = async (s: Server) => {
    serveurs.push(s);
    return `${await ecouter(s)}/mcp`;
  };
  urlLibre = await lancer(creerServeurHttp(api, { docagent: docagents.get(rapide) }));
  urlProtege = await lancer(creerServeurHttp(api, { docagent: docagents.get(rapide), jeton: JETON }));
  const progression = { intervalleProgressionMs: INTERVALLE };
  urlLent = await lancer(creerServeurHttp(api, { docagent: docagents.get(lent), ...progression }));
  urlLentKo = await lancer(creerServeurHttp(api, { docagent: docagents.get(lentKo), ...progression }));
});
after(async () => {
  await Promise.all(clients.map((c) => c.close()));
  for (const s of serveurs) s.close();
});

describe("jeton MCP_TOKEN sur relire_fiche (HTTP)", () => {
  it("sans MCP_TOKEN : inchangé, relire_fiche libre et description d'origine", async () => {
    const c = await http(urlLibre);
    const outil = (await c.listTools()).tools.find((t) => t.name === "relire_fiche");
    assert.equal(outil?.description, DESCRIPTIONS.relire_fiche);
    const r = await relire(c);
    assert.equal(r.isError, false);
    assert.equal(r.data.docagent.modele, "faux-docagent");
  });

  it("avec MCP_TOKEN : outil toujours listé, la description signale le jeton", async () => {
    const c = await http(urlProtege);
    const { tools } = await c.listTools();
    assert.equal(tools.length, 8);
    const outil = tools.find((t) => t.name === "relire_fiche");
    assert.ok(outil?.description?.startsWith(DESCRIPTIONS.relire_fiche));
    assert.match(outil?.description ?? "", /jeton/);
  });

  for (const [cas, enTetes] of [
    ["jeton absent", undefined],
    ["jeton faux", { Authorization: "Bearer mauvais-jeton" }],
    ["autre schéma", { Authorization: `Basic ${JETON}` }],
  ] as const) {
    it(`${cas} → erreur d'outil « jeton requis », DocAgent pas appelé, jeton jamais renvoyé`, async () => {
      const avant = rapide.recues;
      const r = await relire(await http(urlProtege, enTetes));
      assert.equal(r.isError, true);
      assert.equal(r.data.erreur, JETON_REQUIS);
      assert.equal(r.data.code_http, 401);
      assert.equal(rapide.recues, avant);
      assert.equal(r.text.includes(JETON), false);
    });
  }

  it("bon jeton → relecture faite", async () => {
    const r = await relire(await http(urlProtege, { Authorization: `Bearer ${JETON}` }));
    assert.equal(r.isError, false);
    assert.equal(r.data.fiche.id, "inv-2012-01");
    assert.equal(r.text.includes(JETON), false);
  });

  it("lecture libre même avec MCP_TOKEN (aucun en-tête)", async () => {
    const c = await http(urlProtege);
    const r = (await c.callTool({ name: "consulter_invention", arguments: { id: "inv-2012-01" } })) as any;
    assert.equal(r.isError, undefined);
    assert.match(r.structuredContent.invention.titre, /CRISPR/);
  });
});

describe("progression pendant l'appel à DocAgent", () => {
  /** Vérifie une suite de notifications : au moins 2, `progress` strictement croissant, message présent. */
  function verifierSuite(recues: Progress[]) {
    assert.ok(recues.length >= 2, `notifications reçues : ${recues.length}`);
    for (let i = 1; i < recues.length; i++) assert.ok(recues[i].progress > recues[i - 1].progress);
    assert.match(recues[0].message ?? "", /DocAgent relit la fiche inv-2012-01/);
  }

  it("HTTP + progressToken : notifications dans la réponse SSE du même POST, puis le résultat", async () => {
    const recues: Progress[] = [];
    const r = await relire(await http(urlLent), { onprogress: (p) => recues.push(p) });
    assert.equal(r.isError, false);
    verifierSuite(recues);
    // Minuteur arrêté en fin d'appel : plus rien après le résultat.
    const n = recues.length;
    await attendre(INTERVALLE * 4);
    assert.equal(recues.length, n);
  });

  it("HTTP : un client au délai plus court que DocAgent ne coupe pas s'il le réarme sur progression", async () => {
    const c = await http(urlLent);
    const court = { timeout: DELAI_LENT / 2, onprogress: () => {} };
    const r = await relire(c, { ...court, resetTimeoutOnProgress: true });
    assert.equal(r.isError, false);
    // Témoin : même délai sans réarmement → le client abandonne (code -32001, Request timed out).
    await assert.rejects(relire(c, court), /timed out/i);
  });

  it("HTTP brut : SSE avec progressToken, JSON simple sans (cas inchangé)", async () => {
    const corps = (meta?: object) =>
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "relire_fiche", arguments: { id: "inv-2012-01" }, ...(meta && { _meta: meta }) },
      });
    const enTetes = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
    const sse = await fetch(urlLent, { method: "POST", headers: enTetes, body: corps({ progressToken: "p1" }) });
    assert.match(sse.headers.get("content-type") ?? "", /text\/event-stream/);
    const flux = await sse.text();
    const iProgres = flux.indexOf('"notifications/progress"');
    assert.ok(iProgres > 0 && iProgres < flux.indexOf('"result"'));
    assert.match(flux, /"progressToken":"p1"/);

    const json = await fetch(urlLent, { method: "POST", headers: enTetes, body: corps() });
    assert.match(json.headers.get("content-type") ?? "", /application\/json/);
    const reponse = await json.json();
    assert.equal(reponse.id, 1);
    assert.equal(reponse.result.isError, undefined);
  });

  it("sans progressToken : aucune notification (client en mémoire, comme stdio)", async () => {
    const c = await memoire(docagents.get(lent)!);
    const recues: unknown[] = [];
    c.fallbackNotificationHandler = async (n) => void recues.push(n);
    const r = await relire(c);
    assert.equal(r.isError, false);
    assert.equal(recues.length, 0);
  });

  it("client en mémoire (chemin stdio) + progressToken : notifications reçues", async () => {
    const recues: Progress[] = [];
    const r = await relire(await memoire(docagents.get(lent)!), { onprogress: (p) => recues.push(p) });
    assert.equal(r.isError, false);
    verifierSuite(recues);
  });

  it("erreur de DocAgent : erreur propre et minuteur arrêté", async () => {
    const recues: Progress[] = [];
    const r = await relire(await http(urlLentKo), { onprogress: (p) => recues.push(p) });
    assert.equal(r.isError, true);
    assert.match(r.data.erreur, /DocAgent a échoué \(HTTP 500\)/);
    const n = recues.length;
    await attendre(INTERVALLE * 4);
    assert.equal(recues.length, n);
  });

  it("HTTP : client qui ferme la connexion en cours d'appel → appel à DocAgent interrompu", async () => {
    // En HTTP sans état, `notifications/cancelled` arrive dans un autre POST, donc sur une autre
    // instance : seule la fermeture de la connexion interrompt l'appel (signal du SDK).
    const c = await http(urlLent);
    const abandonnees = lent.abandonnees;
    const appelEnCours = relire(c, { onprogress: () => {} }).catch(() => "interrompu");
    await attendre(INTERVALLE * 3);
    await c.close();
    assert.equal(await appelEnCours, "interrompu");
    await attendre(INTERVALLE * 2);
    assert.equal(lent.abandonnees, abandonnees + 1);
  });

  it("client en mémoire (chemin stdio) : notifications/cancelled interrompt DocAgent et le minuteur", async () => {
    const c = await memoire(docagents.get(lent)!);
    const abandonnees = lent.abandonnees;
    const controle = new AbortController();
    setTimeout(() => controle.abort(), INTERVALLE * 3);
    await assert.rejects(relire(c, { onprogress: () => {}, signal: controle.signal }));
    await attendre(INTERVALLE * 2);
    assert.equal(lent.abandonnees, abandonnees + 1);
  });
});
