/** Table des écrans. Une adresse = une fonction qui décrit la page. */
import { presse } from './presse.js';
import { intro, menu, credits } from './entree.js';
import { nouvelle, continuer } from './carriere.js';
import { personnaliser, parametres } from './parametres.js';
import { quartier } from './quartier.js';
import { calendrier, rencontre, journee } from './calendrier.js';
import { messagerie } from './messagerie.js';
import { effectif, comparer } from './effectif.js';
import { joueur } from './joueur.js';
import { club } from './club.js';
import { tactique } from './tactique.js';
import { preparation } from './preparation.js';
import { transferts, proposer, offre, contrat } from './transferts.js';
import { finances } from './finances.js';
import { formation } from './formation.js';
import { personnel, staff } from './personnel.js';
import { competitions, competition } from './competitions.js';
import { monde, article, palmares } from './monde.js';
import { ballonDor } from './ballonDor.js';
import { entraineur } from './entraineur.js';
import { chiffres } from './chiffres.js';
import { manager, bilan, celebration, saisonSuivante } from './saison.js';
import { jourDeMatch, direct, final, rapport, pageAmical } from './match.js';
import { matchTest } from './essai.js';
import { defis } from './defis.js';
import { etats } from './etats.js';
import { emplois } from './emplois.js';
import { professionnel } from './professionnel.js';
import { selection, selections } from './selections.js';

export const ENTREE = {
  ...{ intro, menu, nouvelle, continuer, defis, personnaliser, parametres, credits },
  ...{ amical: pageAmical, 'match-test': matchTest },
};
export const PAGES = {
  quartier,
  calendrier,
  messagerie,
  presse,
  effectif,
  tactique,
  preparation,
  transferts,
  finances,
  formation,
  personnel,
  competitions,
  selections,
  selection,
  monde,
  chiffres,
  emplois,
  professionnel,
  parametres,
  rencontre,
  journee,
  joueur,
  comparer,
  club,
  proposer,
  offre,
  contrat,
  staff,
  entraineur,
  competition,
  article,
  palmares,
  'ballon-dor': ballonDor,
  manager,
  bilan,
  celebration,
  'saison-suivante': saisonSuivante,
  match: (ctx) => jourDeMatch(ctx),
  direct: (ctx) => direct(ctx),
  final: (ctx) => final(ctx),
  rapport: (ctx) => rapport(ctx),
  amical: pageAmical,
  nouvelle: (ctx) => (ctx.s.mode === 'apercu' ? nouvelle(ctx) : null),
  etats,
};
