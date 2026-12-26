# Dictionnaire des données

Généré par `npm run data:report` à partir de `src/donnees/schemas/`. Un champ inconnu vaut `null`. Les montants sont des entiers en centimes de la devise indiquée. Les notes vont de 0 à 100.

- `verified` : Information réelle, rattachée à une source identifiée
- `calculated` : Information calculée par notre système à partir de données réelles
- `estimated` : Estimation fondée sur des éléments disponibles
- `simulated` : Paramètre généré pour la simulation, fictif
- `unknown` : Information indisponible

## joueur (146 champs)

| Champ                                            | Type                   | Statut attendu | Description                                                                                          |
| ------------------------------------------------ | ---------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                                             | id:joueur, obligatoire | calculated     | Identifiant permanent                                                                                |
| `idsExternes`                                    | objet                  | verified       | Identifiants dans les autres sources                                                                 |
| `clubActuelId`                                   | id:club                | verified       | Club dans lequel il évolue, prêt compris                                                             |
| `clubProprietaireId`                             | id:club                | verified       | Club propriétaire                                                                                    |
| `enPret`                                         | booleen                | verified       | En prêt hors de son club propriétaire                                                                |
| `championnatActuelId`                            | id:championnat         | calculated     | Championnat du club actuel                                                                           |
| `division`                                       | entier                 | calculated     | Niveau du championnat dans son pays                                                                  |
| `contratActuelId`                                | id:contrat             | calculated     | Contrat en cours                                                                                     |
| `identite.prenom`                                | texte                  | verified       | Prénom                                                                                               |
| `identite.deuxiemePrenom`                        | texte                  | verified       | Deuxième prénom                                                                                      |
| `identite.nom`                                   | texte                  | verified       | Nom de famille                                                                                       |
| `identite.nomComplet`                            | texte                  | verified       | Nom complet                                                                                          |
| `identite.nomUsuel`                              | texte, obligatoire     | verified       | Nom usuel, affiché dans le jeu                                                                       |
| `identite.nomMaillot`                            | texte                  | verified       | Nom affiché sur le maillot                                                                           |
| `identite.surnom`                                | texte                  | verified       | Surnom officiel                                                                                      |
| `identite.dateNaissance`                         | date                   | verified       | Date de naissance, seule donnée de référence pour l'âge                                              |
| `identite.villeNaissance`                        | texte                  | verified       | Ville de naissance                                                                                   |
| `identite.regionNaissance`                       | texte                  | verified       | Région de naissance                                                                                  |
| `identite.paysNaissance`                         | pays                   | verified       | Pays de naissance                                                                                    |
| `identite.nationalites`                          | liste:pays             | verified       | Nationalités, la principale en premier                                                               |
| `identite.origines`                              | liste:pays             | verified       | Origines familiales, seulement si elles sont publiquement documentées                                |
| `identite.langues`                               | liste:texte            | verified       | Langues parlées documentées                                                                          |
| `identite.tailleCm`                              | entier (140 à 220)     | verified       | Taille en centimètres                                                                                |
| `identite.poidsKg`                               | entier (45 à 130)      | verified       | Poids en kilogrammes                                                                                 |
| `identite.piedFort`                              | texte                  | verified       | Pied dominant : D, G ou B (les deux) : D, G, B                                                       |
| `identite.statutProfessionnel`                   | texte                  | verified       | Statut : professionnel, jeune, retraite, libre                                                       |
| `identite.dateDebutPro`                          | date                   | verified       | Débuts professionnels                                                                                |
| `identite.dateRetraite`                          | date                   | verified       | Date de retraite                                                                                     |
| `international.selectionActuelle`                | pays                   | verified       | Sélection nationale A actuelle                                                                       |
| `international.selectionsAdmissibles`            | liste:pays             | verified       | Nationalités sportives admissibles documentées                                                       |
| `international.historique`                       | objet                  | verified       | Sélections successives : { A: […], jeunes: […] }, avec années, matchs et buts                        |
| `international.nombreSelections`                 | entier (0 à 250)       | verified       | Sélections en équipe A                                                                               |
| `international.nombreButs`                       | entier (0 à 160)       | verified       | Buts en équipe A                                                                                     |
| `international.premiereSelection`                | date                   | verified       | Première sélection A                                                                                 |
| `international.premierBut`                       | date                   | verified       | Premier but international A                                                                          |
| `international.capitaine`                        | booleen                | verified       | Capitaine de la sélection                                                                            |
| `international.retraiteInternationale`           | date                   | verified       | Retraite internationale                                                                              |
| `international.competitions`                     | liste:texte            | verified       | Compétitions internationales disputées                                                               |
| `profilSportif.numero`                           | entier (1 à 99)        | verified       | Numéro de maillot                                                                                    |
| `profilSportif.postePrincipal`                   | texte                  | verified       | Poste principal                                                                                      |
| `profilSportif.postesSecondaires`                | liste:texte            | verified       | Postes secondaires                                                                                   |
| `profilSportif.maitrisePostes`                   | objet                  | estimated      | Maîtrise de chaque poste sur 100                                                                     |
| `profilSportif.rolesPreferes`                    | liste:texte            | estimated      | Rôles tactiques préférés                                                                             |
| `profilSportif.styles`                           | liste:texte            | estimated      | Styles de jeu                                                                                        |
| `profilSportif.mauvaisPied`                      | note                   | estimated      | Qualité du mauvais pied                                                                              |
| `profilSportif.gestesTechniques`                 | note                   | estimated      | Qualité des gestes techniques                                                                        |
| `profilSportif.statutEffectif`                   | texte                  | estimated      | Statut dans l'effectif : cadre, titulaire, rotation, remplacant, espoir                              |
| `profilSportif.capitaine`                        | booleen                | verified       | Capitaine du club                                                                                    |
| `profilSportif.niveauGeneral`                    | note                   | estimated      | Niveau actuel au poste principal                                                                     |
| `profilSportif.niveauxParPoste`                  | objet                  | estimated      | Niveau à chaque poste sur 100                                                                        |
| `profilSportif.confianceNiveau`                  | nombre (0 à 1)         | calculated     | Confiance dans la note, de 0 à 1                                                                     |
| `profilSportif.potentiel`                        | note                   | estimated      | Potentiel estimé                                                                                     |
| `profilSportif.potentielMin`                     | note                   | estimated      | Potentiel minimum                                                                                    |
| `profilSportif.potentielMax`                     | note                   | estimated      | Potentiel maximum                                                                                    |
| `profilSportif.margeProgression`                 | nombre                 | calculated     | Potentiel moins niveau actuel                                                                        |
| `profilSportif.developpement`                    | texte                  | simulated      | Type de courbe : precoce, regulier, tardif                                                           |
| `profilSportif.ageMaturite`                      | entier                 | simulated      | Âge de maturité sportive estimé                                                                      |
| `profilSportif.ageDeclin`                        | entier                 | simulated      | Âge estimé du début du déclin                                                                        |
| `profilSportif.ageRetraite`                      | entier                 | simulated      | Âge prévisionnel de la retraite                                                                      |
| `profilSportif.reputationLocale`                 | note                   | estimated      | Réputation locale                                                                                    |
| `profilSportif.reputationNationale`              | note                   | estimated      | Réputation nationale                                                                                 |
| `profilSportif.reputationInternationale`         | note                   | estimated      | Réputation internationale                                                                            |
| `profilSportif.editionsWikipedia`                | entier                 | verified       | Nombre d'éditions de Wikipédia qui lui consacrent un article (notoriété)                             |
| `profilSportif.formeAuClub`                      | booleen                | calculated     | Formé au club                                                                                        |
| `profilSportif.formeAuPays`                      | booleen                | calculated     | Formé dans le pays du club                                                                           |
| `valeur.marchande`                               | montant                | verified       | Valeur marchande publiée (centimes, voir devise)                                                     |
| `valeur.maximale`                                | montant                | verified       | Valeur marchande maximale atteinte (centimes, voir devise)                                           |
| `valeur.dateValorisation`                        | date                   | verified       | Date de la valeur marchande                                                                          |
| `valeur.devise`                                  | texte                  | verified       | Devise d'origine                                                                                     |
| `valeur.historique`                              | liste:objet            | verified       | Valeurs marchandes publiées successives : [{ date, montant }]                                        |
| `valeur.demandee`                                | montant                | verified       | Prix demandé par le club (centimes, voir devise)                                                     |
| `valeur.estimeeMoteur`                           | montant                | estimated      | Valeur estimée par le moteur économique du jeu (centimes, voir devise)                               |
| `caracteristiques.physiques.vitesse`             | note                   | estimated      | Vitesse                                                                                              |
| `caracteristiques.physiques.acceleration`        | note                   | estimated      | Accélération                                                                                         |
| `caracteristiques.physiques.endurance`           | note                   | estimated      | Endurance                                                                                            |
| `caracteristiques.physiques.force`               | note                   | estimated      | Force physique                                                                                       |
| `caracteristiques.physiques.agilite`             | note                   | estimated      | Agilité                                                                                              |
| `caracteristiques.physiques.equilibre`           | note                   | estimated      | Équilibre                                                                                            |
| `caracteristiques.physiques.detente`             | note                   | estimated      | Détente verticale                                                                                    |
| `caracteristiques.physiques.coordination`        | note                   | estimated      | Coordination                                                                                         |
| `caracteristiques.physiques.explosivite`         | note                   | estimated      | Explosivité                                                                                          |
| `caracteristiques.physiques.recuperation`        | note                   | estimated      | Récupération physique                                                                                |
| `caracteristiques.techniques.finition`           | note                   | estimated      | Finition                                                                                             |
| `caracteristiques.techniques.puissanceFrappe`    | note                   | estimated      | Puissance de frappe                                                                                  |
| `caracteristiques.techniques.tirsLoin`           | note                   | estimated      | Tirs de loin                                                                                         |
| `caracteristiques.techniques.volees`             | note                   | estimated      | Volées                                                                                               |
| `caracteristiques.techniques.dribble`            | note                   | estimated      | Dribble                                                                                              |
| `caracteristiques.techniques.controle`           | note                   | estimated      | Contrôle du ballon                                                                                   |
| `caracteristiques.techniques.passesCourtes`      | note                   | estimated      | Passes courtes                                                                                       |
| `caracteristiques.techniques.passesLongues`      | note                   | estimated      | Passes longues                                                                                       |
| `caracteristiques.techniques.centres`            | note                   | estimated      | Centres                                                                                              |
| `caracteristiques.techniques.effet`              | note                   | estimated      | Effet du ballon                                                                                      |
| `caracteristiques.techniques.tete`               | note                   | estimated      | Jeu de tête                                                                                          |
| `caracteristiques.techniques.technique`          | note                   | estimated      | Technique générale                                                                                   |
| `caracteristiques.techniques.coupsFrancs`        | note                   | estimated      | Coups francs                                                                                         |
| `caracteristiques.techniques.penaltys`           | note                   | estimated      | Penaltys                                                                                             |
| `caracteristiques.techniques.corners`            | note                   | estimated      | Corners                                                                                              |
| `caracteristiques.techniques.touchesLongues`     | note                   | estimated      | Touches longues                                                                                      |
| `caracteristiques.techniques.taclesDebout`       | note                   | estimated      | Tacles debout                                                                                        |
| `caracteristiques.techniques.taclesGlisses`      | note                   | estimated      | Tacles glissés                                                                                       |
| `caracteristiques.techniques.marquage`           | note                   | estimated      | Marquage                                                                                             |
| `caracteristiques.techniques.interceptions`      | note                   | estimated      | Interceptions                                                                                        |
| `caracteristiques.mentales.vision`               | note                   | estimated      | Vision du jeu                                                                                        |
| `caracteristiques.mentales.intelligenceTactique` | note                   | estimated      | Intelligence tactique                                                                                |
| `caracteristiques.mentales.anticipation`         | note                   | estimated      | Anticipation                                                                                         |
| `caracteristiques.mentales.decision`             | note                   | estimated      | Prise de décision                                                                                    |
| `caracteristiques.mentales.sangFroid`            | note                   | estimated      | Sang-froid                                                                                           |
| `caracteristiques.mentales.concentration`        | note                   | estimated      | Concentration                                                                                        |
| `caracteristiques.mentales.placementDefensif`    | note                   | estimated      | Placement défensif                                                                                   |
| `caracteristiques.mentales.appels`               | note                   | estimated      | Appels de balle                                                                                      |
| `caracteristiques.mentales.creativite`           | note                   | estimated      | Créativité                                                                                           |
| `caracteristiques.mentales.leadership`           | note                   | estimated      | Leadership                                                                                           |
| `caracteristiques.mentales.determination`        | note                   | estimated      | Détermination                                                                                        |
| `caracteristiques.mentales.courage`              | note                   | estimated      | Courage                                                                                              |
| `caracteristiques.mentales.agressivite`          | note                   | estimated      | Agressivité sportive                                                                                 |
| `caracteristiques.mentales.collectif`            | note                   | estimated      | Collectif                                                                                            |
| `caracteristiques.mentales.discipline`           | note                   | estimated      | Discipline tactique                                                                                  |
| `caracteristiques.mentales.reactivite`           | note                   | estimated      | Réactivité                                                                                           |
| `caracteristiques.gardien.reflexes`              | note                   | estimated      | Réflexes                                                                                             |
| `caracteristiques.gardien.priseBalle`            | note                   | estimated      | Prise de balle                                                                                       |
| `caracteristiques.gardien.plongeon`              | note                   | estimated      | Plongeon                                                                                             |
| `caracteristiques.gardien.placement`             | note                   | estimated      | Placement                                                                                            |
| `caracteristiques.gardien.sortiesAeriennes`      | note                   | estimated      | Sorties aériennes                                                                                    |
| `caracteristiques.gardien.unContreUn`            | note                   | estimated      | Un contre un                                                                                         |
| `caracteristiques.gardien.degagement`            | note                   | estimated      | Dégagement                                                                                           |
| `caracteristiques.gardien.relanceMain`           | note                   | estimated      | Relance à la main                                                                                    |
| `caracteristiques.gardien.jeuPied`               | note                   | estimated      | Jeu au pied                                                                                          |
| `caracteristiques.gardien.communication`         | note                   | estimated      | Communication                                                                                        |
| `caracteristiques.gardien.arretPenaltys`         | note                   | estimated      | Arrêt des penaltys                                                                                   |
| `caracteristiques.gardien.sortiesHorsSurface`    | note                   | estimated      | Sorties hors surface                                                                                 |
| `personnaliteSimulee.ambition`                   | note                   | simulated      | Ambition                                                                                             |
| `personnaliteSimulee.professionnalisme`          | note                   | simulated      | Professionnalisme                                                                                    |
| `personnaliteSimulee.fidelite`                   | note                   | simulated      | Fidélité                                                                                             |
| `personnaliteSimulee.adaptabilite`               | note                   | simulated      | Adaptabilité                                                                                         |
| `personnaliteSimulee.regularite`                 | note                   | simulated      | Régularité                                                                                           |
| `personnaliteSimulee.resistancePression`         | note                   | simulated      | Résistance à la pression                                                                             |
| `personnaliteSimulee.grandsMatchs`               | note                   | simulated      | Performance dans les grands matchs                                                                   |
| `personnaliteSimulee.apprentissage`              | note                   | simulated      | Capacité d'apprentissage                                                                             |
| `personnaliteSimulee.attachementClub`            | note                   | simulated      | Attachement au club                                                                                  |
| `personnaliteSimulee.integrationGroupe`          | note                   | simulated      | Intégration au groupe                                                                                |
| `personnaliteSimulee.gout`                       | note                   | simulated      | Goût de la compétition                                                                               |
| `personnaliteSimulee.reactionCritiques`          | note                   | simulated      | Réaction aux critiques                                                                               |
| `metadonnees.versionSchema`                      | entier                 | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation`                  | date                   | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`                            | liste:texte            | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`                         | objet                  | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## etatJoueur (21 champs)

| Champ                  | Type           | Statut attendu | Description                                           |
| ---------------------- | -------------- | -------------- | ----------------------------------------------------- |
| `condition`            | note           | simulated      | Condition physique                                    |
| `energie`              | note           | simulated      | Énergie                                               |
| `fatigue`              | note           | simulated      | Fatigue                                               |
| `moral`                | note           | simulated      | Moral                                                 |
| `confiance`            | note           | simulated      | Confiance                                             |
| `forme`                | note           | simulated      | Forme actuelle                                        |
| `rythme`               | note           | simulated      | Rythme de compétition                                 |
| `satisfactionClub`     | note           | simulated      | Satisfaction au club                                  |
| `satisfactionSalaire`  | note           | simulated      | Satisfaction salariale                                |
| `satisfactionTempsJeu` | note           | simulated      | Satisfaction du temps de jeu                          |
| `relationEntraineur`   | note           | simulated      | Relation avec l'entraîneur                            |
| `cohesion`             | note           | simulated      | Cohésion avec l'équipe                                |
| `chargeEntrainement`   | note           | simulated      | Charge d'entraînement                                 |
| `volonteProlonger`     | note           | simulated      | Volonté de prolonger                                  |
| `progression`          | nombre         | simulated      | Progression individuelle depuis le début de la saison |
| `disponible`           | booleen        | simulated      | Disponible pour jouer                                 |
| `blessure`             | objet          | simulated      | Blessure simulée en cours : { type, debut, retour }   |
| `indisponibleJusquau`  | date           | simulated      | Fin d'indisponibilité                                 |
| `matchsSuspension`     | entier (0 à …) | simulated      | Matchs de suspension à purger                         |
| `cartonsJaunes`        | entier (0 à …) | simulated      | Cartons jaunes accumulés                              |
| `demandeTransfert`     | booleen        | simulated      | Demande de transfert                                  |

## club (64 champs)

| Champ                                     | Type                 | Statut attendu | Description                                                                                          |
| ----------------------------------------- | -------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                                      | id:club, obligatoire | calculated     | Identifiant permanent                                                                                |
| `idsExternes`                             | objet                | verified       | Identifiants dans les autres sources                                                                 |
| `identite.nomOfficiel`                    | texte                | verified       | Nom officiel                                                                                         |
| `identite.nomCourt`                       | texte, obligatoire   | verified       | Nom court, affiché dans le jeu                                                                       |
| `identite.abreviation`                    | texte                | calculated     | Abréviation de trois lettres                                                                         |
| `identite.surnoms`                        | liste:texte          | verified       | Surnoms                                                                                              |
| `identite.pays`                           | pays, obligatoire    | verified       | Pays                                                                                                 |
| `identite.ville`                          | texte                | verified       | Ville                                                                                                |
| `identite.region`                         | texte                | verified       | Région                                                                                               |
| `identite.dateFondation`                  | date                 | verified       | Fondation (année seule possible)                                                                     |
| `identite.siteOfficiel`                   | texte                | verified       | Site officiel                                                                                        |
| `championnatActuelId`                     | id:championnat       | calculated     | Championnat de la saison de référence                                                                |
| `division`                                | entier               | calculated     | Niveau dans la pyramide nationale                                                                    |
| `couleurs.domicile`                       | objet                | verified       | Tenue principale { maillot, short, bas } en #rrggbb                                                  |
| `couleurs.exterieur`                      | objet                | verified       | Tenue extérieure                                                                                     |
| `couleurs.troisieme`                      | objet                | verified       | Troisième tenue                                                                                      |
| `rivalites`                               | liste:id:club        | verified       | Clubs rivaux                                                                                         |
| `partenaires`                             | liste:id:club        | verified       | Clubs partenaires                                                                                    |
| `historiqueDivisions`                     | objet                | verified       | Par saison : championnat et classement                                                               |
| `palmares`                                | objet                | verified       | Titres : compétition → saisons                                                                       |
| `ressources`                              | objet                | verified       | Références vers des ressources graphiques non téléchargées                                           |
| `stadeId`                                 | id:stade             | verified       | Stade                                                                                                |
| `infrastructures.centreEntrainement`      | texte                | verified       | Nom du centre d'entraînement                                                                         |
| `infrastructures.niveauEntrainement`      | note                 | simulated      | Centre d'entraînement                                                                                |
| `infrastructures.niveauFormation`         | note                 | simulated      | Qualité de la formation                                                                              |
| `infrastructures.niveauMedical`           | note                 | simulated      | Installations médicales                                                                              |
| `infrastructures.niveauRecrutement`       | note                 | simulated      | Qualité du recrutement                                                                               |
| `infrastructures.affluenceMoyenne`        | entier               | verified       | Affluence moyenne publiée                                                                            |
| `financesPubliees.exercice`               | texte                | verified       | Exercice des chiffres publiés                                                                        |
| `financesPubliees.devise`                 | texte                | verified       | Devise d'origine                                                                                     |
| `financesPubliees.revenus`                | montant              | verified       | Revenus annuels (centimes, voir devise)                                                              |
| `financesPubliees.depenses`               | montant              | verified       | Dépenses annuelles (centimes, voir devise)                                                           |
| `financesPubliees.dettes`                 | montant              | verified       | Dettes (centimes, voir devise)                                                                       |
| `financesPubliees.masseSalariale`         | montant              | verified       | Masse salariale (centimes, voir devise)                                                              |
| `financesSimulees.budgetTransferts`       | montant              | simulated      | Budget de transferts (centimes, voir devise)                                                         |
| `financesSimulees.budgetSalarial`         | montant              | simulated      | Budget salarial annuel (centimes, voir devise)                                                       |
| `financesSimulees.masseSalariale`         | montant              | simulated      | Masse salariale annuelle (centimes, voir devise)                                                     |
| `financesSimulees.tresorerie`             | montant              | simulated      | Trésorerie (centimes, voir devise)                                                                   |
| `financesSimulees.revenus`                | montant              | simulated      | Revenus annuels (centimes, voir devise)                                                              |
| `financesSimulees.depenses`               | montant              | simulated      | Dépenses annuelles (centimes, voir devise)                                                           |
| `financesSimulees.billetterie`            | montant              | simulated      | Revenus de billetterie (centimes, voir devise)                                                       |
| `financesSimulees.droitsTele`             | montant              | simulated      | Droits télévisés (centimes, voir devise)                                                             |
| `financesSimulees.commercial`             | montant              | simulated      | Revenus commerciaux (centimes, voir devise)                                                          |
| `financesSimulees.sponsoring`             | montant              | simulated      | Sponsoring (centimes, voir devise)                                                                   |
| `financesSimulees.dettes`                 | montant              | simulated      | Dettes (centimes, voir devise)                                                                       |
| `financesSimulees.valeurEffectif`         | montant              | estimated      | Valeur totale de l'effectif selon le moteur économique (centimes, voir devise)                       |
| `financesSimulees.situation`              | texte                | simulated      | Situation financière : fragile, stable, solide, riche                                                |
| `financesSimulees.capaciteInvestissement` | note                 | simulated      | Capacité d'investissement                                                                            |
| `sportif.entraineurId`                    | id:entraineur        | verified       | Entraîneur principal                                                                                 |
| `sportif.staff`                           | liste:texte          | verified       | Autres membres du staff                                                                              |
| `sportif.capitaines`                      | liste:id:joueur      | verified       | Capitaines                                                                                           |
| `sportif.formation`                       | texte                | simulated      | Formation préférentielle                                                                             |
| `sportif.style`                           | texte                | simulated      | Style de jeu : possession, pressing, equilibre, contre, direct                                       |
| `sportif.objectif`                        | texte                | simulated      | Objectif sportif                                                                                     |
| `sportif.politiqueRecrutement`            | texte                | simulated      | Politique de recrutement                                                                             |
| `sportif.importanceJeunes`                | note                 | simulated      | Importance donnée aux jeunes                                                                         |
| `sportif.niveauEquipe`                    | note                 | calculated     | Niveau général de l'équipe                                                                           |
| `sportif.indiceForce`                     | nombre               | calculated     | Force calculée sur les résultats réels des dernières saisons, sur 100                                |
| `sportif.reputationNationale`             | note                 | estimated      | Réputation nationale                                                                                 |
| `sportif.reputationInternationale`        | note                 | estimated      | Réputation internationale                                                                            |
| `metadonnees.versionSchema`               | entier               | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation`           | date                 | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`                     | liste:texte          | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`                  | objet                | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## stade (17 champs)

