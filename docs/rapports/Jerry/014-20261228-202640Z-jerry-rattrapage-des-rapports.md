# Rattrapage des rapports manquants

- Date et heure UTC — 28 décembre 2026 à 20 h 26 min 40 s.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a demandé de rattraper les rapports de ses modifications passées. Claude Code les a rédigés à partir des commits, des bilans et des contrôles GitHub.
- Mission ou version — Suite du [suivi des modifications](013-20261228-201038Z-jerry-suivi-des-modifications.md), à partir de `00975ce`.
- Objectif et résultat — La règle des rapports est arrivée après une partie du travail. Les douze commits pilotés par Jerry avant elle ont maintenant chacun leur rapport, listé ci-dessous. Aucun effet pour le joueur.
- Fichiers touchés — Treize fichiers nouveaux dans `docs/rapports/` : les douze rapports et celui-ci. Aucun fichier existant modifié, aucun fichier partagé.
- Vérifications — `npm run format:check` réussi. `npm test` : 294 tests sur 294, avec le code de `00975ce`, que ce commit ne change pas. `npm run build` réussi. Liens entre fichiers vérifiés. L’écran de choix de deux clubs et les tests des deux blocages du calendrier ont été rejoués pour les rapports qui les citent. `npm run test:ecran` et `npm run saison` non lancés, car aucun code ne change.
- À tester — Ouvrir chaque lien ci-dessous et comparer le rapport à son commit avec `git show`.
- Pour l’autre membre — Les 60 autres commits d’avant la règle n’ont pas de rapport : ils ne viennent pas des sessions de Jerry, et la règle interdit de deviner qui les a pilotés. À chacun de rattraper les siens s’il le souhaite. Exception à « un rapport par commit » : ces douze rapports arrivent dans un seul commit, car les commits d’origine ne peuvent plus être modifiés. Leur nom porte l’heure du commit décrit, pas celle de la rédaction.

## Rapports ajoutés

| Commit    | Rapport                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| `5302aaf` | [Pousser sur main et contrôler avant envoi](001-20261226-163145Z-jerry-regles-de-travail.md)                        |
| `3ce8d75` | [Base de données : schémas, notes sur 100, âge et carrières](002-20261226-193537Z-jerry-base-schemas-et-calculs.md) |
| `3901ca6` | [Outils d’import, de mise à jour et de contrôle des données](003-20261226-193538Z-jerry-base-outils-import.md)      |
| `92e6083` | [Données 2026-2027 des dix championnats](004-20261226-193538Z-jerry-base-donnees-2026-2027.md)                      |
| `4340564` | [Tests de la base, de l’import, de l’âge et des carrières](005-20261226-193539Z-jerry-base-tests.md)                |
| `3efd179` | [Choisir deux clubs de la base pour un match](006-20261226-193539Z-jerry-choix-de-deux-clubs.md)                    |
| `0b78372` | [Documentation de la base de données](007-20261226-193539Z-jerry-base-documentation.md)                             |
| `4bc18bb` | [Deux blocages du calendrier en fin de saison](008-20261228-195608Z-jerry-blocages-du-calendrier.md)                |
| `00c211d` | [Thème sombre au choix](009-20261228-195609Z-jerry-theme-sombre.md)                                                 |
| `a7aa52a` | [Le contrôle de vingt saisons survit à un changement de club](010-20261228-195609Z-jerry-controle-vingt-saisons.md) |
| `c71718f` | [Carrière du manager V1](011-20261228-195609Z-jerry-carriere-manager-v1.md)                                         |
| `4e2c01f` | [Bilan et documentation de la carrière du manager V1](012-20261228-195609Z-jerry-carriere-manager-documentation.md) |
