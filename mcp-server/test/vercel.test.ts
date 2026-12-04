/**
 * Étape 9 : entrée Vercel (`api/mcp.ts` → `src/vercel.ts`), sans la CLI Vercel.
 * La fonction est servie par un serveur Node local qui simule le runtime Vercel : les
 * « helpers » Node lisent le corps avant la fonction puis le rejouent par `data` / `end`
 * (copie de `restoreBody` de @vercel/node). Mock API + faux DocAgent, aucun LLM.
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { PassThrough } from "node:stream";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Progress } from "@modelcontextprotocol/sdk/types.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { createMockDocAgent } from "../dev/mock-docagent/app.js";
import entree from "../api/mcp.js";
import type { HandlerMcp } from "../src/handler.js";
import { JETON_REQUIS } from "../src/tools.js";
import { creerHandlerVercel, entreeVercel } from "../src/vercel.js";

const JETON = "jeton-vercel-de-test-91be";
const mockApi = createMockApi();
const rapide = createMockDocAgent();
const lent = createMockDocAgent({ delaiMs: 300 });
const serveurs: Server[] = [mockApi, rapide, lent];
const clients: Client[] = [];
const journal: string[] = [];
const consoleOrigine = { log: console.log, error: console.error, warn: console.warn };

let url: string; // entrée par défaut (variables d'environnement)
let urlLent: string; // DocAgent lent, progression rapide
let urlSansConfig: string; // MUSEE_API_URL absente

/** Ce que font les helpers Node de Vercel avant d'appeler la fonction (corps lu, puis rejoué). */
async function simulerHelpersVercel(req: IncomingMessage): Promise<void> {
  if (req.headers["content-type"] === undefined) return;
  const morceaux: Buffer[] = [];
  for await (const m of req as AsyncIterable<Buffer>) morceaux.push(m);
  const rejeu = new PassThrough();
  const on = rejeu.on.bind(rejeu);
  const onOrigine = req.on.bind(req);
  req.read = rejeu.read.bind(rejeu);
  req.on = req.addListener = ((nom: string, cb: (...a: any[]) => void) =>
    nom === "data" || nom === "end" ? on(nom, cb) : onOrigine(nom, cb)) as typeof req.on;
  rejeu.end(Buffer.concat(morceaux));
}

async function servir(fonction: HandlerMcp): Promise<string> {
  const s = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    await simulerHelpersVercel(req);
    await fonction(req, res);
  });
  serveurs.push(s);
  return `${await ecouter(s)}/mcp`;
}

async function ecouter(s: Server): Promise<string> {
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
}

async function client(u: string, enTetes?: Record<string, string>): Promise<Client> {
  const c = new Client({ name: "test-vercel", version: "0.0.0" });
  await c.connect(new StreamableHTTPClientTransport(new URL(u), { requestInit: { headers: enTetes } }));
  clients.push(c);
  return c;
}

async function relire(c: Client, options: Parameters<Client["callTool"]>[2] = {}) {
  const r = (await c.callTool({ name: "relire_fiche", arguments: { id: "inv-2012-01" } }, undefined, options)) as any;
  return { isError: Boolean(r.isError), data: r.structuredContent as any, text: JSON.stringify(r) };
}

before(async () => {
  // Tout ce qui est journalisé pendant les tests est capturé (le jeton ne doit jamais y être).
  for (const k of ["log", "error", "warn"] as const)
    console[k] = (...a: unknown[]) => void journal.push(a.map(String).join(" "));
  process.env.MUSEE_API_URL = await ecouter(mockApi);
  process.env.DOCAGENT_URL = await ecouter(rapide);
  process.env.MCP_TOKEN = JETON;
  url = await servir(entree);

  const urlRapide = process.env.DOCAGENT_URL;
  process.env.DOCAGENT_URL = await ecouter(lent);
  urlLent = await servir(creerHandlerVercel({ intervalleProgressionMs: 40 }));
  process.env.DOCAGENT_URL = urlRapide;

  const fabriqueSansConfig = entreeVercel(() => {
    const sauvegarde = process.env.MUSEE_API_URL;
    delete process.env.MUSEE_API_URL;
    try {
      return creerHandlerVercel();
    } finally {
      process.env.MUSEE_API_URL = sauvegarde;
    }
  });
  urlSansConfig = await servir(fabriqueSansConfig);
});

after(async () => {
  Object.assign(console, consoleOrigine);
  await Promise.all(clients.map((c) => c.close()));
  for (const s of serveurs) s.close();
});

const ENTETES = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
const corpsAppel = (nom: string, args: object, meta?: object) =>
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: nom, arguments: args, ...(meta && { _meta: meta }) } });

