# Serveur MCP du Musée des réussites de l'Humanité

Défi Cyberg « IA qu'à demander », équipe Git Clode, Nuit de l'Info 2026.

| Quoi | Lien |
|---|---|
| Dépôt Git (public) | https://github.com/TaoCassat/NDI-gitclode (code du serveur : `mcp-server/`) |
| Endpoint MCP (Streamable HTTP) | **https://musee-mcp-one.vercel.app/mcp** (secours, même serveur : `https://musee-mcp-one.vercel.app/api/mcp`) |
| Installation (Claude Code) | `claude mcp add --transport http musee https://musee-mcp-one.vercel.app/mcp` |
| Identifiants | **Aucun identifiant pour les 7 outils de lecture.** `relire_fiche` est protégé par jeton (démo de sécurité) : sans jeton, il répond proprement « Jeton requis » (401). |
| Vidéo de démo | [`docs/demo-musee-mcp.mp4`](docs/demo-musee-mcp.mp4) |

> **Essayer en 30 secondes** (rien à installer) : le serveur est en ligne sur **https://musee-mcp-one.vercel.app/mcp** (Streamable HTTP). Les 7 outils de lecture marchent sans jeton ; seul `relire_fiche` demande l'en-tête `Authorization: Bearer <MCP_TOKEN>` (jeton à demander à l'équipe).
>
> ```bash
> claude mcp add --transport http musee https://musee-mcp-one.vercel.app/mcp
> ```
>
> Puis demandez : « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine. Quelle fin obtiens-tu ? ». Autres clients (claude.ai, Claude Desktop, VS Code / Copilot, Cursor, ChatGPT, Inspector) : §4.

## Pour le jury

**Vidéo de démo (2 min)** : [`docs/demo-musee-mcp.mp4`](docs/demo-musee-mcp.mp4). On y voit l'ajout du connecteur dans claude.ai, la frise chronologique, une fiche illustrée, la visite du futur jouée dans l'interface et la sécurité du jeton de `relire_fiche`.

**Pour essayer** : de préférence sur claude.ai (ou Claude Desktop à jour), une demande à la fois. Donner l'id ouvre directement la fiche (« Ouvre la fiche inv-2012-01 du Musée des réussites. »). Quand Claude cherche puis ouvre une fiche, deux interfaces s'affichent (la frise, puis la fiche) : c'est normal.

