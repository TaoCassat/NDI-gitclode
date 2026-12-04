# DocAgent · Atelier Éditorial du Musée (Nuit de l'Info 2026)

Système **multi-agents** en Next.js (App Router + TypeScript + Tailwind + Mistral `mistral-medium-latest`) conçu pour analyser, vérifier, améliorer, structurer et exporter les contenus documentaires du **Musée des réussites de l'Humanité**.

## Déploiement en ligne (Vercel)

- **Atelier complet** : https://musee-docagent.vercel.app/
- **Widget compagnon** : https://musee-docagent.vercel.app/?embed=1 (script : `https://musee-docagent.vercel.app/widget.js`)
- **API du musée connectée** : `https://musee-git-clode.vercel.app/api`
- **Serveur MCP connecté** : `https://musee-mcp-one.vercel.app/mcp` (outil `relire_fiche` → `POST /api/docagent/run`)

## Deux expériences dédiées

1. **Atelier complet (`/`)** :
   - Import de fichiers (`.md`, `.txt`, `.json`) ou chargement direct des 83 fiches et parcours du musée avec couvertures WebP + crédits CC.
   - Interaction en langage naturel + boutons rapides (`Analyse complète`, `Corriger`, `Vérifier cohérence`, `Simplifier`, `Synthétiser`).
   - **Vue Diff avant validation** (mot à mot + validation globale ou proposition par proposition).
   - Onglets **Anomalies & Cohérence**, **Synthèse structurée** (score `/100`, points clés, entités, sections) et **Journal des 4 agents**.
   - **Exports 1 clic** : `.md`, `.json`, **Rapport `.html`**, copie presse-papiers.
