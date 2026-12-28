# Règles du projet

Jeu de gestion de football dans le navigateur, développé par deux personnes ayant chacune leur Claude. Répondre en français.

## Avant de coder

- Récupérer la dernière version de `main` (`git pull --rebase`), puis lire ce fichier et le README.
- Faire des modifications ciblées : ne rien supprimer ni reconstruire sans raison, préserver les fonctions, les données et l'historique existants.
- Rester dans sa zone ; signaler tout changement d'un fichier partagé (`src/main.js`, `src/donnees/`, `package.json`).

## Un rapport par demande

Les deux membres de l’équipe appliquent la même règle, y compris pour un correctif, des données, un test ou de la documentation.

1. Avant de commencer, lire les derniers [rapports](docs/rapports/) qui concernent la tâche. Identifier la personne qui pilote la session par son prénom ou son pseudo confirmé. Si l’identité manque, demander une seule fois « Qui pilote cette session ? » avant de publier. Ne jamais la déduire du compte Git, du propriétaire du dépôt, de la zone de travail ou du nom de l’assistant.
2. À la fin de la demande, rédiger **un seul rapport en français, avec un seul numéro**, dans le dossier du responsable, [Jerry](docs/rapports/Jerry/) ou [Kensley](docs/rapports/Kensley/). Aucun rapport à la racine. Une demande peut comporter plusieurs volets, commits ou sessions. Regrouper les travaux, corrections, tests et documents associés sous de courtes sections thématiques. Deux demandes indépendantes dans une même session gardent chacune leur rapport. Une simple consultation ne crée pas de rapport.
   - Les commits intermédiaires restent ciblés et ne déclenchent aucun rapport. Inclure le bilan dans le dernier commit de la tâche. Pour un travail local, le préparer localement.
   - Si une correction prolonge la même demande, actualiser le rapport existant et son PDF éventuel en conservant le numéro et le nom. Une nouvelle demande indépendante ouvre un nouveau numéro.
   - Exemple pour une mission Carrière réunissant patrimoine, diplômes, financement, négociations et calendrier : un résumé Markdown avec cinq sections et un PDF commun. Regrouper les contrôles et la suite à donner une seule fois.
3. Utiliser `NNN-AAAAMMJJ-HHMMSSZ-pseudo-sujet.md`, en UTC, avec pseudo et sujet en minuscules sans espaces. Exemple : `docs/rapports/Kensley/001-20261229-093000Z-kensley-relances.md`. Chaque personne a sa série indépendante. Dans son dossier uniquement, lire le plus grand préfixe numérique des rapports, ajouter 1 et écrire le résultat sur au moins trois chiffres (001, 002, …, 010, …, 1000). Commencer à 001 si aucun rapport. Compter uniquement les fichiers Markdown numérotés. Ignorer les README et les PDF. Ne jamais réinitialiser au changement de date ou de mission, combler les trous ou renuméroter les rapports déjà publiés.
4. Utiliser le modèle ci-dessous. Distinguer responsable humain, personnes ayant contribué et outil utilisé. En travail commun, attribuer les changements à chacun. Ne jamais publier d’adresse privée, de clé, de lien de session ou de conversation.
5. Comparer le rapport à tous les changements de la demande, y compris les commits intermédiaires. Après synchronisation avec `main`, revérifier le numéro, même si le reste du nom diffère. Pour un nouveau rapport en cas de collision, attribuer le prochain numéro libre aux fichiers du nouveau rapport local et ajuster leurs liens ainsi que le numéro dans le PDF. Ne jamais écraser le travail déjà publié. Actualiser les fichiers cités et les résultats des contrôles. Préfixer le message du commit par le pseudo confirmé entre crochets. L’historique du rapport identifie le commit sans avoir à connaître son identifiant à l’avance.

### Formats obligatoires pour Jerry et Kensley

Choisir les formats une seule fois en tenant compte de tous les volets de la demande. La taille du correctif ne change pas la règle.

