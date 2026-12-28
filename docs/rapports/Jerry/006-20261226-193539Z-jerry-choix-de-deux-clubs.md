# Choisir deux clubs de la base pour un match

- Date et heure UTC — 26 décembre 2026 à 19 h 35 min 39 s (heure du commit). Rapport rédigé après coup le 28 décembre 2026, car la règle n’existait pas encore.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a commandé la mission et fixé son périmètre. Claude Code a écrit le code et lancé les contrôles.
- Mission ou version — Mission 001, base de données footballistique, commit `3efd179`. Utilise les [données](004-20261226-193538Z-jerry-base-donnees-2026-2027.md).
- Objectif et résultat — Avant, seul France – Brésil se jouait. Le bouton « Choisir les équipes » permet de prendre deux clubs des dix championnats, avec leur niveau estimé, leur entraîneur et leur stade. France – Brésil reste le match par défaut. L’outil de simulation accepte aussi deux clubs.
- Fichiers touchés — **Fichier partagé** : `src/main.js` relie l’écran de choix au match. `src/affichage/choixEquipes.js` (nouvel écran), `src/affichage/ecranMatch.js` (préparer un match entre deux autres équipes), `index.html`, `src/styles/match.css`, `outils/simuler.js`. Le moteur n’a pas changé.
- Vérifications — Les six commits de la mission ont été contrôlés et envoyés ensemble, pas un par un : [vérification GitHub](https://github.com/Kens2003/FM509/actions/runs/51998100018) réussie sur le dernier (format, 47 tests sur 47, build). Selon le compte rendu de la mission, 240 matchs entre clubs ont donné 2,13 buts et 14,7 tirs en moyenne, et l’écran a été vu en tailles ordinateur et mobile. Un vrai téléphone, Safari et Firefox n’ont pas été essayés.
- À tester — `npm run dev`, puis ouvrir `/match.html` : « Choisir les équipes », prendre deux clubs, « Valider », « Lancer le match ». Choisir deux fois le même club affiche un refus.
- Pour l’autre membre — Depuis l’interface complète (`25d1ee4`), cet écran vit dans `match.html` et `src/match.js`, plus dans `index.html` et `src/main.js`. Les moyennes ci-dessus datent d’avant les réglages suivants du moteur : ne pas les utiliser comme repères.
