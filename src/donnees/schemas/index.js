import { SCHEMA_ETAT_JOUEUR, SCHEMA_JOUEUR } from './joueur.js';
import { SCHEMA_CLUB, SCHEMA_STADE } from './club.js';
import { SCHEMA_ENTRAINEUR } from './entraineur.js';
import { SCHEMA_CHAMPIONNAT, SCHEMA_EDITION } from './championnat.js';
import { SCHEMA_CONTRAT, SCHEMA_TRANSFERT } from './contrat.js';
import { SCHEMA_STATISTIQUE } from './statistiques.js';

export const SCHEMAS = {
  joueur: SCHEMA_JOUEUR,
  etatJoueur: SCHEMA_ETAT_JOUEUR,
  club: SCHEMA_CLUB,
  stade: SCHEMA_STADE,
  entraineur: SCHEMA_ENTRAINEUR,
  championnat: SCHEMA_CHAMPIONNAT,
  edition: SCHEMA_EDITION,
  contrat: SCHEMA_CONTRAT,
  transfert: SCHEMA_TRANSFERT,
  statistique: SCHEMA_STATISTIQUE,
};
