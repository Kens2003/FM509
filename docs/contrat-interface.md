# Interface et données : le contrat

L'interface ne lit jamais la base ni le moteur directement depuis un écran. Tout passe par une **source** (`src/interface/sources/source.js`). Une liste vide ou `null` veut dire « donnée absente » : l'écran le dit et n'invente rien.

| Source           | Fichier                             | Contenu                                                                                    |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `SourceCarriere` | `src/interface/sources/carriere.js` | La sauvegarde du joueur et la base `src/donnees/`, en lecture seule                        |
| `SourceApercu`   | `src/apercu/monde.js`               | Barcelona et les vrais clubs, saison simulée en mémoire, jamais enregistrée, ouvert à tous |

`src/interface/sources/raccordement.js` traduit les fiches de la base : postes, codes de pays, centimes en euros, salaire hebdomadaire en salaire annuel. C'est le seul fichier à changer si le format de la base évolue.

## Déjà raccordé à la vraie carrière

Pays, championnats, clubs, règlements (montées, relégations, places européennes), effectifs, attributs sur 100, valeurs, contrats, prêts, entraîneurs, stades, palmarès, saisons passées, transferts passés, recherche dans toute la base, budget annuel simulé, dates du championnat et du marché.

La saison vit aussi : calendrier, « Continuer », matchs du club, résultats des dix championnats, classements, statistiques, chiffres et bilan. Voir [la saison](saison.md).

La carrière commence le 1er juillet 2026. Les résultats et le classement relevés après cette date dans la base ne sont donc pas montrés. Les effectifs, eux, sont ceux de la date de référence de la base.

## À raccorder

Pour rendre un écran vivant, remplir le champ correspondant dans `SourceCarriere`, puis autoriser l'action dans `refus()` et la traiter dans `agir()`.

| Champ ou méthode                           | Attendu                                                                         | Écrans concernés               |
| ------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------ |
| `classement`, `statsClub`, `statsJoueur`   | Calculs faits à partir des matchs joués                                         | Compétitions, chiffres, fiches |
| `joueur.condition`, `blessure`, `suspendu` | 0 à 100 ; `{ type, debut, retourMin, retourMax, gravite }`                      | Effectif, préparation, santé   |
| `offres`, `rapportsRecrutement`            | Voir `src/apercu/vie.js`                                                        | Transferts                     |
| `messages`, `conseils`, `articles`         | Voir `src/apercu/vie.js`                                                        | Messagerie, quartier, monde    |
| `staff`, `academie`, `semaine`, `medical`  | Voir `src/apercu/vie.js`                                                        | Personnel, préparation         |
| `finances.mois`                            | Un relevé par mois : `{ mois, recettes, depenses, totalR, totalD, tresorerie }` | Finances                       |
| `evolution(id)`                            | `{ saisons, technique, physique, mental }`                                      | Progression, fiche joueur      |
| Actions `offre`, `contrat`…                | Une action refusée renvoie sa raison en clair                                   | Tous                           |

Dès qu'un transfert pourra être conclu, la carrière devra cesser de lire les effectifs dans la base et utiliser la copie faite par `creerCarriere` (`src/donnees/services/carriere.js`). La sauvegarde note déjà `donnees.versionDonnees`.

## Règles d'affichage

- Jamais de moral ni de cohésion, même si la base les contient.
- Salaires toujours par an et en euros. Attributs toujours sur 100.
- Dates du monde du jeu uniquement ; l'horloge de l'ordinateur ne sert qu'à dater les sauvegardes.
- La formation choisie est enregistrée, mais le moteur garde son organisation : l'écran de tactique le dit.

## Le match

`match.html` est l'écran de match d'origine. L'interface l'affiche dans un cadre et lui passe `window.fm509Match` :

```js
{
  equipes,   // deux équipes au format du moteur
  choisies,  // facultatif : reçoit les équipes choisies ; sans lui, le choix est masqué
  suivi: { mitemps, fin },
  pret(ecran), // ecran.match, ecran.commence, ecran.suspendre(), ecran.reprendre()
}
```

## Sauvegardes

`src/interface/noyau/sauvegardes.js` : format `fm509-carriere`, version 2, dans le stockage du navigateur. La version 2 ajoute `donnees.saison` ; une sauvegarde de la version 1 s'ouvre toujours et reçoit un calendrier. Toute évolution du format ajoute une entrée à `MIGRATIONS`. Une sauvegarde illisible ou plus récente est signalée et jamais effacée.
