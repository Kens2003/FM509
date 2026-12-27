# Règles du projet

Jeu de gestion de football dans le navigateur, développé par deux personnes ayant chacune leur Claude. Répondre en français.

## Avant de coder

- Récupérer la dernière version de `main` (`git pull --rebase`), puis lire ce fichier et le README.
- Faire des modifications ciblées : ne rien supprimer ni reconstruire sans raison, préserver les fonctions, les données et l'historique existants.
- Rester dans sa zone ; signaler tout changement d'un fichier partagé (`src/main.js`, `src/donnees/`, `package.json`).

## Publication

- Pousser directement sur `main`, sans branche ni pull request, sauf demande contraire.
- Jamais de force push, jamais de réécriture de l'historique déjà envoyé.
- Un commit = un sujet, avec un message clair.

## Architecture

- `src/moteur/` n'accède jamais à la page (`window`, `document`) : il doit tourner sous Node.
- `src/carriere/`, `src/competitions/`, `src/saison/` et `src/tactique/` n'accèdent jamais à la page non plus. Toute opération sur un joueur passe par `Monde.appliquer()`.
- `src/affichage/` lit l'état du match et ne le modifie jamais.
- Les réglages du moteur sont dans `src/moteur/config.js`, les équipes dans `src/donnees/equipes/`.
- `src/moteur/match.js` assemble la classe `Match` ; chaque autre fichier lui ajoute un groupe de méthodes.
- Le hasard passe toujours par `this.R()` (graine), jamais par `Math.random()` dans le moteur.
- Repère : terrain de 105 × 68 m. `fx` et `fy` convertissent vers le repère de l'équipe, qui attaque toujours vers x = 105.

## Règles du moteur

- Un joueur a une seule intention à la fois. En cas de doute, protéger le calme des déplacements.
- Aucun but décidé à l'avance, aucune téléportation en jeu, aucune équipe avantagée dans le code.

- `direction` (formation, consignes, changements) est facultative : sans elle, France – Brésil garde son comportement validé.
- Le potentiel d'un joueur n'est jamais montré, ni directement ni par un indice.

## Avant d'envoyer

`npm run format && npm test && npm run build`. Après une modification du moteur, lancer aussi `npm run analyser -- 20` (matchs entre clubs) et comparer aux repères : 2,85 à 3,10 buts en moyenne sur une centaine de matchs (2,3 à 3,7 sur vingt), 24 à 28 tirs dont un tiers cadrés, 330 à 500 passes, 76 à 90 % de réussite, 9 à 18 fautes. France – Brésil (`npm run simuler -- 10`) reste plus fermé : 1,5 à 3 buts, 14 à 22 tirs. Après une modification de la carrière ou des compétitions, lancer `npm run saison`.

- Si une vérification échoue, corriger avant de pousser, sans la contourner ni l'affaiblir.
- Pour chaque fonctionnalité ou bug corrigé, ajouter ou mettre à jour un test qui échouerait sans la modification.
- Répercuter tout changement de comportement partout où il apparaît : affichage, messages, données, documentation.
- Si un format de données ou de sauvegarde change, garder la compatibilité avec l'ancien.

## Au moment de pousser

Récupérer `main` une dernière fois. Si l'autre a poussé entre-temps : rebase, résoudre les conflits en gardant les deux travaux, relancer les vérifications, puis pousser.

## Après l'envoi

- Regarder le résultat de la vérification automatique sur GitHub.
- Si elle échoue à cause de la modification, corriger par un nouveau commit, une seule fois. Si elle échoue encore, s'arrêter et expliquer le blocage.
- Dans le compte rendu, distinguer ce qui est réussi, échoué ou non exécuté. Ne jamais annoncer un succès sans preuve.

## Limites

- Ne pas reprendre le nom, les textes, l'interface ni les données de Football Manager.
- Aucun mot de passe ni clé dans le dépôt.