- **Markdown seul** pour la documentation, les consignes, le classement des rapports, les tests seuls, les outils internes ou la maintenance du dépôt sans changement du jeu. Un rapport ne déclenche pas un autre rapport.
- **Markdown et PDF** dès que la modification touche directement le jeu, même pour une seule ligne. Cela inclut le moteur, l’IA, la carrière, l’économie, les règles, les données utilisées en partie, les sauvegardes, les performances, l’interface, les visuels et les textes affichés. Une correction de texte dans un menu exige les deux formats. La même correction dans le README exige seulement le Markdown.
- Si un seul volet touche au jeu, joindre un unique PDF au Markdown, même si le dernier commit ne contient que de la documentation. En cas de travail commun, identifier les contributions de chacun dans les deux documents. Ne pas convertir les anciens rapports sans demande explicite.

Placer le PDF à côté du Markdown avec exactement le même nom, extension exceptée. Depuis le Markdown, utiliser un lien relatif vers le PDF. Exemple dans le dossier de Kensley :

- `001-20261229-093000Z-kensley-relances.md`
- `001-20261229-093000Z-kensley-relances.pdf`

Le numéro suivant de Kensley sera `002`. Celui de Jerry reste indépendant.

### Contenu du PDF détaillé

Rédiger en français pour permettre à l’autre membre de comprendre, reproduire et tester le changement sans relire toute la conversation. Un simple export du résumé Markdown ne suffit pas. Adapter la longueur au sujet. Donner les détails utiles pour tester chaque volet et éviter le journal des actions et les répétitions.

1. **Identification** — numéro, sujet, date UTC, responsable humain, contributions, outil, mission et version de départ.
2. **Avant et après** — problème ou besoin, scénario concret, ancien comportement, résultat attendu et résultat observé pour le joueur.
3. **Travail réalisé** — décisions et raisons, fichiers et fonctions concernés, règles, paramètres, calculs et interactions entre systèmes. Distinguer ce qui a changé de ce qui reste inchangé.
4. **Preuves** — commandes, environnement, scénarios, résultats, échecs et contrôles non exécutés avec leurs raisons. Pour un réglage, préciser les graines, échantillons et mesures comparables si disponibles. Pour un changement visuel, joindre des captures avant et après si disponibles. Signaler les preuves manquantes sans en inventer.
5. **Recette et transmission** — chemin dans le jeu, prérequis, actions, résultats attendus et cas limites. Préciser les effets sur les sauvegardes, les risques, les limites et le travail restant pour l’autre membre.

Avant de publier, ouvrir le PDF généré, vérifier le rendu des pages, les accents, les tableaux, la lisibilité et le lien depuis le Markdown. Comparer les deux documents au diff final. Si le PDF obligatoire manque ou est illisible, corriger la génération avant de pousser. Si elle reste bloquée, conserver le travail local et signaler le blocage.

### Modèle de rapport Markdown

```md
# Sujet de la demande

- Date et heure UTC —
- Responsable humain —
- Contributions et outils — qui a fait quoi, avec Claude Code, un autre outil ou manuellement
- Mission ou version — préciser le rapport précédent si utile
- PDF détaillé — lien relatif pour une modification du jeu, sinon retirer cette ligne
- Commits concernés — références des étapes déjà enregistrées, si utile

## Volet — titre court (répéter par thème)

- Objectif et résultat — avant, après et effet pour le joueur ou l’équipe
- Fichiers touchés — chemins et rôle de chaque changement, fichiers partagés compris

## Bilan commun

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

- Dans la réponse finale, donner le responsable humain, le lien du Markdown, celui du PDF lorsque requis, le lien du commit et l’état réel des contrôles GitHub. Ne pas créer un second commit uniquement pour ajouter ces liens. Si la CI impose une correction, mettre à jour le même rapport dans le commit correctif.

- Regarder le résultat de la vérification automatique sur GitHub.
- Si elle échoue à cause de la modification, corriger par un nouveau commit, une seule fois. Si elle échoue encore, s'arrêter et expliquer le blocage.
- Dans le compte rendu, distinguer ce qui est réussi, échoué ou non exécuté. Ne jamais annoncer un succès sans preuve.

## Limites

- Ne pas reprendre le nom, les textes, l'interface ni les données de Football Manager.
- Aucun mot de passe ni clé dans le dépôt.
