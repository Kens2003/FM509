# Négociations lisibles, clause par clause

- Date et heure UTC — 28 décembre 2026 à 22 h 37 min 13 s.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a fourni la mission et ses règles. Claude Code a écrit le code, les tests et les rapports.
- Mission ou version — Carrière du manager V1.1, après la [V1](011-20261228-195609Z-jerry-carriere-manager-v1.md). Même mission : [018](018-20261228-223710Z-jerry-patrimoine-de-depart.md), [019](019-20261228-223711Z-jerry-diplomes-obligatoires.md), [020](020-20261228-223712Z-jerry-financement-des-formations.md), [022](022-20261228-223714Z-jerry-avance-dans-le-calendrier.md). Livrée, pas encore validée.
- PDF détaillé — [Négociations lisibles, clause par clause](021-20261228-223713Z-jerry-negociations-lisibles.pdf).
- Objectif et résultat — Avant, une réponse du club tenait en une phrase. Maintenant, un tableau montre pour chaque clause l’offre initiale, l’offre précédente, la demande, la réponse et son état. Les tours passés restent lisibles après rechargement et la signature reprend exactement les conditions affichées.
- Fichiers touchés — `src/carriere/manager/tours.js` (nouveau : clauses et états) ; `emplois.js`, `reglages.js`, `src/carriere/vie.js` ; `src/interface/composants/negociation.js` (nouveau), `pages/emplois.js`, `pages/professionnel.js`, `sources/professionnel.js` ; `src/styles/interface/carriere.css` ; `tests/manager-negociation.test.js` (nouveau). Aucun fichier partagé.
- Vérifications — `node --test tests/manager-negociation.test.js` : 7 sur 7. Contrôles communs aux cinq commits de la V1.1, faits sur la version complète avant l’envoi : `npm test`, 341 sur 341 ; `npm run test:ecran`, 38 sur 38 ; `npm run build` et `npm run format:check` réussis ; `npm run saison`, 4 574 matchs, 2,93 buts par match, aucun incident, les mêmes valeurs qu’avant la V1.1. Non exécutés : lecteur d’écran, Safari, Firefox, téléphone réel, vingt saisons de suite.
- À tester — Importer `deux-offres.json`, ouvrir un dossier, « Faire une contre-proposition », changer salaire, préavis et un pouvoir. Attendu : une ligne et un état par clause.
- Pour l’autre membre — Un tour d’une ancienne partie s’affiche sans chiffres : rien n’est reconstitué. « Signer » s’appelle maintenant « Accepter », et « Refuser » s’appelle « Quitter ».
