# Défi CGI « All in sur l'expérience utilisateur » : guide pour le jury

**Équipe Git Clode · Nuit de l'Info 2026**

- Notre fonctionnalité : **Le Pari 2046**, la salle du futur du Musée des réussites de l'Humanité.
- À tester en ligne : **https://musee-git-clode.vercel.app/futur.html**
- Aucun compte, aucun identifiant, aucun argent réel.

---

## 1. Où est la fonctionnalité et comment l'utiliser

### Où la trouver
- Le Pari 2046 est l'aile du futur (2027-2046, anticipation, fiction) de notre musée.
- On y arrive par l'accueil (carte « 04 Futur »), par le menu (« Futur ») ou par le lien direct ci-dessus.

### Déroulé d'une partie
1. **Comment jouer ?** Un tuto de 4 écrans : vies, mise, croupier IA, jetons. On peut le passer.
2. **Choisir sa partie.**
   - **Partie classique.**
   - **Partie roulette** : la roulette tire une variante de règles, voir le §4.
3. **Une crise.** Il y a quatre crises, en 2029, 2033, 2038 et 2043.
   - On lit le récit de la crise, puis la question : « À votre avis, qu'est-ce qui a sauvé l'Humanité ? ».
   - Trois cartes s'affichent.
   - Un chrono de 25 secondes tourne. On peut le mettre en pause ou ajouter 15 s.
4. **Avant de parier** (facultatif) :
   - consulter le **croupier IA** pour 1 jeton (bouton ou touche **C**) : il donne un indice et affiche sa **cote** sous chaque carte ;
   - passer la mise en **All-in** (bouton ou touche **A**).
5. **Parier** : clic sur une carte, ou touches **1**, **2**, **3**.
   - Si c'est juste : flash vert et points.
   - Si c'est faux : flash rouge et vie perdue.
   - Dans les deux cas, on découvre ensuite la vraie histoire.
6. **Après chaque crise**, on peut lire la fiche de l'invention dans le musée, ce qui rapporte **+1 jeton**.
7. **En 2046**, une fin est donnée selon les choix (3 fins possibles), puis le **bilan de la partie par l'IA**.

### Sans jouer
- Le bouton « Passer le jeu : lire tout le scénario » ouvre le même contenu en récit au scroll : `/futur-recit.html`.

### Intégration au projet principal
- Le jeu lit les mêmes données que tout le musée, via la même API.
- Les fiches lues pour gagner des jetons sont les vraies fiches du musée.
- La fin vient de `POST /api/futur/fin`, l'endpoint qu'utilise aussi notre serveur MCP (défi Cyberg).

---

## 2. La mécanique casino retenue et ce qu'elle apporte

| Mécanique | Dans le jeu |
|---|---|
| **Pari sur cotes** | 3 cartes par crise ; une fois consulté, le croupier les cote (1,5 contre 1 pour sa favorite ; 2,5 et 4 pour les autres). |
| **Mise / All-in** | Mise normale : +points si juste, -1 vie si faux. All-in : points doublés, mais -2 vies en cas d'erreur. |
| **Jetons** (sans argent réel) | On en reçoit au départ. Le croupier IA en coûte 1, et lire une fiche en rapporte 1. |
| **Le croupier** | Un conseiller IA qui peut **bluffer**. |
| **La roulette** | Le mode aléatoire tire une table de jeu au hasard. |

### Ce que ça apporte à l'utilisateur
- **On est récompensé quand on apprend.** Les jetons se gagnent en lisant les fiches du musée, pas en payant. Le casino pousse à découvrir les inventions.
- **On réfléchit au risque.** Les cotes et l'All-in font se demander : « suis-je vraiment sûr ? ».
- **On apprend à ne pas croire une IA aveuglément.** Le croupier bluffe une fois sur trois, et c'est annoncé. Il faut confronter son indice à ce qu'on a lu.
- **On découvre le futur du musée de façon active**, plutôt qu'en lisant un long texte. Et ceux qui ne veulent pas jouer ont le récit complet.

---

## 3. Comment l'IA intervient

**Modèle et API**
- Le modèle est **Mistral** (`mistral-medium-latest`), appelé par **DocAgent**, notre service IA.
- Route utilisée : `POST https://musee-docagent.vercel.app/api/docagent/question`.
- Elle répond en JSON en environ 1,5 s, **uniquement à partir du catalogue du musée**.

**Algorithme du croupier** (`site/public/js/futur-casino.js`, fonction `consulterCroupier`) :
1. Chaque carte a un **axe** : technique, vivant ou collectif.
2. Le jeu tire au sort si le croupier **bluffe**. C'est 1 fois sur 3 en partie classique, une probabilité qui dépend de la table tirée par la roulette.
   - Sans bluff, il vise la bonne carte ; avec bluff, une mauvaise.
