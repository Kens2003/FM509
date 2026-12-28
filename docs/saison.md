# La saison, le marché et le bouton « Continuer »

Tout ce qui suit tourne sans page, donc sous Node. `SourceCarriere` le relie aux écrans.

| Dossier             | Rôle                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------- |
| `src/saison/`       | Calendrier des championnats, résultat rapide, classement, écriture serrée d'un match   |
| `src/competitions/` | Coupes nationales, compétitions européennes, tirages, repos entre les matchs           |
| `src/carriere/`     | Le monde : joueurs, clubs, contrôle des opérations, négociations, vie du club, saisons |
| `src/tactique/`     | Formations, styles, consignes et décisions des entraîneurs                             |

`src/carriere/monde.js` est la seule porte d'entrée. Même graine et mêmes décisions donnent la même saison.

## Ce que fait « Continuer »

1. Il joue les autres rencontres du jour, fait vivre le marché et le club, puis passe au lendemain, jusqu'à la prochaine étape.
2. Une étape est un match du club, une date importante du marché, une décision obligatoire ou la fin d'une journée.
3. Un jour de match, il ouvre la rencontre. Le temps n'avance pas tant qu'elle n'est pas jouée. Le contrôle est dans le service, pas seulement dans le bouton : un match ne peut être joué ni en avance ni deux fois.
4. Quand toutes les compétitions sont finies, il ouvre le bilan. « Commencer la saison suivante » archive, applique les montées, les relégations, les fins de contrat, les retours de prêt, les retraites et l'arrivée des jeunes, une seule fois même après un rechargement.

### Avancer plus loin

Le menu à côté de « Continuer » vise une durée, une date, le prochain match, le diplôme en cours ou le mercato. `src/carriere/avance.js` avance jour après jour par le même pas que « Continuer », vérifie les blocages avant et après chaque journée, puis s'arrête aux obligations et aux alertes choisies. La cible et les compteurs sont gardés dans `donnees.trajet`. [Détail des règles](carriere-manager-v1.1.md#avancer-plus-loin).

## Les compétitions

Les affiches ne sont pas celles du vrai calendrier : elles sont tirées avec la graine. D'une saison à l'autre, chaque date sportive garde son jour de semaine, à trois jours au plus de l'anniversaire ; contrats et échéances suivent le calendrier civil. Les championnats gardent leurs dates, leurs trêves et leurs critères de classement. La dernière journée d'un championnat se joue partout à la même heure.

- **Europe** : 36 clubs par compétition, phase de ligue, barrages, puis tableau. Les clubs qui ne viennent pas des cinq pays du jeu ont un effectif simplifié et ne participent pas au marché.
- **Tirages** : deux clubs du même pays s'évitent en phase de ligue. Si les places d'une saison rendent la règle impossible à tenir, un dernier tirage les accepte au lieu d'arrêter la partie.
- **Élimination directe** : prolongation puis tirs au but. Les tirs au but ne comptent ni dans le score ni dans les buteurs.
- **Remplacements** : douze remplaçants, cinq changements en trois arrêts, la mi-temps ne coûtant aucun arrêt ; un changement et un arrêt de plus en prolongation.

### Repos entre deux matchs

Un même calendrier contient toutes les compétitions. On vise 72 heures entre deux coups d'envoi d'un club. Le solveur ne déplace que les matchs en conflit, dans leur semaine. En dessous de 60 heures, le cas est signalé dans le compte rendu de `npm run saison`.

**Exceptions sous 60 heures avec la graine 509 : aucune.** Entre 60 et 72 heures : 45 cas sur 4 574 matchs, le plus court à 68 heures.

### Trois clubs suivis pendant la saison de contrôle

| Club                | Matchs | Championnat | Coupes nationales     | Europe                                  | Premier et dernier match  | Repos le plus court |
| ------------------- | ------ | ----------- | --------------------- | --------------------------------------- | ------------------------- | ------------------- |
| Paris Saint-Germain | 55     | 34          | 2, et 1 supercoupe    | 17 en Ligue des champions, 1 supercoupe | 8 août 2026, 5 juin 2027  | 72 h                |
| Barcelona           | 56     | 38          | 6, et 2 de supercoupe | 10 en Ligue des champions               | 15 août 2026, 30 mai 2027 | 71 h 45             |
| Liverpool           | 52     | 38          | 1 et 1                | 12 en Ligue des champions               | 22 août 2026, 30 mai 2027 | 72 h                |

### Deux semaines dans quatre compétitions : Manchester United

