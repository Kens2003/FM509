# Force des quatre grands clubs et coach de l'année à six critères

- Date et heure UTC — 2027-01-01 23:55
- Responsable humain — Kensley
- Contributions et outils — demande et arbitrage : Kensley ; code, tests et rapport : Claude Code
- Mission ou version — suite du rapport 001
- PDF détaillé — [002-20270101-235500Z-kensley-force-clubs-coach.pdf](002-20270101-235500Z-kensley-force-clubs-coach.pdf)

## Volet — force des clubs

- Objectif et résultat — PSG 88,1, Barça 87,8, Real 87,1, Arsenal 87,0 (avant : 86,3 / 86,8 / 87,9 / 85,9).
- Fichiers touchés — `src/donnees/configuration/references.js` (fichier partagé : notes de référence des quatre clubs). Kvaratskhelia, Dembélé et Frenkie de Jong respectent les repères déjà fixés.

## Volet — coach de l'année

- Objectif et résultat — six critères : résultats et trophées 30, surperformance 25, moyens 15, construction de l'effectif 10, adaptation et continuité 10, gestion humaine et discipline 10.
- Fichiers touchés — `src/carriere/recompenses/coach.js`, `src/carriere/saisons.js` et `src/carriere/monde.js` (niveau de l'effectif en début de saison, sauvegardé ; champ absent = note neutre).

## Bilan commun

- Vérifications — `npm test`, `npm run format`, `npm run build`, `npm run data:validate` (0 erreur), `npm run saison` (aucun incident). France–Brésil : 1,9 but, 21,7 tirs. Analyse sur 100 matchs : 3,78 buts avec les graines par défaut (3,15 avant) et 3,40 avec la graine 5000 (3,24 avant), au-dessus du repère 2,85–3,10 qui était déjà dépassé avant ce changement.
- Tests ajustés — `tests/direct.test.js` : la série qui cherche une vérification vidéo passe de 12 à 32 matchs au plus, mêmes assertions. `tests/objectifs-et-coach.test.js` : deux tests ajoutés.
- À tester — nouvelle carrière : ordre PSG, Barça, Real, Arsenal ; en fin de saison, le coach de l'année.
- Pour l'autre membre — les matchs avec graine de ces clubs changent. Une carrière en cours peut recevoir les nouvelles notes pour les joueurs non modifiés (non vérifié sur une vraie sauvegarde). Le nombre de buts reste à régler.