| Champ                           | Type                  | Statut attendu | Description                                                                                          |
| ------------------------------- | --------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                            | id:stade, obligatoire | calculated     | Identifiant permanent                                                                                |
| `idsExternes`                   | objet                 | verified       | Identifiants dans les autres sources                                                                 |
| `nom`                           | texte, obligatoire    | verified       | Nom du stade                                                                                         |
| `ville`                         | texte                 | verified       | Ville                                                                                                |
| `pays`                          | pays                  | verified       | Pays                                                                                                 |
| `capacite`                      | entier (100 à 200000) | verified       | Capacité                                                                                             |
| `ouverture`                     | date                  | verified       | Date ou année d'ouverture                                                                            |
| `longueurM`                     | nombre (85 à 125)     | verified       | Longueur du terrain en mètres                                                                        |
| `largeurM`                      | nombre (45 à 95)      | verified       | Largeur du terrain en mètres                                                                         |
| `pelouse`                       | texte                 | verified       | Type de pelouse                                                                                      |
| `proprietaire`                  | texte                 | verified       | Propriétaire                                                                                         |
| `latitude`                      | nombre                | verified       | Latitude                                                                                             |
| `longitude`                     | nombre                | verified       | Longitude                                                                                            |
| `metadonnees.versionSchema`     | entier                | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation` | date                  | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`           | liste:texte           | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`        | objet                 | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## entraineur (33 champs)

| Champ                           | Type                       | Statut attendu | Description                                                                                          |
| ------------------------------- | -------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                            | id:entraineur, obligatoire | calculated     | Identifiant permanent                                                                                |
| `idsExternes`                   | objet                      | verified       | Identifiants dans les autres sources                                                                 |
| `joueurId`                      | id:joueur                  | calculated     | Fiche de joueur de la même personne, si elle existe                                                  |
| `identite.nomUsuel`             | texte, obligatoire         | verified       | Nom usuel                                                                                            |
| `identite.nomComplet`           | texte                      | verified       | Nom complet                                                                                          |
| `identite.dateNaissance`        | date                       | verified       | Date de naissance, seule donnée de référence pour l'âge                                              |
| `identite.villeNaissance`       | texte                      | verified       | Ville de naissance                                                                                   |
| `identite.nationalites`         | liste:pays                 | verified       | Nationalités                                                                                         |
| `clubActuelId`                  | id:club                    | verified       | Club actuel                                                                                          |
| `interim`                       | booleen                    | verified       | Entraîneur par intérim                                                                               |
| `dateDebutContrat`              | date                       | verified       | Prise de fonction                                                                                    |
| `dateFinContrat`                | date                       | verified       | Fin de contrat                                                                                       |
| `historique`                    | objet                      | verified       | Clubs entraînés : { clubs: [{ nom, clubId, debut, fin }] }                                           |
| `anneesExperience`              | entier (0 à …)             | calculated     | Années depuis le premier poste d'entraîneur principal                                                |
| `palmares`                      | objet                      | verified       | Titres : compétition → saisons                                                                       |
| `formation`                     | texte                      | simulated      | Formation tactique préférée                                                                          |
| `style`                         | texte                      | simulated      | Style de jeu                                                                                         |
| `reputation`                    | note                       | estimated      | Réputation                                                                                           |
| `editionsWikipedia`             | entier                     | verified       | Nombre d'éditions de Wikipédia qui lui consacrent un article (notoriété)                             |
| `qualites.tactique`             | note                       | simulated      | Compétence tactique                                                                                  |
| `qualites.gestionHumaine`       | note                       | simulated      | Gestion humaine                                                                                      |
| `qualites.developpementJeunes`  | note                       | simulated      | Développement des jeunes                                                                             |
| `qualites.recrutement`          | note                       | simulated      | Recrutement                                                                                          |
| `qualites.adaptabilite`         | note                       | simulated      | Adaptabilité                                                                                         |
| `qualites.motivation`           | note                       | simulated      | Motivation                                                                                           |
| `qualites.gestionGroupe`        | note                       | simulated      | Gestion de groupe                                                                                    |
| `qualites.offensif`             | note                       | simulated      | Capacité offensive                                                                                   |
| `qualites.defensif`             | note                       | simulated      | Capacité défensive                                                                                   |
| `qualites.preparationPhysique`  | note                       | simulated      | Préparation physique                                                                                 |
| `metadonnees.versionSchema`     | entier                     | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation` | date                       | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`           | liste:texte                | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`        | objet                      | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## championnat (12 champs)