| Date et heure           | Compétition                | Rencontre                                  |
| ----------------------- | -------------------------- | ------------------------------------------ |
| 19 novembre 2026, 18:45 | Coupe de la Ligue anglaise | Tottenham Hotspur – Manchester United, 3–1 |
| 22 novembre, 20:45      | Championnat                | Manchester United – Newcastle United, 4–0  |
| 25 novembre, 21:00      | Ligue des champions        | Manchester United – Lille, 0–1             |
| 28 novembre, 21:00      | Championnat                | Nottingham Forest – Manchester United, 2–1 |
| 2 décembre, 21:00       | FA Cup                     | Manchester United – Coventry City, 3–2     |

Les tours des coupes suivent les créneaux du jeu, pas les dates réelles de chaque coupe.

## Le contrôle des opérations

Achat, prêt, contrat, départ : tout passe par `Monde.appliquer()`, pour le joueur comme pour les clubs dirigés par le jeu. L'opération est appliquée en une fois ou refusée avec ses raisons (`RAISONS` dans `regles.js`), sans effet partiel.

```mermaid
stateDiagram-v2
  [*] --> Proposé
  Proposé --> Refusé : une règle s'y oppose
  Proposé --> Validé : toutes les règles sont respectées
  Validé --> Appliqué : marché ouvert, ou date d'arrivée atteinte
  Validé --> Refusé : la situation a changé avant l'arrivée
  Appliqué --> [*]
  Refusé --> [*]
```

Le même identifiant présenté deux fois ne change rien la seconde fois. Un double clic, un rechargement ou une reprise ne peut donc pas payer deux fois.

Une offre du joueur suit son propre chemin avant d'arriver là :

```mermaid
stateDiagram-v2
  [*] --> attente : offre envoyée, argent réservé
  attente --> contre : le club demande autre chose
  contre --> attente : nouvelle proposition, trois au plus
  attente --> acceptee : accord du club
  acceptee --> terminee : contrat signé et opération validée
  attente --> refusee
  contre --> refusee
  acceptee --> refusee : le joueur refuse
  attente --> expiree
  attente --> retiree
```

Un refus, un retrait ou une expiration rend l'argent réservé.

Ces règles n'ont pas de nom à l'écran : le joueur lit seulement la raison d'un refus.

### Ce que savent les recruteurs

L'intérêt d'un joueur est « inconnu » tant que personne ne l'a observé : ce n'est pas un refus. Suivre un joueur (quinze au plus) compte les matchs de son club ; à 1, 3 puis 6 matchs, l'estimation du prix se resserre, chaque intervalle restant dans le précédent. Le potentiel n'apparaît nulle part.

## Négocier

Un club ne répond jamais au hasard : `src/carriere/negociations.js` compare l'offre, bonus et clauses compris, à ce que le joueur vaut pour lui. Chaque tour rapproche les positions, use la patience et peut finir par une rupture. Une discussion se met en pause, se reprend et se retire. Les clauses (buts, matchs, titres, pourcentage à la revente) sont payées quand le fait se produit, une seule fois. Le contrat du joueur se discute à part, avec statut, primes et clause libératoire.

Un prix se paie en une, deux ou trois fois, à la date de signature puis aux anniversaires. Les parts sont égales ou choisies ; leur somme vaut exactement le prix, au centime. L'acheteur engage tout le prix sur son budget, sa caisse suit les échéances. Le vendeur ne réinvestit que l'argent reçu : une recette ne compte jamais deux fois. Un paiement tardif vaut un peu moins pour lui, et il peut exiger une première part plus forte.

Un club répond le lendemain. Le dernier jour du marché avance d'une heure à la fois, puis d'une demi-heure à partir de 18 h, jusqu'à 23 h. Un joueur mis en vente avec un prix attire des clubs qui ont déjà l'accord de son agent ; on peut signaler l'offre de l'un à l'autre (`rivalites.js`) jusqu'à ce qu'un des deux renonce. Pour nos achats, un concurrent réel peut aussi se présenter. Une vente promise qui n'aboutit pas déclenche un message chiffré sur la caisse.

Le budget des salaires est séparé de celui des transferts. On peut passer une somme de l'un à l'autre, ou demander un effort à la direction, avec une raison. Elle accorde tout, une partie, propose de vendre d'abord ou refuse, et vérifie six semaines plus tard ce que l'argent a permis. Elle ne promet jamais deux fois la même somme.

Le directeur sportif peut négocier seul dans des limites fixées d'avance (mandats). Voir [les systèmes liés](systemes-lies.md).

## Le marché des autres clubs

`src/carriere/mercato.js` fait vivre le marché. Un club agit s'il a un besoin sportif, compare des cibles, puis bute ou non sur le prix, le salaire, l'intérêt du joueur ou le règlement. Sans argent, il cherche un prêt ou attend une vente. Un joueur important qui s'en va doit être remplacé : solution interne, achat, puis prêt. Ces suites se lisent dans Transferts, onglet Mouvements. Aucun quota de transferts n'existe dans le code.

