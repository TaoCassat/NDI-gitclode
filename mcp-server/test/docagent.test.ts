/** `relire_fiche` contre le mock d'API et un faux DocAgent (aucun LLM, aucune clé LLM). */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMockApi } from "../dev/mock-api/app.js";
import { createMockDocAgent } from "../dev/mock-docagent/app.js";
import { MuseeApi } from "../src/api.js";
import { DocAgent, docAgentDepuisEnv } from "../src/docagent.js";
import { creerServeur } from "../src/server.js";
import { AVERTISSEMENT_IA, DESCRIPTIONS } from "../src/tools.js";

const mockApi = createMockApi();
const docagentOk = createMockDocAgent();
const docagentKo = createMockDocAgent({ echec: true });
const serveurs: Server[] = [mockApi, docagentOk, docagentKo];
let api: MuseeApi;
const clients: Client[] = [];

async function ecouter(s: Server): Promise<string> {
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
}

async function client(docagent?: DocAgent): Promise<Client> {
  const c = new Client({ name: "test", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([creerServeur(api, docagent).connect(a), c.connect(b)]);
  clients.push(c);
  return c;
}

async function appeler(c: Client, args: Record<string, unknown>) {
  const r = (await c.callTool({ name: "relire_fiche", arguments: args })) as any;
  return { isError: Boolean(r.isError), data: r.structuredContent as any, text: r.content?.[0]?.text as string };
}

let ok: Client;
let ko: Client;
let injoignable: Client;

before(async () => {
  api = new MuseeApi({ baseUrl: await ecouter(mockApi) });
  ok = await client(new DocAgent({ baseUrl: await ecouter(docagentOk) }));
  ko = await client(new DocAgent({ baseUrl: (await ecouter(docagentKo)) + "/api" }));
  // Port libéré juste avant : connexion refusée.
  const libre = createServer();
  const url = await ecouter(libre);
  await new Promise((r) => libre.close(r));
  injoignable = await client(new DocAgent({ baseUrl: url, timeoutMs: 2_000 }));
});
after(async () => {
  await Promise.all(clients.map((c) => c.close()));
  for (const s of serveurs) s.close();
});

describe("relire_fiche (DocAgent)", () => {
  it("absent sans DOCAGENT_URL, présent avec la description exacte et les annotations", async () => {
    const sans = await client();
    assert.equal((await sans.listTools()).tools.some((t) => t.name === "relire_fiche"), false);
    const { tools } = await ok.listTools();
    const outil = tools.find((t) => t.name === "relire_fiche");
    assert.equal(tools.length, 8);
    assert.equal(outil?.description, DESCRIPTIONS.relire_fiche);
    assert.equal(outil?.annotations?.readOnlyHint, true);
    assert.equal(outil?.annotations?.openWorldHint, true);
  });

  it("appel nominal : fiche CRISPR envoyée à DocAgent, réponse structurée et bornée", async () => {
    const { isError, data } = await appeler(ok, { id: "inv-2012-01", instruction: "pour un enfant de 10 ans" });
    assert.equal(isError, false);
    const recu = docagentOk.dernier!;
    assert.equal(recu.inventionId, "inv-2012-01");
    assert.equal(recu.mode, "verification");
    assert.equal(recu.instruction, "pour un enfant de 10 ans");
    assert.match(recu.document, /^# .*CRISPR/);
    assert.match(recu.document, /## Description/);
    // CRISPR n'a pas de sources : pas de section « Sources » inventée.
    assert.doesNotMatch(recu.document, /Sources|Aucune source/);

    assert.equal(data.nature, "historique");
    assert.equal(data.avertissement, AVERTISSEMENT_IA);
    assert.match(data.avertissement, /IA.*Rien n'a été modifié sur le site/);
    assert.deepEqual(Object.keys(data.fiche), ["id", "titre", "annee", "nature"]);
    assert.equal(data.mode, "verification");
    assert.equal(data.docagent.natureDetectee, "historique");
    assert.match(data.docagent.texte_propose, /CRISPR/);
    assert.equal(data.docagent.propositions.length, 20);
    assert.equal(data.docagent.propositions_total, 25);
    assert.equal(data.docagent.anomalies.length, 1);
    assert.equal(data.avertissement_anticipation, undefined);
    assert.equal(data.docagent.avertissementAnticipation, undefined);
    assert.deepEqual(Object.keys(data.docagent.synthese), [
      "titre", "nature", "resumeExecutif", "pointsCles", "entites", "sections", "scoreQualite", "recommandations",
    ]);
    assert.equal(data.docagent.synthese.resumeExecutif, "Résumé.");
    // Pas de traces d'agents ni de document original.
    assert.equal(data.docagent.traces, undefined);
    assert.equal(data.docagent.documentOriginal, undefined);
  });

  it("fiche avec sources : section « Sources » conservée", async () => {
    const { isError } = await appeler(ok, { id: "inv-2018-01" });
    assert.equal(isError, false);
    assert.match(docagentOk.dernier!.document, /\n## Sources\n- \S/);
  });

  it("fiche d'anticipation sans acteurs/lieu/impact, mode simplification", async () => {
    const { isError, data } = await appeler(ok, { id: "fut-2030", mode: "simplification" });
    assert.equal(isError, false);
    assert.equal(docagentOk.dernier!.mode, "simplification");
    assert.doesNotMatch(docagentOk.dernier!.document, /Acteurs|Sources|undefined/);
    assert.equal(data.nature, "anticipation");
    assert.match(data.avertissement_anticipation, /anticipation/);
    assert.match(data.docagent.avertissementAnticipation, /anticipation/);
    assert.equal(data.docagent.synthese.nature, "anticipation");
    assert.match(data.docagent.synthese.avertissementAnticipation, /anticipation/);
  });

  it("id invalide ou introuvable, instruction trop longue", async () => {
    docagentOk.dernier = undefined;
    assert.equal((await appeler(ok, { id: "inv-12" })).isError, true);
    assert.equal((await appeler(ok, { id: "inv-2012-01", mode: "supprimer" })).isError, true);
    assert.equal((await appeler(ok, { id: "inv-2012-01", instruction: "x".repeat(501) })).isError, true);
    const intrus = await appeler(ok, { id: "inv-2012-01", ecrire: true });
    assert.equal(intrus.isError, true, "argument inconnu rejeté (schéma strict)");
    assert.match(intrus.text, /ecrire|nrecognized/);
    const absente = await appeler(ok, { id: "inv-2099-99" });
    assert.equal(absente.isError, true);
    assert.equal(absente.data.code_http, 404);
    assert.equal(docagentOk.dernier, undefined, "DocAgent ne doit pas être appelé");
  });

  it("DocAgent en 500 : erreur propre avec son message", async () => {
    const { isError, data } = await appeler(ko, { id: "inv-2012-01" });
    assert.equal(isError, true);
    assert.equal(data.code_http, 500);
    assert.match(data.erreur, /^DocAgent a échoué \(HTTP 500\) : Clé MISTRAL_API_KEY absente/);
  });

  it("DocAgent injoignable : erreur propre", async () => {
    const { isError, data } = await appeler(injoignable, { id: "inv-2012-01" });
    assert.equal(isError, true);
    assert.equal(data.erreur, "DocAgent injoignable (connexion impossible).");
  });

  it("DocAgent en 400 : message de refus relayé", async () => {
    const r = await new DocAgent({ baseUrl: `http://127.0.0.1:${(docagentOk.address() as AddressInfo).port}` })
      .relire({ document: "court", mode: "verification", inventionId: "inv-2012-01" })
      .catch((e) => e);
    assert.equal(r.status, 400);
    assert.match(r.message, /^DocAgent a refusé la requête \(HTTP 400\) : Le document doit contenir/);
  });

});

describe("DOCAGENT_API_TOKEN (jeton de DocAgent) et limite de débit", () => {
  const JETON_DA = "jeton-docagent-de-test-7f3c";
  const protege = createMockDocAgent({ jeton: JETON_DA });
  const limite = createMockDocAgent({ limite: 1 });
  serveurs.push(protege, limite);
  let urlProtege: string;
  let urlLimite: string;
  before(async () => {
    urlProtege = await ecouter(protege);
    urlLimite = await ecouter(limite);
  });

  it("avec le jeton : en-tête Bearer envoyé, relecture OK", async () => {
    const c = await client(new DocAgent({ baseUrl: urlProtege, jeton: JETON_DA }));
    const { isError, data, text } = await appeler(c, { id: "inv-2012-01" });
    assert.equal(isError, false);
    assert.equal(protege.autorisation, `Bearer ${JETON_DA}`);
    assert.equal(data.fiche.id, "inv-2012-01");
    assert.doesNotMatch(text, new RegExp(JETON_DA));
  });

  it("sans jeton ou jeton faux : erreur 401 claire, corps de DocAgent non recopié, jeton jamais affiché", async () => {
    for (const jeton of [undefined, "mauvais-jeton-123"]) {
      const c = await client(new DocAgent({ baseUrl: urlProtege, jeton }));
      const { isError, data, text } = await appeler(c, { id: "inv-2012-01" });
      assert.equal(isError, true);
      assert.equal(data.code_http, 401);
      assert.match(data.erreur, /^DocAgent a refusé l'accès \(HTTP 401\) : jeton DOCAGENT_API_TOKEN absent ou invalide/);
      assert.equal(protege.autorisation, jeton ? `Bearer ${jeton}` : undefined);
      assert.doesNotMatch(text, /reçu|Bearer|mauvais-jeton/);
    }
  });

  it("429 : erreur claire avec le délai de Retry-After, corps non recopié", async () => {
    const c = await client(new DocAgent({ baseUrl: urlLimite }));
    assert.equal((await appeler(c, { id: "inv-2012-01" })).isError, false);
    const { isError, data, text } = await appeler(c, { id: "inv-2012-01" });
    assert.equal(isError, true);
    assert.equal(data.code_http, 429);
    assert.equal(data.erreur, "DocAgent reçoit trop de demandes (HTTP 429) : réessayez dans 42 s.");
    assert.doesNotMatch(text, /<script>/);
  });

  it("docAgentDepuisEnv lit DOCAGENT_API_TOKEN, sans l'exposer", async () => {
    assert.equal(docAgentDepuisEnv({ DOCAGENT_API_TOKEN: JETON_DA }), undefined);
    const da = docAgentDepuisEnv({ DOCAGENT_URL: urlProtege, DOCAGENT_API_TOKEN: ` ${JETON_DA} ` })!;
    assert.doesNotMatch(JSON.stringify(da) + String(Object.values(da)), new RegExp(JETON_DA));
    const r = await da.relire({ document: "Une fiche assez longue.", mode: "verification", inventionId: "inv-2012-01" });
    assert.equal(protege.autorisation, `Bearer ${JETON_DA}`);
    assert.equal(typeof r, "object");
    assert.equal(docAgentDepuisEnv({ DOCAGENT_URL: urlProtege, DOCAGENT_API_TOKEN: "  " })!.constructor, DocAgent);
  });
});
