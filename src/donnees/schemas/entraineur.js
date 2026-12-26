import { QUALITES_ENTRAINEUR } from '../configuration/attributs.js';
import { METADONNEES, VERSION_SCHEMA, champ, note, sous } from './commun.js';

export const SCHEMA_ENTRAINEUR = {
  nom: 'entraineur',
  version: VERSION_SCHEMA,
  champs: {
    id: champ('id:entraineur', 'Identifiant permanent', 'calculated', { obligatoire: true }),
    idsExternes: champ('objet', 'Identifiants dans les autres sources'),
    joueurId: champ('id:joueur', 'Fiche de joueur de la même personne, si elle existe', 'calculated'),
    ...sous('identite', {
      nomUsuel: champ('texte', 'Nom usuel', 'verified', { obligatoire: true }),
      nomComplet: champ('texte', 'Nom complet'),
      dateNaissance: champ('date', "Date de naissance, seule donnée de référence pour l'âge"),
      villeNaissance: champ('texte', 'Ville de naissance'),
      nationalites: champ('liste:pays', 'Nationalités'),
    }),
    clubActuelId: champ('id:club', 'Club actuel'),
    interim: champ('booleen', 'Entraîneur par intérim'),
    dateDebutContrat: champ('date', 'Prise de fonction'),
    dateFinContrat: champ('date', 'Fin de contrat'),
    historique: champ('objet', 'Clubs entraînés : { clubs: [{ nom, clubId, debut, fin }] }'),
    anneesExperience: champ('entier', "Années depuis le premier poste d'entraîneur principal", 'calculated', {
      min: 0,
    }),
    palmares: champ('objet', 'Titres : compétition → saisons'),
    formation: champ('texte', 'Formation tactique préférée', 'simulated'),
    style: champ('texte', 'Style de jeu', 'simulated'),
    reputation: note('Réputation'),
    editionsWikipedia: champ('entier', "Nombre d'éditions de Wikipédia qui lui consacrent un article (notoriété)"),
    ...sous(
      'qualites',
      Object.fromEntries(Object.entries(QUALITES_ENTRAINEUR).map(([k, d]) => [k, note(d, 'simulated')])),
    ),
    ...sous('metadonnees', METADONNEES),
  },
};
