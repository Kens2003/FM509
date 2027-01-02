# Monde vivant, suivi des joueurs, cages et réglage des buts

- Date et heure UTC — 2027-01-02 02:17
- Responsable humain — Kensley
- Contributions et outils — demande et cahier des charges : Kensley ; code, tests, mesures et rapport : Claude Code
- Mission ou version — cahier « Monde vivant, IA heuristiques, refonte 2D », après le rapport [002](002-20270101-235500Z-kensley-force-clubs-coach.md)
- PDF détaillé — [003-20270102-021700Z-kensley-monde-vivant.pdf](003-20270102-021700Z-kensley-monde-vivant.pdf)
- Commits concernés — `3b5736b`, `1d75fa2`, `5e21610`

## Volet — le monde garde la mémoire

- Objectif et résultat — trajectoires des clubs, rivalités nées des faits, onglet « Histoire du monde », Golden Boy, prix européens, entraîneur de chaque championnat, reports de matchs.
- Fichiers touchés — `src/carriere/chronique.js`, `src/competitions/reports.js`, `src/carriere/recompenses/`, `src/carriere/saisons.js`, `src/carriere/monde.js`, pages Monde, Ballon d'or, Match.

## Volet — décisions du manager

- Objectif et résultat — soins et reprise limitée, rapport d'analyste avec consignes applicables et annulables, mémoire tactique des entraîneurs, rotation conseillée, approche du staff, plan à trois saisons. Rien n'est exécuté sans ordre du manager.
- Fichiers touchés — `src/carriere/medical.js`, `analyste.js`, `rotation.js`, `projet.js`, `personnel.js`, `joueurs.js`, `mercato.js`, `banc.js`, `src/tactique/coach.js`, interface des pages concernées.

## Volet — cages, buts et corrections

- Objectif et résultat — deux cages redessinées avec filet qui bouge ; moyenne de buts entre 2,9 et 3,1 ; correction d'une erreur de l'écran Tactique introduite par `3b3978f` (rapport 001), d'un débordement à 320 px et d'un entraîneur de l'année sans nom.
- Fichiers touchés — `src/affichage/filet.js`, `terrain.js`, `src/moteur/config.js` (gardiens des clubs), `src/saison/matchRapide.js`, `src/interface/tactique/composition.js`, `src/styles/interface/coquille.css`, `src/interface/application.js`.
- Fichiers partagés — aucun changement dans `src/main.js`, `src/donnees/` ni `package.json`.

## Bilan commun

- Vérifications — `npm test` : 369 sur 369 ; `npm run build` et `npm run data:validate` réussis ; `npm run saison` sans incident ; 3 saisons (13 722 matchs) sans anomalie, 3,005 buts par match ; moteur complet 2,950 sur 240 matchs ; `npm run test:ecran` : 37 sur 38. L'échec restant (jour de match de l'aperçu) existait déjà sur `3b9e861`.
- À tester — Préparation (soins, rotation), fiche d'un match à venir (analyste), Monde (« Histoire du monde »), Transferts > Mandats (plan), un but en match (filet).
- Pour l'autre membre — les anciennes sauvegardes s'ouvrent avec une mémoire vide. Restent partiels : réactions en chaîne du marché, plan démographique des jeunes générés (seule la limite de 34 joueurs est ajoutée), staff des autres clubs. Détails dans le PDF.
