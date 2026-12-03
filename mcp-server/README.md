# Serveur MCP du Musée des réussites de l'Humanité

## 1. À quoi il sert

Ce serveur MCP permet à une IA (Claude, ou tout autre client MCP) de visiter le Musée des réussites de l'Humanité : chercher des inventions, lire leurs fiches, parcourir les salles, les expositions et les visites guidées, et jouer la visite du futur.
Il ne lit aucun fichier de données : il appelle l'API HTTP du site (`MUSEE_API_URL`) et indique toujours si un contenu est **historique** (faits réels 2006-2026) ou d'**anticipation** (fiction 2027-2046).

## 2. Les outils

Le serveur propose **8 outils si `DOCAGENT_URL` est définie, 7 sinon** (`relire_fiche` n'existe qu'avec DocAgent). Tous sont en lecture seule (`obtenir_fin_du_futur` fait un calcul sans rien enregistrer ; `relire_fiche` renvoie des propositions sans rien modifier).

| Outil | Ce qu'il fait | Exemple de question |
|---|---|---|
| `rechercher_inventions` | Recherche par mot-clé, salle, période, nature (`limit` 20 par défaut, 50 max) | « Quelles inventions du concours Lépine sont dans le musée ? » |
| `consulter_invention` | Fiche complète à partir d'un id (`inv-2012-01`, `fut-2030`) | « Raconte-moi l'histoire de CRISPR. » |
| `lister_salles` | Salles thématiques du musée, avec les natures présentes dans chacune (`natures`, `nombre_inventions`) | « Quelles sont les salles du musée ? » |
| `lister_expositions` | Expositions permanentes et éphémères, avec leurs dates et les natures de leurs inventions (`natures`) | « Quelles expositions sont à l'affiche, et jusqu'à quand ? » |
| `lister_parcours` | Visites guidées et leurs inventions, dans l'ordre de visite | « Propose-moi une visite guidée et ses étapes. » |
| `consulter_futur` | Les 4 époques 2027-2046 : crise, question, 3 cartes (fiction) | « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine… » |
| `obtenir_fin_du_futur` | Calcule la fin de 2046 pour 4 cartes, une par époque, dans l'ordre (fiction) | « … Quelle fin obtiens-tu ? » |
| `relire_fiche` | Fait relire une fiche par DocAgent (`mode` : `verification` par défaut, `correction`, `simplification`, `synthese`, `complet` ; `instruction` libre, 500 car. max) : texte proposé, propositions, anomalies, synthèse. Proposé seulement si `DOCAGENT_URL` est définie | « Fais vérifier par DocAgent la fiche de CRISPR, puis simplifie-la pour un enfant de 10 ans. » |

