# Système de notation

Toutes les notes vont de 0 à 100. Elles sont **estimées par le projet** à partir de faits publics ; aucune ne vient d'un autre jeu. Réglages : `src/donnees/configuration/notation.js` et `niveauxClubs.js`. Mêmes faits et même version : mêmes notes, à l'octet près.

## 1. Force du club

Niveau moyen du championnat, corrigé par la différence de buts par match de la saison en cours et des trois précédentes (poids 1 ; 0,7 ; 0,4 ; 0,2). La division jouée chaque saison est prise en compte : un promu ne garde pas le niveau de ses victoires à l'étage inférieur.

Les niveaux moyens des championnats et des autres divisions du monde sont une **hypothèse du projet**, écrite dans `niveauxClubs.js`.

## 2. Niveau actuel du joueur

On part de la force du club, puis on ajoute des effets bornés :

| Indice observable     | Effet                                                                                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Temps de jeu          | de − 6,5 (jamais aligné) à + 2,2 (toujours), selon les matchs de cette saison et de la passée                                                |
| Âge                   | − 0,75 par an avant 23 ans, sauf titulaire ; − 0,45 par an après 33 ans (37 pour un gardien)                                                 |
| Parcours              | attire vers le niveau moyen des équipes des cinq dernières saisons (32 % au plus)                                                            |
| Buts                  | écart au rendement habituel du poste, corrigé du niveau du championnat (± 4,2) ; compte moins pour un défenseur, pas du tout pour un gardien |
| Sélection             | attire vers le niveau de l'équipe nationale (42 % au plus) ; ne fait jamais baisser                                                          |
| Distinctions récentes | trophées individuels des trois dernières années (+ 5 au plus)                                                                                |
| Notoriété             | éditions de Wikipédia, comparées aux joueurs de même âge et de même club (± 4,5)                                                             |
| Aucun article         | − 5 : le plus souvent un jeune sans match officiel                                                                                           |

Au-delà de 82, chaque point supplémentaire ne compte que pour 0,72 : les notes de 90 et plus restent rares. Tous les niveaux sont bornés entre 38 et 96.

`profilSportif.confianceNiveau` (0 à 1) indique combien d'indices étaient disponibles. Une note à faible confiance est une supposition.

## 3. Les 58 attributs

Chaque poste a un profil : attributs clés (poids 3), importants (2), utiles (1), et écarts typiques. Les attributs partent du niveau du joueur, puis sont déplacés par des faits (taille, âge, efficacité, capitanat) et par un tirage propre à l'identifiant du joueur. Ils sont enfin recalés pour que la moyenne pondérée au poste redonne exactement le niveau général.

Le tirage représente ce qu'aucune source libre ne dit : **deux joueurs de même profil ont des attributs différents, mais le détail (par exemple 78 en agilité plutôt que 74) n'est pas une mesure.**

Le niveau général d'un poste ne regarde que les attributs utiles à ce poste. Un gardien n'est jamais pénalisé par sa finition.

## 4. Potentiel

Marge moyenne selon l'âge (environ 13 points à 19 ans, 3 à 25 ans, 0 après 30 ans), réduite quand le joueur est déjà très haut, puis tirage individuel. `potentielMin` et `potentielMax` donnent la fourchette. Le potentiel n'est jamais une promesse : la progression dépend ensuite du temps de jeu, de la courbe de chaque attribut (`progression.js`) et du hasard de la carrière.

## 5. Personnalité

Les 12 traits sont **simulés**, tirés au hasard à partir de l'identifiant. Ils ne décrivent pas les personnes réelles et ne s'appuient sur aucune information à leur sujet.

## 6. Valeurs, salaires et finances

- `valeur.estimeeMoteur` : fonction du niveau, du potentiel, de l'âge, du poste et de la durée du contrat. `valeur.marchande` est réservée à une valeur publiée ; elle reste `null`, car aucune source libre n'en autorise la reprise.
- `salaireHebdoEstime`, budgets, recettes et dettes : **simulés** pour l'équilibre du jeu. `salaireHebdo` et les clauses réelles restent `null`.
- Tous les montants sont des entiers en centimes d'euro.

## Modifier la notation

Changer la configuration, augmenter `VERSION_NOTATION` (ou `VERSION_NIVEAUX`), lancer `npm run data:ratings -- --simulation`, puis sans l'option. Terminer par `npm run data:test` et une campagne `npm run simuler`.
