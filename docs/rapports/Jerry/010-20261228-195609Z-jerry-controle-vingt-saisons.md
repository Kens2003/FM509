# Le contrôle de vingt saisons survit à un changement de club

- Date et heure UTC — 28 décembre 2026 à 19 h 56 min 9 s (heure du commit). Rapport rédigé après coup le 28 décembre 2026, car la règle n’existait pas encore.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a commandé la V1 et choisi l’envoi direct sur `main`. Claude Code a écrit le code, les tests et le bilan.
- Mission ou version — Carrière du manager V1, commit `a7aa52a`. Suite du [thème sombre](009-20261228-195609Z-jerry-theme-sombre.md) ; a servi à trouver les [blocages du calendrier](008-20261228-195608Z-jerry-blocages-du-calendrier.md).
- Objectif et résultat — `npm run saisons -- 20` n’allait pas au bout : l’outil plantait à la douzième saison en cherchant un douzième membre du staff, et ne savait pas continuer sans club. Il tourne maintenant sur la taille réelle du staff et, si le manager perd son poste, accepte la première proposition reçue. Il note les départs et les arrivées, le club dirigé et le solde du manager. Si une saison ne finit pas, il dit quelles épreuves et quels matchs manquent. Aucun effet pour le joueur.
- Fichiers touchés — `outils/saisonsControle.js` seulement. Aucun fichier partagé.
- Vérifications — Les cinq commits de la V1 ont été contrôlés et envoyés ensemble, pas un par un : [vérification GitHub](https://github.com/Kens2003/FM509/actions/runs/52373677054) réussie sur le dernier (format, 294 tests sur 294, build). Vingt saisons jouées avec la graine 509 : 91 480 matchs, 2,88 à 3,05 buts par match selon la saison. Une anomalie relevée en 2040-2041 : deux joueurs non prolongés, faute de place dans la masse salariale. D’autres graines n’ont pas été essayées sur cette durée. Aucun test automatique propre à cet outil.
- À tester — `npm run saisons -- 4` : quatre saisons racontées, avec une ligne « Notre club » et, en cas de départ, une ligne « Banc ».
- Pour l’autre membre — Sur vingt saisons, la sauvegarde passe de 3,6 à 11,3 Mo, surtout à cause des archives. Si un contrôle s’arrête, lire la fin du message : il nomme ce qui manque.
