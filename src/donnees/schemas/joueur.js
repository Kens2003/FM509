import { ATTRIBUTS, PERSONNALITE } from '../configuration/attributs.js';
import { CODES_POSTES } from '../configuration/postes.js';
import { METADONNEES, VERSION_SCHEMA, champ, montant, note, sous } from './commun.js';

const notes = (liste, statut) => Object.fromEntries(Object.entries(liste).map(([k, nom]) => [k, note(nom, statut)]));

export const IDENTITE = {
  prenom: champ('texte', 'Prénom'),
  deuxiemePrenom: champ('texte', 'Deuxième prénom'),
  nom: champ('texte', 'Nom de famille'),
  nomComplet: champ('texte', 'Nom complet'),
  nomUsuel: champ('texte', 'Nom usuel, affiché dans le jeu', 'verified', { obligatoire: true }),
  nomMaillot: champ('texte', 'Nom affiché sur le maillot'),
  surnom: champ('texte', 'Surnom officiel'),
  dateNaissance: champ('date', "Date de naissance, seule donnée de référence pour l'âge"),
  villeNaissance: champ('texte', 'Ville de naissance'),
  regionNaissance: champ('texte', 'Région de naissance'),
  paysNaissance: champ('pays', 'Pays de naissance'),
  nationalites: champ('liste:pays', 'Nationalités, la principale en premier'),
  origines: champ('liste:pays', 'Origines familiales, seulement si elles sont publiquement documentées'),
  langues: champ('liste:texte', 'Langues parlées documentées'),
  tailleCm: champ('entier', 'Taille en centimètres', 'verified', { min: 140, max: 220 }),
  poidsKg: champ('entier', 'Poids en kilogrammes', 'verified', { min: 45, max: 130 }),
  piedFort: champ('texte', 'Pied dominant : D, G ou B (les deux)', 'verified', { valeurs: ['D', 'G', 'B'] }),
  statutProfessionnel: champ('texte', 'Statut', 'verified', {
    valeurs: ['professionnel', 'jeune', 'retraite', 'libre'],
  }),
  dateDebutPro: champ('date', 'Débuts professionnels'),
  dateRetraite: champ('date', 'Date de retraite'),
};
const INTERNATIONAL = {
  selectionActuelle: champ('pays', 'Sélection nationale A actuelle'),
  selectionsAdmissibles: champ('liste:pays', 'Nationalités sportives admissibles documentées'),
  historique: champ('objet', 'Sélections successives : { A: […], jeunes: […] }, avec années, matchs et buts'),
  nombreSelections: champ('entier', 'Sélections en équipe A', 'verified', { min: 0, max: 250 }),
  nombreButs: champ('entier', 'Buts en équipe A', 'verified', { min: 0, max: 160 }),
  premiereSelection: champ('date', 'Première sélection A'),
  premierBut: champ('date', 'Premier but international A'),
  capitaine: champ('booleen', 'Capitaine de la sélection'),
  retraiteInternationale: champ('date', 'Retraite internationale'),
  competitions: champ('liste:texte', 'Compétitions internationales disputées'),
};
const PROFIL = {
  numero: champ('entier', 'Numéro de maillot', 'verified', { min: 1, max: 99 }),
  postePrincipal: champ('texte', 'Poste principal', 'verified', { valeurs: CODES_POSTES }),
  postesSecondaires: champ('liste:texte', 'Postes secondaires', 'verified', { valeurs: CODES_POSTES }),
  maitrisePostes: champ('objet', 'Maîtrise de chaque poste sur 100', 'estimated'),
  rolesPreferes: champ('liste:texte', 'Rôles tactiques préférés', 'estimated'),
  styles: champ('liste:texte', 'Styles de jeu', 'estimated'),
  mauvaisPied: note('Qualité du mauvais pied'),
  gestesTechniques: note('Qualité des gestes techniques'),
  statutEffectif: champ('texte', "Statut dans l'effectif", 'estimated', {
    valeurs: ['cadre', 'titulaire', 'rotation', 'remplacant', 'espoir'],
  }),
  capitaine: champ('booleen', 'Capitaine du club'),
  niveauGeneral: note('Niveau actuel au poste principal'),
  moyenne: champ('note', 'MOY : note entière sur 100, calculée à partir des moyennes de champ', 'estimated'),
  niveauxParPoste: champ('objet', 'Niveau à chaque poste sur 100', 'estimated'),
  confianceNiveau: champ('nombre', 'Confiance dans la note, de 0 à 1', 'calculated', { min: 0, max: 1 }),
  potentiel: note('Potentiel estimé'),
  potentielMin: note('Potentiel minimum'),
  potentielMax: note('Potentiel maximum'),
  margeProgression: champ('nombre', 'Potentiel moins niveau actuel', 'calculated'),
  developpement: champ('texte', 'Type de courbe', 'simulated', { valeurs: ['precoce', 'regulier', 'tardif'] }),
  ageMaturite: champ('entier', 'Âge de maturité sportive estimé', 'simulated'),
  ageDeclin: champ('entier', 'Âge estimé du début du déclin', 'simulated'),
  ageRetraite: champ('entier', 'Âge prévisionnel de la retraite', 'simulated'),
  reputationLocale: note('Réputation locale'),
  reputationNationale: note('Réputation nationale'),
  reputationInternationale: note('Réputation internationale'),
  editionsWikipedia: champ('entier', "Nombre d'éditions de Wikipédia qui lui consacrent un article (notoriété)"),
  formeAuClub: champ('booleen', 'Formé au club', 'calculated'),
  formeAuPays: champ('booleen', 'Formé dans le pays du club', 'calculated'),
};
const VALEUR = {
  marchande: montant('Valeur marchande publiée'),
  maximale: montant('Valeur marchande maximale atteinte'),
  dateValorisation: champ('date', 'Date de la valeur marchande'),
  devise: champ('texte', "Devise d'origine"),
  historique: champ('liste:objet', 'Valeurs marchandes publiées successives : [{ date, montant }]'),
  demandee: montant('Prix demandé par le club'),
  estimeeMoteur: montant('Valeur estimée par le moteur économique du jeu', 'estimated'),
};

