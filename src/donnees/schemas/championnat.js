import { METADONNEES, VERSION_SCHEMA, champ, montant, note, sous } from './commun.js';

export const SCHEMA_CHAMPIONNAT = {
  nom: 'championnat',
  version: VERSION_SCHEMA,
  champs: {
    id: champ('id:championnat', 'Identifiant permanent', 'calculated', { obligatoire: true }),
    idsExternes: champ('objet', 'Identifiants dans les autres sources'),
    nomOfficiel: champ('texte', 'Nom officiel', 'verified', { obligatoire: true }),
    nomCourt: champ('texte', 'Nom court', 'verified', { obligatoire: true }),
    pays: champ('pays', 'Pays', 'verified', { obligatoire: true }),
    niveau: champ('entier', 'Niveau dans la pyramide nationale', 'verified', { min: 1, max: 12 }),
    jouable: champ('booleen', 'Fait partie du périmètre jouable', 'calculated'),
    reputation: note('Réputation du championnat'),
    ...sous('metadonnees', METADONNEES),
  },
};

/** Édition d'un championnat : tout ce qui peut changer d'une saison à l'autre, règlement compris. */
export const SCHEMA_EDITION = {
  nom: 'edition',
  version: VERSION_SCHEMA,
  champs: {
    championnatId: champ('id:championnat', 'Championnat', 'calculated', { obligatoire: true }),
    saison: champ('saison', 'Saison', 'verified', { obligatoire: true }),
    clubs: champ('liste:id:club', 'Clubs participants', 'verified', { obligatoire: true }),
    nombreEquipes: champ('entier', "Nombre d'équipes prévu par le règlement"),
    nombreJournees: champ('entier', 'Nombre de journées'),
    dateDebut: champ('date', 'Première journée'),
    dateFin: champ('date', 'Dernière journée'),
    format: champ('texte', 'Format', 'verified', { valeurs: ['aller-retour'] }),
    points: champ('objet', 'Barème { victoire, nul, defaite }'),
    departage: champ('liste:texte', "Critères de départage, dans l'ordre"),
    promotions: champ('objet', '{ directes, barrages, vers }'),
    relegations: champ('objet', '{ directes, barrages, vers }'),
    barrages: champ('texte', 'Déroulement des barrages'),
    qualificationsEuropeennes: champ('objet', 'Places européennes de base : compétition → rangs'),
    transferts: champ('objet', 'Périodes de transferts : { ete: [debut, fin], hiver: [debut, fin] }'),
    inscription: champ('objet', "Règles d'inscription : { max, plus21, formesLocalement, texte }"),
    remplacements: champ('entier', 'Remplacements autorisés', 'verified', { min: 3, max: 6 }),
    discipline: champ('objet', 'Seuils de suspension'),
    primes: montant('Primes financières'),
    classement: champ('objet', 'Classement calculé sur les résultats collectés', 'calculated'),
    ...sous('metadonnees', METADONNEES),
  },
};
