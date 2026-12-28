/**
 * Les paroles qui comptent : ce que le manager a promis en entretien, dans son contrat ou contre une rallonge, avec une
 * date et une mesure. Chacune est jugée une seule fois, sur les faits. Aucun accès à la page.
 */
import { siegeDe } from '../confiance.js';
import * as vie from '../vie.js';
import { gagner } from './personne.js';
import * as reputation from './reputation.js';

const place = (n) => (n === 1 ? '1re place' : `${n}e place`);
/** Une saison attendue : `lire` reçoit la ligne de saison du mandat. */
export const TYPES = {
  titre: { texte: () => 'Gagner le championnat', lire: (s) => [s.rang === 1, `${place(s.rang)} du championnat`] },
  montee: { texte: () => 'Monter en première division', lire: (s) => [s.montee, `${place(s.rang)} du championnat`] },
  europe: { texte: () => 'Se qualifier pour l’Europe', lire: (s) => [s.europe, `${place(s.rang)} du championnat`] },
  rang: {
    texte: (v) => `Finir à la ${place(v)} ou mieux`,
    lire: (s, v) => [s.rang <= v, `${place(s.rang)} du championnat`],
  },
  maintien: {
    texte: () => 'Garder le club dans sa division',
    lire: (s) => [!s.relegue, `${place(s.rang)} du championnat`],
  },
  jeunes: {
    texte: (v) => `Donner ${v.toLocaleString('fr-FR')} minutes aux joueurs de 21 ans ou moins`,
    lire: (s, v) => [s.jeunes >= v, `${s.jeunes.toLocaleString('fr-FR')} minutes données`],
  },
  offensif: {
    texte: (v) => `Marquer au moins ${String(v).replace('.', ',')} but par match`,
    lire: (s, v) => [
      s.bp / Math.max(1, s.matchs) >= v,
      `${(s.bp / Math.max(1, s.matchs)).toFixed(2).replace('.', ',')} but par match`,
    ],
  },
  solide: {
    texte: (v) => `Encaisser au plus ${String(v).replace('.', ',')} but par match`,
    lire: (s, v) => [
      s.bc / Math.max(1, s.matchs) <= v,
      `${(s.bc / Math.max(1, s.matchs)).toFixed(2).replace('.', ',')} but encaissé par match`,
    ],
  },
  /* à date fixe, lus sur les comptes du club */
  masse: {
    texte: (v) => `Ramener la masse salariale à ${vie.euros(v)} par an`,
    direct: (m, e) => m.masse(m.moi) <= e.valeur,
    constat: (m) => `${vie.euros(m.masse(m.moi))} par an`,
  },
  vente: {
    texte: (v) => `Vendre pour ${vie.euros(v)}`,
    direct: (m, e) => m.clubs.get(m.moi).fin.encaisse - (e.base ?? 0) >= e.valeur,
    constat: (m, e) => `${vie.euros(Math.max(0, m.clubs.get(m.moi).fin.encaisse - (e.base ?? 0)))} de ventes`,
  },
};
export const texteDe = (e) => TYPES[e.type].texte(e.valeur);
/** `annee` : saison jugée, pour un objectif sportif. `echeance` : dernier jour, pour les autres. */
export function promettre(m, { type, valeur = null, annee = null, echeance = null, source, ref = null, base }) {
  const l = m.carriere.engagements;
  if (l.some((e) => e.etat === 'encours' && e.type === type && e.annee === annee && e.echeance === echeance))
    return null;
  const e = {
    ...{ id: `eng${++m.carriere.compteur}`, type, valeur, annee, source, ref, clubId: m.moi, depuis: m.date },
    ...{ echeance: echeance ?? `${annee + 1}-06-30`, etat: 'encours', constat: null },
    ...(base === undefined ? {} : { base }),
  };
  l.unshift(e);
  if (l.length > 60) l.length = 60;
  return e;
}
/** Tenue ou rompue, une parole pèse sur la direction et sur le nom du manager. Une seule fois. */
export function conclure(m, e, tenu, constat) {
  if (e.etat !== 'encours') return;
  Object.assign(e, { etat: tenu ? 'tenu' : 'rompu', constat, le: m.date });
  const c = m.clubs.get(e.clubId),
    texte = texteDe(e);
  if (c && m.moi === e.clubId) {
    const s = siegeDe(m, c);
    s.confiance = Math.max(0, Math.min(100, s.confiance + (tenu ? 5 : -7)));
  }
  reputation.fait(m, {
    cle: e.id,
    motif: `${tenu ? 'Promesse tenue' : 'Promesse non tenue'} : ${texte[0].toLowerCase()}${texte.slice(1)}`,
    effets: tenu ? { dirigeants: 3 } : { dirigeants: -4, sportive: -1 },
    pays: c?.pays ?? null,
  });
  if (tenu) gagner(m, 'communication', 0.5);
  vie.poster(m, {
    ...{ type: 'club', de: 'Direction', lien: 'professionnel?onglet=parcours', cle: `parole-${e.id}` },
    objet: tenu ? 'Vous avez tenu parole' : 'Une promesse n’a pas été tenue',
    corps: [
      `${texte} : ${constat}.`,
      tenu ? 'Les dirigeants s’en souviendront.' : 'La confiance de la direction baisse.',
    ],
  });
}
/** Fin de saison : `s` est la ligne du mandat, déjà complète. */
export function jugerSaison(m, s) {
  for (const e of m.carriere.engagements)
    if (e.etat === 'encours' && e.clubId === m.moi && TYPES[e.type].lire && e.annee === s.annee)
      conclure(m, e, ...TYPES[e.type].lire(s, e.valeur));
}
/** Chaque jour : une promesse chiffrée se vérifie dès qu'elle est tenue, et au plus tard à sa date. */
export function jour(m) {
  for (const e of m.carriere.engagements) {
    const t = TYPES[e.type];
    if (e.etat !== 'encours' || !t.direct || e.clubId !== m.moi) continue;
    const ok = t.direct(m, e);
    if (ok || e.echeance < m.date) conclure(m, e, ok, t.constat(m, e));
  }
}
/** Le manager est parti : les objectifs en cours ne seront ni tenus ni rompus. */
export function clore(m, clubId) {
  for (const e of m.carriere.engagements)
    if (e.etat === 'encours' && e.clubId === clubId)
      Object.assign(e, { etat: 'caduc', constat: 'Sans objet depuis votre départ', le: m.date });
}