3. Mistral reçoit la crise et les titres des cartes. Il doit orienter le joueur en 2 phrases vers l'**axe** de la carte visée, **sans citer aucun titre**.
4. **Garde-fou** : si la réponse cite une carte (son titre ou deux mots forts de ce titre), elle est rejetée.
5. **Repli local** : si l'IA ne répond pas en 7 s, un indice est construit à partir de l'axe. Le jeu fonctionne toujours, même sans IA.
6. Les **cotes** affichées découlent de la carte visée par le croupier.

**Bilan de fin**
- En 2046, la même route IA commente la partie : bons paris et prises de risque All-in.
- Un repli local existe aussi.

**Règle du sujet respectée**
- Tout ce qui concerne 2027-2046 est présenté comme de l'**anticipation (fiction)**, y compris par l'IA.

---

## 4. Toutes nos références casino supplémentaires

| # | Référence | Où | Comment la déclencher |
|---|---|---|---|
| 1 | **Roulette / mode aléatoire** | Accueil du jeu, `/futur.html` | Bouton « Partie roulette » : la roue tourne et tire une table, puis cliquer à nouveau pour jouer. Les cartes sont mélangées. |
| 2 | **4 tables de jeu** | Tirées par la roulette | Croupier honnête (ne bluffe jamais), Croupier filou (bluffe 1 fois sur 2, 4 jetons), Chrono éclair (15 s, +50 pts), Banque généreuse (5 jetons). |
| 3 | **Croupier IA qui bluffe** | Écran de chaque crise | Bouton « Croupier IA · 1 jeton » ou touche **C**. |
| 4 | **Avatar du croupier** | Écran de chaque crise, à côté du croupier | Robot en pixel art. |
| 5 | **Cotes** | Sous chaque carte, après consultation du croupier | « Cote du croupier 1,5 contre 1 », la favorite est soulignée. |
| 6 | **All-in** | Barre de jeu d'une crise | Bouton « All-in » ou touche **A**. |
| 7 | **Jetons** | HUD en bas de l'écran (pièce pixel animée) | Lire une fiche après une crise : +1. Consulter le croupier : -1. |
| 8 | **Sons de casino** (synthétisés, aucun fichier) | Bouton « Son coupé / Son activé », en haut à gauche du jeu | Activer le son, puis miser, gagner, perdre, consulter le croupier, lancer la roulette. **Coupés par défaut.** |
| 9 | **Score en machine à sous** | HUD, en bas | Gagner un pari : les chiffres défilent comme des rouleaux. |
| 10 | **Jackpot secret** (easter egg) | N'importe quel écran du jeu `/futur.html` | Taper le **code Konami** : ↑ ↑ ↓ ↓ ← → ← → B A. Confettis pixel et son de jackpot. |
| 11 | **Page 404 « Mauvaise mise »** | Toute adresse inexistante, par exemple https://musee-git-clode.vercel.app/nimporte-quoi | Une roulette pixel tourne et « la bille est tombée sur le zéro ». Le lien « Miser sur une invention au hasard » ouvre une vraie fiche tirée au sort. |
| 12 | **« Hit » de pari** | Pendant le jeu | Mauvaise réponse : flash rouge et cœur perdu. Bonne réponse : flash vert. |

**Accessibilité** (thème du défi)
- Tout se joue au **clavier** : Entrée, 1/2/3, C, A, Échap pour quitter le tuto.
- Annonces aux lecteurs d'écran (score, vies) et contrastes AA.
- **Rien ne clignote.** Les flashs et animations sont désactivés avec `prefers-reduced-motion`, et les sons sont coupés par défaut.
- Chaque écran tient dans la fenêtre, et on peut toujours passer le jeu pour lire le récit.

---

## 5. Lancer le projet

### En ligne (recommandé)
- Jeu : https://musee-git-clode.vercel.app/futur.html
- Site complet : https://musee-git-clode.vercel.app

### Code source
https://github.com/TaoCassat/NDI-gitclode

| Fichier | Contenu |
|---|---|
| `site/public/js/futur.js` | Le jeu |
| `site/public/js/futur-casino.js` | Croupier IA, cotes, sons, roulette, code secret |
| `site/public/js/pixels.js` | Sprites et confettis pixel |
| `site/public/404.html` et `site/public/js/page-404.js` | La 404 |
| `site/src/api.ts` | L'API, dont `POST /api/futur/fin` |

### En local
Il faut Node.js 20 ou plus.

```bash
cd site
npm install
npm run dev
```

Puis ouvrir http://localhost:3000/futur.html. Le croupier IA appelle le DocAgent en ligne ; sans réseau, le jeu utilise ses indices locaux.
