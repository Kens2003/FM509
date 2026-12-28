# PDF détaillé de la carrière du manager V1

- Date et heure UTC — 28 décembre 2026 à 21 h 15 min 2 s.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a demandé un PDF pour la V1. Claude Code l’a rédigé, a pris les captures et a refait les mesures citées.
- Mission ou version — Carrière du manager V1, commits `4bc18bb` à `4e2c01f`. Complète les rapports [008](008-20261228-195608Z-jerry-blocages-du-calendrier.md), [009](009-20261228-195609Z-jerry-theme-sombre.md), [010](010-20261228-195609Z-jerry-controle-vingt-saisons.md), [011](011-20261228-195609Z-jerry-carriere-manager-v1.md) et [012](012-20261228-195609Z-jerry-carriere-manager-documentation.md).
- Objectif et résultat — La V1 n’avait que des résumés Markdown, écrits avant la règle du PDF. Un seul [PDF de dix-sept pages](011-20261228-195609Z-jerry-carriere-manager-v1.pdf) couvre maintenant toute la livraison : identification, avant et après, règles et calculs, preuves, recette et transmission. Il porte le numéro 011, celui du cœur de la V1. Aucun effet pour le joueur.
- Fichiers touchés — `011-20261228-195609Z-jerry-carriere-manager-v1.pdf` (nouveau) ; les rapports 008, 009 et 011 (une ligne de lien chacun) ; ce rapport. Aucun fichier partagé, aucun fichier du jeu. Ce commit ne change que la documentation, donc il n’a pas de PDF à lui.
- Vérifications — Les dix-sept pages ont été ouvertes et regardées : accents, tableaux, captures et liens. `npm test` : 294 réussis sur 294. `node outils/managerControle.js 400` : mêmes résultats que le jour de la livraison. `npm run format:check` et `npm run build` : réussis. Les saisons simulées et les parcours navigateur n’ont pas été relancés, car le code n’a pas changé depuis la V1 ; le PDF cite les mesures de la livraison.
- À tester — Ouvrir le rapport 011 et suivre le lien du PDF : il s’ouvre et compte dix-sept pages.
- Pour l’autre membre — La partie 5 du PDF donne le parcours d’essai, les risques et les réglages à discuter. Les captures montrent un manager fictif. Si un réglage change plus tard, ne pas modifier ce PDF : il décrit la V1 à sa livraison.