Les valeurs sont dans `reglements.js`, avec des surcharges par pays, association, championnat et saison. `reglement.js` limite les prêts (six dans chaque sens, trois entre deux clubs, sans compter les moins de 22 ans), protège les mineurs, verse les indemnités de formation et prive d'achats payants un club dont la caisse reste négative quatre mois.

`npm run marche -- 509` joue un été et un hiver, puis compte achats, prêts, libres et montants par championnat et par sens. Au 27 décembre 2026, graine 509 : 348 achats, 166 prêts, 5,1 milliards d'euros, 188 clubs actifs sur 198. Avant la refonte : environ 79 achats et 600 M€.

## Europe

`europe.js` attribue les places d'après les classements, les vainqueurs de coupe et les deux pays aux meilleurs résultats de la saison. Chaque place garde sa raison ; elle est provisoire tant qu'une finale peut la changer. Les primes (`competitions/primes.js`) suivent les montants publiés pour la Ligue des champions ; celles des deux autres coupes sont des estimations. Les clubs hors des cinq pays vieillissent, vendent, forment et recrutent à chaque période.

Les nouvelles des compétitions (`nouvelles.js`) se regroupent dans une seule fenêtre, jamais devant une décision, et restent dans la messagerie.

## Le Ballon d'or

Une édition par saison (`src/carriere/recompenses/`). C'est un prix du jeu, sans lien avec un organisme réel.

| Moment                     | Ce qui se passe                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------- |
| Passage au 1er juillet     | Les matchs de la saison sont lus une fois ; trente nommés et leurs chiffres sont figés  |
| Premier jeudi de septembre | La liste paraît, par ordre alphabétique, avec un article et un message si nous y sommes |
| Dernier lundi d'octobre    | Cent jurés votent (15, 12, 10, 8, 7, 5, 4, 3, 2, 1) ; la cérémonie peut être ouverte    |
| Cérémonie vue ou passée    | Lauréat, classement et article sont publiés, puis gardés dans les archives              |

- **Mérite** (`notation.js`) : 58 points pour les performances, 30 pour les titres selon la part prise, 6 pour la conduite, 6 pour le contexte. Chaque mesure est comparée aux joueurs du même poste. La MOY, le potentiel, la valeur et la réputation n'entrent pas dans le calcul. Il faut dix matchs et 900 minutes.
- **Mesures** (`releve.js`) : seulement ce que le jeu produit pour tous les matchs. Interceptions et occasions créées n'existent que dans les matchs dirigés : elles ne comptent pas. Le poste retenu est le poste principal du joueur.
- **Secret** : les écrans ne reçoivent que `vuePublique`, sans mérite ni place avant leur dévoilement. La sauvegarde, elle, contient de quoi retrouver le classement.
- Un joueur transféré garde les clubs de la saison récompensée. Les joueurs fictifs des clubs extérieurs ne peuvent pas être nommés.

### Les autres trophées

`trophees.js` lit les mêmes feuilles de match : Trophée Yachine, meilleur défenseur, milieu et attaquant, Trophée Kopa (21 ans au plus), Soulier d'or FM509 (un but vaut 2, 1,5 ou 1 point selon le championnat), prix de chaque championnat et onze de l'année. Le onze choisit parmi les 37 formations celle qui réunit les meilleurs joueurs à leur vrai poste ; une formation déjà utilisée les années précédentes part avec un léger retard.

## Vie du club

Tout ce qui suit ne concerne que le club dirigé (`src/carriere/entrainement.js` et `personnel.js`).

- **Entraînement** : une séance par jour, du lundi au dimanche. La veille d'un match, le jour même et le lendemain sont réservés. Une séance forte fait baisser la condition et peut blesser, le repos la fait remonter, la tactique améliore la maîtrise du système. À la fin de la saison, la répartition entre physique, technique et mental décale la progression d'un point au plus : ce qu'un domaine gagne, les autres le perdent.
- **Travail individuel** : cinq joueurs au plus installent ou effacent une habitude de jeu. L'âge, l'ambition, la condition et l'adjoint fixent le rythme ; un message annonce chaque palier.
- **Staff** : onze postes. L'effet se mesure par rapport au staff trouvé en arrivant : le garder ne change rien, recruter mieux aide, un poste vide coûte. Quatre candidats par poste vacant, renouvelés chaque mois. La direction limite le coût du staff à une fois et demie celui de départ. Un départ coûte le reste du contrat, six mois au plus ; un contrat terminé est reconduit d'un an.
- **Comptes** : la billetterie tombe à chaque match de championnat à domicile ; droits, partenaires, commerce, salaires, staff et fonctionnement sont passés le dernier jour du mois. Chaque clôture vérifie que la trésorerie suit les mouvements.

## Entraîneurs et directions

