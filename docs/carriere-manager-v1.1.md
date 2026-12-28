# Carrière du manager V1.1

Bilan du 28 décembre 2026, écrit pour Jerry et sa coéquipière. Point de départ : commit `8e289f0`. **Livrée, pas encore validée.** Rien d'autre n'est engagé avant votre retour. La V1 est décrite dans [son bilan](carriere-manager-v1.md) ; quand les deux diffèrent, celui-ci compte.

## Ce qui change

1. **Patrimoine de départ.** Une étape de plus à la création : sept choix ou un montant libre, avec ce que cela permet. L'argent personnel ne change ni la réputation, ni le recrutement, ni les résultats, ni les caisses d'un club.
2. **Diplômes obligatoires.** Sans diplôme, aucun banc. Chaque diplôme ouvre des clubs, et chaque refus dit lequel il faut.
3. **Financement par le club.** La direction paie tout, paie la moitié, demande une année de contrat en plus ou refuse, avec ses raisons.
4. **Négociations lisibles.** Chaque clause montre l'ancienne valeur, votre demande, la réponse du club et son état.
5. **Avance dans le calendrier.** Un menu à côté de « Continuer », des arrêts expliqués, une pause et une reprise.

## Règles

### Patrimoine et bourse

| Choix                | Montant                                                                          |
| -------------------- | -------------------------------------------------------------------------------- |
| Sans économies       | 0 €                                                                              |
| Départ modeste       | 2 000 €                                                                          |
| Départ confortable   | 20 000 €, suggéré pour un débutant                                               |
| Aisé                 | 150 000 €                                                                        |
| Millionnaire         | 1 000 000 €                                                                      |
| Fortune personnelle  | 10 000 000 €                                                                     |
| Montant personnalisé | Euros entiers, de 0 à mille milliards : la limite où les centimes restent exacts |

Une bourse règle une seule fois ce qui manque pour le diplôme C, sans emploi et sans diplôme. Une ancienne partie ne reçoit aucun complément.

### Diplômes

| Diplôme | Clubs ouverts                                          | Durée   | Prix     |
| ------- | ------------------------------------------------------ | ------- | -------- |
| Aucun   | Aucun                                                  |         |          |
| C       | Petits clubs de deuxième division                      | 3 mois  | 1 500 €  |
| B       | Toute la deuxième division                             | 6 mois  | 5 000 €  |
| A       | Deuxième division et petits clubs de première division | 12 mois | 12 000 € |
| Pro     | Tous les clubs                                         | 18 mois | 25 000 € |

« Petit club » : les 30 % les moins réputés de chaque championnat, fixés pour la saison. Un contrat en cours reste valable. Le club choisi à la création est gardé : la règle compte pour le poste suivant. Un défi n'y est jamais soumis. Une ancienne partie garde son poste et son diplôme.

### Avancer plus loin

| Destination          | Arrivée                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------ |
| Un jour, une semaine | La date plus un ou sept jours                                                              |
| Un mois              | Le même jour du mois suivant, ou son dernier jour : le 31 janvier mène au 28 ou 29 février |
| Une date précise     | De ce jour (aucun jour ne passe) à trois ans                                               |
| Le prochain match    | Le jour de la rencontre, avant le coup d'envoi, même si elle est reportée                  |
| Le diplôme           | Le jour de l'obtention ; la fin d'un module ne compte pas                                  |
| Le mercato           | La prochaine ouverture du marché du club                                                   |

- Les jours passent un par un, par le même chemin que « Continuer ».
- **Arrêts obligatoires** : match à jouer, offre formelle pour un joueur, presse, décision qui bloque, dernier jour pour répondre, fin de saison, perte du club.
- **Alertes au choix**, dans Paramètres, Notifications : dix sont actives au départ. Les résultats des autres clubs et les actualités sont coupés.
- « Pause » garde la destination, « Arrêter » l'oublie. Après un rechargement, un bandeau propose de reprendre ; rien ne repart seul.
- La partie s'enregistre à chaque arrêt et toutes les semaines simulées, si la sauvegarde automatique est active. En cas d'erreur, la journée inachevée n'est pas enregistrée et le jeu dit le dernier jour validé.

