/** Lance le faux DocAgent : `npm run mock:docagent` (port MOCK_DOCAGENT_PORT, 4001 par défaut). */
import { createMockDocAgent } from "./app.js";

const port = Number(process.env.MOCK_DOCAGENT_PORT ?? 4001);
createMockDocAgent().listen(port, () => {
  console.log(`Faux DocAgent sur http://localhost:${port}/api/docagent/run (DOCAGENT_URL=http://localhost:${port})`);
});
