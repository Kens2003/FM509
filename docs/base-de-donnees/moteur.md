# Lien avec le moteur de match

Un seul fichier convertit la base vers le moteur : `src/donnees/adaptateurs/adaptateurMoteur.js`. **Le moteur n'a pas été modifié**, et la France et le Brésil d'origine non plus.

## Échelle

La base reste sur 100. Le moteur lit des notes sur 20 : `note du moteur = note / 5`, sans arrondi. Les seuils du moteur (12, 14, 15, 17…) ont été réglés sur la France et le Brésil, dont les points forts valent 16 à 19, soit 80 à 95 sur 100. Des pentes plus douces ont été essayées et rejetées : elles faisaient baisser les tirs et les buts sous les repères.

Si le moteur passe un jour sur 100, seule la constante `DIVISEUR` change.

## Correspondance

| Moteur      | Base                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------- |
| `vit`       | vitesse                                                                                        |
| `acc`       | accélération 70 %, explosivité 30 %                                                            |
| `end`       | endurance                                                                                      |
| `pas`       | passes courtes 60 %, passes longues 40 %                                                       |
| `vis`       | vision 60 %, décision 20 %, anticipation 20 %                                                  |
| `tec`       | technique 50 %, contrôle 50 %                                                                  |
| `dri`       | dribble 80 %, agilité 20 %                                                                     |
| `tir`       | finition 75 %, sang-froid 15 %, puissance de frappe 10 %                                       |
| `loin`      | tirs de loin 70 %, puissance de frappe 30 %                                                    |
| `tete`      | tête 70 %, détente 30 %                                                                        |
| `def`       | tacles debout 30 %, marquage 25 %, interceptions 25 %, placement défensif 20 %                 |
| `reflexes`  | gardien : réflexes 45 %, placement 30 %, plongeon 25 %                                         |
| `sorties`   | gardien : sorties aériennes 50 %, un contre un 30 %, sorties hors de la surface 20 %           |
| `pied` (GK) | gardien : jeu au pied 60 %, dégagement 40 %                                                    |
| pied fort   | D, G ou B ; s'il est inconnu, il est supposé d'après le côté du poste, pour le match seulement |

Les 15 postes de la base se rangent dans les 11 emplacements du moteur (`VERS_MOTEUR`, dans `configuration/postes.js`).

## Composer une équipe

`composer(joueurs)` cherche l'affectation des onze emplacements qui donne le meilleur total, avec une pénalité pour un joueur hors de son poste, puis douze remplaçants. Il lève `EffectifIncomplet` s'il manque un gardien ou dix joueurs de champ. `preparerMatch({ club, joueurs }, { club, joueurs })` rend deux équipes prêtes pour `new Match(graine, equipes)`, avec des maillots distincts. Un côté peut aussi être `{ origine: FRANCE }`.

Les capacités spéciales du moteur (`turbo`, `curl`, etc.) sont déduites des seules notes : aucun nom ni aucun club n'est avantagé.

## Essayer

```bash
npm run simuler -- 10                                      # France – Brésil
npm run simuler -- 10 "Paris Saint-Germain" "Marseille"    # deux clubs, par nom, abréviation ou identifiant
```

Dans le jeu : **Choisir les équipes**. `statistiquesDuMatch(match)` rattache ensuite les statistiques aux identifiants permanents, pour une carrière.

## Résultats mesurés

Campagne du 26 décembre 2026 : 240 matchs, 24 par championnat, entre clubs du même championnat.

| Mesure          | Dix championnats | Extrêmes d'un championnat à l'autre | Repère    |
| --------------- | ---------------: | ----------------------------------: | --------- |
| Buts            |             2,13 |                         1,75 à 2,67 | 2 à 3     |
| Tirs            |             14,7 |                         12,3 à 16,0 | 14 à 22   |
| Passes          |              363 |                           359 à 369 | 330 à 500 |
| Passes réussies |           85,7 % |                       84,0 à 87,5 % | 76 à 90 % |
| Fautes          |             14,8 |                         13,6 à 16,3 | 9 à 17    |

L'ensemble tient dans les repères. Pris seuls, trois championnats de deuxième division tirent un peu moins que prévu (12,3 à 13,5 tirs) et quatre championnats marquent un peu moins de deux buts ; sur 24 matchs, une moyenne de buts varie d'environ ± 0,3 par le seul hasard.

Campagne du 27 décembre 2026, avec les notes corrigées et le système de chaque entraîneur : 406 matchs entre grands clubs (`npm run affiches`).

| Mesure                                | Résultat | Repère        |
| ------------------------------------- | -------: | ------------- |
| Buts                                  |     2,95 | 2,9 à 3,1     |
| Tirs                                  |     18,2 | 14 à 22       |
| Passes                                |      390 | 330 à 500     |
| Passes réussies                       |     85 % | 76 à 90 %     |
| Fautes                                |     16,1 | 9 à 17        |
| Possession la plus haute sur un match |     72 % | moins de 75 % |

Campagne du 27 décembre 2026 après l'ajout des gestes, du mauvais pied et des combinaisons : 20 matchs entre clubs (`npm run analyser -- 20 21000`).