## Paramètres à valider

Tous sont dans `src/carriere/manager/reglages.js`, sauf mention contraire.

| Réglage                             | Valeur choisie                                                           | Nom                                    |
| ----------------------------------- | ------------------------------------------------------------------------ | -------------------------------------- |
| Montants rapides et limite          | Tableau ci-dessus                                                        | `PATRIMOINES`, `PATRIMOINE_MAX`        |
| Bourse                              | Ouverte à tous les profils                                               | `BOURSE.origines`                      |
| Train de vie présélectionné         | Économe, 1 200 € par mois                                                | Étape Patrimoine                       |
| Part des petits clubs               | 30 % de chaque championnat                                               | `PETITS_CLUBS`                         |
| Clubs ouverts par diplôme           | Tableau ci-dessus                                                        | `ACCES`                                |
| Financement : part payée si partiel | 50 %                                                                     | `FINANCEMENT.part`                     |
| Financement : note minimale         | 64 pour tout, 56 contre une année de plus, 45 pour la moitié             | `FINANCEMENT.seuils`                   |
| Financement : argent libre du club  | Refus sous 2 fois le prix, moitié au plus sous 4 fois                    | `FINANCEMENT.marge`                    |
| Financement : délais                | Réponse en 3 jours, 14 jours pour choisir, 120 jours avant de redemander | `FINANCEMENT`                          |
| Alertes actives au départ           | Dix sur douze                                                            | `ALERTES`, `src/carriere/alertes.js`   |
| Date la plus lointaine              | Trois ans                                                                | `ANNEES_MAX`, `src/carriere/avance.js` |

## Vérifications

Node 22, Linux, quatre cœurs. « Réussi » veut dire exécuté.

| Point de la mission                                                                   | Observé                                                                                      | Preuve                                   |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Créations à 0, 2 000, 20 000 et 10 M€, montant libre, saisies refusées, retour        | Réussi. 20 000 € donnent 14 900 € au diplôme C                                               | `manager-patrimoine`, essai navigateur   |
| Bourse unique, fortune sans effet à paramètres égaux                                  | Réussi                                                                                       | `manager-patrimoine`                     |
| Aucun club sans diplôme pendant plusieurs mois, veille et jour du C                   | Réussi                                                                                       | `manager-diplomes`                       |
| Cinq niveaux dans les cinq pays, seuil des 30 %, promotions, anciennes parties, défis | Réussi                                                                                       | `manager-diplomes`                       |
| Quatre réponses de financement, fonds insuffisants, changement d'emploi, double clic  | Réussi, sur plusieurs graines                                                                | `manager-financement`                    |
| Quatre états de clause, deuxième tour, refus global, rupture, signature, rechargement | Réussi                                                                                       | `manager-negociation`, essai navigateur  |
| 1er juillet au 1er octobre 2026 avec un club                                          | 92 jours, interrompus en août puis repris : même monde, champ par champ, que jour après jour | `avance`                                 |
| 31 janvier, 29 février, mercato, report, deux faits le même jour, arrêt sur match     | Réussi                                                                                       | `avance`                                 |
| Pause, arrêt, reprise après sauvegarde, erreur en route, double départ                | Réussi                                                                                       | `avance`, parcours navigateur « avance » |
| Ordinateur et mobile, thèmes clair et sombre                                          | Quatre combinaisons parcourues, sans erreur de script ni débordement                         | Essai navigateur                         |

### Temps d'une longue avance

Manager sans club, Chromium sans écran, ordinateur à quatre cœurs, une mesure par ligne. Le temps comprend les reprises automatiques du script.

| Jours | Temps | Avec un processeur ralenti quatre fois |
| ----- | ----- | -------------------------------------- |
| 7     | 0,4 s | 1,6 s                                  |
| 30    | 2,1 s | 9,8 s                                  |
| 90    | 4,9 s | 29,2 s                                 |

