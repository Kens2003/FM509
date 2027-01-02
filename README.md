# FM509

Jeu de gestion de football, dans le navigateur. Projet à deux, chacun avec son Claude.

**État actuel :** une carrière complète dans l'un des dix championnats réels : saisons qui s'enchaînent, coupes nationales, Europe, mercato, contrats, entraîneurs aux styles différents, tactique visible sur le terrain et match vu de haut. Entraînement, staff et comptes mois par mois se gèrent dans la carrière. Le manager a sa propre carrière : entretiens, contrat négocié, salaire, formations, réputation, périodes sans club. Voir [la feuille de route](docs/feuille-de-route.md).

## Suivi des modifications à deux

Consultez les rapports par responsable : **[Jerry](docs/rapports/Jerry/)** · **[Kensley](docs/rapports/Kensley/)**.

Chaque dossier a sa propre série, à partir de `001`. Le numéro précède la date et l’heure UTC, le pseudo et le sujet. Par exemple, `002-20261229-093000Z-jerry-mercato.md` est le deuxième rapport de Jerry. L’historique du fichier permet de retrouver le commit.

Jerry et Kensley produisent **un seul rapport à la fin de chaque demande**, même si elle couvre plusieurs sujets ou commits. Le résumé Markdown consacre une courte section à chaque volet, puis regroupe les tests et la suite à donner. Il indique qui a fait quoi et avec quel outil. Les corrections liées à cette demande gardent le même numéro.

- **Jeu modifié, même légèrement** — ajouter un seul PDF détaillé pour toute la demande dans le même dossier, sous le même numéro et le même nom. Le Markdown renvoie au PDF, qui explique le changement, les choix techniques et la manière de le tester.
- **Documentation, organisation ou tests seuls** — le Markdown suffit.

Si Claude ne connaît pas votre prénom ou pseudo, indiquez-le une fois en début de session.

Les deux membres suivent la [règle et le modèle dans CLAUDE.md](CLAUDE.md#un-rapport-par-demande).

## Avancement

| Partie                                                                                                                                                                                                        | État                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Introduction, menu, paramètres, personnalisation, crédits                                                                                                                                                     | Fonctionne                                                    |
| Carrières : créer, reprendre, renommer, copier, exporter, importer, supprimer                                                                                                                                 | Fonctionne ; les anciennes sauvegardes s'ouvrent              |
| Défis (une situation de départ, un objectif) et match test entre deux équipes au choix                                                                                                                        | Fonctionne                                                    |
| Tactique : onze, consignes, tireurs, plan pour un seul match, ballon à déplacer pour voir les appuis                                                                                                          | Fonctionne et change le jeu sur le terrain                    |
| Match en direct ou en temps forts, changements et consignes, prolongation, tirs au but                                                                                                                        | Fonctionne                                                    |
| Championnats, coupes nationales, Europe, supercoupes, barrages, montées et relégations                                                                                                                        | Fonctionne, saison après saison                               |
| Mercato : négociations à plusieurs tours, bonus, budget salarial, prêts, échanges, clauses, pré-contrats, joueurs libres, recruteurs                                                                          | Fonctionne ; les autres clubs recrutent avec les mêmes règles |
| Entraîneurs : style, formation, adaptation pendant le match                                                                                                                                                   | Fonctionne pour les clubs dirigés par le jeu                  |
| Fatigue, blessures, suspensions, progression, retraites, jeunes                                                                                                                                               | Fonctionne                                                    |
| Ballon d'or : nommés, cérémonie, classement, archives                                                                                                                                                         | Fonctionne, saison après saison                               |
| Messagerie, interviews à choix multiples, palmarès et musée                                                                                                                                                   | Fonctionne                                                    |
| Menu du joueur, consigne individuelle, remplacement prévu, échanges, fenêtres des grands événements, touche Espace                                                                                            | Fonctionne                                                    |
| Centre de formation, mise à l'écart, temps de jeu, mandats au directeur sportif, demandes à la direction, pronostics, fiches des entraîneurs                                                                  | Fonctionne                                                    |
| Premier jour : briefing du directeur sportif, tutoriel interactif, formation conseillée                                                                                                                       | Fonctionne                                                    |
| Zones européennes, nouvelles des compétitions, mouvements du marché, paiements étalés, enchères                                                                                                               | Fonctionne                                                    |
| Chiffres de la saison par équipe et par joueur, résultat rapide animé, trophées de fin de saison                                                                                                              | Fonctionne                                                    |
| Entraînement au choix, recrutement du staff, comptes mois par mois                                                                                                                                            | Fonctionne                                                    |
| Carrière du manager : départ avec ou sans club, réputation, compétences, historique des mandats                                                                                                               | V1, en test ([bilan](docs/carriere-manager-v1.md))            |
| Emplois : candidatures, entretiens, négociation à plusieurs tours, comparaison des offres                                                                                                                     | V1, en test                                                   |
| Argent personnel : salaire, frais de vie, agent, formations                                                                                                                                                   | V1, en test                                                   |
| Patrimoine de départ, diplômes obligatoires, formations payées par le club, négociation clause par clause                                                                                                     | V1.1, en test ([bilan](docs/carriere-manager-v1.1.md))        |
| Avance jusqu'à une date, un match, un diplôme ou le mercato, avec arrêts et reprise                                                                                                                           | V1.1, en test                                                 |
| Thème sombre                                                                                                                                                                                                  | V1, en test                                                   |
| Monde vivant : histoire des clubs, rivalités, soins et reprise limitée, rapport d'analyste, rotation conseillée, reports de matchs, approches du staff, plan à trois saisons ([détail](docs/monde-vivant.md)) | Fonctionne, en test                                           |
| Football international : 211 sélections, qualifications, tournois, Coupe du monde, marché des sélectionneurs, carrière de sélectionneur ([détail](docs/selections.md))                                        | Fonctionne, en test                                           |

L'aperçu (« Voir l'interface ») montre tous les écrans à la tête de Barcelona, avec les vrais clubs et joueurs de la base ; les résultats, blessures, offres, comptes mensuels, membres du staff et jeunes de l'académie y sont simulés. Il est ouvert à tout le monde, y compris sur le site construit, et ne touche jamais aux carrières.

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) 22.

