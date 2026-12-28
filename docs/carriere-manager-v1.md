# Carrière du manager V1

Bilan du 28 décembre 2026, écrit pour Jerry et sa coéquipière. Point de départ : commit `89af6e4`. **Livrée, pas encore validée** : les choix d'équilibre ci-dessous sont des propositions à essayer. Rien d'autre n'est engagé avant votre retour.

La [V1.1](carriere-manager-v1.1.md) a changé depuis le patrimoine de départ, les diplômes (désormais obligatoires), le financement des formations, la négociation et l'avance dans le calendrier.

## Ce qu'on peut faire

Créer un manager (identité, langues, passé, idées), commencer sans club, dans un club modeste, dans le club de son choix ou avec un défi, passer un entretien, négocier un contrat, demander des moyens à sa direction, toucher un salaire, le dépenser (train de vie, agent, formations), perdre ou quitter son poste, vivre sans club et rebondir. Les mandats, les matchs dirigés, les trophées et la réputation suivent la personne.

Deux nouveaux écrans : **Emplois** et **Espace professionnel**. La demande de budget est dans Finances, onglet Direction.

## Exigences, état et test

« Livré » veut dire : jouable à l'écran et couvert par un test. Les tests sont dans `tests/`, sauf mention contraire.

| Exigence                                                                                             | État                 | Test                                                                                              |
| ---------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------- |
| Identité, accents, âge au jour près, cinq passés et un profil confirmé                               | Livré                | `manager-compte` « identité », `manager-ecran` « création »                                       |
| Départs libre, modeste, sans club, défis gardés                                                      | Livré                | `manager-emplois` « premier parcours », « défi » ; parcours navigateur                            |
| Dix compétences, effet visible, progression plafonnée                                                | Livré                | `manager-compte` « compétences », « études »                                                      |
| Huit réputations, motifs affichés, vieillissement, palmarès gardé                                    | Livré                | `manager-compte` « réputation »                                                                   |
| Huit étiquettes justifiées par plusieurs faits                                                       | Livré, peu testé     | `manager-compte` « réputation » pour le principe ; chaque étiquette n'est pas vérifiée            |
| Réputation branchée sur emplois, salaire, pouvoirs, direction, vestiaire, supporters, recrues, staff | Livré                | `manager-compte` « recrue », « demande » ; `manager-emplois` « embauche »                         |
| Demande de moyens : capacité réelle, score, contreparties, report, contrôle à six semaines           | Livré                | `manager-compte` « demande », « condition »                                                       |
| Emplois : raisons des chances, rivaux, trois candidatures, approches, candidature publique           | Livré                | `manager-emplois` « candidature », « embauche »                                                   |
| Entretien en six questions, contradictions refusées, promesses datées                                | Livré                | `manager-emplois` « entretien », « promesses »                                                    |
| Négociation en trois tours, pouvoirs appliqués, budget finançable                                    | Livré                | `manager-emplois` « négociation », « contrat »                                                    |
| Comparer des offres, se servir d'une vraie offre une fois par saison                                 | Livré                | `manager-emplois` « comparer », « deux offres », « renegocier »                                   |
| Avertissement, réunion, échéance, licenciement, démission, arrêt des droits                          | Livré                | `entraineurs`, `manager-compte` « renvoi », `manager-emplois` « deux offres »                     |
| Vie sans club : matchs, carnet, tribune, pause, avance rapide, filet de sécurité                     | Livré                | `manager-emplois` « sans club » (quatre tests), `manager-ecran`                                   |
| Suivre son ancien club                                                                               | Partiel              | Par les pages du club et du championnat ; aucun résumé dédié                                      |
| Argent personnel : prorata, année bissextile, arrondis, journal, rapprochement                       | Livré                | `manager-compte` « mois type », « salaire », « rapprochement »                                    |
| Agent, formations C, B, A, Pro et cinq modules, financement par le club                              | Livré                | `manager-compte` « études », `manager-emplois` « formation payée »                                |
| Langue                                                                                               | Partiel              | Elle compte à l'embauche et dans l'intégration ; les dialogues restent en français                |
| Sauvegardes : migration, copie, export, deux carrières, reprise au milieu d'une décision             | Livré                | `manager-compte` « ancienne sauvegarde », « illisible », « deux carrières » ; parcours navigateur |
| Thèmes clair et sombre, clavier, contraste, 1366 × 768 et 390 × 844                                  | Livré                | Parcours navigateur « contraste » et parcours mobile                                              |
| Sponsors personnels, sélections nationales, staff qui suit le manager                                | Prévu, non construit | [Systèmes liés](systemes-lies.md#points-dintégration-prévus-rien-nest-construit)                  |

Non vérifié : lecteur d'écran, Safari, Firefox, téléphone réel, et une partie jouée à la main sur plusieurs saisons.

## Choix retenus

Tout se règle dans `src/carriere/manager/reglages.js`. Ce sont des hypothèses de jeu, pas des règles réelles.

- **Argent** : 30 % de prélèvement unique et fictif. Frais de vie de 1 200, 2 000, 5 000 ou 15 000 € par mois. Un compte ne passe jamais sous zéro : à court d'argent, on paie ce qu'on peut, l'agent part, il n'y a pas de dette et aucune aide versée.
- **Salaire** : l'annuel divisé par douze, au jour près pour un mois partiel ; l'arrondi est réglé au départ. Le club comptait déjà le coût de son entraîneur dans ses charges : il n'est pas déduit une seconde fois. Indemnités et primes, elles, sortent de sa caisse.
- **Demande de moyens** : 30 % finances, 20 % réputation, 20 % résultats, 10 % relation, 10 % besoin, 10 % usage des aides passées. Un nouvel arrivant est neutre sur le passé. Une incertitude tirée avec la graine s'ajoute ; elle ne change ni au rechargement ni en redemandant. Une demande refusée ne se représente pas avant six mois.
- **Embauche** : la réputation face au niveau du club compte d'abord. Un club de seconde division attendu en bas de tableau écoute plus volontiers un inconnu. Aucun diplôme n'est obligatoire.
- **Sans club** : après six semaines sans dossier, un club propose un entretien, puis une offre ferme au moins trente jours plus tard. Une pause volontaire suspend tout cela.
- **Démission** : le départ est immédiat, sans indemnité ; les jours de préavis non effectués sont retenus sur le compte, dans la limite du solde. Un renvoi verse l'indemnité signée.
- **Orange** : le jeu utilise déjà `#ff4000` partout. Il est gardé à la place de `#F97316`, pour ne pas avoir deux oranges.
- **Thème** : clair par défaut, donc rien ne change pour qui ne touche à rien.

## Mesures

Node 22.24, graine 509, club Barcelona, sauf mention contraire. « Avant » est le commit `89af6e4`.

| Contrôle                                | Avant                                     | Après                                                    |
| --------------------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| `npm test`                              | 254 sur 254                               | 294 sur 294                                              |
| `npm run test:ecran`                    | 31 sur 35, deux fois                      | 37 sur 37, une fois                                      |
| `npm run build`, `npm run format:check` | Réussis                                   | Réussis                                                  |
| `npm run saison`                        | 4 574 matchs, 2,93 buts, mêmes vainqueurs | 4 574 matchs, 2,93 buts, 486 transferts au lieu de 487   |
| `npm run saisons -- 20`                 | Arrêt : la partie se bloque               | Vingt saisons, 91 480 matchs, 2,88 à 3,05 buts par match |
| 200 jours simulés, deux mesures         | 13,0 et 13,2 s                            | 13,3 et 16,4 s                                           |
| Sauvegarde après 200 jours              | 3,322 Mo                                  | 3,329 Mo, dont 6 Ko pour le manager                      |

Les quatre échecs navigateur d'avant étaient des attentes dépassées. Leur disparition n'est pas expliquée avec certitude : la charge de la machine est l'explication la plus probable. Sur vingt saisons, la sauvegarde passe de 3,6 à 11,3 Mo ; presque tout vient des archives du monde. Une seule saison (2040-2041) relève une anomalie : deux joueurs de notre club n'ont pas pu être prolongés, faute de place dans la masse salariale.

### 30 M€ demandés, 400 graines identiques par niveau

`node outils/managerControle.js 400`. Marseille, 20 juillet 2026 : seule la réputation change.

| Le club peut dégager 30 M€ | Accord total | Partiel | Sous condition | Report | Refus  |
| -------------------------- | ------------ | ------- | -------------- | ------ | ------ |
| Réputation 15              | 2,0 %        | 3,8 %   | 13,3 %         | 12,3 % | 68,8 % |
| Réputation 35              | 4,3 %        | 7,5 %   | 24,8 %         | 9,3 %  | 54,3 % |
| Réputation 55              | 7,8 %        | 17,3 %  | 23,8 %         | 12,5 % | 38,8 % |
| Réputation 75              | 19,0 %       | 22,8 %  | 21,8 %         | 9,8 %  | 26,8 % |
| Réputation 90              | 31,3 %       | 24,0 %  | 18,0 %         | 8,8 %  | 18,0 % |
| Réputation 100             | 38,5 %       | 22,8 %  | 18,5 %         | 7,8 %  | 12,5 % |

- Si le club peut dégager 60 M€, l'accord total va de 7,2 % à 65,0 % et le refus de 40,0 % à 3,3 %.
- S'il ne peut dégager que 8 M€, l'accord total est de 0 % à tous les niveaux et la somme obtenue ne dépasse jamais 8 M€.
- Vos repères (12 à 75 % d'accord) ont servi de piste. Le jeu est plus sévère quand 30 M€ vident la réserve du club, proche quand il a de la marge. **À vous de dire si c'est trop dur.**

### Trouver un premier poste

Chance moyenne par poste vacant, sur 300 jours : débutant 3 à 4,5 % (21 % au mieux), entraîneur de jeunes 11 %, adjoint 17 %, confirmé 23 %, légende 48 %. S'y ajoutent environ huit approches en 300 jours.

## Sauvegardes

Le format reste la version 3. Un champ facultatif `carriere` s'ajoute au monde, avec son propre numéro de version. Une ancienne carrière garde club, contrat, parcours et réputation ; son compte commence à zéro, sans salaire rétroactif, et la paie part du jour de l'ouverture. Ouvrir plusieurs fois ne change rien. Une carrière du manager illisible ou plus récente arrête l'ouverture avec une explication, sans toucher à l'original. Vérifié aussi sur une partie créée avec l'ancienne version.

Une partie enregistrée avec cette version ne doit pas être rouverte dans une version plus ancienne du jeu : elle y perdrait la carrière du manager.

## Fichiers touchés

- **Nouveaux** : `src/carriere/manager/` (douze fichiers), `src/interface/pages/emplois.js`, `pages/professionnel.js`, `sources/professionnel.js`, `outils/managerControle.js`, trois fichiers de tests.
- **Reliés** : `monde`, `banc`, `direction`, `marche`, `negociations`, `mandats`, `personnel`, `saisons`, `suites`, `vie`, `defis`, `echanges`, `habitudes`, `recruteur`, `presse/consequences` dans `src/carriere/` ; les sources, les pages et les styles de l'interface.
- **Partagés** : `src/main.js`, `src/donnees/`, `package.json` et le moteur de match n'ont pas changé. `README.md` et `docs/` ont changé.

Deux blocages plus anciens ont été corrigés, car ils arrêtaient la partie :

- le tirage européen impossible au changement de saison (A01 de l'audit) ;
- une finale de barrage de notre club, seule du jour, qui ne désignait aucun vainqueur : la saison ne finissait jamais.

`npm run saisons` accepte aussi une saison où le manager n'a plus de club (A04).

## Risques et anomalies restantes

- **Perte de sauvegarde** : deux onglets ouverts sur la même carrière s'écrasent toujours (A03). N'en garder qu'un.
- **Argent** : aucun doublon trouvé, chaque opération a un identifiant unique. En revanche, les bonus promis à nos joueurs ne sont toujours pas payés (A05), comme avant.
- **Calendrier** : aucun blocage sur vingt saisons d'une seule graine ; d'autres graines ne sont pas vérifiées sur cette durée.
- **Progression** : à zéro euro, on reste employable. Un débutant obtient un entretien, mais il peut échouer et attendre plusieurs semaines.
- **Équilibre** : l'écart de salaire entre un grand club et un club moyen est très fort (4 M€ nets par an à Barcelona, 138 000 € à Reims dans le contrôle). À juger en jouant.

## Essayer en dix à quinze minutes

`npm install`, puis `npm run dev`. Utiliser une fenêtre de navigation privée protège vos vraies parties.

| Étape                                                                                                      | Résultat attendu                                                                                                 |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1. Nouvelle carrière, « Commencer sans club ». Jerry Compère, 12 mars 1990, Jacmel, Haïti, débutant        | Les accents restent ; chaque choix annonce ses conséquences ; solde de 12 000 €                                  |
| 2. Emplois, « Avancer jusqu'à la prochaine nouvelle », plusieurs fois                                      | Le temps passe seul ; un entretien arrive après six semaines au plus, sans candidater                            |
| 3. À l'entretien, choisir le maintien, puis « Trois saisons » ; changer ensuite pour « Une saison suffit » | La contradiction est refusée avec sa raison ; le club répond deux jours après la fin de l'entretien              |
| 4. Si un contrat arrive, demander un peu plus, puis signer. Sinon, avancer encore                          | Le club accepte, contre-propose ou s'agace ; après signature, le mandat apparaît dans Espace professionnel       |
| 5. Espace professionnel, Formations : s'inscrire au diplôme C                                              | 1 500 € sont retirés une seule fois ; les points n'arrivent qu'à la fin                                          |
| 6. Importer `deux-offres.json`, puis Emplois                                                               | Venezia paie 744 k€, Espanyol 496 k€ : la mieux payée est classée dernière. Signer ferme l'autre                 |
| 7. Importer `budget-30-millions.json`, Finances, Direction : demander 30 M€                                | Ce qui aide et ce qui freine avant l'envoi ; réponse motivée quelques jours plus tard ; recharger ne change rien |
| 8. Importer `ultimatum.json`, puis « Continuer » et jouer le match                                         | Renvoi le lendemain, 790 000 € bruts d'indemnité, 553 000 € nets ; l'ancien club ne se commande plus             |
| 9. Dans la même partie, candidater ailleurs, ou prendre une pause                                          | Le parcours garde Marseille ; la pause suspend les propositions                                                  |
| 10. Importer `sans-argent.json` et avancer de deux mois                                                    | Le solde s'arrête à 0 €, sans dette ; un club finit par vous inviter                                             |

### Revoir un événement rare

```bash
node outils/managerControle.js parties mes-essais
```

La commande écrit quatre fichiers dans `mes-essais`. Dans le jeu : Continuer une carrière, Importer. Chaque fichier s'ajoute comme une carrière « Essai » et ne remplace rien. Même graine, même situation. Tout le reste (promesse tenue ou rompue, offre périmée, prime, démission) se rejoue avec `node --test tests/manager-emplois.test.js tests/manager-compte.test.js`.

## Retours à remplir

Une ligne par remarque. La colonne « Décision » reste à vous.

| Situation | Action | Attendu | Constaté | Gravité | Décision | Test de non-régression |
| --------- | ------ | ------- | -------- | ------- | -------- | ---------------------- |
|           |        |         |          |         |          |                        |
|           |        |         |          |         |          |                        |
|           |        |         |          |         |          |                        |
|           |        |         |          |         |          |                        |
|           |        |         |          |         |          |                        |
