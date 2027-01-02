/**
 * La vie sans club : voir des matchs, garder un carnet de joueurs, parler à la presse, faire une pause. Rien ne rapporte
 * d'argent ; tout prépare le poste suivant. Aucun accès à la page.
 */
import { joursEntre } from '../../donnees/services/calculAge.js';
import { changer } from '../presse/relations.js';
import * as vie from '../vie.js';
import { operer } from './compte.js';
import { moisPlusTard } from './etudes.js';
import { gagner } from './personne.js';
import { fait } from './reputation.js';

const CARNET_MAX = 10,
  DELAI_VISITE = 5,
  DELAI_TRIBUNE = 21;
/** Prix du déplacement, en centimes : rien dans son pays, un billet à l'étranger. */
const VOYAGE = 15_000;
const sansClub = (m) => (m.moi ? 'Cette activité demande d’être sans club.' : null);
const attente = (m, quoi, delai) => {
  const n = m.carriere.activites[quoi] ? delai - joursEntre(m.carriere.activites[quoi], m.date) : 0;
  return n > 0 ? `Vous pourrez recommencer dans ${n} jour${n > 1 ? 's' : ''}.` : null;
};
export const paysDuManager = (m) => m.carriere.mandats.at(-1)?.pays ?? m.carriere.personne.pays;
export const prixVisite = (m, x) => (m.clubs.get(x.dom).pays === paysDuManager(m) || !paysDuManager(m) ? 0 : VOYAGE);
export function refusAssister(m, id) {
  const x = m.matchDe(id);
  if (!x || x.score || x.date < m.date || joursEntre(m.date, x.date) > 7)
    return 'Ce match n’est pas à venir cette semaine.';
  return (
    sansClub(m) ??
    attente(m, 'visite', DELAI_VISITE) ??
    (m.carriere.compte.solde < prixVisite(m, x) ? 'Votre solde ne couvre pas le voyage.' : null)
  );
}
/** On y rencontre des gens et on y voit des joueurs : les suivis du carnet avancent aussi. */
export function assister(m, id) {
  const non = refusAssister(m, id);
  if (non) throw new Error(non);
  const x = m.matchDe(id),
    prix = prixVisite(m, x),
    c = m.clubs.get(x.dom);
  if (prix)
    operer(m, { id: `visite|${id}`, type: 'voyage', montant: -prix, motif: 'Déplacement', contrepartie: c.nom });
  m.carriere.activites.visite = m.date;
  gagner(m, 'recrutement', 0.3);
  gagner(m, 'tactique', 0.15);
  fait(m, {
    cle: `visite-${m.date.slice(0, 7)}`,
    motif: 'Présent dans les tribunes',
    effets: { dirigeants: 0.6 },
    pays: c.pays,
  });
  return `Vous verrez ${c.nom} – ${m.clubs.get(x.ext).nom}. Quelques dirigeants vous salueront.`;
}
export function refusNoter(m, id) {
  const j = m.joueurs.get(id),
    l = m.carriere.carnet;
  if (!j || j.retraite || j.fictif) return 'Ce joueur ne peut pas être suivi.';
  return (
    sansClub(m) ??
    (!l[id] && Object.keys(l).length >= CARNET_MAX ? `Votre carnet compte déjà ${CARNET_MAX} joueurs.` : null)
  );
}
/** Ajoute ou retire un joueur. Le carnet suit le manager dans son prochain club, avec ses dates. */
export function noter(m, id) {
  const non = refusNoter(m, id);
  if (non) throw new Error(non);
  const l = m.carriere.carnet;
  if (l[id]) delete l[id];
  else l[id] = m.date;
  if (l[id]) gagner(m, 'recrutement', 0.1);
}
export function reprendreCarnet(m) {
  for (const [id, date] of Object.entries(m.carriere.carnet))
    if (m.joueurs.get(id)?.clubId !== m.moi && Object.keys(m.suivis).length < 15) m.suivis[id] ??= date;
  m.carriere.carnet = {};
}
/** Trois façons de parler à la presse, chacune avec un risque. */
export const TRIBUNES = {
  analyse: ['Commenter un match', 'Sérieux et sans risque.', { medias: 1.2, dirigeants: 0.4 }],
  disponible: [
    'Dire que vous êtes prêt à revenir',
    'Les dirigeants l’entendent, la presse s’en amuse.',
    { dirigeants: 1.2, medias: -0.4 },
  ],
  franc: [
    'Parler franchement de votre ancien club',
    'On parlera de vous, mais les dirigeants n’aiment pas.',
    { medias: 2.2, dirigeants: -1.8 },
  ],
};
export const refusTribune = (m, choix) =>
  !TRIBUNES[choix] && choix !== undefined
    ? 'Ce sujet n’existe pas.'
    : (sansClub(m) ?? attente(m, 'tribune', DELAI_TRIBUNE));
export function parler(m, choix) {
  const non = refusTribune(m, choix ?? '');
  if (non) throw new Error(non);
  const [nom, , effets] = TRIBUNES[choix];
  m.carriere.activites.tribune = m.date;
  gagner(m, 'medias', 0.3);
  changer(m, 'medias', effets.medias);
  fait(m, { cle: `tribune-${m.date}`, motif: `Interview : ${nom.toLowerCase()}`, effets });
}

/* ---------- La pause ---------- */
export const refusPause = (m, mois) =>
  (m.sel?.poste ? 'Vous dirigez une sélection.' : null) ??
  sansClub(m) ??
  (m.carriere.pause
    ? 'Vous êtes déjà en pause.'
    : ![3, 6, 12].includes(mois)
      ? 'Choisissez trois, six ou douze mois.'
      : null);
/** Plus aucune proposition pendant la pause. Les dossiers ouverts se ferment. */
export function commencerPause(m, mois) {
  const non = refusPause(m, mois);
  if (non) throw new Error(non);
  m.carriere.pause = { depuis: m.date, jusque: moisPlusTard(m.date, mois) };
}
export function finirPause(m) {
  if (!m.carriere.pause) return;
  m.carriere.pause = null;
  /* la recherche repart d'aujourd'hui : six semaines au plus avant qu'un club se manifeste */
  m.poste.libreDepuis = m.date;
}
export function jour(m) {
  if (m.moi) return void (m.carriere.pause = null);
  if (!m.carriere.pause || m.carriere.pause.jusque > m.date) return;
  finirPause(m);
  vie.poster(m, {
    ...{ type: 'club', sujet: 'emploi', de: 'Votre carnet', objet: 'Votre pause est terminée', lien: 'emplois' },
    corps: ['Les clubs peuvent de nouveau vous contacter.'],
  });
}
