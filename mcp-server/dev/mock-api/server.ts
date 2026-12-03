/** Lance le faux serveur d'API : `npm run mock` (port MOCK_PORT, 4000 par défaut). */
import { createMockApi } from "./app.js";

const port = Number(process.env.MOCK_PORT ?? 4000);
createMockApi().listen(port, () => {
  console.log(`Mock de l'API du musée sur http://localhost:${port}/api (MUSEE_API_URL=http://localhost:${port})`);
});
