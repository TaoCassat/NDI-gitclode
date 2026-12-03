# DocAgent · Atelier Éditorial du Musée (Nuit de l'Info 2026)

Système **multi-agents** en Next.js (App Router + TypeScript + Tailwind + Mistral) conçu pour analyser, vérifier, améliorer, structurer et exporter les contenus documentaires du **Musée des réussites de l'Humanité**.

## Architecture multi-agents (4 agents spécialisés)

1. **Agent Analyseur** : comprend la structure, le sens, les entités (dates, acteurs, lieux, mots-clés) et identifie la nature (`historique` vs `anticipation`).
2. **Agent Chercheur & Vérificateur** : interroge **l'API du site du musée** (`/api/inventions`, règle §3) pour détecter contradictions factuelles, informations manquantes, absence de sources et mélanges réel/fiction (règle §2).
3. **Agent Rédacteur & Correcteur** : applique les demandes en langage naturel, génère le texte amélioré et des propositions atomiques avec aperçu **Diff avant validation**.
4. **Agent Synthétiseur** : produit une synthèse structurée (résumé exécutif, points clés, entités, sections, score de qualité, recommandations) prête à l'export (`.md`, `.json`, `.html`).

## Lancer en local

```bash
# 1. (Recommandé) Lancer le site du musée pour activer le croisement API
cd ../site
npm install
npm run dev          # http://localhost:3000

# 2. Lancer DocAgent
cd ../docagent
cp .env.example .env.local   # puis renseigner MISTRAL_API_KEY
npm install
npm run dev          # http://localhost:3001
```

## Intégration dans le site (bulle flottante en bas à droite)

Ajouter simplement cette ligne dans les pages HTML de `site/public/` :

```html
<script src="http://localhost:3001/widget.js" defer></script>
```

Le widget détecte automatiquement `?id=inv-...` sur `invention.html` pour pré-charger la fiche correspondante dans le panneau latéral.

## API (utilisable aussi par le serveur MCP)

- `POST /api/docagent/run`
  - Body JSON : `{ "document": "...", "instruction": "...", "mode": "complet" | "correction" | "verification" | "synthese" | "simplification", "inventionId": "inv-2012-01" }`
  - Réponse : document amélioré, propositions ciblées, anomalies détectées, synthèse structurée, traces des 4 agents et `natureDetectee`.
