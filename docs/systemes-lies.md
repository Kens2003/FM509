# Les systèmes et leurs liens

Chaque système est une règle calculée sur place, sans service extérieur. Le tableau dit ce qui le déclenche, ce qu'il lit et ce qu'il change chez les autres.

| Système (`src/carriere/`) | Se déclenche                                               | Lit                                                                                                        | Change                                                                                                                |
| ------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `tempsDeJeu.js`           | Après chaque match, puis chaque lundi                      | Huit derniers matchs possibles, statut du contrat                                                          | Discussion, promesse (3 titularisations sur 5), relation, forme, supporters pour un cadre                             |
| `formation.js`            | Chaque jour, matchs des jeunes, mise à l'écart             | Notes récentes, suspensions, caractère, centre du club                                                     | Groupe, relation, vestiaire, supporters, direction si l'injustice coûte cher, presse                                  |
| `transit.js`              | Signature                                                  | Pays des deux clubs                                                                                        | Date de disponibilité, message d'arrivée, présentation à la presse                                                    |
| `prets.js`                | Proposition, chaque match, fin du prêt                     | Part de salaire, frais, minutes crédibles, concurrence, passé du club d'accueil                            | Accord, message au sixième match sans jouer, réputation d'accueil, progression                                        |
| `mandats.js`              | Chaque jour                                                | Limites du manager, marché, budget                                                                         | Offres du directeur sportif, demande d'arbitrage, repli sur une seconde cible                                         |
| `direction.js`            | Demande du manager, contreparties, puis 45 jours plus tard | Capacité réelle du club, réputation, résultats, relation, besoin, aides passées                            | Budget de transfert ou salarial, engagement daté, confiance, réputation                                               |
| `manager/emplois.js`      | Candidature, approche, agent, entretien, négociation       | Réputation, compétences, diplôme, langue, autres candidats, moyens du club                                 | Contrat, promesses datées, départ de l'ancien club                                                                    |
| `manager/reputation.js`   | Fait marquant, fin de saison, chaque mois                  | Résultats comparés aux attentes, trophées, jeunes utilisés, promesses, avis de la presse et des supporters | Chances d'embauche, salaire et pouvoirs proposés, demandes de moyens, patience, vestiaire à l'arrivée, recrues, staff |
| `manager/compte.js`       | Chaque 1er du mois, départ, prime, achat                   | Contrat, train de vie, agent                                                                               | Solde personnel, journal, rapprochement mensuel                                                                       |
| `manager/engagements.js`  | Signature, fin de saison, échéance                         | Classement, budget reçu, minutes des jeunes, style, staff                                                  | Confiance, réputation                                                                                                 |
| `manager/etudes.js`       | Inscription, fin de la formation                           | Solde ou accord du club, prérequis, temps disponible                                                       | Compétences, diplôme, langue, dossier d'embauche                                                                      |
| `manager/libre.js`        | Sans club                                                  | Matchs du jour, carnet, tribune                                                                            | Compétences, carnet de recrues, visibilité                                                                            |
| `confiance.js`, `banc.js` | Chaque lundi                                               | Classement attendu, forme, Europe, dépenses, blessés, jeunes, supporters                                   | Alertes, sursis, départs, nominations, presse                                                                         |
| `valeurs.js`              | Chaque mois                                                | Minutes, forme, blessure                                                                                   | Prix de vente, achats des autres clubs, recherche « en baisse », conseil du recruteur                                 |
| `recruteur.js`            | Joueur suivi, chaque semaine                               | Fiches observées                                                                                           | Précision des prix, intérêt connu, rapport                                                                            |
| `pronostics.js`           | À la lecture                                               | Force des onze, calendrier restant (300 tirages)                                                           | Rien : c'est un affichage ; `titreAcquis` sert aux annonces                                                           |
| `presse/`                 | Match, arrivée, actualité                                  | Tous les faits ci-dessus                                                                                   | Relations, supporters, direction, déclarations rappelées plus tard ; un entretien retient le calendrier               |
| `mercato.js`              | Chaque jour de marché, après un départ                     | Besoin, budget, intérêt, salaire, règlement                                                                | Achats, prêts, remplacements en chaîne, traces des décisions                                                          |
| `rivalites.js`            | Offre concurrente, relance d'un acheteur                   | Moyens et plafond de chaque club                                                                           | Prix, dossier perdu ou enchère                                                                                        |
| `affinites.js`            | Entraîneur approché                                        | Passé, rivalités, grade, stabilité du club                                                                 | Refus motivé, intérim prolongé                                                                                        |
| `climat.js`               | Chaque match                                               | Résultats, attentes                                                                                        | Doute du vestiaire, donc force du onze ; il s'efface avec le temps                                                    |
| `europe.js`               | Matchs européens, chaque période                           | Classements, coupes, résultats par pays                                                                    | Places, primes, effectifs des clubs extérieurs                                                                        |
| `nouvelles.js`            | Journée importante, titre, bilan mensuel                   | Résultats, classements                                                                                     | Fenêtre de nouvelles, messagerie                                                                                      |
| `courrier.js`             | Chaque lundi du marché, sinon le 20 du mois                | Joueurs suivis, contrats, jeunes sans temps de jeu                                                         | Un message groupé du directeur sportif                                                                                |
| `attentes.js`             | Avant chaque « Continuer »                                 | Décisions, offres reçues, entretien ouvert                                                                 | Arrête le temps et dit pourquoi, à côté du bouton                                                                     |
| `recompenses/`            | 1er juillet, puis octobre                                  | Feuilles de tous les matchs                                                                                | Trophées, onze de l'année, articles, valeur de l'attention portée au joueur                                           |