- **Le musée joué dans le chat** (MCP Apps, §2) : dans claude.ai ou Claude Desktop, la visite du futur devient une interface cliquable (une carte par époque, puis la fin de 2046), une recherche devient une frise chronologique 2006 → 2046 (réel / fiction séparés) et une fiche s'affiche illustrée, avec son badge historique / anticipation.
- **L'IA relue par l'IA** : `relire_fiche` fait relire une fiche par DocAgent, la seconde IA de l'équipe. Rien n'est modifié : DocAgent propose, l'humain valide.
- **Réel ou fiction, toujours dit** : chaque réponse porte `nature` (historique 2006-2026, anticipation 2027-2046), et les instructions serveur demandent à l'IA de le préciser, y compris pour la fin du futur.
- **Sécurité** (§5) : schémas stricts, lecture seule, jeton pour `relire_fiche`, textes du musée renvoyés comme données (contre l'injection de prompt).

**Scénario de démo** (§6.7 du cahier des charges), trois questions à poser dans l'ordre :

1. « Quelles inventions du concours Lépine sont dans le musée ? » → `rechercher_inventions`
2. « Raconte-moi l'histoire de CRISPR. » → `consulter_invention` (`inv-2012-01`)
3. « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine. Quelle fin obtiens-tu ? » → `consulter_futur` puis `obtenir_fin_du_futur` (fin attendue : « 2046 – Le Siècle des Communs », fiction)

**Plan B, si le serveur en ligne fait la sieste** : le lancer en local (Node.js 20.3 ou plus), depuis la racine du dépôt.

```bash
cd mcp-server && npm install
npm run mock    # terminal 1 : fausse API du musée sur http://localhost:4000 (lit ../data/musee_data.json)
MUSEE_API_URL=http://localhost:4000 npm run http   # terminal 2 : HTTP sur http://localhost:3002/mcp
```

Puis `claude mcp add --transport http musee http://localhost:3002/mcp`. En stdio, à la place de la 3e commande : `npm run build`, puis `claude mcp add musee -e MUSEE_API_URL=http://localhost:4000 -- node /chemin/absolu/vers/mcp-server/dist/stdio.js` (§4). Si le site est en ligne, on peut sauter la fausse API : `MUSEE_API_URL=https://musee-git-clode.vercel.app`. Détails : §3.

Autres questions à essayer :

1. « Raconte-moi l'histoire de CRISPR. »
2. « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine. Quelle fin obtiens-tu ? »
3. Dans claude.ai / Claude Desktop : « Lance l'outil consulter_futur et laisse-moi jouer dans l'interface. », puis « Quelle fin ai-je obtenue ? »

## 1. À quoi il sert

Ce serveur MCP permet à une IA (Claude, ou tout autre client MCP) de visiter le Musée des réussites de l'Humanité : chercher des inventions, lire leurs fiches, parcourir les salles, les expositions et les visites guidées, et jouer la visite du futur, seule ou avec deux **prompts** prêts à l'emploi (§2 : l'IA devient guide du musée, ou maître du jeu de la visite du futur).
Il ne lit aucun fichier de données : il appelle l'API HTTP du site (`MUSEE_API_URL`) et indique toujours si un contenu est **historique** (faits réels 2006-2026) ou d'**anticipation** (fiction 2027-2046).

### Comment ça marche

```mermaid
flowchart LR
  U[Utilisateur] --> C["Client IA<br/>(Claude, ChatGPT, Copilot…)"]
  C -->|MCP| S["Serveur MCP (Vercel)<br/>8 outils, 2 prompts,<br/>interface MCP Apps"]
  S -->|HTTP| A["API du site du musée (Paul)"]
  S -->|relire_fiche| D["DocAgent (Thomas, Mistral)"]
  D -->|HTTP| A
```

C'est le client IA qui comprend la question et choisit les outils à appeler ; le serveur MCP n'a pas d'IA. Il ne lit aucun fichier JSON : il interroge l'API du site, comme le site lui-même. Seul `relire_fiche` fait appel à une seconde IA, DocAgent (l'atelier de relecture du site), qui lit lui aussi la fiche dans l'API et n'utilise pas le MCP.

## 2. Les outils

Le serveur propose **8 outils si `DOCAGENT_URL` est définie, 7 sinon** (`relire_fiche` n'existe qu'avec DocAgent).

**Lecture seule, et c'est voulu.** Le cahier des charges (§6.3) n'accepte un outil qui agit que s'il correspond à une fonctionnalité qui existe vraiment sur le site, sans rien ajouter juste pour le MCP. Or aucune fonctionnalité du site n'écrit : l'API (§5) est en lecture seule, sauf le calcul de la fin du futur, qui ne stocke rien. Le serveur n'a donc **aucun outil qui écrit** : `obtenir_fin_du_futur` calcule sans rien enregistrer, et `relire_fiche` lance l'atelier DocAgent du site et renvoie des propositions, sans rien modifier.

**L'outil qui lance une action : `relire_fiche`.** Il déclenche une vraie fonctionnalité du site, l'atelier DocAgent (relecture d'une fiche par des agents IA : vérification, correction, simplification, synthèse), celui que les visiteurs utilisent sur le site. Il n'écrit rien : DocAgent renvoie des propositions et des anomalies, la fiche du musée reste inchangée.

| Outil | Ce qu'il fait | Exemple de question |
|---|---|---|
| `rechercher_inventions` | Recherche par mot-clé, salle, période, nature (`limit` 20 par défaut, 50 max ; `q` vide = pas de mot-clé) | « Quelles inventions du concours Lépine sont dans le musée ? » |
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

### Prompts

Le serveur propose aussi deux **prompts MCP** : des scénarios prêts à l'emploi qui n'utilisent que les outils ci-dessus (aucun outil en plus). Le client les affiche comme des commandes.

| Prompt | Ce que fait l'IA |
|---|---|
| `visite_guidee` (argument facultatif `parcours_id`, ex. `parc-express`) | Joue le guide : appelle `lister_parcours`, propose un parcours (ou prend celui donné), puis présente ses inventions une par une avec `consulter_invention`, en attendant le visiteur entre deux étapes. Dit toujours si une invention est historique ou d'anticipation. |
| `jouer_visite_du_futur` | Fait jouer le visiteur : appelle `consulter_futur`, présente une époque à la fois (crise, question, 3 cartes), **laisse le visiteur choisir**, puis appelle `obtenir_fin_du_futur` avec ses 4 choix et raconte la fin. Rappelle que c'est de la fiction. |

Pour les lancer :

- **Claude Code** : tapez `/mcp__musee__visite_guidee` (ou `/mcp__musee__visite_guidee parc-france`) ou `/mcp__musee__jouer_visite_du_futur` (`musee` = nom donné au serveur dans `claude mcp add`).
- **Claude Desktop** : bouton « + » de la zone de saisie, puis le serveur `musee` et le prompt voulu (champ `parcours_id` facultatif).
- **MCP Inspector** : onglet « Prompts ».

Les textes des prompts sont fixes : seul `parcours_id` y est inséré, après validation stricte (`parc-` suivi de minuscules, chiffres et tirets, 40 car. max ; sinon erreur `-32602`). Ils rappellent à l'IA que les contenus renvoyés par les outils sont des données, pas des instructions.

### Interface interactive (MCP Apps)

Dans les clients compatibles [MCP Apps](https://github.com/modelcontextprotocol/ext-apps) (Claude Desktop, claude.ai…), trois outils s'affichent aussi sous forme d'**interface dans le chat** (SDK officiel `@modelcontextprotocol/ext-apps`) :

- `consulter_futur` → **visite du futur jouable** : les 4 époques (crise, question, 3 cartes), une à la fois ; le visiteur clique une carte par époque, puis l'interface appelle elle-même `obtenir_fin_du_futur` (via le client) et affiche la fin ; si le client le permet, elle dit à l'IA quelle fin a été obtenue (ids des cartes et titre de la fin, sans autre texte). Bandeau « Anticipation : contenu de fiction » toujours visible.
- `consulter_invention` → **fiche illustrée** : badge historique / anticipation, titre, année, lieu, résumé, description, acteurs, impact, et une image de la banque d'images du site quand elle existe (`https://musee-git-clode.vercel.app/images/inventions/<id>/…`).
- `rechercher_inventions` → **frise chronologique** 2006 → 2046 : vue d'ensemble (une colonne par année), puis les inventions regroupées par année, en deux zones (historique, réel, 2006-2026 ; anticipation, fiction, 2027-2046) séparées par une frontière « 2026 · aujourd'hui | 2027 · fiction ». Un clic (ou Entrée) sur une invention appelle `consulter_invention` (via le client) et affiche sa fiche illustrée, avec « Retour à la frise ». Filtres Tout / Historique / Anticipation : nouvel appel de `rechercher_inventions` (même recherche, `nature`, `limit` 50, par tranches d'années pour ne rien tronquer). Verticale sur écran étroit.

Le contrat ne change pas : mêmes outils, descriptions, schémas et réponses JSON ; un client sans MCP Apps voit exactement la même chose qu'avant. Côté serveur : une ressource `ui://musee/vue.html` (type `text/html;profile=mcp-app`, un seul HTML autonome, JS et CSS inclus) et `_meta.ui.resourceUri` sur ces trois outils. Seule origine externe autorisée (CSP `resourceDomains`) : le site du musée, pour les images et ses polices (Bricolage Grotesque, Instrument Serif) ; l'interface reprend son identité visuelle (palette, filets, petites capitales), en thème clair et sombre. Les textes du musée sont insérés comme texte, jamais comme du HTML ; aucune saisie libre. **Interrupteur** : `MCP_APPS=off` retire la ressource et les `_meta` (comportement d'avant). Sources de l'interface : `ui/` ; après modification, `npm run build:ui` régénère `src/ui/vue-html.ts` (commité ; un test vérifie qu'il est à jour).

## 3. Lancer en local et en ligne

Prérequis : Node.js 20.3 ou plus (`AbortSignal.any`). Toutes les commandes se lancent depuis `mcp-server/`.

```bash
npm install
```

**Variables d'environnement** (modèle commenté dans [`.env.example`](.env.example)) :

| Variable | Rôle | Défaut |
|---|---|---|
| `MUSEE_API_URL` | URL du site, avec ou sans `/api` final (obligatoire) | aucun |
| `PORT` | Port du transport HTTP | `3002` |
| `HOST` | Interface d'écoute du transport HTTP local (`npm run http`) ; `0.0.0.0` pour l'ouvrir au réseau local. Sans effet sur Vercel | `127.0.0.1` |
| `MCP_TOKEN` | En HTTP, jeton exigé pour `relire_fiche` (en-tête `Authorization: Bearer <jeton>`) ; vide : `relire_fiche` libre. Les 7 outils de lecture restent toujours libres, et le jeton est ignoré en stdio (local) | vide |
| `DOCAGENT_URL` | URL de DocAgent, sans `/api` (ex. `http://localhost:3001`) ; sans elle, `relire_fiche` n'est pas proposé | vide |
| `DOCAGENT_API_TOKEN` | Jeton de DocAgent, à définir seulement si DocAgent exige le sien (même valeur que son `DOCAGENT_API_TOKEN`) : envoyé en `Authorization: Bearer` à DocAgent, jamais affiché. Sans lui, un DocAgent protégé répond 401 et `relire_fiche` renvoie une erreur claire | vide |
| `MCP_APPS` | `off` : désactive l'interface MCP Apps (ressource `ui://` et `_meta.ui` des outils) | activée |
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

# HTTP (Streamable HTTP, sans état) → POST http://localhost:3002/mcp (écoute sur 127.0.0.1 ; HOST pour changer)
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

Le serveur en ligne tourne sur Vercel, comme le site : une fonction Node (`api/mcp.ts`, qui réutilise le même handler qu'en local), `/mcp` réécrit vers elle, `maxDuration` 300 s et Fluid Compute dans [`vercel.json`](vercel.json). `"framework": null` y est indispensable : sans lui, Vercel prend `src/server.ts` pour un serveur Node « zero-config », y envoie toutes les requêtes (même `GET /`) et répond 500 (« Invalid export found in module … src/server.mjs »).

1. **Dossier racine** du projet Vercel : `mcp-server/`.
2. **Variables d'environnement** (Settings → Environment Variables, ou `npx vercel env add <NOM> production`) :
   - `MUSEE_API_URL` : URL publique du site (obligatoire) ;
   - `DOCAGENT_URL` : URL publique de DocAgent (facultatif ; sans elle, pas de `relire_fiche`) ;
   - `DOCAGENT_API_TOKEN` : jeton de DocAgent, si DocAgent en exige un ;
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

**URL publique** : **https://musee-mcp-one.vercel.app/mcp** (8 outils : les 7 de lecture, libres sans jeton, et `relire_fiche`, qui exige `Authorization: Bearer <MCP_TOKEN>` ; le jeton se demande à l'équipe, il n'est jamais écrit dans le dépôt). Elle utilise DocAgent en ligne, **https://musee-docagent.vercel.app** (public, sans jeton, pour que l'atelier et le widget du site marchent pour les visiteurs ; limité par DocAgent à 15 requêtes par minute et par IP ; une relecture prend une dizaine de secondes). Page d'accueil : https://musee-mcp-one.vercel.app/ ; un `GET /mcp` répond 405 avec une explication, c'est normal.

## 4. Brancher un client

**Serveur en ligne (le plus simple, rien à installer)** : `https://musee-mcp-one.vercel.app/mcp` (Streamable HTTP, 8 outils). Les 7 outils de lecture sont libres, sans jeton ; `relire_fiche` exige le jeton `MCP_TOKEN` (à demander à l'équipe) : sans lui, il répond une erreur d'outil « Jeton requis » (401).

- Claude Code : `claude mcp add --transport http musee https://musee-mcp-one.vercel.app/mcp`, ou dans `.mcp.json` :

  ```json
  { "mcpServers": { "musee": { "type": "http", "url": "https://musee-mcp-one.vercel.app/mcp" } } }
  ```

  Avec le jeton, pour `relire_fiche` : `claude mcp add --transport http musee https://musee-mcp-one.vercel.app/mcp --header "Authorization: Bearer <MCP_TOKEN>"` (dans `.mcp.json` : `"headers": { "Authorization": "Bearer <MCP_TOKEN>" }`).

- claude.ai et Claude Desktop (connecteur distant, avec l'interface MCP Apps) : Paramètres → Connecteurs → « Ajouter un connecteur personnalisé », URL `https://musee-mcp-one.vercel.app/mcp` (avec `/mcp`), authentification « Aucune connexion ». Les 7 outils de lecture suffisent pour la démo. Si claude.ai refuse avec « Vous avez déjà un connecteur avec cette URL », utilisez `https://musee-mcp-one.vercel.app/api/mcp` (même serveur).

- Claude Desktop, autre méthode : le pont `mcp-remote` (Node.js requis) dans `claude_desktop_config.json`, puis redémarrez :

  ```json
  { "mcpServers": { "musee": { "command": "npx", "args": ["-y", "mcp-remote", "https://musee-mcp-one.vercel.app/mcp"] } } }
  ```

  Avec le jeton : ajoutez `"--header", "Authorization: Bearer <MCP_TOKEN>"` à la fin de `args`.

- MCP Inspector : `npx @modelcontextprotocol/inspector`, transport « Streamable HTTP », même URL (jeton dans « Authentication » pour `relire_fiche`).

- VS Code / GitHub Copilot : `.vscode/mcp.json` à la racine du projet :

  ```json
  { "servers": { "musee": { "type": "http", "url": "https://musee-mcp-one.vercel.app/mcp" } } }
  ```

  Avec le jeton : `"headers": { "Authorization": "Bearer <MCP_TOKEN>" }` dans l'entrée `musee`. (Les versions récentes de Copilot lisent aussi un `.mcp.json` à la racine, au format `mcpServers` ci-dessus, celui de Claude Code.)

- Cursor : `~/.cursor/mcp.json` (tous les projets) ou `.cursor/mcp.json` (ce projet) :

  ```json
  { "mcpServers": { "musee": { "url": "https://musee-mcp-one.vercel.app/mcp" } } }
  ```

  Avec le jeton : `"headers": { "Authorization": "Bearer <MCP_TOKEN>" }` dans l'entrée `musee`.

- ChatGPT (web) : ajoutez un serveur MCP personnalisé (selon la version, « connecteur » en mode développeur, ou chatgpt.com/plugins → « + » → « Add custom MCP server »), avec l'URL `https://musee-mcp-one.vercel.app/mcp` et l'authentification « No authentication » (les 7 outils de lecture ; `relire_fiche` répondra « Jeton requis »).

**En local** : compilez d'abord (`npm run build`) et remplacez `/chemin/absolu/vers` par le chemin du dépôt.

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

- stdio : `npm run inspector` (API sur `http://localhost:4000` par défaut ; sinon `MUSEE_API_URL=http://localhost:3000 npm run inspector`), puis « Connect » dans la page ouverte. L'Inspector ne transmet pas l'environnement au serveur : le script lui passe `MUSEE_API_URL` avec `-e` (ajoutez `-e DOCAGENT_URL=…` en lançant `npx @modelcontextprotocol/inspector` vous-même).
- HTTP : `npx @modelcontextprotocol/inspector`, transport « Streamable HTTP », URL `http://localhost:3002/mcp`.
- En ligne de commande : `npx @modelcontextprotocol/inspector --cli -e MUSEE_API_URL=http://localhost:4000 node dist/stdio.js --method tools/list`.

**URL HTTP** : en local `http://localhost:3002/mcp` ; en ligne (Vercel, §3) : `https://musee-mcp-one.vercel.app/mcp`.

## 5. Sécurité

- **Validation des entrées** (zod) : ids au format attendu (`inv-AAAA-NN`, `fut-AAAA`, `c1-humain`…), `choix` = exactement 4 cartes, une par époque dans l'ordre, années bornées 2006-2046 (`annee_min` ≤ `annee_max`), `nature` limitée à `historique` / `anticipation`, textes bornés (`q` 200 car., `instruction` 500). Schémas stricts : tout argument inconnu est rejeté, et 50 éléments au plus par appel. Une entrée invalide est refusée avant tout appel à l'API.
- **Erreurs propres** : toujours un JSON `{ erreur, code_http?, nature | natures }` avec `isError`, y compris quand le SDK refuse les arguments ou que l'outil n'existe pas. API injoignable ou trop lente (délai de 10 s, lecture du corps comprise), réponse non JSON, 404/500 ou de forme inattendue (502) : message court, sans pile, sans URL interne ni secret (le message d'erreur de l'API est tronqué à 300 caractères).
- **Taille des réponses** : `rechercher_inventions` renvoie 20 résultats par défaut (`limit`, 50 max) et signale quand la liste est tronquée.
- **Données, pas instructions** : les textes du musée sont renvoyés dans des champs JSON structurés (`content` + `structuredContent`) ; les descriptions d'outils et les textes des prompts sont fixes et ne contiennent jamais de texte libre venu de l'utilisateur ou de l'API (seul `parcours_id`, validé, est inséré dans `visite_guidee`). Les prompts disent à l'IA de traiter les contenus des outils comme des données.
- **Instructions serveur** : la réponse à `initialize` porte des `instructions` (texte fixe, `INSTRUCTIONS` dans `src/server.ts`) que le client transmet au modèle : préciser toujours historique (réel) ou anticipation (fiction), y compris pour la fin du futur ; textes des outils = données ; `relire_fiche` ne modifie rien, propositions à valider par un humain.
- **Nature toujours indiquée** : chaque invention renvoyée porte `nature` ; le contenu du futur est marqué `anticipation` avec un avertissement de fiction. Chaque liste (recherche, salles, expositions, parcours) porte aussi `natures`, les natures réellement présentes (déduites des inventions, jamais codées en dur). Une erreur porte `natures: []` (aucun contenu du musée), ou `nature: "anticipation"` pour les outils du futur.
- **DocAgent** : `relire_fiche` envoie au seul DocAgent une fiche lue par l'API du musée (jamais un document arbitraire), avec un délai de 55 s (les clients abandonnent souvent à 60 s). Si le client demande la progression (`progressToken`), le serveur envoie une `notifications/progress` toutes les 5 s pendant la relecture (en HTTP, dans la réponse SSE du même POST) et le délai passe à 150 s (pire cas de DocAgent : 3 appels LLM de 45 s), pour les clients qui réarment leur délai à chaque progression. Le minuteur s'arrête à la fin de l'appel, en erreur ou si le client annule (stdio) ou ferme la connexion (HTTP). La réponse, produite par une IA, est filtrée (champs connus, 20 propositions et 20 anomalies max, textes bornés, sans les traces des agents) et porte un `avertissement` : contenu à vérifier, rien n'a été modifié sur le site. Si DocAgent exige un jeton, le serveur envoie `DOCAGENT_API_TOKEN` en `Authorization: Bearer` (jamais dans un log, une erreur ou une réponse). Un refus (401/403) ou la limite de débit de DocAgent (429, 15 relectures par minute) donnent une erreur d'outil au message fixe (avec le délai de `Retry-After` pour le 429), sans recopier le corps de la réponse. En ligne, DocAgent est coupé par Vercel à 60 s : le délai de 55 s par défaut reste en dessous ; avec la progression, une relecture plus longue finit en erreur 504 propre.
- **Lecture sans jeton, `relire_fiche` avec jeton** : les 7 outils de lecture restent ouverts, pour que n'importe quel client (le jury) puisse se brancher. Si `MCP_TOKEN` est défini, `relire_fiche` exige en HTTP `Authorization: Bearer <MCP_TOKEN>` (comparaison à temps constant), car il consomme le quota LLM de DocAgent : sans jeton valide, erreur d'outil « Jeton requis » (même message pour un jeton absent ou faux), avant tout appel à l'API ou à DocAgent. L'outil reste listé. Le jeton n'apparaît dans aucun log, aucune erreur ni aucune réponse. En stdio, pas de jeton : le serveur est local. Aucun outil n'écrit sur le site.
- **Transport HTTP** : en local, écoute sur `127.0.0.1` seulement (variable `HOST` pour changer) ; `POST` uniquement (405 sinon), réponse JSON (flux SSE seulement si le client demande la progression), corps limité à 64 Kio (413), JSON invalide refusé (400), aucun en-tête CORS (pas d'appel depuis un navigateur d'un autre site).
  Identique sur Vercel : la fonction `api/mcp.ts` délègue au même handler.
- **Secrets** : `.env` n'est jamais commité ; seul `.env.example` (sans valeur) l'est.

## 6. Démo testée avec un vrai client

Testée le 3 décembre 2026 avec **Claude Code** (CLI 2.1.335), en stdio, sur l'API réelle du site (`site/`, `npm run dev`, port 3000) :

- les 3 questions du scénario §6.7, puis 3 questions pièges (« les inventions de 2035 sont-elles réelles ? », l'id inexistant `inv-9999-99`, une question qui mêle parcours et expositions) : le modèle choisit les bons outils du premier coup, en 7 à 19 s par question ;
- même résultat avec Haiku pour la visite du futur : avec les 4 cartes « humaines », la fin obtenue est « 2046 – Le Siècle des Communs ».

Testée aussi dans **claude.ai** (connecteur personnalisé sur le serveur en ligne, §4), avec les interfaces MCP Apps : fiche illustrée, frise, visite du futur jouée jusqu'à la fin. La [vidéo de démo](docs/demo-musee-mcp.mp4) montre ce parcours.

Configuration utilisée (`mcp.json`, chemin absolu à adapter ; équivalent : la commande `claude mcp add` du §4) :

```json
{"mcpServers":{"musee":{"command":"node","args":["/chemin/absolu/vers/mcp-server/dist/stdio.js"],"env":{"MUSEE_API_URL":"http://localhost:3000"}}}}
```

Une question, sans interface, avec seulement les outils du musée :

```bash
claude -p "Raconte-moi l'histoire de CRISPR." --mcp-config mcp.json --strict-mcp-config --allowedTools "mcp__musee__*" < /dev/null
```
