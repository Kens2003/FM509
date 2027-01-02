# Monde international, sélectionneur, récompenses et cinq Coupes du monde

- Date et heure UTC — 2027-01-02 14:45
- Responsable humain — Kensley
- Contributions et outils — demande, cahier des charges et choix de cinq Coupes du monde : Kensley ; code, données, tests, simulations et rapports : Claude Code
- Mission ou version — cahier « Un monde international qui se tient », après le rapport [003](003-20270102-021700Z-kensley-monde-vivant.md)
- PDF détaillé — [004-20270102-144500Z-kensley-monde-international.pdf](004-20270102-144500Z-kensley-monde-international.pdf)
- Bilans simulés — [cinq saisons](../../simulations/FM509-bilan-5-saisons.pdf), [cinq Coupes du monde](../../simulations/FM509-cinq-coupes-du-monde.pdf)

## Volet — football international

- Objectif et résultat — 211 sélections, listes, qualifications, tournois, Coupe du monde à 48, classement mondial, fédérations et marché des sélectionneurs. Les appelés manquent à leur club, puis rentrent avec leur fatigue et leurs blessures.
- Fichiers touchés — `src/selections/`, `src/donnees/selections/`, `src/donnees/configuration/associations.js`, `outils/selections/importer.js`, `src/carriere/monde.js`, `src/saison/calendrier.js`, `src/competitions/`.

## Volet — carrière de sélectionneur et écrans

- Objectif et résultat — on commence à la tête d'une sélection ou on y postule ; menu, quartier général, liste, amicaux, tactique et match adaptés. Nouveaux écrans « Sélections », statistiques européennes et internationales.
- Fichiers touchés — `src/selections/poste.js`, `src/interface/pages/selections.js`, `chiffresMonde.js`, `emplois.js`, `quartier.js`, `carriere.js`, `src/interface/sources/selections.js`, `carriere.js`, `src/interface/composants/drapeaux.js`.

## Volet — récompenses, joueurs, population et staff

- Objectif et résultat — Ballon d'or à six profils de jurés, entraîneur de l'année à huit critères (Flick premier après Liga et Ligue des champions), Golden Boy distinct du Kopa. Cinq joueurs recalibrés. Population stable à 0,4 % près. Marché du staff entre clubs. Rivalités plus lentes à naître.
- Fichiers touchés — `src/carriere/recompenses/`, `demographie.js`, `staffClubs.js`, `chronique.js`, `src/donnees/configuration/references.js`, `rivalites.js`, `src/donnees/adaptateurs/adaptateurMoteur.js`.

## Volet — match et sauvegarde

- Objectif et résultat — séance de tirs au but mise en scène, gardien buteur très rare, scores réalistes entre équipes très inégales. Sauvegarde en version 4 ; une partie rechargée suit exactement la même suite.
- Fichiers touchés — `src/moteur/tirsAuBut.js`, `src/saison/matchRapide.js`, `src/saison/saison.js`, `src/interface/noyau/sauvegardes.js`.
- Fichiers partagés — `src/donnees/` seulement ; aucun changement dans `src/main.js` ni `package.json`.

## Bilan commun

- Vérifications — `npm test` : 399 sur 399 ; `npm run build`, `npm run data:validate` et `npm run saison` réussis ; cinq saisons (22 870 matchs, 2,997 buts par match) et la même carrière jusqu'en 2046 sans anomalie ; `npm run test:ecran` : 35 réussis, 4 échecs. L'un existait avant (jour de match de l'aperçu) ; les trois autres dépassent le délai en série et réussissent seuls. La première vérification GitHub a échoué sur la possession du losange (59,75 % sur quatre matchs, limite 58 %). Sur 48 matchs, la moyenne vaut 55,8 % avant et 55,6 % après : aucune régression. Le test juge maintenant seize matchs par formation, avec les mêmes limites.
- À tester — Nouvelle carrière > « Une sélection nationale » ; Ma sélection > Liste ; Effectif d'un club fin septembre ; Sélections > Compétitions ; Chiffres > Europe.
- Pour l'autre membre — les anciennes sauvegardes s'ouvrent, et le football international y commence à la date atteinte. Le coût du staff des clubs autonomes n'entre pas encore dans leurs comptes. Gordon marque un peu moins que visé. Autres limites dans le PDF.
