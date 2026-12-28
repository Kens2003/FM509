# Base de données : schémas, notes sur 100, âge et carrières

- Date et heure UTC — 26 décembre 2026 à 19 h 35 min 37 s (heure du commit). Rapport rédigé après coup le 28 décembre 2026, car la règle n’existait pas encore.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a commandé la mission et fixé son périmètre. Claude Code a écrit le code et lancé les contrôles.
- Mission ou version — Mission 001, base de données footballistique, commit `3ce8d75`. Premier de six commits ; suite : [outils d’import](003-20261226-193538Z-jerry-base-outils-import.md), [données](004-20261226-193538Z-jerry-base-donnees-2026-2027.md), [tests](005-20261226-193539Z-jerry-base-tests.md), [choix de deux clubs](006-20261226-193539Z-jerry-choix-de-deux-clubs.md), [documentation](007-20261226-193539Z-jerry-base-documentation.md).
- Objectif et résultat — Avant, le jeu ne connaissait que la France et le Brésil. Ce commit pose les fondations : fiches décrites champ par champ, 58 attributs sur 100, 15 postes, niveau, potentiel, valeur estimée, âge calculé à la date du jeu, carrières indépendantes de la base et conversion vers les notes sur 20 du moteur. Rien n’est encore visible pour le joueur à ce stade.
- Fichiers touchés — 28 fichiers nouveaux, tous dans `src/donnees/`, **dossier partagé** : `schemas/` (champs et contrôles), `configuration/` (attributs, postes, notation, progression, finances), `services/` (âge, niveau, potentiel, valeur, chargement, recherche, carrière, stockage), `adaptateurs/adaptateurMoteur.js` (seul passage vers le moteur). `src/moteur/` n’a pas changé.
- Vérifications — Les six commits de la mission ont été contrôlés et envoyés ensemble, pas un par un : [vérification GitHub](https://github.com/Kens2003/FM509/actions/runs/51998100018) réussie sur le dernier (format, 47 tests sur 47, build).
- À tester — `npm run data:test` : tous les tests passent, dont ceux sur l’âge, les notes et les sauvegardes.
- Pour l’autre membre — Le potentiel existe dans les données mais ne doit jamais être montré. Les montants sont des entiers en centimes. Plusieurs de ces fichiers ont été modifiés depuis : partir de la version actuelle, pas de ce commit.
