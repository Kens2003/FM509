# Tests de la base, de l’import, de l’âge et des carrières

- Date et heure UTC — 26 décembre 2026 à 19 h 35 min 39 s (heure du commit). Rapport rédigé après coup le 28 décembre 2026, car la règle n’existait pas encore.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a commandé la mission et fixé son périmètre. Claude Code a écrit le code et lancé les contrôles.
- Mission ou version — Mission 001, base de données footballistique, commit `4340564`. Couvre les [calculs](20261226-193537Z-jerry-base-schemas-et-calculs.md), les [outils](20261226-193538Z-jerry-base-outils-import.md) et les [données](20261226-193538Z-jerry-base-donnees-2026-2027.md).
- Objectif et résultat — Les trois tests du moteur ne disaient rien de la base. Quarante-quatre tests s’y ajoutent : identifiants uniques, homonymes, contrats inconnus, prêts, années bissextiles, notes reproductibles, sauvegardes, règlements et matchs entre clubs importés. Aucun effet pour le joueur.
- Fichiers touchés — `tests/donnees/base.test.js` (13 tests), `carriere.test.js` (6), `importation.test.js` (11) et `services.test.js` (14), tous nouveaux. Aucun fichier partagé.
- Vérifications — Les six commits de la mission ont été contrôlés et envoyés ensemble, pas un par un : [vérification GitHub](https://github.com/Kens2003/FM509/actions/runs/51998100018) réussie sur le dernier (format, 47 tests sur 47, build).
- À tester — `npm run data:test` : aucun échec. Ces tests n’utilisent pas le réseau.
- Pour l’autre membre — Si une règle de notation change volontairement, lancer `npm run data:ratings` : un test vérifie que recalculer redonne exactement les notes publiées.