describe("entrée Vercel (api/mcp.ts)", () => {
  it("GET → 405 avec Allow: POST et un message qui explique l'endpoint", async () => {
    const r = await fetch(url);
    assert.equal(r.status, 405);
    assert.equal(r.headers.get("allow"), "POST");
    const corps = await r.json();
    assert.match(corps.error.message, /MCP/);
    assert.match(corps.error.message, /POST/);
  });

  it("initialize + tools/list : 8 outils (relire_fiche actif car DOCAGENT_URL est définie)", async () => {
    const c = await client(url);
    assert.equal(c.getServerVersion()?.name, "musee-des-reussites");
    const { tools } = await c.listTools();
    assert.equal(tools.length, 8);
    assert.ok(tools.some((t) => t.name === "relire_fiche"));
  });

  it("outil de lecture sur le mock API, sans jeton", async () => {
    const c = await client(url);
    const r = (await c.callTool({ name: "consulter_invention", arguments: { id: "inv-2012-01" } })) as any;
    assert.equal(r.isError, undefined);
    assert.match(r.structuredContent.invention.titre, /CRISPR/);
  });

  it("relire_fiche sans jeton ou avec un faux jeton → JETON_REQUIS, DocAgent pas appelé", async () => {
    const avant = rapide.recues;
    for (const enTetes of [undefined, { Authorization: "Bearer faux" }]) {
      const r = await relire(await client(url, enTetes));
      assert.equal(r.isError, true);
      assert.equal(r.data.erreur, JETON_REQUIS);
      assert.equal(r.text.includes(JETON), false);
    }
    assert.equal(rapide.recues, avant);
  });

  it("relire_fiche avec le bon jeton → relecture faite par le faux DocAgent", async () => {
    const r = await relire(await client(url, { Authorization: `Bearer ${JETON}` }));
    assert.equal(r.isError, false);
    assert.equal(r.data.fiche.id, "inv-2012-01");
    assert.equal(r.data.docagent.modele, "faux-docagent");
    assert.equal(r.text.includes(JETON), false);
  });

  it("progressToken → notifications de progression en SSE dans le même POST, puis le résultat", async () => {
    const recues: Progress[] = [];
    const r = await relire(await client(urlLent, { Authorization: `Bearer ${JETON}` }), {
      onprogress: (p) => recues.push(p),
    });
    assert.equal(r.isError, false);
    assert.ok(recues.length >= 2, `notifications reçues : ${recues.length}`);

    const brut = await fetch(urlLent, {
      method: "POST",
      headers: { ...ENTETES, Authorization: `Bearer ${JETON}` },
      body: corpsAppel("relire_fiche", { id: "inv-2012-01" }, { progressToken: "p1" }),
    });
    assert.match(brut.headers.get("content-type") ?? "", /text\/event-stream/);
    const flux = await brut.text();
    const iProgres = flux.indexOf('"notifications/progress"');
    assert.ok(iProgres > 0 && iProgres < flux.indexOf('"result"'));
  });

  it("transport inchangé : corps > 64 Kio → 413, pas d'en-tête CORS", async () => {
    const gros = await fetch(url, { method: "POST", headers: ENTETES, body: "x".repeat(70 * 1024) });
    assert.equal(gros.status, 413);
    const ok = await fetch(url, { method: "POST", headers: ENTETES, body: corpsAppel("lister_salles", {}) });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("access-control-allow-origin"), null);
  });

  it("MUSEE_API_URL absente → 500 générique, sans détail de configuration", async () => {
    const r = await fetch(urlSansConfig, { method: "POST", headers: ENTETES, body: corpsAppel("lister_salles", {}) });
    assert.equal(r.status, 500);
    assert.match((await r.json()).error.message, /mal configuré/);
  });

  it("le jeton n'apparaît jamais dans les journaux", () => {
    assert.equal(journal.join("\n").includes(JETON), false);
  });
});

describe("vercel.json", () => {
  it("framework: null (sinon Vercel prend src/server.ts pour un serveur Node et répond 500 partout)", async () => {
    const { readFile } = await import("node:fs/promises");
    const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
    assert.ok("framework" in config);
    assert.equal(config.framework, null);
  });
});

describe(".vercelignore", () => {
  it("aucun motif non ancré n'exclut un fichier de src/ ou api/ (ex. « ui » excluait src/ui/vue-html.ts)", async () => {
    const { readFile, readdir } = await import("node:fs/promises");
    const racine = new URL("../", import.meta.url);
    const motifs = (await readFile(new URL(".vercelignore", racine), "utf8"))
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l !== "" && !l.startsWith("#") && !l.startsWith("!"));
    // Motif sans « / » (hors « / » final) : appliqué à chaque segment de chemin, à tous les niveaux.
    const nonAncres = motifs
      .map((m) => m.replace(/\/$/, ""))
      .filter((m) => !m.includes("/"))
      .map((m) => new RegExp(`^${m.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`));
    assert.ok(nonAncres.length > 0, "le test doit au moins voir .env, node_modules…");
    const fichiers: string[] = [];
    for (const dossier of ["src", "api"]) {
      const entrees = await readdir(new URL(`${dossier}/`, racine), { recursive: true });
      for (const e of entrees) fichiers.push(`${dossier}/${e}`);
    }
    assert.ok(fichiers.includes("src/ui/vue-html.ts"));
    const exclus = fichiers.filter((f) => f.split("/").some((seg) => nonAncres.some((re) => re.test(seg))));
    assert.deepEqual(exclus, []);
  });
});
