/**
 * Lance le faux DocAgent : `npm run mock:docagent` (port MOCK_DOCAGENT_PORT, 4001 par défaut).
 * MOCK_DOCAGENT_DELAI_MS=55000 imite la lenteur du vrai DocAgent (essai de la progression).
 */
import { createMockDocAgent } from "./app.js";

const port = Number(process.env.MOCK_DOCAGENT_PORT ?? 4001);
createMockDocAgent({ delaiMs: Number(process.env.MOCK_DOCAGENT_DELAI_MS ?? 0) }).listen(port, () => {
  console.log(`Faux DocAgent sur http://localhost:${port}/api/docagent/run (DOCAGENT_URL=http://localhost:${port})`);
});
