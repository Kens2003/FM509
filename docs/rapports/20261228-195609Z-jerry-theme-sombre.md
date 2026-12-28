# Thème sombre au choix

- Date et heure UTC — 28 décembre 2026 à 19 h 56 min 9 s (heure du commit). Rapport rédigé après coup le 28 décembre 2026, car la règle n’existait pas encore.
- Responsable humain — Jerry.
- Contributions et outils — Jerry a commandé la V1 et choisi l’envoi direct sur `main`. Claude Code a écrit le code, les tests et le bilan.
- Mission ou version — Carrière du manager V1, commit `00c211d`. Suite des [blocages du calendrier](20261228-195608Z-jerry-blocages-du-calendrier.md).
- Objectif et résultat — L’interface n’existait qu’en clair. Le joueur choisit Clair, Sombre ou « Comme l’appareil » dans les paramètres. Clair reste le réglage par défaut : rien ne change pour qui ne touche à rien. Le terrain et les maillots gardent leurs couleurs.
- Fichiers touchés — `src/interface/noyau/preferences.js` (réglage et application), `src/interface/pages/parametres.js` (choix à l’écran), `src/styles/interface/jetons.css` (couleurs du thème) et six autres feuilles de `src/styles/interface/`, où des couleurs écrites en dur deviennent des jetons. Aucun fichier partagé.
- Vérifications — Les cinq commits de la V1 ont été contrôlés et envoyés ensemble, pas un par un : [vérification GitHub](https://github.com/Kens2003/FM509/actions/runs/52373677054) réussie sur le dernier (format, 294 tests sur 294, build). Le test du réglage par défaut et la mesure du contraste en sombre arrivent avec le commit de la [carrière du manager](20261228-195609Z-jerry-carriere-manager-v1.md). La suite navigateur (`npm run test:ecran`) a réussi 37 parcours sur 37 sur la machine de travail ; GitHub ne la lance pas. Safari, Firefox et un vrai téléphone n’ont pas été essayés.
- À tester — Paramètres, Thème, Sombre : tous les écrans restent lisibles. Recharger : le choix est gardé. Revenir à Clair : l’aspect d’avant revient.
- Pour l’autre membre — Dans un nouvel écran, ne jamais écrire une couleur en dur : prendre un jeton de `jetons.css`, défini dans les deux thèmes. Une préférence inconnue revient à Clair ; les carrières ne sont pas concernées.