| Mesure                    |     Résultat | Visé              |
| ------------------------- | -----------: | ----------------- |
| Buts                      |         2,95 | 2,85 à 3,10       |
| Tirs                      |         25,5 | 24 à 28           |
| Tirs cadrés               |          8,1 | un tiers des tirs |
| Passes réussies           | 85 % sur 387 | 76 à 90 %         |
| Fautes                    |         17,7 | 9 à 18            |
| Changements d'aile dehors |          3 % | moins de 10 %     |

Buteurs : avant-centre 47 %, ailiers 40 %, milieux 11 %, défenseurs 2 %. Restent sous la cible : les buts des milieux, la part de buts venus d'une passe (28 sur 59) et les corners (5,8).

Campagne du 27 décembre 2026 après le travail sur l'entrée dans la surface : 400 matchs neufs entre clubs, en deux séries de 200.

| Mesure                                | Avant (100 matchs) |          400 matchs | Visé                 |
| ------------------------------------- | -----------------: | ------------------: | -------------------- |
| Tirs                                  |               17,1 |                25,1 | 24 à 28              |
| Tirs cadrés                           |                6,6 |                 9,1 | un tiers des tirs    |
| Buts                                  |               2,51 | 3,03 (3,06 et 3,00) | 2,85 à 3,10          |
| Buts venus d'une passe                |               56 % |                59 % |                      |
| Buts des milieux                      |                    |                22 % |                      |
| Passes réussies                       |                    |        86 % sur 473 | 76 à 90 %, 330 à 500 |
| Fautes                                |                    |                16,3 | 9 à 18               |
| Possession de Getafe face à Barcelona |                    |                39 % |                      |

Ce qui a changé :

- `value.entree` et `porte()` : l'axe et les couloirs intérieurs, aux abords de la surface, attirent le porteur. Des attaques s'arrêtaient à 25 mètres sans tir.
- `shot.libre`, `shot.milieu`, `run.boxGap` : un joueur laissé libre à l'entrée tente sa chance, les milieux arrivent plus souvent dans la surface.
- `time.chrono` passe de 4,5 à 3,75 : un match contient environ 20 % de jeu en plus (38 minutes simulées au lieu de 31,5). La fatigue suit le chronomètre, elle est donc la même à la 90e.
- Un gardien sorti dégage un ballon vif au lieu de le toucher et de le laisser rouler dans son but : 0,29 but contre son camp par match auparavant, 0,04 après (80 matchs).
- Gardien exclu : l'entraîneur fait entrer son remplaçant à la place d'un joueur offensif. Sans gardien sur le banc, ou tant que l'humain n'a rien décidé, un joueur de champ garde le but. L'équipe jouait auparavant sans gardien, et un corner arrêtait le match.

France – Brésil, plus fermé, se contrôle à part avec `npm run simuler -- 10`.

### Possession

Une équipe qui n'avançait pas pouvait garder le ballon derrière sans limite, face à un seul joueur au pressing. Les formations sans ailiers (cinq défenseurs, losange, 4-3-2-1) en profitaient le plus : 61 à 70 % à effectif égal. `usure` (`src/moteur/config.js`) mesure cette possession stérile. Passé la patience du plan, le porteur cherche davantage vers l'avant et l'adversaire sort à deux. Une équipe plus technique que l'autre tient plus longtemps. À effectif égal, les quinze formations se situent maintenant entre 35 et 53 % ; le 4-2-4, qui saute le milieu, est le plus bas. Les vingt-trois systèmes ajoutés ensuite vont de 42 à 54 % (Barcelona contre le Paris Saint-Germain en 4-3-3, deux matchs chacun).

## Caractéristiques de jeu

Une note dit ce qu'un joueur réussit ; une caractéristique dit ce qu'il cherche à faire. `src/tactique/traits.js` en contient 96, en six familles : balle au pied, passes et création, devant le but, couloirs, défense, gardien. Elles ne sont écrites pour aucun joueur précis : les qualités comparées à celles du poste (`profilsPostes.js`), la génération et une part personnelle fixe les attribuent, de zéro à neuf par joueur, sans contradiction, avec trois fréquences (parfois, souvent, très souvent).

`effetsDe` les traduit en penchants que le moteur lit dans `p.e` (`src/moteur/habitudes.js`) : choix entre passe, course et tir, type de passe, centre, appel, position avec et sans le ballon, pressing, tacle, sortie du gardien. Elles pèsent sur les décisions, jamais sur la réussite. Un joueur sans caractéristique garde le comportement neutre. Le calcul rapide des autres matchs ne s'en sert pas.

`src/carriere/habitudes.js` les fait évoluer : travail individuel (cinq joueurs à la fois, un palier en quelques mois), style de l'entraîneur chaque mois pour les joueurs du club dirigé qui jouent, expérience en fin de saison pour un cadre sur quatre partout ailleurs.

## Changements d'aile

Un changement d'aile est une passe à la main du joueur (jeu courant ou coup franc) qui traverse le terrain vers l'autre couloir. Il est compté une seule fois, à la première issue : reçu par l'équipe, intercepté, contrôle manqué, sorti, autre perte. Avec cette définition, un tiers échouait avant réglage. Le choix dépend maintenant du passeur, de la gêne, de la distance et de l'espace côté opposé ; `npm run analyser` affiche le taux d'échec, dont la cible est de 14 %.
