# Les systèmes et leurs liens

Chaque système est une règle calculée sur place, sans service extérieur. Le tableau dit ce qui le déclenche, ce qu'il lit et ce qu'il change chez les autres.

| Système (`src/carriere/`) | Se déclenche                                   | Lit                                                                             | Change                                                                                                  |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `tempsDeJeu.js`           | Après chaque match, puis chaque lundi          | Huit derniers matchs possibles, statut du contrat                               | Discussion, promesse (3 titularisations sur 5), relation, forme, supporters pour un cadre               |
| `formation.js`            | Chaque jour, matchs des jeunes, mise à l'écart | Notes récentes, suspensions, caractère, centre du club                          | Groupe, relation, vestiaire, supporters, direction si l'injustice coûte cher, presse                    |
| `transit.js`              | Signature                                      | Pays des deux clubs                                                             | Date de disponibilité, message d'arrivée, présentation à la presse                                      |
| `prets.js`                | Proposition, chaque match, fin du prêt         | Part de salaire, frais, minutes crédibles, concurrence, passé du club d'accueil | Accord, message au sixième match sans jouer, réputation d'accueil, progression                          |
| `mandats.js`              | Chaque jour                                    | Limites du manager, marché, budget                                              | Offres du directeur sportif, demande d'arbitrage, repli sur une seconde cible                           |
| `direction.js`            | Demande du manager, puis 45 jours plus tard    | Trésorerie libre, confiance, besoin réel, passé                                 | Budget de transfert ou salarial, confiance                                                              |
| `confiance.js`, `banc.js` | Chaque lundi                                   | Classement attendu, forme, Europe, dépenses, blessés, jeunes, supporters        | Alertes, sursis, départs, nominations, presse                                                           |
| `valeurs.js`              | Chaque mois                                    | Minutes, forme, blessure                                                        | Prix de vente, achats des autres clubs, recherche « en baisse », conseil du recruteur                   |
| `recruteur.js`            | Joueur suivi, chaque semaine                   | Fiches observées                                                                | Précision des prix, intérêt connu, rapport                                                              |
| `pronostics.js`           | À la lecture                                   | Force des onze, calendrier restant (300 tirages)                                | Rien : c'est un affichage ; `titreAcquis` sert aux annonces                                             |
| `presse/`                 | Match, arrivée, actualité                      | Tous les faits ci-dessus                                                        | Relations, supporters, direction, déclarations rappelées plus tard ; un entretien retient le calendrier |
| `attentes.js`             | Avant chaque « Continuer »                     | Décisions, offres reçues, entretien ouvert                                      | Arrête le temps et dit pourquoi, à côté du bouton                                                       |
| `recompenses/`            | 1er juillet, puis octobre                      | Feuilles de tous les matchs                                                     | Trophées, onze de l'année, articles, valeur de l'attention portée au joueur                             |

Deux exemples de chaîne :

- Un cadre peu utilisé vient parler. Le manager promet trois titularisations. La promesse n'est pas tenue : la relation baisse, le vestiaire et les supporters s'agacent, son cours recule, un journaliste pose la question, un autre club fait une offre plus basse.
- Une équipe perd. La confiance descend, le classement comparé aux attentes pèse, la presse demande si le poste est menacé. Une demande de budget est alors moins bien reçue, donc le renfort attendra.

Ajouter un lien : écrire le fait dans `presse/faits.js` avec `dire()`, ou lire le champ dans le système voisin. Toute opération sur un joueur passe par `Monde.appliquer()` ou `Monde.affecter()`.

## Contrôles

- `node outils/presseControle.js C000048 509 4` joue une saison et répond à toutes les conférences.
- `node outils/exporterSaisons.js 2 509 dossier` joue deux saisons, recoupe les totaux et écrit chaque résultat, table, but, transfert et départ d'entraîneur en CSV. À garder hors du dépôt.

## Limites connues

- Le moteur de match a été contrôlé sur cent rencontres (graines 9000 et suivantes) : 2,51 buts, 17,1 tirs, 6,6 cadrés, 56 % de buts sur passe. C'est sous les repères de `CLAUDE.md` (2,85 à 3,10 buts, 24 à 28 tirs) ; trois séries de réglage supplémentaires (3 × 20 matchs) n'ont rien donné de mieux et n'ont pas été gardées. Pousser les joueurs à tirer plus (`shot.base` de 0,056 à 0,068 puis 0,09) monte à 19 puis 20 tirs, mais les occasions perdent en qualité (xG de 2,58 à 1,87) ; multiplier les appels en profondeur (`run`) ne crée pas plus de tirs (17,9). Le frein est l'entrée dans la surface : c'est là qu'il faudra chercher.
- Le calcul rapide, qui joue les autres rencontres, donne 2,91 buts et 69 % de buts sur passe.
- Le championnat des jeunes est simplifié : douze équipes, sans feuille de match détaillée.
