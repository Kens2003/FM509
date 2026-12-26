# FM509

Jeu de gestion de football, dans le navigateur. Projet à deux, chacun avec son Claude.

**État actuel :** un match automatique vu de haut (moteur n° 2), France – Brésil ou deux clubs au choix parmi dix championnats réels, avec choix de la vitesse et bilan. La base de données (clubs, joueurs, entraîneurs, notes sur 100) est en place, et l'interface du jeu s'appuie dessus. La saison elle-même (calendrier, résultats, transferts) reste à construire : voir [la feuille de route](docs/feuille-de-route.md).

## Avancement

| Partie                                                                                                                                              | État                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Introduction, menu principal, paramètres, personnalisation, crédits                                                                                 | Fonctionne                                                           |
| Carrières : créer, reprendre, renommer, copier, exporter, importer, supprimer                                                                       | Fonctionne                                                           |
| Choix du club, effectif, fiches, comparaison, clubs, compétitions, palmarès, recherche, budget annuel                                               | Fonctionne avec la base de données, en lecture                       |
| Tactique : composition, consignes, tireurs, tactiques enregistrées                                                                                  | Fonctionne, se sauvegarde et sert aux matchs de la saison            |
| Match amical en direct, mi-temps, bilan                                                                                                             | Fonctionne                                                           |
| Bouton « Continuer » : calendrier, matchs du club, résultats des dix championnats, classements, buteurs, chiffres, bilan                            | Fonctionne pour la saison 2026-2027, du 1er juillet au dernier match |
| Saison suivante, coupes, barrages, offres et contrats, messagerie, entraînement, fatigue, blessures, suspensions, staff, académie, comptes mensuels | Métier à écrire ; la plupart des écrans sont visibles dans l'aperçu  |

L'aperçu (« Voir l'interface ») montre tous les écrans à la tête de Barcelona, avec les vrais clubs et joueurs de la base ; les résultats, blessures, offres, comptes mensuels, membres du staff et jeunes de l'académie y sont simulés. Il est ouvert à tout le monde, y compris sur le site construit, et ne touche jamais aux carrières.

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
| `npm run test:ecran`                      | Rejoue les parcours dans Chromium (`npx playwright install chromium` la première fois)                            |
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
  saison/      calendrier, résultats rapides, classement, sans aucun accès à la page
  interface/   menus, carrière et écrans de gestion
  apercu/      monde de l'aperçu : base réelle, saison simulée
  affichage/   terrain, bandeau, vitesse, bilan, choix des équipes
  styles/
tests/         tests automatiques
outils/        simulation sans écran, import et contrôle des données
docs/          feuille de route et travail à deux
```

- [Interface : données attendues et points à raccorder](docs/contrat-interface.md)
- [Base de données : contenu, notation, mise à jour, sources](docs/base-de-donnees/README.md)
- [Travailler à deux et mettre le jeu en ligne](docs/travailler-a-deux.md)
- [Feuille de route](docs/feuille-de-route.md)

## Licences

Les données de `src/donnees/base/` viennent de Wikipédia et de Wikidata et sont distribuées sous [CC BY-SA 4.0](src/donnees/base/LICENCE.md). Les notes, personnalités, salaires et finances sont des estimations ou des simulations du projet. Les icônes sont celles de Font Awesome Free (CC BY 4.0) et les caractères Archivo (SIL Open Font 1.1). Le jeu n'est lié à aucun club, championnat ou joueur.
