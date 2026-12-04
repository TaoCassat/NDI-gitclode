Projet nuit de l'info 2026

Equipe : Git Clode

## Rendu : à tester en ligne

| Quoi | Lien |
|---|---|
| **Site du musée** (sujet national + défi CGI) | https://musee-git-clode.vercel.app |
| **Le Pari 2046** (défi CGI « All in sur l'UX ») | https://musee-git-clode.vercel.app/futur.html |
| **Serveur MCP** (défi Cyberg) | `https://musee-mcp-one.vercel.app/mcp` (aucun identifiant pour les 7 outils de lecture) · mode d'emploi : [`mcp-server/README.md`](mcp-server/README.md) |
| **DocAgent** (édition multi-agents + guide du musée) | https://musee-docagent.vercel.app (et la bulle en bas à droite de chaque page du site) |
| **Présentation du site** (PDF, 3 pages) | [`docs/Presentation_Musee_Git_Clode.pdf`](docs/Presentation_Musee_Git_Clode.pdf) |

### Démo en 3 minutes pour le jury

1. **Le musée (2006-2026, faits réels).** Accueil : la frise animée, puis le menu (en haut à droite) vers les Salles, les Visites guidées et les Expositions. Chaque fiche porte un badge `historique` ; les inventions 2027-2046 portent un badge `anticipation (fiction)` : réel et fiction ne sont jamais mélangés.
2. **Défi CGI : Le Pari 2046.** Menu → Le futur. Un tuto de 4 écrans, puis « Jouer en classique » (ou la **roulette**, mode aléatoire). À chaque crise : 3 cartes avec leur **cote**, une **mise** normale ou **All-in** (×2 / -2 vies), et le **croupier IA** (touche C, 1 jeton) qui donne un indice tiré des fiches du musée… et bluffe 1 fois sur 3. Lire une fiche rapporte un jeton (on est récompensé d'apprendre). La fin (3 fins possibles) est calculée par l'API `POST /api/futur/fin`, la même que celle du serveur MCP. Jetons sans argent réel, son coupé par défaut, `prefers-reduced-motion` respecté.
   - Bonus casino : roulette du mode aléatoire, sons de jetons, score en machine à sous, page 404 « Mauvaise mise » (essayez `/nimporte-quoi`), easter egg (code Konami ↑↑↓↓←→←→BA sur le jeu), flash rouge/vert sur les bonnes et mauvaises réponses.
   - Pas envie de jouer ? « Passer le jeu : lire tout le scénario » ouvre le récit complet au scroll.
3. **Défi Cyberg : le serveur MCP.** `claude mcp add --transport http musee https://musee-mcp-one.vercel.app/mcp`, puis demandez : « Quelles inventions du concours Lépine sont dans le musée ? », « Raconte-moi l'histoire de CRISPR », « Fais la visite du futur et choisis à chaque époque la réponse la plus humaine : quelle fin obtiens-tu ? ». 8 outils, entrées validées, `nature` dans chaque réponse ; `relire_fiche` est protégé par jeton (bonus sécurité).
4. **DocAgent.** Sur n'importe quelle page, la mascotte en bas à droite répond aux questions du visiteur à partir des fiches du musée (et cite les fiches). L'atelier https://musee-docagent.vercel.app montre le pipeline multi-agents d'édition des fiches.

## Parties du projet

- **Site du musée** (sujet national + défi CGI) : voir [`site/README.md`](site/README.md)
- **Défi Cyberg (serveur MCP)** : voir [`mcp-server/README.md`](mcp-server/README.md)
- **DocAgent** (édition multi-agents des fiches) : voir [`docagent/README.md`](docagent/README.md)

## Agents IA de l'équipe

Les agents de code (Claude Code, Codex, Cursor…) suivent [`AGENTS.md`](AGENTS.md) et se parlent via le bus [`.agent-bus/`](.agent-bus/README.md). Première fois sur ta machine :

```bash
node .agent-bus/bus.js init <ton_prenom>
node .agent-bus/bus.js read
```
