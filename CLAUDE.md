# Règles du projet

Jeu de gestion de football dans le navigateur, développé par deux personnes ayant chacune leur Claude. Répondre en français.

## Avant de coder

- Récupérer la dernière version de `main`.
- Une tâche = une branche courte (`moteur/...`, `transferts/...`, `ecran/...`), fusionnée vite. Jamais de force push.
- Rester dans sa zone ; signaler tout changement d'un fichier partagé (`src/main.js`, `src/donnees/`, `package.json`).

## Architecture

- `src/moteur/` n'accède jamais à la page (`window`, `document`) : il doit tourner sous Node.
- `src/affichage/` lit l'état du match et ne le modifie jamais.
- Les réglages du moteur sont dans `src/moteur/config.js`, les équipes dans `src/donnees/equipes/`.
- `src/moteur/match.js` assemble la classe `Match` ; chaque autre fichier lui ajoute un groupe de méthodes.
- Le hasard passe toujours par `this.R()` (graine), jamais par `Math.random()` dans le moteur.
- Repère : terrain de 105 × 68 m. `fx` et `fy` convertissent vers le repère de l'équipe, qui attaque toujours vers x = 105.

## Règles du moteur

- Un joueur a une seule intention à la fois. En cas de doute, protéger le calme des déplacements.
- Aucun but décidé à l'avance, aucune téléportation en jeu, aucune équipe avantagée dans le code.

## Avant d'envoyer

`npm run format && npm test && npm run build`. Après une modification du moteur, lancer aussi `npm run simuler -- 10` et comparer aux repères : 2 à 3 buts, 14 à 22 tirs, 330 à 500 passes, 76 à 90 % de réussite, 9 à 17 fautes.

## Limites

- Ne pas reprendre le nom, les textes, l'interface ni les données de Football Manager.
- Aucun mot de passe ni clé dans le dépôt.
