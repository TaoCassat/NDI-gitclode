# Site du musée (squelette)

Serveur Node sans framework qui expose **l'API du §5** du cahier des charges et sert les pages publiques.
La direction artistique n'est pas encore fixée : `public/css/base.css` est volontairement neutre.

## Lancer

```bash
cd site
npm install
npm run dev        # http://localhost:3000  (PORT=xxxx pour changer)
npm run check      # typecheck + tests
```

Les images sont lues dans `public/images/` (`inventions/<id>/01.webp`…, `credits.json`), servies sous `/images/` ; pour un autre dossier : `IMAGES_DIR=/chemin/vers/images npm run dev`.

Le serveur MCP peut pointer dessus : `MUSEE_API_URL=http://localhost:3000`.

## Arborescence

| Chemin | Rôle |
|---|---|
| `../data/musee_data.json` | source unique des données (annexe A) |
| `public/images/inventions/<id>/01.webp`, `02.webp`… | banque d'images, crédits dans `public/images/credits.json` (servis sous `/images/`) |
| `src/api.ts` | routes `/api/*` du §5, validation, erreurs `{ "erreur": … }` |
| `src/serveur.ts` | serveur HTTP : API + `public/` + `/images/` |
| `public/*.html` | pages : frise (accueil), salles, invention, visites guidées, expositions, futur (à venir), 404 |
| `public/js/musee.js` | appels API, cartes d'invention, badge `nature`, images et crédits |
| `public/js/pages.js` | rendu de chaque page (choisie par `<body data-page>`) |
| `test/` | tests de l'API et du serveur |

## Règles à garder

- Le champ `nature` est **toujours affiché** (badge « Historique (fait réel) » / « Anticipation (fiction) »).
- Accessibilité : lien d'évitement, navigation clavier, focus visible, `prefers-reduced-motion`, rien qui clignote.
- Texte des données inséré via `textContent` uniquement (jamais `innerHTML`).
- Pas de comptes, favoris, réservations ni paiement.