export const SCHEMA_JOUEUR = {
  nom: 'joueur',
  version: VERSION_SCHEMA,
  champs: {
    id: champ('id:joueur', 'Identifiant permanent', 'calculated', { obligatoire: true }),
    idsExternes: champ('objet', 'Identifiants dans les autres sources'),
    clubActuelId: champ('id:club', 'Club dans lequel il évolue, prêt compris'),
    clubProprietaireId: champ('id:club', 'Club propriétaire'),
    enPret: champ('booleen', 'En prêt hors de son club propriétaire'),
    championnatActuelId: champ('id:championnat', 'Championnat du club actuel', 'calculated'),
    division: champ('entier', 'Niveau du championnat dans son pays', 'calculated'),
    contratActuelId: champ('id:contrat', 'Contrat en cours', 'calculated'),
    ...sous('identite', IDENTITE),
    ...sous('international', INTERNATIONAL),
    ...sous('profilSportif', PROFIL),
    ...sous('valeur', VALEUR),
    ...Object.fromEntries(
      Object.entries(ATTRIBUTS).flatMap(([f, l]) =>
        Object.entries(sous(`caracteristiques.${f}`, notes(l, 'estimated'))),
      ),
    ),
    ...sous('personnaliteSimulee', notes(PERSONNALITE, 'simulated')),
    ...sous('metadonnees', METADONNEES),
  },
};

/** Variables de carrière : elles n'existent que dans une sauvegarde, jamais dans la base. */
export const SCHEMA_ETAT_JOUEUR = {
  nom: 'etatJoueur',
  version: VERSION_SCHEMA,
  champs: {
    ...Object.fromEntries(
      Object.entries({
        condition: 'Condition physique',
        energie: 'Énergie',
        fatigue: 'Fatigue',
        moral: 'Moral',
        confiance: 'Confiance',
        forme: 'Forme actuelle',
        rythme: 'Rythme de compétition',
        satisfactionClub: 'Satisfaction au club',
        satisfactionSalaire: 'Satisfaction salariale',
        satisfactionTempsJeu: 'Satisfaction du temps de jeu',
        relationEntraineur: "Relation avec l'entraîneur",
        cohesion: "Cohésion avec l'équipe",
        chargeEntrainement: "Charge d'entraînement",
        volonteProlonger: 'Volonté de prolonger',
      }).map(([k, d]) => [k, note(d, 'simulated')]),
    ),
    progression: champ('nombre', 'Progression individuelle depuis le début de la saison', 'simulated'),
    disponible: champ('booleen', 'Disponible pour jouer', 'simulated'),
    blessure: champ('objet', 'Blessure simulée en cours : { type, debut, retour }', 'simulated'),
    indisponibleJusquau: champ('date', "Fin d'indisponibilité", 'simulated'),
    matchsSuspension: champ('entier', 'Matchs de suspension à purger', 'simulated', { min: 0 }),
    cartonsJaunes: champ('entier', 'Cartons jaunes accumulés', 'simulated', { min: 0 }),
    demandeTransfert: champ('booleen', 'Demande de transfert', 'simulated'),
  },
};
