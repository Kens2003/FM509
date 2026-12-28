/**
 * Le régulateur : prêts limités, mineurs protégés, clubs en difficulté surveillés, formation indemnisée. Il s'inspire des
 * règles internationales sans les copier. Il reste invisible : un écran ne montre que la raison d'un refus. Montants en
 * centimes. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { DEFAUT, reglementDe } from './reglements.js';
import { payer } from './finances.js';
import { ageDe } from './joueurs.js';
import * as vie from './vie.js';

export const PRETS = DEFAUT.prets;
/** Le règlement qui s'applique à un club, pour la saison en cours. */
export const regleDuClub = (m, club) =>
  reglementDe({ pays: m.paysDuClub(club), competition: m.clubs.get(club)?.ligue, saison: m.annee }, m.surcharges);

/** Raisons d'un refus, en clés de `RAISONS`. */
export function refusReglement(m, op, j) {
  const r = [],
    age = ageDe(j, m.date),
    regle = regleDuClub(m, op.vers);
  if (op.type === 'pret') {
    const { prets } = regle,
      compte = (x) => ageDe(x, m.date) > prets.ageLibre,
      sortis = m.pretes(op.de);
    if (compte(j)) {
      if (m.effectif(op.vers).filter((x) => x.pret && compte(x)).length >= prets.sens) r.push('pretsRecus');
      if (sortis.filter(compte).length >= regleDuClub(m, op.de).prets.sens) r.push('pretsDonnes');
    }
    if (sortis.filter((x) => x.clubId === op.vers).length >= prets.entreDeux) r.push('pretsClub');
  }
  /* un mineur ne change pas de pays ; entre `ageMin` et la majorité, seulement hors des pays sans dérogation */
  const { majorite, ageMin, sansDerogation } = regle.mineurs;
  if (age < majorite && op.de) {
    const [de, vers] = [m.paysDuClub(op.de), m.paysDuClub(op.vers)];
    if (de !== vers && (age < ageMin || sansDerogation.includes(de) || sansDerogation.includes(vers))) r.push('mineur');
  }
  /* nombre limité de maillots dans la même saison */
  if (op.de && !op.fin && maillots(m, j) >= regle.maillots) r.push('maillots');
  if ((op.montant ?? 0) > 0 && !op.fin && m.clubs.get(op.vers)?.surveillance?.interdit) r.push('interdit');
  return r;
}
function maillots(m, j) {
  const clubs = new Set([j.clubId]);
  for (let k = m.transferts.length - 1; k >= 0 && m.transferts[k].annee === m.annee; k--) {
    const t = m.transferts[k];
    if (t.joueurId === j.id && t.de && ['Transfert', 'Prêt'].includes(t.type)) clubs.add(t.de);
  }
  return clubs.size;
}
/** Le premier du mois : les clubs dont la trésorerie reste négative sont suivis, puis privés d'achats payants. */
export function jour(m) {
  if (!m.date.endsWith('-01')) return;
  for (const c of m.clubs.values()) {
    if (!c.ligue) continue;
    const s = c.surveillance;
    if (c.fin.caisse >= 0) {
      if (s?.interdit && c.id === m.moi) prevenir(m, c, 'levee');
      c.surveillance = null;
      continue;
    }
    c.surveillance = { depuis: s?.depuis ?? m.date, mois: (s?.mois ?? 0) + 1, interdit: false };
    const { alerte, interdiction } = regleDuClub(m, c.id).tresorerie;
    c.surveillance.interdit = c.surveillance.mois >= interdiction;
    if (c.id === m.moi && [alerte, interdiction].includes(c.surveillance.mois))
      prevenir(m, c, c.surveillance.interdit ? 'interdit' : 'alerte');
  }
}
function prevenir(m, c, quoi) {
  const [objet, ...corps] = {
    alerte: [
      'La trésorerie du club est dans le rouge',
      `Il manque ${vie.euros(-c.fin.caisse)} en caisse. Sans redressement, les achats payants seront bloqués dans deux mois.`,
      'Une vente, un prêt avec prise en charge du salaire ou une demande à la direction peuvent rétablir la situation.',
    ],
    interdit: [
      'Les achats payants sont suspendus',
      'La trésorerie est négative depuis quatre mois. Les prêts sans indemnité et les joueurs libres restent possibles.',
    ],
    levee: ['Les achats payants sont de nouveau possibles', 'La trésorerie est revenue dans le vert.'],
  }[quoi];
  vie.poster(m, { ...{ type: 'club', de: 'Président', lien: 'finances', important: quoi !== 'levee' }, objet, corps });
}
/** Le départ d'un jeune en fin de contrat, avec ou sans proposition de son club, se retient deux ans. */
export function retenirSortie(m, j, de, offre) {
  if (ageDe(j, m.date) <= 23) j.sortie = { clubId: de, date: m.date, offre: Boolean(offre) };
}
/** Un jeune formé ailleurs part à l'étranger sans indemnité : son club le touche s'il avait proposé un contrat. */
export function indemniteFormation(m, j, op) {
  const s = j.sortie,
    club = s && m.clubs.get(s.clubId),
    age = ageDe(j, m.date);
  if (!club || !s.offre || age > 23 || s.clubId === op.vers || joursEntre(s.date, m.date) > 730) return 0;
  if (m.paysDuClub(s.clubId) === m.paysDuClub(op.vers)) return 0;
  const a = m.clubs.get(op.vers),
    montant = regleDuClub(m, op.vers).formation[a.division] * Math.max(1, Math.min(5, Math.min(21, age) - 15));
  payer(a.fin, club.fin, montant, m.date);
  if ([op.vers, s.clubId].includes(m.moi))
    vie.poster(m, {
      ...{ type: 'club', de: 'Direction sportive', lien: 'finances', objet: `Indemnité de formation : ${j.nom}` },
      corps: [
        op.vers === m.moi
          ? `[[c:${s.clubId}]] avait proposé un contrat à [[j:${j.id}]] : nous lui versons ${vie.euros(montant)}.`
          : `[[c:${op.vers}]] nous verse ${vie.euros(montant)} pour la formation de [[j:${j.id}]].`,
      ],
    });
  return montant;
}
