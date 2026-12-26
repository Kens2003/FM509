# La saison et le bouton « Continuer »

Le code est dans `src/saison/`, sans aucun accès à la page. `SourceCarriere` le relie aux écrans.

| Fichier          | Rôle                                                               |
| ---------------- | ------------------------------------------------------------------ |
| `calendrier.js`  | Rencontres aller-retour d'un championnat                           |
| `matchRapide.js` | Résultat des matchs que le joueur ne dirige pas                    |
| `classement.js`  | Points et critères de départage du règlement de chaque championnat |
| `codage.js`      | Écriture serrée d'un match, environ 170 caractères                 |
| `saison.js`      | Réunit le tout, enregistre et relit                                |

## Ce que fait « Continuer »

1. Il joue les autres rencontres du jour, puis passe au lendemain, jusqu'à la prochaine étape.
2. Une étape est un match du club, une date importante (marché des transferts, début ou fin de saison) ou la fin d'une journée du championnat du club.
3. Un jour de match, il ouvre la rencontre. Le temps n'avance pas tant qu'elle n'est pas jouée, en direct ou en résultat rapide. Il faut onze titulaires.
4. Après la dernière rencontre des dix championnats, il ouvre le bilan. La saison suivante n'existe pas encore.

Sans club, il avance de semaine en semaine.

## Calendrier

Ce n'est pas le vrai calendrier. Le jeu prend dans la base les clubs, le nombre de journées, les dates de début et de fin, puis tire les affiches avec la graine de la carrière. Il respecte des trêves internationales, un repos d'hiver quand la place le permet, trois jours au moins entre deux matchs, et l'alternance de deux clubs qui partagent un stade.

## Résultats

- Le match du joueur passe par le vrai moteur, avec sa composition, ses consignes et les notes de la base. L'adversaire est composé par l'adaptateur de la base.
- Les autres passent par un calcul rapide : le moteur complet demande plus de deux secondes par match, et une saison en compte 3 764. Le score dépend du niveau des onze alignés, du terrain et du hasard, avec la même formule pour tous.
- Moyennes du calcul rapide : 2,7 buts et 19 tirs par match, 44 % de victoires à domicile, 25 % de nuls. Les réglages sont dans `REGLAGES`.
- Le classement suit les critères du règlement. Les confrontations directes comptent une fois toutes jouées. Fair-play, tirage au sort et match d'appui ne sont pas simulés ; l'ordre alphabétique départage alors.

## Sauvegarde

`donnees.saison` contient la graine, les calendriers, la liste des joueurs de chaque club et tous les résultats. Une mise à jour de la base ou du calcul rapide ne change donc jamais un résultat passé. Une saison complète pèse environ 0,9 Mo ; le navigateur en garde environ 5 au total. S'il est plein, le jeu le dit et la partie continue : il faut alors exporter ou supprimer une carrière.

Le format de `codage.js` est figé. Pour le changer, augmenter `VERSION` dans `src/interface/noyau/sauvegardes.js` et écrire la migration.

## Pas encore simulé

Coupes, barrages, montées et relégations, passage à la saison suivante, transferts, fatigue, blessures, suspensions.
