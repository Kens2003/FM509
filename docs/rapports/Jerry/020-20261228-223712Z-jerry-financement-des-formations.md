# Formations payées par le club

- Date et heure UTC — 28 décembre 2026 à 22 h 37 min 12 s.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a fourni la mission et ses règles. Claude Code a écrit le code, les tests et les rapports.
- Mission ou version — Carrière du manager V1.1, après la [V1](011-20261228-195609Z-jerry-carriere-manager-v1.md). Même mission : [018](018-20261228-223710Z-jerry-patrimoine-de-depart.md), [019](019-20261228-223711Z-jerry-diplomes-obligatoires.md), [021](021-20261228-223713Z-jerry-negociations-lisibles.md), [022](022-20261228-223714Z-jerry-avance-dans-le-calendrier.md). Livrée, pas encore validée.
- PDF détaillé — [Formations payées par le club](020-20261228-223712Z-jerry-financement-des-formations.pdf).
- Objectif et résultat — Avant, le club payait tout contre une année de contrat, ou refusait. Maintenant, la direction peut payer tout, payer la moitié, demander une année de plus ou refuser, avec ses raisons. Rien n’est débité avant l’accord du joueur.
- Fichiers touchés — `src/carriere/manager/etudes.js` (avis du club, réponse, accord, expiration), `reglages.js` (`FINANCEMENT`) ; `src/carriere/vie.js` (`eurosExacts`) ; `src/interface/pages/professionnel.js`, `sources/professionnel.js` ; `src/styles/interface/carriere.css` ; `outils/managerControle.js` (partie d’essai) ; `tests/manager-financement.test.js` (nouveau), `tests/manager-ecran.test.js`. Aucun fichier partagé.
- Vérifications — `node --test tests/manager-financement.test.js` : 8 sur 8. Contrôles communs aux cinq commits de la V1.1, faits sur la version complète avant l’envoi : `npm test`, 341 sur 341 ; `npm run test:ecran`, 38 sur 38 ; `npm run build` et `npm run format:check` réussis ; `npm run saison`, 4 574 matchs, 2,93 buts par match, aucun incident, les mêmes valeurs qu’avant la V1.1. Non exécutés : lecteur d’écran, Safari, Firefox, téléphone réel, vingt saisons de suite.
- À tester — Importer `formation-partielle.json` (`node outils/managerControle.js parties dossier`). Formations : le club paie 2 500 € sur 5 000 €. Accepter retire 2 500 € une seule fois.
- Pour l’autre membre — Une demande de l’ancienne version encore ouverte garde ses conditions. À valider ensemble : les seuils de réponse et la part de 50 %.
