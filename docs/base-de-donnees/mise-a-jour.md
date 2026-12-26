# Mettre la base à jour

| Commande                | Effet                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `npm run data:update`   | Relit les pages de plus de 7 jours (`--jours=3`), puis refait la base                   |
| `npm run data:import`   | Refait la base à partir du cache, en téléchargeant ce qui manque                        |
| `npm run data:ratings`  | Recalcule les notes sans réseau                                                         |
| `npm run data:validate` | Doublons, références, bornes, dates, prêts, effectifs jouables, informations manquantes |
| `npm run data:report`   | Réécrit le rapport de couverture, le dictionnaire et le registre des sources            |
| `npm run data:clean`    | Montre les fichiers de travail à supprimer ; `--appliquer` les supprime                 |
| `npm run data:test`     | Tests de la base                                                                        |

Les options se placent après `--` : `npm run data:update -- --championnat=L00005 --simulation`.

- `--simulation` montre les fichiers et les transferts qui changeraient, sans rien remplacer.
- `--championnat` ou `--clubs` avec `data:import` : import d'essai, écrit dans `.cache-donnees/essai`, jamais dans le jeu.
- `--forcer` accepte une forte baisse des effectifs, après vérification.

Derrière un proxy, ajouter `NODE_USE_ENV_PROXY=1` devant la commande (Node 22.21 ou plus récent). `DONNEES_QUOTA=500` limite le nombre de requêtes par site ; la commande suivante reprend au même endroit.

## Déroulement

1. **Collecte** : une requête à la fois par site, 200 articles par requête (export groupé), pause plus longue dès que Wikimedia le demande. Wikidata est lu par lots dans son interface de requêtes. Chaque page est mise en cache dès sa réception : une interruption ne perd rien. Journal : `.cache-donnees/journal.jsonl`.
2. **Assemblage** : rapprochement des sources, identifiants, provenance.
3. **Notation**.
4. **Publication** : la nouvelle base est écrite à côté, contrôlée et comparée à l'ancienne. Elle est refusée s'il y a une erreur, ou si un championnat perd plus de 15 % de ses joueurs. L'ancienne est sauvegardée dans `.cache-donnees/sauvegardes`, puis remplacée.

Relancer un import sans nouveauté ne crée aucun doublon et ne change aucune note.

Un import complet lit environ 11 000 articles et 6 000 entités. Sa durée dépend surtout des limites de débit de Wikimedia, qui varient dans la journée : compter de 20 minutes à une heure.

## Changer de saison

1. Mettre à jour `TITRE_SAISON` dans `outils/importation/championnats.js`.
2. Ajouter les règlements de la saison dans `outils/importation/reglements.js`, avec leurs sources.
3. Lancer `npm run data:update -- --jours=0 --simulation`, relire les mouvements, puis publier.

L'édition précédente reste dans `saisons/`.

## Corriger une erreur

Ne pas modifier `src/donnees/base/` à la main : la correction serait perdue au prochain import. Corriger l'article Wikipédia ou l'entité Wikidata, puis lancer `npm run data:update -- --jours=0 --championnat=…`.
