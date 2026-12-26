# Manager Foot

Jeu de gestion de football, dans le navigateur. Projet à deux, chacun avec son Claude.

**État actuel :** un match automatique vu de haut (moteur n° 2), France – Brésil ou deux clubs au choix parmi dix championnats réels, avec choix de la vitesse et bilan. La base de données (clubs, joueurs, entraîneurs, notes sur 100) est en place ; l'écran de gestion (saison, transferts) reste à construire : voir [la feuille de route](docs/feuille-de-route.md).

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) 22.

```bash
npm install
npm run dev
```

| Commande                                  | Effet                                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Jeu en local, mis à jour à chaque modification                                                                    |
| `npm test`                                | Vérifie que les matchs vont au bout et restent cohérents                                                          |
| `npm run simuler -- 10`                   | Joue 10 matchs sans écran et affiche les moyennes                                                                 |
| `npm run simuler -- 10 "PSG" "Marseille"` | Même chose entre deux clubs de la base                                                                            |
| `npm run data:update`                     | Met à jour les effectifs ; les autres commandes `data:*` sont [décrites ici](docs/base-de-donnees/mise-a-jour.md) |
| `npm run build`                           | Fabrique le site dans `dist/`                                                                                     |
| `npm run format`                          | Remet le code en forme                                                                                            |

## Organisation

```
src/
  moteur/      le match, sans aucun accès à la page
  donnees/     base de données, notes sur 100, carrières, lien avec le moteur
  affichage/   terrain, bandeau, vitesse, bilan, choix des équipes
  styles/
tests/         tests automatiques
outils/        simulation sans écran, import et contrôle des données
docs/          feuille de route et travail à deux
```

- [Base de données : contenu, notation, mise à jour, sources](docs/base-de-donnees/README.md)
- [Travailler à deux et mettre le jeu en ligne](docs/travailler-a-deux.md)
- [Feuille de route](docs/feuille-de-route.md)

## Licences

Les données de `src/donnees/base/` viennent de Wikipédia et de Wikidata et sont distribuées sous [CC BY-SA 4.0](src/donnees/base/LICENCE.md). Les notes, personnalités, salaires et finances sont des estimations ou des simulations du projet. Le jeu n'est lié à aucun club, championnat ou joueur.
