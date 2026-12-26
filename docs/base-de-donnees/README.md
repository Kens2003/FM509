# Base de données footballistique

Les dix championnats de la saison 2026-2027 : clubs, joueurs, entraîneurs, stades, contrats, parcours et notes sur 100. Tout est local : le jeu ne contacte aucun serveur de données.

| Document                                             | Contenu                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------ |
| [architecture.md](architecture.md)                   | Dossiers, identifiants, chargement, carrières, sauvegardes   |
| [notation.md](notation.md)                           | Calcul du niveau, des attributs, du potentiel et des valeurs |
| [moteur.md](moteur.md)                               | Correspondance avec le moteur de match                       |
| [mise-a-jour.md](mise-a-jour.md)                     | Commandes, reprise, contrôles, tests                         |
| [rapport-de-couverture.md](rapport-de-couverture.md) | Chiffres obtenus, complétude, alertes (généré)               |
| [dictionnaire.md](dictionnaire.md)                   | Tous les champs (généré)                                     |
| [sources.md](sources.md)                             | Sources, licences et codes de provenance (généré)            |

## Règles

1. **Un fait inconnu vaut `null`.** Il n'est jamais remplacé par une supposition, et zéro ne veut jamais dire « inconnu ».
2. **Faits et estimations sont séparés.** Les faits sont dans `joueurs/`, `clubs.json`, etc. Les notes, personnalités et montants du jeu sont dans `estimations/` et portent des noms explicites (`valeur.estimeeMoteur`, `salaireHebdoEstime`, `personnaliteSimulee`).
3. **La base ne change jamais pendant une partie.** Une carrière en est une copie.
4. **Aucune donnée de Football Manager**, ni d'aucun autre jeu. Les notes viennent des calculs décrits dans [notation.md](notation.md).
5. **Licence.** `src/donnees/base/` est distribué sous CC BY-SA 4.0 : ceux qui reprennent ce dossier doivent citer Wikipédia et partager leurs modifications sous la même licence. Le code du jeu n'est pas concerné.