2. **Widget compagnon (`/?embed=1`, via `widget.js`)** :
   - Déjà chargé sur les **6 pages intérieures** du musée via `site/public/js/menu.js` (masqué sur l'accueil épuré, décalé avec `--reserve-menu`).
   - Sur une fiche précise (`invention.html?id=...`) : pré-charge automatiquement l'événement et propose **Analyser & expliquer**, **Vérifier la cohérence**, **Synthèse & export**.
   - Sur les pages générales (`salles.html`, `parcours.html`, `expositions.html`, `futur.html`) : bascule en mode **guide de visite** (découvrir des inventions, comparer les parcours, comprendre Réel vs Futur 2046) + liens directs vers le musée.
   - Bouton **Atelier complet ↗** pour ouvrir l'éditeur complet en plein écran.

## Ce que demande le défi, et où le voir

| Exigence du défi | Dans DocAgent | Où le tester |
|---|---|---|
| **Analyse d'un contenu** | Agent Analyseur : structure, entités (dates, acteurs, lieux, mots-clés), nature `historique` / `anticipation` | Atelier → « Analyse complète » |
| **Interaction en langage naturel** | Champ de demande libre dans l'atelier ; guide du musée qui répond aux visiteurs (`POST /api/docagent/question`) | Atelier, et la bulle DocAgent sur chaque page du musée |
| **Correction ou amélioration automatique** | Agent Rédacteur & Correcteur : texte amélioré + propositions atomiques, validées une par une dans la **vue Diff** | Atelier → « Corriger », onglet Diff |
| **Vérification de cohérence** | Agent Chercheur & Vérificateur : croise le texte avec l'API du musée (dates, acteurs, mélange réel/fiction) | Atelier → « Vérifier cohérence », onglet Anomalies |
| **Résultat structuré** | Agent Synthétiseur : JSON (score /100, points clés, entités, sections, recommandations), exports `.md`, `.json`, rapport `.html` | Atelier → onglet Synthèse, boutons d'export |
| **Intégration au projet principal** | Données lues via l'API du site ; widget sur les pages du musée ; outil MCP `relire_fiche` ; croupier IA du jeu Pari 2046 | https://musee-git-clode.vercel.app |

Exemple réel (pipeline en ligne, ~10 s) sur un brouillon volontairement faux, « CRISPR-Cas9 inventé en 2015… En 2038, CRISPR a permis de guérir toutes les maladies génétiques » :
- anomalie **critique** « Date d'invention incorrecte » : l'API du musée indique 2012 (`inv-2012-01`) ;
- anomalie **critique** « réel / fiction » : l'affirmation sur 2038 n'est pas marquée comme anticipation ;
- texte corrigé : « inventés en 2012 (réf. inv-2012-01). **Anticipation** : en 2038, CRISPR pourrait permettre… » ;
- synthèse structurée avec score de qualité et recommandations.

## Architecture et technologies

```
 Navigateur                       DocAgent (Next.js, Vercel)                    Musée
 ───────────                      ──────────────────────────                    ─────
 Atelier  (/)            ──POST──▶ /api/docagent/run                            API du site
 Widget   (widget.js)              │  1. Analyseur ───────────┐                 /api/inventions
 sur les pages du musée            │  2. Vérificateur ◀────────┼──── GET ──────▶ /api/inventions/:id
                                   │  3. Rédacteur  ┐ en       │
                                   │  4. Synthétiseur┘ parallèle│
                                   └─▶ JSON : anomalies, propositions, synthèse, traces
 Bulle guide du musée    ──POST──▶ /api/docagent/question  (catalogue + fiche → réponse + fiches citées)
 Serveur MCP (relire_fiche) ─POST─▶ /api/docagent/run
                                   Mistral (mistral-medium-latest), réponses JSON
```

- **Next.js 15 (App Router) + TypeScript + Tailwind** pour l'atelier et le widget.
- **Mistral** `mistral-medium-latest`, appelé en mode JSON ; chaque agent a son prompt système et son schéma de sortie (`src/lib/agents.ts`).
- **Zod** pour valider les entrées des routes, **rate-limit** 15 requêtes/min/IP (`src/lib/rate-limit.ts`).
- **API du musée** comme seule source de vérité (`src/lib/musee-api.ts`) : les agents vérifient contre les vraies fiches, ils n'inventent pas.
- **Exports** générés côté navigateur (`src/lib/export.ts`).
- Mascotte animée du widget : `src/components/DocAgentMascot.tsx`.

## Architecture multi-agents (4 agents spécialisés)

1. **Agent Analyseur** : structure, sens, entités (dates, acteurs, lieux, mots-clés) et nature (`historique` vs `anticipation`).
2. **Agent Chercheur & Vérificateur** : interroge **l'API du site du musée** (`/api/inventions`, règle §3) pour détecter contradictions factuelles, infos manquantes et mélanges réel/fiction (règle §2), sans faux positifs sur les champs optionnels des fiches officielles.
3. **Agent Rédacteur & Correcteur** : applique les demandes en langage naturel, génère le texte amélioré et les propositions atomiques pour le Diff.
4. **Agent Synthétiseur** : produit la synthèse structurée (score initial, points clés, entités, sections, recommandations) avec règle stricte anti-extrapolation.

*(Agents 3 et 4 exécutés en parallèle → ~8–15s pour le pipeline complet.)*

## API & Sécurité

- `POST /api/docagent/run` (`maxDuration = 60s` sur Vercel)
  - Body JSON : `{ "document": "...", "instruction": "...", "mode": "complet" | "correction" | "verification" | "synthese" | "simplification", "inventionId": "inv-2012-01" }`
  - Validation stricte Zod, rate-limit `15 req/min/IP` (`429`), et authentification Bearer optionnelle via `DOCAGENT_API_TOKEN` (désactivée en prod pour permettre l'accès visiteur via le widget).
- `GET /api/musee` : proxy léger vers l'API du musée (§5) + couvertures et crédits depuis `/images/credits.json`.

## Variables d'environnement

Voir [.env.example](./.env.example) :
- `MISTRAL_API_KEY` *(obligatoire, jamais commitée — penser à la régénérer après la NDI)*
- `MISTRAL_MODEL=mistral-medium-latest`
- `MUSEE_API_URL=https://musee-git-clode.vercel.app` *(ou `http://localhost:3000` en local)*
- `DOCAGENT_API_TOKEN` *(optionnel)*

## Lancer en local

```bash
cd docagent
cp .env.example .env.local   # renseigner MISTRAL_API_KEY
npm install
npm run dev                  # http://localhost:3001
```

## Scénario de démo jury (2 min)

1. **Widget compagnon sur une fiche** : ouvrir `https://musee-git-clode.vercel.app/invention.html?id=inv-2012-01`, cliquer sur la bulle **DocAgent** → CRISPR-Cas9 est pré-chargé → tester *Analyser*, *Vérifier la cohérence* et *Synthèse & export*.
2. **Widget guide sur une page générale** : ouvrir `https://musee-git-clode.vercel.app/salles.html` → cliquer sur **DocAgent** → mode guide de visite.
3. **Atelier complet & Diff** : cliquer sur **Atelier complet ↗** (ou `https://musee-docagent.vercel.app/`), cliquer sur **Brouillon de démo** → **Analyse complète** → montrer les 4 agents, les anomalies détectées (date CRISPR erronée + mélange réel/anticipation 2038), la vue **Diff avant validation** et l'export `.md`/`.json`/`.html`.