Chaque lundi, la direction de chaque club revoit sa confiance (`src/carriere/confiance.js`). Elle pèse le classement comparé aux attentes, la forme, les séries, une humiliation récente, le parcours européen, les trophées, les dépenses, les comptes, les blessés, le calendrier, l'ancienneté, la réputation, les saisons ratées, les conflits et le temps de jeu des jeunes. Pour le manager humain, les supporters comptent aussi.

- Sept caractères de direction : patiente, très exigeante, imprévisible, fidèle, attachée aux jeunes, obsédée par les résultats, prudente avec l'argent. Le caractère vient du club et de la graine, il ne change pas.
- Un départ demande au moins six à douze matchs, une confiance très basse et une alerte donnée deux à six semaines plus tôt. Seule une série d'au moins cinq défaites avec une confiance effondrée raccourcit ce délai. Deux défaites ne suffisent jamais.
- Après un départ : un adjoint assure l'intérim cinq à seize jours, jusqu'à quatre entraîneurs libres sont comparés (niveau, idées, système adapté à l'effectif, caractère, salaire), puis un contrat de deux saisons est signé. La page du club garde les dix derniers passages.
- Manager humain : message d'inquiétude, puis réunion qui bloque le calendrier (plan, temps, assumer, contester), échéance en points, et seulement ensuite un licenciement. La carrière continue sans club : trois candidatures à la fois. Hors pause volontaire, un club modeste propose un entretien après six semaines sans dossier, puis une offre ferme au moins trente jours plus tard si rien n'a abouti. Le reste est dans [la carrière du manager](carriere-manager-v1.md).
- Un entraîneur approché peut dire non (`affinites.js`) : clubs qu'il ne dirigera jamais, projet trop modeste, départ trop récent, pause, sélection en cours, club instable. Un nouvel entraîneur est jugé sur son mandat, pas sur les résultats de son prédécesseur.
- Un défi en cours protège le poste. Le contrat du manager se discute en mars ; sans réponse, il est prolongé d'un an.
- Contrôle du 27 décembre 2026 : 38 départs dans la saison de la graine 509, pour 198 clubs (27 avec l'ancienne règle).

## Résultats

- Le match du joueur passe par le vrai moteur, avec sa composition et ses consignes.
- Les autres passent par un calcul rapide : le niveau des onze alignés, la fatigue, le style, le terrain et le hasard, avec la même formule pour tous. Une saison entière se joue en une quinzaine de secondes.
- Chaque championnat suit ses propres critères. Les confrontations directes comptent une fois toutes jouées ; le fair-play compte les cartons (jaune 1, rouge 3). Tirage au sort et match d'appui ne tranchent qu'en fin de championnat, par un sort reproductible : le match d'appui n'est pas joué sur le terrain.

## Pronostics

Dans un championnat, l'onglet Pronostics rejoue trois cents fois le reste du calendrier avec la force des onze probables. Il donne les points attendus et les chances de titre, de places hautes et de descente. Le lire ne change rien au monde.

## Vérifier

`npm run saison` joue la saison 2026-2027 avec la graine 509 et raconte les mouvements, les refus et leurs raisons, le budget, les vainqueurs, les repos courts et les incidents. `tests/monde.test.js` fait la même saison et contrôle les règles.

`npm run saisons -- 4` enchaîne quatre saisons en changeant de programme et de staff, relit la sauvegarde à chaque passage et écrit toute anomalie : joueur dans deux clubs, effectif trop court, note ou montant illisible, club à découvert.

## Sauvegarde

`donnees.monde` contient la saison en cours, l'état des joueurs et des clubs, les négociations, les messages et les archives. Une saison passée est réduite à ses classements, ses finales et ses statistiques, avec les noms du jour : une finale ne change pas quand un joueur part. Compter 3,5 Mo la première saison et une dizaine après vingt ans : `menage.js` allège les vieilles archives, les transferts anciens et les joueurs retraités à chaque changement de saison. `programme`, `travail`, `staff`, `clauses`, `memoires`, `pourparlers`, `recompenses`, `formation`, `mandats`, `demandes`, `accueils`, `mercato`, `heure`, `courrier`, `carriere` (le manager : personne, compte, réputation, mandats, engagements, emplois, études, agent), et pour un club `doute`, `aRemplacer`, `surveillance`, sont facultatifs : une sauvegarde plus ancienne les reçoit à l'ouverture. Si le navigateur est plein, le jeu le dit et la partie continue : il faut alors exporter ou supprimer une carrière.

`habits` (écart avec les habitudes naturelles) et `apprend` (travail en cours) sont gardés par joueur, seulement s'ils existent.

Le format de `codage.js` est figé, sauf la liste des formations, qui s'allonge par la fin ; le 4-6-0, retiré du jeu, s'y lit comme un 4-3-3 sans avant-centre fixe. Pour le changer, augmenter `VERSION` dans `src/interface/noyau/sauvegardes.js` et écrire la migration.