| Champ                           | Type                        | Statut attendu | Description                                                                                          |
| ------------------------------- | --------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                            | id:championnat, obligatoire | calculated     | Identifiant permanent                                                                                |
| `idsExternes`                   | objet                       | verified       | Identifiants dans les autres sources                                                                 |
| `nomOfficiel`                   | texte, obligatoire          | verified       | Nom officiel                                                                                         |
| `nomCourt`                      | texte, obligatoire          | verified       | Nom court                                                                                            |
| `pays`                          | pays, obligatoire           | verified       | Pays                                                                                                 |
| `niveau`                        | entier (1 à 12)             | verified       | Niveau dans la pyramide nationale                                                                    |
| `jouable`                       | booleen                     | calculated     | Fait partie du périmètre jouable                                                                     |
| `reputation`                    | note                        | estimated      | Réputation du championnat                                                                            |
| `metadonnees.versionSchema`     | entier                      | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation` | date                        | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`           | liste:texte                 | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`        | objet                       | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## edition (24 champs)

| Champ                           | Type                        | Statut attendu | Description                                                                                          |
| ------------------------------- | --------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `championnatId`                 | id:championnat, obligatoire | calculated     | Championnat                                                                                          |
| `saison`                        | saison, obligatoire         | verified       | Saison                                                                                               |
| `clubs`                         | liste:id:club, obligatoire  | verified       | Clubs participants                                                                                   |
| `nombreEquipes`                 | entier                      | verified       | Nombre d'équipes prévu par le règlement                                                              |
| `nombreJournees`                | entier                      | verified       | Nombre de journées                                                                                   |
| `dateDebut`                     | date                        | verified       | Première journée                                                                                     |
| `dateFin`                       | date                        | verified       | Dernière journée                                                                                     |
| `format`                        | texte                       | verified       | Format : aller-retour                                                                                |
| `points`                        | objet                       | verified       | Barème { victoire, nul, defaite }                                                                    |
| `departage`                     | liste:texte                 | verified       | Critères de départage, dans l'ordre                                                                  |
| `promotions`                    | objet                       | verified       | { directes, barrages, vers }                                                                         |
| `relegations`                   | objet                       | verified       | { directes, barrages, vers }                                                                         |
| `barrages`                      | texte                       | verified       | Déroulement des barrages                                                                             |
| `qualificationsEuropeennes`     | objet                       | verified       | Places européennes de base : compétition → rangs                                                     |
| `transferts`                    | objet                       | verified       | Périodes de transferts : { ete: [debut, fin], hiver: [debut, fin] }                                  |
| `inscription`                   | objet                       | verified       | Règles d'inscription : { max, plus21, formesLocalement, texte }                                      |
| `remplacements`                 | entier (3 à 6)              | verified       | Remplacements autorisés                                                                              |
| `discipline`                    | objet                       | verified       | Seuils de suspension                                                                                 |
| `primes`                        | montant                     | verified       | Primes financières (centimes, voir devise)                                                           |
| `classement`                    | objet                       | calculated     | Classement calculé sur les résultats collectés                                                       |
| `metadonnees.versionSchema`     | entier                      | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation` | date                        | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`           | liste:texte                 | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`        | objet                       | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## contrat (32 champs)

