Projet nuit de l'info 2026

Equipe : Git Clode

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
