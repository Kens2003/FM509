# Manager Foot

Jeu de gestion de football, dans le navigateur. Projet à deux, chacun avec son Claude.

**État actuel :** un match automatique France – Brésil vu de haut (moteur n° 2), avec choix de la vitesse et bilan. La partie gestion (club, saison, transferts) reste à construire : voir [la feuille de route](docs/feuille-de-route.md).

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) 22.

```bash
npm install
npm run dev
```

| Commande                | Effet                                                    |
| ----------------------- | -------------------------------------------------------- |
| `npm run dev`           | Jeu en local, mis à jour à chaque modification           |
| `npm test`              | Vérifie que les matchs vont au bout et restent cohérents |
| `npm run simuler -- 10` | Joue 10 matchs sans écran et affiche les moyennes        |
| `npm run build`         | Fabrique le site dans `dist/`                            |
| `npm run format`        | Remet le code en forme                                   |

## Organisation

```
src/
  moteur/      le match, sans aucun accès à la page
  donnees/     équipes et joueurs
  affichage/   terrain, bandeau, vitesse, bilan
  styles/
tests/         tests automatiques
outils/        simulation sans écran
docs/          feuille de route et travail à deux
```

- [Travailler à deux et mettre le jeu en ligne](docs/travailler-a-deux.md)
- [Feuille de route](docs/feuille-de-route.md)
