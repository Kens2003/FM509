# Le football international

Le monde des sélections avance dans la même boucle de jours que les clubs. Un joueur a une seule fiche, un manager un seul emploi, et aucun match joué ne bouge.

| Élément              | Règle                                                                                                                        | Code                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Données              | 211 associations, internationaux réels relevés sur des pages publiques, source et date dans le fichier                       | `src/donnees/selections/`, `outils/selections/importer.js` |
| Viviers              | Joueurs des clubs du jeu, puis fiches légères des joueurs évoluant ailleurs, recalculées depuis la graine                    | `src/selections/viviers.js`                                |
| Listes               | Trois gardiens, chaque poste couvert, puis niveau, forme, expérience, fraîcheur                                              | `convocations.js`                                          |
| Compétitions         | Ligue des nations, qualifications, Euro, CAN, Coupe d'Asie, Copa, Gold Cup, Coupe d'Océanie, barrages et Coupe du monde à 48 | `editions.js`                                              |
| Tirages              | Chapeaux et contraintes résolus sans contournement ; un blocage se signale                                                   | `tirage.js`                                                |
| Classement           | Formule publique de la FIFA                                                                                                  | `classement.js`                                            |
| Fédérations          | Objectif, confiance, séparation, recrutement ; un entraîneur de club en réussite refuse en général                           | `federations.js`                                           |
| Sélectionneur humain | Candidature, deux questions, offre, une négociation, contrat, liste avant la date limite, amicaux                            | `poste.js`                                                 |

## Règles officielles et règles du jeu

Les formats annoncés sont suivis et marqués « Règlement publié ». Au-delà, la **règle de continuité du jeu** reprend le dernier format connu et le même rythme ; les hôtes non désignés sont tirés parmi des candidats plausibles. L'écran de la compétition le dit par une étiquette.

## Calendrier

Les championnats évitent les fenêtres FIFA, avec une trêve d'hiver propre à chaque pays. Trois jours séparent deux matchs d'une sélection. Une affiche impossible à placer reste à sa date et le conflit est noté (`m.sel.conflits`) ; aucun résultat n'est inventé.

## Récompenses

- **Ballon d'or** — cent jurés de six profils. Une année de Coupe du monde, la sélection compte pour 36 %, et le vote attend la finale.
- **Entraîneur de l'année** — huit critères, clubs et sélections ensemble. Une troisième place n'égale pas un doublé championnat et Ligue des champions.
- **Golden Boy** — né à partir du 1er janvier de la vingtième année précédant le prix, première division, une seule fois. Kopa : moins de 21 ans, choisi par les mêmes jurés que le Ballon d'or.

## Population

Les arrivées compensent les départs chaque été. L'écart avec le départ reste sous 2 % (0,4 % mesuré).

## Sauvegarde

Version 4. Une carrière plus ancienne s'ouvre : le football international commence à la date atteinte, sans passé inventé. Chaque été, les vieux matchs internationaux ne gardent que leur score.

## Contrôler

`node outils/exporterSaisons.js 5 509 dossier 2046 aucun` joue cinq saisons détaillées, puis continue jusqu'à la Coupe du monde 2046 et écrit `mondiaux.json` (une vingtaine de minutes).

Deux bilans tirés de cette commande : [cinq saisons](simulations/FM509-bilan-5-saisons.pdf) et [cinq Coupes du monde](simulations/FM509-cinq-coupes-du-monde.pdf).

## Limites

- Le poste exact des joueurs hors des championnats du jeu n'est pas connu : il se déduit de leur ligne.
- Le classement de départ date du 25 novembre 2026 : c'est le plus récent publié au moment du relevé.
- Les joueurs hors des championnats du jeu n'ont pas de statistiques de club.