Deux exemples de chaîne :

- Un cadre peu utilisé vient parler. Le manager promet trois titularisations. La promesse n'est pas tenue : la relation baisse, le vestiaire et les supporters s'agacent, son cours recule, un journaliste pose la question, un autre club fait une offre plus basse.
- Une équipe perd. La confiance descend, le classement comparé aux attentes pèse, la presse demande si le poste est menacé. Une demande de budget est alors moins bien reçue, donc le renfort attendra.

Ajouter un lien : écrire le fait dans `presse/faits.js` avec `dire()`, ou lire le champ dans le système voisin. Toute opération sur un joueur passe par `Monde.appliquer()` ou `Monde.affecter()`.

### Points d'intégration prévus, rien n'est construit

- **Sponsors personnels (V2)** : lire `reputation.lire(m, 'medias')` et `reputation.lire(m, 'mondiale')`, payer par `compte.encaisser` avec un identifiant unique.
- **Sélections nationales** : lire `reputation.lire(m, 'nationale', pays)` ; un mandat de `carriere.mandats` accepte un autre employeur qu'un club à condition d'ajouter son type.
- **Staff personnel (V2)** : `contrat.pouvoirs.staff` dit déjà si le manager choisit ses adjoints.

## Contrôles

- `node outils/presseControle.js C000048 509 4` joue une saison et répond à toutes les conférences.
- `node outils/exporterSaisons.js 2 509 dossier` joue deux saisons, recoupe les totaux et écrit chaque résultat, table, but, transfert et départ d'entraîneur en CSV. À garder hors du dépôt.

## Limites connues

- Le moteur de match tient ses repères : 25,1 tirs et 3,03 buts en moyenne sur 400 rencontres ([mesures](base-de-donnees/moteur.md#résultats-mesurés)). Cent matchs seuls varient encore d'environ ± 0,17 but par le hasard : juger un réglage sur plusieurs centaines.
- Le calcul rapide, qui joue les autres rencontres, donne 2,91 buts et 69 % de buts sur passe.
- Le championnat des jeunes est simplifié : douze équipes, sans feuille de match détaillée.
