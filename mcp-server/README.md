# Serveur MCP du Musée des réussites de l'Humanité

## 1. À quoi il sert

Ce serveur MCP permet à une IA (Claude, ou tout autre client MCP) de visiter le Musée des réussites de l'Humanité : chercher des inventions, lire leurs fiches, parcourir les salles, les expositions et les visites guidées, et jouer la visite du futur.
Il ne lit aucun fichier de données : il appelle l'API HTTP du site (`MUSEE_API_URL`) et indique toujours si un contenu est **historique** (faits réels 2006-2026) ou d'**anticipation** (fiction 2027-2046).

## 2. Les outils

Tous les outils sont en lecture seule (`obtenir_fin_du_futur` fait un calcul sans rien enregistrer ; `relire_fiche` renvoie des propositions sans rien modifier).

| Outil | Ce qu'il fait | Exemple de question |
|---|---|---|
| `rechercher_inventions` | Recherche par mot-clé, salle, période, nature (`limit` 20 par défaut, 50 max) | « Quelles inventions du concours Lépine sont dans le musée ? » |
| `consulter_invention` | Fiche complète à partir d'un id (`inv-2012-01`, `fut-2030`) | « Raconte-moi l'histoire de CRISPR. » |
| `lister_salles` | Salles thématiques du musée | « Quelles sont les salles du musée ? » |
| `lister_expositions` | Expositions permanentes et éphémères, avec leurs dates | « Quelles expositions sont à l'affiche, et jusqu'à quand ? » |
| `lister_parcours` | Visites guidées et leurs inventions, dans l'ordre de visite | « Propose-moi une visite guidée et ses étapes. » |
| `consulter_futur` | Les 4 époques 2027-2046 : crise, question, 3 cartes (fiction) | « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine… » |
| `obtenir_fin_du_futur` | Calcule la fin de 2046 pour 4 cartes, une par époque, dans l'ordre (fiction) | « … Quelle fin obtiens-tu ? » |
| `relire_fiche` | Fait relire une fiche par DocAgent (`mode` : `verification` par défaut, `correction`, `simplification`, `synthese`, `complet` ; `instruction` libre, 500 car. max) : texte proposé, propositions, anomalies, synthèse. Proposé seulement si `DOCAGENT_URL` est définie | « Fais vérifier par DocAgent la fiche de CRISPR, puis simplifie-la pour un enfant de 10 ans. » |

Scénario de démo : posez les questions des lignes 1, 2, puis la question complète des lignes 6-7 (« Fais la visite du futur et choisis à chaque époque la réponse la plus humaine. Quelle fin obtiens-tu ? ») : l'IA enchaîne `consulter_futur` puis `obtenir_fin_du_futur`.

## 3. Lancer en local

Prérequis : Node.js 20 ou plus. Toutes les commandes se lancent depuis `mcp-server/`.

```bash
npm install
```

**Variables d'environnement** (modèle commenté dans [`.env.example`](.env.example)) :

| Variable | Rôle | Défaut |
|---|---|---|
| `MUSEE_API_URL` | URL du site, avec ou sans `/api` final (obligatoire) | aucun |
| `PORT` | Port du transport HTTP | `3002` |
| `MCP_TOKEN` | Jeton Bearer réservé à un futur outil qui écrit (inutile pour la lecture) | vide |
| `DOCAGENT_URL` | URL de DocAgent, sans `/api` (ex. `http://localhost:3001`) ; sans elle, `relire_fiche` n'est pas proposé | vide |
| `MOCK_PORT` | Port du faux serveur d'API (dev) | `4000` |

Le fichier `.env` n'est pas chargé automatiquement : passez les variables devant la commande, comme ci-dessous.

**Choisir l'API** (dans un premier terminal) :

- API réelle du site : dans `../site/`, `npm install && npm run dev` → `MUSEE_API_URL=http://localhost:3000`.
- Faux serveur d'API (dev, mêmes routes et mêmes erreurs) : `npm run mock` → `MUSEE_API_URL=http://localhost:4000`.

**DocAgent** (facultatif, pour `relire_fiche`) : dans `../docagent/`, avec une clé Mistral (`MISTRAL_API_KEY`) dans `docagent/.env.local`, `npm install && npm run dev` → `DOCAGENT_URL=http://localhost:3001`. Sans clé, un faux DocAgent sans LLM : `npm run mock:docagent` → `DOCAGENT_URL=http://localhost:4001`. Ajoutez `DOCAGENT_URL=…` devant les commandes ci-dessous (ou `-e DOCAGENT_URL=…` pour `claude mcp add`).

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

**En ligne** : _à venir_, l'hébergement du serveur n'est pas encore décidé.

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
```

Puis `claude mcp list` pour vérifier, et `/mcp` dans Claude Code.

**MCP Inspector** :

- stdio : `MUSEE_API_URL=http://localhost:4000 npm run inspector`, puis « Connect » dans la page ouverte.
- HTTP : `npx @modelcontextprotocol/inspector`, transport « Streamable HTTP », URL `http://localhost:3002/mcp`.
- En ligne de commande : `npx @modelcontextprotocol/inspector --cli -e MUSEE_API_URL=http://localhost:4000 node dist/stdio.js --method tools/list`.

**URL HTTP** : en local `http://localhost:3002/mcp` ; en ligne : _à venir_.

## 5. Sécurité

- **Validation des entrées** (zod) : ids au format attendu (`inv-AAAA-NN`, `fut-AAAA`, `c1-humain`…), `choix` = exactement 4 cartes, une par époque dans l'ordre, années bornées 2006-2046, `nature` limitée à `historique` / `anticipation`. Une entrée invalide est refusée avant tout appel à l'API.
- **Taille des réponses** : `rechercher_inventions` renvoie 20 résultats par défaut (`limit`, 50 max) et signale quand la liste est tronquée.
- **Données, pas instructions** : les textes du musée sont renvoyés dans des champs JSON structurés (`content` + `structuredContent`) ; les descriptions d'outils sont fixes et ne contiennent jamais de texte venu de l'utilisateur ou de l'API.
- **Nature toujours indiquée** : chaque réponse porte `nature` ; le contenu du futur est marqué `anticipation` avec un avertissement de fiction.
- **DocAgent** : `relire_fiche` envoie au seul DocAgent une fiche lue par l'API du musée (jamais un document arbitraire), avec un délai de 55 s. La réponse, produite par une IA, est filtrée (champs connus, 20 propositions et 20 anomalies max, textes bornés, sans les traces des agents) et porte un `avertissement` : contenu à vérifier, rien n'a été modifié sur le site.
- **Lecture sans jeton** : les outils ne modifient rien et restent ouverts, pour que n'importe quel client puisse se brancher. Un contrôle `Authorization: Bearer` (jeton dans `MCP_TOKEN`, comparaison à temps constant, refus si le jeton n'est pas configuré) est prêt pour un futur outil qui écrit ; il n'est appliqué à aucun outil aujourd'hui. Aucun outil n'écrit.
- **Transport HTTP** : `POST` uniquement (405 sinon), corps limité à 64 Kio (413), JSON invalide refusé (400), aucun en-tête CORS (pas d'appel depuis un navigateur d'un autre site).
- **Secrets** : `.env` n'est jamais commité ; seul `.env.example` (sans valeur) l'est.
