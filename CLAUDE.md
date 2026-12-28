# Règles du projet

Jeu de gestion de football dans le navigateur, développé par deux personnes ayant chacune leur Claude. Répondre en français.

## Avant de coder

- Récupérer la dernière version de `main` (`git pull --rebase`), puis lire ce fichier et le README.
- Faire des modifications ciblées : ne rien supprimer ni reconstruire sans raison, préserver les fonctions, les données et l'historique existants.
- Rester dans sa zone ; signaler tout changement d'un fichier partagé (`src/main.js`, `src/donnees/`, `package.json`).

## Rapport obligatoire pour chaque modification

Les deux membres de l’équipe appliquent la même règle, y compris pour un correctif, des données, un test ou de la documentation.

1. Avant de commencer, lire les derniers [rapports](docs/rapports/) qui concernent la tâche. Identifier la personne qui pilote la session par son prénom ou son pseudo confirmé. Si l’identité manque, demander une seule fois « Qui pilote cette session ? » avant de publier. Ne jamais la déduire du compte Git, du propriétaire du dépôt, de la zone de travail ou du nom de l’assistant.
2. Après chaque modification cohérente, ajouter un rapport en français dans le dossier de la personne qui pilote la session : [Jerry](docs/rapports/Jerry/) ou [Kensley](docs/rapports/Kensley/). Aucun rapport à la racine. Un sujet et un rapport par commit, livrés ensemble. Si plusieurs personnes contribuent, rédiger un seul rapport dans le dossier du responsable confirmé et attribuer les contributions dans le texte. Relier les rapports d’une même tâche. Pour un travail local, préparer le rapport localement. Une simple consultation ne crée pas de rapport.
3. Utiliser `NNN-AAAAMMJJ-HHMMSSZ-pseudo-sujet.md`, en UTC, avec pseudo et sujet en minuscules sans espaces. Exemple : `docs/rapports/Kensley/001-20261229-093000Z-kensley-relances.md`. Chaque personne a sa série indépendante. Dans son dossier uniquement, lire le plus grand préfixe numérique des rapports, ajouter 1 et écrire le résultat sur au moins trois chiffres (001, 002, …, 010, …, 1000). Commencer à 001 si aucun rapport. Ignorer les README. Ne jamais réinitialiser au changement de date ou de mission, combler les trous ou renuméroter les rapports déjà publiés.
4. Utiliser le modèle ci-dessous. Distinguer responsable humain, personnes ayant contribué et outil utilisé. En travail commun, attribuer les changements à chacun. Ne jamais publier d’adresse privée, de clé, de lien de session ou de conversation.
5. Comparer le rapport au diff prêt à enregistrer. Après synchronisation avec `main`, revérifier le numéro, même si le reste du nom diffère. En cas de collision, attribuer le prochain numéro libre au nouveau rapport local et ajuster ses liens. Ne jamais écraser le travail déjà publié. Actualiser les fichiers cités et les résultats des contrôles. Préfixer le message du commit par le pseudo confirmé entre crochets. L’historique du rapport identifie le commit sans avoir à connaître son identifiant à l’avance.

### Modèle de rapport

```md
# Sujet de la modification

- Date et heure UTC —
- Responsable humain —
- Contributions et outils — qui a fait quoi, avec Claude Code, un autre outil ou manuellement
- Mission ou version — préciser le rapport précédent si utile
- Objectif et résultat — avant, après et effet pour le joueur ou l’équipe
- Fichiers touchés — chemins et rôle de chaque changement, fichiers partagés compris
- Vérifications — commandes, résultats et contrôles non exécutés avec leur raison
- À tester — étapes courtes et résultat attendu
- Pour l’autre membre — risques, compatibilité des sauvegardes, dépendances et suite à donner
```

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

- Dans la réponse finale, donner le responsable humain, le lien du rapport, le lien du commit et l’état réel des contrôles GitHub. Ne pas créer un second commit uniquement pour ajouter ces liens. En cas de correction, produire un nouveau rapport.

- Regarder le résultat de la vérification automatique sur GitHub.
- Si elle échoue à cause de la modification, corriger par un nouveau commit, une seule fois. Si elle échoue encore, s'arrêter et expliquer le blocage.
- Dans le compte rendu, distinguer ce qui est réussi, échoué ou non exécuté. Ne jamais annoncer un succès sans preuve.

## Limites

- Ne pas reprendre le nom, les textes, l'interface ni les données de Football Manager.
- Aucun mot de passe ni clé dans le dépôt.