```bash
npm install
npm run dev
```

| Commande                                  | Effet                                                                                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Jeu en local, mis à jour à chaque modification                                                                                      |
| `npm test`                                | Vérifie que les matchs vont au bout et restent cohérents                                                                            |
| `npm run test:ecran`                      | Rejoue les parcours dans Chromium (`npx playwright install chromium` la première fois)                                              |
| `npm run saison`                          | Joue une saison entière sans écran (une quinzaine de secondes) et la raconte                                                        |
| `npm run saisons -- 4`                    | Joue quatre saisons de suite et écrit toute anomalie (une minute)                                                                   |
| `node outils/managerControle.js`          | Compare les réponses de la direction à 30 M€ demandés, selon la réputation (`parties dossier` écrit des parties d'essai à importer) |
| `npm run affiches`                        | Joue quatorze affiches entre clubs : possession, tirs, passes, buts (`-- 5 systemes` compare les formations)                        |
| `npm run marche -- 509`                   | Joue un été et un hiver de marché, puis compte achats, prêts et montants par championnat (une vingtaine de secondes)                |
| `npm run comparer -- 100 avant.json`      | Joue des séries de 100 matchs sur quatre affiches et garde graines, compositions et moyennes                                        |
| `npm run simuler -- 10`                   | Joue 10 matchs sans écran et affiche les moyennes                                                                                   |
| `npm run simuler -- 10 "PSG" "Marseille"` | Même chose entre deux clubs de la base                                                                                              |
| `npm run analyser -- 20`                  | Joue 20 matchs entre clubs et détaille tirs, buts, passes décisives et gestes (une minute)                                          |
| `npm run data:update`                     | Met à jour les effectifs ; les autres commandes `data:*` sont [décrites ici](docs/base-de-donnees/mise-a-jour.md)                   |
| `npm run build`                           | Fabrique le site dans `dist/`                                                                                                       |
| `npm run format`                          | Remet le code en forme                                                                                                              |

## Organisation

```
src/
  moteur/      le match, sans aucun accès à la page
  donnees/     base de données, notes sur 100, carrières, lien avec le moteur
  saison/      calendrier, résultats rapides, classement, sans aucun accès à la page
  competitions/ coupes, Europe, tirages, repos entre les matchs
  selections/  football international : viviers, listes, compétitions, fédérations, sans aucun accès à la page
  carriere/    monde de la carrière : effectifs, marché, finances, vie du club, saisons
  tactique/    formations, styles, consignes, entraîneurs, sans aucun accès à la page
  interface/   menus, carrière et écrans de gestion
  apercu/      monde de l'aperçu : base réelle, saison simulée
  affichage/   terrain, bandeau, vitesse, bilan, choix des équipes
  styles/
tests/         tests automatiques
outils/        simulation sans écran, import et contrôle des données
docs/          feuille de route et travail à deux
```

- [Interface : données attendues et points à raccorder](docs/contrat-interface.md)
- [La saison, le marché et leurs règles](docs/saison.md)
- [La carrière du manager V1 : bilan, mesures, parcours d'essai, retours](docs/carriere-manager-v1.md)
- [La carrière du manager V1.1 : règles, paramètres à valider, vérifications, parcours d'essai](docs/carriere-manager-v1.1.md)
- [Les systèmes de la carrière et leurs liens](docs/systemes-lies.md)
- [Base de données : contenu, notation, mise à jour, sources](docs/base-de-donnees/README.md)
- [Travailler à deux et mettre le jeu en ligne](docs/travailler-a-deux.md)
- [Feuille de route](docs/feuille-de-route.md)

## Licences

Les données de `src/donnees/base/` viennent de Wikipédia et de Wikidata et sont distribuées sous [CC BY-SA 4.0](src/donnees/base/LICENCE.md). Les notes, personnalités, salaires et finances sont des estimations ou des simulations du projet. Les icônes sont celles de Font Awesome Free (CC BY 4.0) et les caractères Archivo (SIL Open Font 1.1). Le jeu n'est lié à aucun club, championnat ou joueur.