**Réponse de `relire_fiche`** (JSON, filtré et borné, sans les traces des agents) : `nature`, `avertissement` (contenu produit par une IA, rien modifié), `avertissement_anticipation` (seulement pour une fiche `fut-*`), `fiche` (`id`, `titre`, `annee`, `nature`), `mode`, et `docagent` : `natureDetectee`, `avertissementAnticipation` (renvoyé par DocAgent pour l'anticipation), `texte_propose`, `propositions` et `anomalies` (20 max chacune, `propositions_total` / `anomalies_total` au-delà), `synthese` (un objet, pas un texte : `{ titre, nature, avertissementAnticipation?, resumeExecutif, pointsCles, entites: { dates, acteurs, lieux, motsCles }, sections: [{ titre, contenu }], scoreQualite, recommandations }`) et `modele`. La fiche est envoyée en Markdown sans aucun texte de remplissage : un champ vide (sources, acteurs, lieu…) est simplement omis.

**Scénario de démo** (§6.7 du cahier des charges), trois questions à poser dans l'ordre :

1. « Quelles inventions du concours Lépine sont dans le musée ? » → `rechercher_inventions`
2. « Raconte-moi l'histoire de CRISPR. » → `consulter_invention`
3. « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine. Quelle fin obtiens-tu ? » → l'IA enchaîne `consulter_futur` puis `obtenir_fin_du_futur`.

## 3. Lancer en local et en ligne

Prérequis : Node.js 20 ou plus. Toutes les commandes se lancent depuis `mcp-server/`.

```bash
npm install
```

**Variables d'environnement** (modèle commenté dans [`.env.example`](.env.example)) :

| Variable | Rôle | Défaut |
|---|---|---|
| `MUSEE_API_URL` | URL du site, avec ou sans `/api` final (obligatoire) | aucun |
| `PORT` | Port du transport HTTP | `3002` |
| `MCP_TOKEN` | En HTTP, jeton exigé pour `relire_fiche` (en-tête `Authorization: Bearer <jeton>`) ; vide : `relire_fiche` libre. Les 7 outils de lecture restent toujours libres, et le jeton est ignoré en stdio (local) | vide |
| `DOCAGENT_URL` | URL de DocAgent, sans `/api` (ex. `http://localhost:3001`) ; sans elle, `relire_fiche` n'est pas proposé | vide |
| `MOCK_PORT` | Port du faux serveur d'API (dev) | `4000` |
| `MOCK_DOCAGENT_PORT` | Port du faux DocAgent (dev) | `4001` |

Le fichier `.env` n'est pas chargé automatiquement : passez les variables devant la commande, comme ci-dessous.

**Choisir l'API** (dans un premier terminal) :

- API réelle du site : dans `../site/`, `npm install && npm run dev` → `MUSEE_API_URL=http://localhost:3000`.
- Faux serveur d'API (dev, mêmes routes et mêmes erreurs) : `npm run mock` → `MUSEE_API_URL=http://localhost:4000`.

Le dossier `dev/` ne contient que de faux serveurs pour les tests et le développement (faux serveur d'API, qui lit `../data/musee_data.json`, la source unique de l'équipe, et faux DocAgent) : il ne fait pas partie du rendu et n'est pas déployé.

**DocAgent** (facultatif, pour `relire_fiche`) : dans `../docagent/`, avec une clé Mistral (`MISTRAL_API_KEY`) dans `docagent/.env.local`, `npm install && npm run dev` → `DOCAGENT_URL=http://localhost:3001`. Sans clé, un faux DocAgent sans LLM : `npm run mock:docagent` → `DOCAGENT_URL=http://localhost:4001`. (`MOCK_DOCAGENT_DELAI_MS=55000` imite la lenteur du vrai DocAgent, pour voir la progression.) Ajoutez `DOCAGENT_URL=…` devant les commandes ci-dessous (ou `-e DOCAGENT_URL=…` pour `claude mcp add`).

**Puis lancer le serveur MCP** (second terminal ; remplacez 4000 par 3000 pour l'API réelle) :

```bash
# stdio (Claude Desktop, Claude Code, Inspector)
npm run build && MUSEE_API_URL=http://localhost:4000 npm start
# (dev, sans compiler : MUSEE_API_URL=http://localhost:4000 npm run dev)

# HTTP (Streamable HTTP, sans état) → POST http://localhost:3002/mcp
MUSEE_API_URL=http://localhost:4000 npm run http
# (compilé : npm run build && MUSEE_API_URL=http://localhost:4000 npm run start:http)
```

Vérification rapide du transport HTTP :

```bash
curl -s -X POST http://localhost:3002/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

### Déploiement sur Vercel

Le serveur en ligne tourne sur Vercel, comme le site : une fonction Node (`api/mcp.ts`, qui réutilise le même handler qu'en local), `/mcp` réécrit vers elle, `maxDuration` 300 s et Fluid Compute dans [`vercel.json`](vercel.json).

1. **Dossier racine** du projet Vercel : `mcp-server/`.
2. **Variables d'environnement** (Settings → Environment Variables, ou `npx vercel env add <NOM> production`) :
   - `MUSEE_API_URL` : URL publique du site (obligatoire) ;
   - `DOCAGENT_URL` : URL publique de DocAgent (facultatif ; sans elle, pas de `relire_fiche`) ;
   - `MCP_TOKEN` : jeton long et aléatoire (`openssl rand -hex 32`), **obligatoire en ligne** si `DOCAGENT_URL` est définie.
3. **Déployer**, au choix : depuis `mcp-server/`, `npx vercel --prod` (la première fois, la CLI demande de lier le projet) ; ou import du dépôt Git dans Vercel avec `mcp-server` comme « Root Directory ».
4. **Vérifier** : `https://<projet>.vercel.app/mcp` en GET répond 405 avec un message d'explication ; le `curl` ci-dessus, avec cette URL, liste les outils.

**Brancher un client** sur l'URL obtenue :

```bash
claude mcp add --transport http musee https://<projet>.vercel.app/mcp
# avec le jeton, pour relire_fiche :
claude mcp add --transport http musee https://<projet>.vercel.app/mcp --header "Authorization: Bearer <MCP_TOKEN>"
```

MCP Inspector : transport « Streamable HTTP », même URL, jeton dans « Authentication ». Claude Desktop : `mcp-remote` (voir §4).

**URL publique** : _à venir_.

## 4. Brancher un client

Compilez d'abord (`npm run build`) et remplacez `/chemin/absolu/vers` par le chemin du dépôt.

**Claude Desktop** (stdio) : dans `claude_desktop_config.json`, puis redémarrez Claude Desktop.

```json
{
  "mcpServers": {
    "musee": {
      "command": "node",
      "args": ["/chemin/absolu/vers/mcp-server/dist/stdio.js"],
      "env": { "MUSEE_API_URL": "http://localhost:3000" }
    }
  }
}
```

**Claude Code** :

```bash
# stdio
claude mcp add musee -e MUSEE_API_URL=http://localhost:3000 -- node /chemin/absolu/vers/mcp-server/dist/stdio.js
# HTTP (serveur lancé avec npm run http)
claude mcp add --transport http musee http://localhost:3002/mcp
# HTTP, avec le jeton pour relire_fiche (serveur lancé avec MCP_TOKEN=…)
claude mcp add --transport http musee http://localhost:3002/mcp --header "Authorization: Bearer <jeton>"
```

Puis `claude mcp list` pour vérifier, et `/mcp` dans Claude Code.

**Jeton (`MCP_TOKEN`)** : sans jeton, un client HTTP voit les 8 outils (avec `DOCAGENT_URL`) et utilise librement les 7 de lecture ; `relire_fiche` répond alors une erreur d'outil « Jeton requis ». Pour l'utiliser, le client envoie l'en-tête `Authorization: Bearer <jeton>` : option `--header` de Claude Code (ci-dessus), champ « Authentication » (Bearer token) de MCP Inspector, ou pour Claude Desktop le pont `mcp-remote` : `"command": "npx", "args": ["mcp-remote", "http://localhost:3002/mcp", "--header", "Authorization: Bearer <jeton>"]`. En stdio, rien à faire : le serveur tourne sur votre machine et `relire_fiche` reste libre.

**MCP Inspector** :

- stdio : `MUSEE_API_URL=http://localhost:4000 npm run inspector`, puis « Connect » dans la page ouverte.
- HTTP : `npx @modelcontextprotocol/inspector`, transport « Streamable HTTP », URL `http://localhost:3002/mcp`.
- En ligne de commande : `npx @modelcontextprotocol/inspector --cli -e MUSEE_API_URL=http://localhost:4000 node dist/stdio.js --method tools/list`.

**URL HTTP** : en local `http://localhost:3002/mcp` ; en ligne (Vercel, §3) : _à venir_.

## 5. Sécurité

- **Validation des entrées** (zod) : ids au format attendu (`inv-AAAA-NN`, `fut-AAAA`, `c1-humain`…), `choix` = exactement 4 cartes, une par époque dans l'ordre, années bornées 2006-2046, `nature` limitée à `historique` / `anticipation`. Schémas stricts : tout argument inconnu est rejeté. Une entrée invalide est refusée avant tout appel à l'API.
- **Taille des réponses** : `rechercher_inventions` renvoie 20 résultats par défaut (`limit`, 50 max) et signale quand la liste est tronquée.
- **Données, pas instructions** : les textes du musée sont renvoyés dans des champs JSON structurés (`content` + `structuredContent`) ; les descriptions d'outils sont fixes et ne contiennent jamais de texte venu de l'utilisateur ou de l'API.
- **Nature toujours indiquée** : chaque invention renvoyée porte `nature` ; le contenu du futur est marqué `anticipation` avec un avertissement de fiction. Pour les salles et les expositions, `natures` liste les natures réellement présentes (déduites des inventions, jamais codées en dur).
- **DocAgent** : `relire_fiche` envoie au seul DocAgent une fiche lue par l'API du musée (jamais un document arbitraire), avec un délai de 55 s (les clients abandonnent souvent à 60 s). Si le client demande la progression (`progressToken`), le serveur envoie une `notifications/progress` toutes les 5 s pendant la relecture (en HTTP, dans la réponse SSE du même POST) et le délai passe à 150 s (pire cas de DocAgent : 3 appels LLM de 45 s), pour les clients qui réarment leur délai à chaque progression. Le minuteur s'arrête à la fin de l'appel, en erreur ou si le client annule (stdio) ou ferme la connexion (HTTP). La réponse, produite par une IA, est filtrée (champs connus, 20 propositions et 20 anomalies max, textes bornés, sans les traces des agents) et porte un `avertissement` : contenu à vérifier, rien n'a été modifié sur le site.
- **Lecture sans jeton, `relire_fiche` avec jeton** : les 7 outils de lecture restent ouverts, pour que n'importe quel client (le jury) puisse se brancher. Si `MCP_TOKEN` est défini, `relire_fiche` exige en HTTP `Authorization: Bearer <MCP_TOKEN>` (comparaison à temps constant), car il consomme le quota LLM de DocAgent : sans jeton valide, erreur d'outil « Jeton requis » (même message pour un jeton absent ou faux), avant tout appel à l'API ou à DocAgent. L'outil reste listé. Le jeton n'apparaît dans aucun log, aucune erreur ni aucune réponse. En stdio, pas de jeton : le serveur est local. Aucun outil n'écrit sur le site.
- **Transport HTTP** : `POST` uniquement (405 sinon), réponse JSON (flux SSE seulement si le client demande la progression), corps limité à 64 Kio (413), JSON invalide refusé (400), aucun en-tête CORS (pas d'appel depuis un navigateur d'un autre site).
  Identique sur Vercel : la fonction `api/mcp.ts` délègue au même handler.
- **Secrets** : `.env` n'est jamais commité ; seul `.env.example` (sans valeur) l'est.
