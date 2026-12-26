# Architecture

```
src/donnees/
  base/                 la base publiée (fichiers générés, ne pas modifier à la main)
    manifeste.json      versions, compteurs, codes de provenance, liste et taille des fichiers
    championnats.json   clubs.json   stades.json   entraineurs.json   pays.json
    saisons/            une édition par championnat : participants, règlement, classement
    joueurs/            un fichier par championnat, plus hors-perimetre.json (joueurs prêtés ailleurs)
    contrats/           même découpage
    historique/ statistiques/ transferts/   blocs de 250 identifiants, lus seulement quand on ouvre une fiche
    estimations/        notes, personnalités, valeurs et finances calculées par le projet
    annuaire.json       une ligne légère par joueur, pour la recherche
    clubs-references.json   clubs cités dans les parcours, hors des dix championnats
    registres/          identifiants permanents attribués (outils seulement, absent du site)
  schemas/              champs, types, bornes et statut attendu de chaque fiche
  configuration/        attributs, postes, notation, progression, finances, niveaux des championnats
  services/             âge, niveau, potentiel, valeur, recherche, chargement, carrières, stockage
  adaptateurs/          adaptateurMoteur.js, seul lien avec le moteur de match
  equipes/              France et Brésil d'origine, inchangés
outils/                 importation, base, notation, validation, nettoyage, mise-a-jour, rapports
```

Le dossier `palmares/` proposé dans la mission n'existe pas : les palmarès sont rangés dans la fiche du club et de l'entraîneur, et dans l'historique du joueur, où ils sont toujours lus ensemble.

## Identifiants

`P00000001` joueur, `C000001` club, `E000001` entraîneur, `L00001` championnat, `S000001` stade, `CT00000001` contrat, `TR00000001` transfert, `2026-2027` saison.

- Les registres associent chaque identifiant à ses clés externes (Wikidata, article Wikipédia). Un joueur est reconnu par l'une de ces clés, sinon par nom normalisé **et** date de naissance. Un nom seul ne suffit jamais : deux homonymes restent deux joueurs.
- Un numéro attribué n'est jamais réutilisé. Changer de club, de nom ou de numéro de maillot ne change pas l'identifiant.
- Les entités créées pendant une carrière commencent à 50 000 001, sans conflit possible avec de futurs ajouts à la base.

## Provenance

Chaque fiche porte `metadonnees.provenance`. Sur le disque, elle est rangée par code (`{ "wpwd": "identite.dateNaissance identite.tailleCm" }`) pour ne pas doubler la taille des fichiers ; `base.provenance(fiche, champ)` rend le statut, la source, la confiance et la méthode. Les codes sont définis une fois dans le manifeste.

## Chargement

```js
import { ouvrirBase } from './donnees/services/lecteurNavigateur.js'; // lecteurNode.js pour les outils et les tests

const base = await ouvrirBase(); // manifeste, championnats, clubs
const psg = trouverClub(base, 'PSG'); // rechercheClubs.js
const joueurs = await base.effectif(psg.id); // charge la Ligue 1, une seule fois
const trouves = await base.rechercher('mbappe'); // annuaire léger, sans accents
const passe = await base.historique(trouves[0].id); // lu à la demande
```

Les fiches rendues sont figées : les modifier déclenche une erreur. `base.index` donne les joueurs chargés par identifiant, club, championnat, poste, nationalité et préfixe de nom.

Dans le navigateur, Vite copie chaque fichier avec une empreinte dans son nom : le navigateur les garde en cache et ne relit que ceux qui ont changé.

## Âge

L'âge n'est jamais stocké. `calculerAge(dateNaissance, dateDuJeu)` le calcule à la date interne ; un joueur né le 29 février fête son anniversaire le 1er mars les années non bissextiles. Si seule l'année est connue, `ageEstime` rend un âge marqué comme inexact.

## Carrières

`creerCarriere(base, { nom, graine, dateDebut, championnats })` copie tout ce qui peut changer dans une sauvegarde autonome. `transferer`, `terminerPret`, `faireProgresser`, `prendreRetraite`, `avancerDate` et `enregistrerMatch` ne modifient que cette sauvegarde.

- La sauvegarde note les versions du schéma et des données d'où elle vient. Mettre la base à jour ne la touche pas.
- `VERSION_SAUVEGARDE` et `MIGRATIONS` : toute modification du format ajoute une migration ; une ancienne sauvegarde est convertie à la lecture.
- La graine rend les progressions reproductibles. Les statistiques simulées portent `origine: 'simulee'` et ne se mélangent jamais aux statistiques réelles.
- `StockageNavigateur` range plusieurs carrières dans IndexedDB ; `StockageMemoire` offre les mêmes méthodes pour les tests.

## Championnats

Une division appartient à une saison : `saisons/2026-2027.json` liste les participants de chaque championnat. Promotions et relégations créent une nouvelle édition sans toucher aux clubs. Les règlements (départage, barrages, places européennes, remplacements, inscription, joueurs formés localement, discipline, mercato) sont propres à chaque championnat et à chaque saison ; leurs textes de référence sont dans [sources.md](sources.md).

## Fichiers partagés modifiés pour la base

À lire si vous travaillez sur ces fichiers. L'écran de match est passé de `index.html` et `src/main.js` à `match.html` et `src/match.js` avec l'interface. Rien n'a été retiré ; `src/moteur/`, `src/donnees/joueur.js` et `src/donnees/equipes/` sont inchangés.

| Fichier                         | Changement                                                                                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/match.js`                  | Passe les équipes d'origine et la fonction `changer` à l'écran de choix                                                                             |
| `src/affichage/ecranMatch.js`   | `lancerEcranMatch(equipes)` rend `changer(equipes)`, qui remet le terrain au coup d'envoi ; noms et couleurs du bandeau viennent des équipes en jeu |
| `match.html`                    | Identifiants `maillot-dom` et `maillot-ext`, section `#choix`, bouton `#equipes`                                                                    |
| `src/styles/match.css`          | Styles de l'écran de choix, ajoutés à la fin                                                                                                        |
| `package.json`                  | Commandes `data:*` ; `npm test` lance aussi `tests/donnees/`. Aucune dépendance ajoutée                                                             |
| `outils/simuler.js`             | Deux clubs en option ; sans eux, même résultat qu'avant                                                                                             |
| `.gitignore`, `.prettierignore` | Cache de téléchargement ignoré ; fichiers générés de la base non reformatés                                                                         |
