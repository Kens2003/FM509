/**
 * L'agent du manager : il coûte chaque mois, avec ou sans club, trouve des pistes et prépare les discussions. Il ne signe
 * jamais à la place du manager. Aucun accès à la page.
 */
import { generateur } from '../../donnees/services/hasard.js';
import * as vie from '../vie.js';
import { operer } from './compte.js';
import { moisPlusTard } from './etudes.js';
import * as K from './reglages.js';
import { pertinente } from './reputation.js';

export function refusEngager(m, profil) {
  const x = K.AGENTS[profil],
    a = m.carriere.agent;
  if (!x) return 'Cette agence n’existe pas.';
  if (a) return 'Vous avez déjà un agent. Mettez d’abord fin à son contrat.';
  if (pertinente(m, 'emploi', m.clubs.get(m.moi)?.pays) < x.minimum) return 'Cette agence attend un nom plus connu.';
  return m.carriere.compte.solde < x.cout * 2 ? 'Il faut au moins deux mois d’avance sur votre compte.' : null;
}
export function engager(m, profil) {
  const non = refusEngager(m, profil);
  if (non) throw new Error(non);
  const x = K.AGENTS[profil];
  m.carriere.agent = { profil, depuis: m.date, fin: moisPlusTard(m.date, x.mois), cout: x.cout };
}
/** Rompre avant le terme coûte deux mois au plus. */
export function coutRupture(m) {
  const a = m.carriere.agent;
  if (!a) return 0;
  let n = 0;
  while (n < K.RUPTURE_AGENT && moisPlusTard(m.date, n) < a.fin) n++;
  return a.cout * n;
}
export function refusRompre(m) {
  if (!m.carriere.agent) return 'Vous n’avez pas d’agent.';
  return m.carriere.compte.solde < coutRupture(m)
    ? 'Votre solde ne couvre pas l’indemnité de rupture. Sans paiement, l’agent partira de lui-même.'
    : null;
}
export function rompre(m) {
  const non = refusRompre(m);
  if (non) throw new Error(non);
  const v = coutRupture(m),
    a = m.carriere.agent;
  if (v)
    operer(m, {
      ...{ id: `agent-fin|${a.depuis}|${m.date}`, type: 'agent', montant: -v, contrepartie: K.AGENTS[a.profil].nom },
      motif: 'Rupture du contrat d’agent',
    });
  m.carriere.agent = null;
}
/** Facture du mois. Un agent impayé s'en va, sans dette. */
export function facturer(m, mois, part) {
  const a = m.carriere.agent;
  if (!a) return;
  const du = a.depuis.slice(0, 7) === mois ? Math.round(a.cout * Math.min(part, partDepuis(a.depuis))) : a.cout,
    nom = K.AGENTS[a.profil].nom;
  if (m.carriere.compte.solde < du) {
    m.carriere.agent = null;
    return void vie.poster(m, {
      ...{ type: 'club', sujet: 'echeance', de: nom, lien: 'professionnel?onglet=agent' },
      objet: 'Votre agent met fin à la collaboration',
      corps: ['Votre solde ne couvrait plus ses honoraires. Vous ne lui devez rien.'],
    });
  }
  operer(m, { id: `agent|${mois}`, type: 'agent', montant: -du, motif: 'Honoraires de l’agent', contrepartie: nom });
}
const partDepuis = (d) => {
  const total = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
  return (total - +d.slice(8) + 1) / total;
};
/** Vrai quand il apporte une piste aujourd'hui : deux occasions par mois, tirées de la graine. */
export function trouve(m) {
  const a = m.carriere.agent;
  return Boolean(
    a && ['04', '18'].includes(m.date.slice(8)) && generateur(m.graine, m.date, 'agent')() < K.AGENTS[a.profil].reseau,
  );
}
export const marge = (m) => (m.carriere.agent ? K.AGENTS[m.carriere.agent.profil].marge : 0);
export function jour(m) {
  const a = m.carriere.agent;
  if (!a || a.fin > m.date) return;
  m.carriere.agent = null;
  vie.poster(m, {
    ...{
      ...{ type: 'club', sujet: 'echeance' },
      de: K.AGENTS[a.profil].nom,
      objet: 'Votre contrat d’agent est terminé',
      lien: 'professionnel?onglet=agent',
    },
    corps: ['Vous pouvez le reprendre, en choisir un autre ou vous en passer.'],
  });
}