| Champ                           | Type                    | Statut attendu | Description                                                                                          |
| ------------------------------- | ----------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                            | id:contrat, obligatoire | calculated     | Identifiant permanent                                                                                |
| `joueurId`                      | id:joueur, obligatoire  | calculated     | Joueur                                                                                               |
| `clubId`                        | id:club, obligatoire    | verified       | Club employeur                                                                                       |
| `clubPretId`                    | id:club                 | verified       | Club d'accueil en cas de prêt                                                                        |
| `type`                          | texte                   | verified       | Type : professionnel, jeune, pret                                                                    |
| `dateSignature`                 | date                    | verified       | Signature                                                                                            |
| `dateDebut`                     | date                    | verified       | Début (année seule possible)                                                                         |
| `dateExpiration`                | date                    | verified       | Expiration ; la durée restante est calculée à partir de la date du jeu                               |
| `finPret`                       | date                    | verified       | Fin du prêt                                                                                          |
| `salaireHebdo`                  | montant                 | verified       | Salaire hebdomadaire publié (centimes, voir devise)                                                  |
| `salaireAnnuel`                 | montant                 | verified       | Salaire annuel publié (centimes, voir devise)                                                        |
| `salaireHebdoEstime`            | montant                 | simulated      | Salaire hebdomadaire supposé pour l'équilibrage du jeu (centimes, voir devise)                       |
| `devise`                        | texte                   | verified       | Devise d'origine des montants                                                                        |
| `primeSignature`                | montant                 | verified       | Prime à la signature (centimes, voir devise)                                                         |
| `primePresence`                 | montant                 | verified       | Prime de présence (centimes, voir devise)                                                            |
| `primeBut`                      | montant                 | verified       | Prime de but (centimes, voir devise)                                                                 |
| `primePasse`                    | montant                 | verified       | Prime de passe décisive (centimes, voir devise)                                                      |
| `primePerformance`              | montant                 | verified       | Prime de performance (centimes, voir devise)                                                         |
| `primeFidelite`                 | montant                 | verified       | Prime de fidélité (centimes, voir devise)                                                            |
| `clauseLiberatoire`             | montant                 | verified       | Clause libératoire (centimes, voir devise)                                                           |
| `clauseRelegation`              | texte                   | verified       | Clause de relégation                                                                                 |
| `clausePromotion`               | texte                   | verified       | Clause de promotion                                                                                  |
| `optionProlongation`            | texte                   | verified       | Option de prolongation                                                                               |
| `optionAchat`                   | montant                 | verified       | Option d'achat d'un prêt (centimes, voir devise)                                                     |
| `pourcentageRevente`            | nombre (0 à 100)        | verified       | Pourcentage à la revente                                                                             |
| `agent`                         | texte                   | verified       | Agent sportif                                                                                        |
| `statut`                        | texte                   | calculated     | Statut contractuel : en cours, expire, echeance inconnue                                             |
| `statutMarche`                  | texte                   | simulated      | Statut sur le marché des transferts : non transferable, a l ecoute, transferable, pretable           |
| `metadonnees.versionSchema`     | entier                  | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation` | date                    | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`           | liste:texte             | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`        | objet                   | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## transfert (14 champs)

| Champ                           | Type                      | Statut attendu | Description                                                                                          |
| ------------------------------- | ------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                            | id:transfert, obligatoire | calculated     | Identifiant permanent                                                                                |
| `joueurId`                      | id:joueur, obligatoire    | calculated     | Joueur                                                                                               |
| `date`                          | date                      | verified       | Date (année seule possible)                                                                          |
| `saison`                        | saison                    | calculated     | Saison                                                                                               |
| `deClubId`                      | id:club                   | verified       | Club quitté                                                                                          |
| `versClubId`                    | id:club                   | verified       | Club rejoint                                                                                         |
| `type`                          | texte                     | verified       | Nature : transfert, pret, retour de pret, libre, formation, inconnu                                  |
| `montant`                       | montant                   | verified       | Indemnité publiée (centimes, voir devise)                                                            |
| `devise`                        | texte                     | verified       | Devise d'origine                                                                                     |
| `optionAchat`                   | montant                   | verified       | Option d'achat (centimes, voir devise)                                                               |
| `metadonnees.versionSchema`     | entier                    | calculated     | Version du schéma de la fiche                                                                        |
| `metadonnees.dateActualisation` | date                      | calculated     | Dernière collecte de la fiche                                                                        |
| `metadonnees.sources`           | liste:texte               | calculated     | Codes des sources utilisées (voir le registre des sources)                                           |
| `metadonnees.provenance`        | objet                     | calculated     | Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode) |

## statistique (34 champs)

| Champ                 | Type                   | Statut attendu | Description                                                                    |
| --------------------- | ---------------------- | -------------- | ------------------------------------------------------------------------------ |
| `joueurId`            | id:joueur, obligatoire | calculated     | Joueur                                                                         |
| `origine`             | texte, obligatoire     | calculated     | reelle (historique) ou simulee (carrière) : jamais mélangées : reelle, simulee |
| `saison`              | texte, obligatoire     | verified       | Saison (AAAA-AAAA, ou AAAA pour une année civile)                              |
| `clubId`              | id:club                | verified       | Club                                                                           |
| `clubNom`             | texte                  | verified       | Nom du club dans la source                                                     |
| `competition`         | texte                  | verified       | Championnat, coupe nationale, coupe de la ligue, Europe, autre, total          |
| `competitionNom`      | texte                  | verified       | Nom de la compétition dans la source                                           |
| `matchs`              | entier (0 à …)         | verified       | Matchs disputés                                                                |
| `titularisations`     | entier (0 à …)         | verified       | Titularisations                                                                |
| `entrees`             | entier (0 à …)         | verified       | Entrées en jeu                                                                 |
| `minutes`             | entier (0 à …)         | verified       | Minutes jouées                                                                 |
| `buts`                | entier (0 à …)         | verified       | Buts                                                                           |
| `passesDecisives`     | entier (0 à …)         | verified       | Passes décisives                                                               |
| `penaltysMarques`     | entier (0 à …)         | verified       | Penaltys marqués                                                               |
| `penaltysManques`     | entier (0 à …)         | verified       | Penaltys manqués                                                               |
| `tirs`                | entier (0 à …)         | verified       | Tirs                                                                           |
| `tirsCadres`          | entier (0 à …)         | verified       | Tirs cadrés                                                                    |
| `xg`                  | nombre (0 à …)         | verified       | Buts attendus                                                                  |
| `xa`                  | nombre (0 à …)         | verified       | Passes décisives attendues                                                     |
| `passes`              | entier (0 à …)         | verified       | Passes tentées                                                                 |
| `passesReussies`      | entier (0 à …)         | verified       | Passes réussies                                                                |
| `dribblesReussis`     | entier (0 à …)         | verified       | Dribbles réussis                                                               |
| `occasionsCreees`     | entier (0 à …)         | verified       | Occasions créées                                                               |
| `duelsGagnes`         | entier (0 à …)         | verified       | Duels gagnés                                                                   |
| `tacles`              | entier (0 à …)         | verified       | Tacles réussis                                                                 |
| `interceptions`       | entier (0 à …)         | verified       | Interceptions                                                                  |
| `fautes`              | entier (0 à …)         | verified       | Fautes commises                                                                |
| `fautesSubies`        | entier (0 à …)         | verified       | Fautes subies                                                                  |
| `jaunes`              | entier (0 à …)         | verified       | Cartons jaunes                                                                 |
| `rouges`              | entier (0 à …)         | verified       | Cartons rouges                                                                 |
| `arrets`              | entier (0 à …)         | verified       | Arrêts                                                                         |
| `butsEncaisses`       | entier (0 à …)         | verified       | Buts encaissés                                                                 |
| `matchsSansEncaisser` | entier (0 à …)         | verified       | Matchs sans but encaissé                                                       |
| `noteMoyenne`         | nombre (0 à 10)        | calculated     | Note moyenne sur 10                                                            |