La page reprend la main après chaque journée. La plus longue tâche dure 0,2 s, et 1,3 s avec le processeur ralenti : sur un appareil lent, « Pause » peut répondre avec une seconde de retard.

### Non vérifié

Lecteur d'écran, Safari, Firefox, téléphone réel, partie jouée à la main sur plusieurs saisons, vingt saisons de suite avec cette version.

## Sauvegardes

Le format reste la version 3. Tous les champs ajoutés sont facultatifs : une ancienne partie s'ouvre avec les valeurs de départ, sans argent ajouté, et les réglages d'alertes prennent leur valeur par défaut.

| Champ                                                              | Contenu                               | Absent                           |
| ------------------------------------------------------------------ | ------------------------------------- | -------------------------------- |
| `monde.carriere.renegociations`                                    | Dix dernières renégociations en poste | Liste vide                       |
| Tour de négociation : demande, réponse, clauses refusées, patience | Détail clause par clause              | Le tour s'affiche sans le détail |
| Demande de formation : réponse, délai, part du club                | Financement                           | Ancienne réponse gardée          |
| Message : `sujet`                                                  | Alerte concernée                      | Déduit du type du message        |
| `donnees.trajet`                                                   | Avance en pause                       | Aucune avance proposée           |

Une partie enregistrée avec la V1.1 ne doit pas être rouverte dans une version plus ancienne.

## Limites

- Deux onglets ouverts sur la même carrière s'écrasent toujours (A03), et les bonus promis aux joueurs ne sont pas payés (A05).
- Les actualités du monde ne se rangent pas par club : activer cette alerte arrête souvent l'avance.
- « Avancer jusqu'à la prochaine nouvelle », dans Emplois, reste disponible à côté du nouveau menu.
- Une même partie d'essai (`deux-offres`) sert à vérifier les deux tours de négociation ; l'équilibre se juge en jouant.

Hors de cette version : divisions inférieures, règlement réel des diplômes, vacances déléguées, investissements, rachat de club.

## Essayer

Fenêtre de navigation privée conseillée : elle protège vos vraies parties.

### Sans économies, jusqu'à la première négociation

| Étape                                                                    | Résultat attendu                                                                      |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| 1. Nouvelle carrière, « Commencer sans club », identité, profil débutant | L'étape Patrimoine propose 20 000 €                                                   |
| 2. Choisir « Sans économies », puis commencer                            | Le résumé annonce 0 €                                                                 |
| 3. Emplois                                                               | « Aucun diplôme » : aucun club accessible, avec le bouton « Commencer une formation » |
| 4. Formations, Diplôme C, « Payer »                                      | La bourse règle les 1 500 €, une seule fois                                           |
| 5. Flèche à côté de « Continuer », « Jusqu'au diplôme »                  | Arrivée au 1er octobre 2026, 92 jours, « Diplôme C obtenu »                           |
| 6. Même menu, « Un mois », et reprendre à chaque arrêt                   | Un petit club de deuxième division demande un entretien                               |
| 7. Passer l'entretien, puis reprendre l'avance                           | S'il y a une offre, le dossier montre les conditions. Sinon, un autre club vient      |
| 8. « Faire une contre-proposition », changer salaire et durée, envoyer   | Une ligne par clause : acceptée, modifiée, refusée ou inchangée                       |
| 9. Recharger la page, puis « Accepter »                                  | Le tour est toujours là ; le contrat signé reprend exactement les conditions          |

### Débutant millionnaire

Refaire les étapes 1 à 6 avec « Millionnaire ». Attendu : 1 000 000 € au départ, aucune bourse, les mêmes clubs fermés sans diplôme et les mêmes chances qu'à 0 €.

Des parties prêtes à importer s'obtiennent avec `node outils/managerControle.js parties mes-essais`. `formation-partielle` montre une demi-prise en charge à accepter ou refuser, `deux-offres` deux contrats à comparer.
