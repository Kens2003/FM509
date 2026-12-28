# Documentation de la base de données

- Date et heure UTC — 26 décembre 2026 à 19 h 35 min 39 s (heure du commit). Rapport rédigé après coup le 28 décembre 2026, car la règle n’existait pas encore.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a commandé la mission et fixé son périmètre. Claude Code a écrit le code et lancé les contrôles.
- Mission ou version — Mission 001, base de données footballistique, commit `0b78372`. Dernier des six commits ; le premier est [schémas et calculs](002-20261226-193537Z-jerry-base-schemas-et-calculs.md).
- Objectif et résultat — Rien n’expliquait la base. La documentation décrit l’architecture, le calcul des notes, le lien avec le moteur, la mise à jour, chaque champ, les sources et leurs licences, et la couverture par championnat. Aucun effet pour le joueur.
- Fichiers touchés — `docs/base-de-donnees/` (huit fichiers nouveaux, dont le dictionnaire, les sources et la couverture sont générés par `npm run data:report`), `README.md` (commandes, organisation, licences) et `docs/feuille-de-route.md`. Aucun fichier partagé du code.
- Vérifications — Les six commits de la mission ont été contrôlés et envoyés ensemble, pas un par un : [vérification GitHub](https://github.com/Kens2003/FM509/actions/runs/51998100018) réussie sur le dernier (format, 47 tests sur 47, build).
- À tester — Depuis le README, ouvrir la page de la base, puis chacun de ses liens.
- Pour l’autre membre — La liste des fichiers partagés modifiés pour la base est dans [architecture.md](../../base-de-donnees/architecture.md). Ne pas modifier à la main les trois fichiers générés.
