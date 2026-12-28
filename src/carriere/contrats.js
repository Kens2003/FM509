/**
 * Les contrats du club : échéances rappelées à temps, prolongations confiées au directeur sportif, joueurs que l'on
 * laisse aller au bout. Montants en centimes. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { ageDe } from './joueurs.js';
import { salaireAttendu } from './marche.js';
import { changerJoueur } from './presse/relations.js';
import * as N from './negociations.js';
import * as vie from './vie.js';

/** Mois avant la fin du contrat où le directeur sportif revient vers nous. */
export const RAPPELS = [18, 12, 6, 3];
export const moisRestants = (m, j) => Math.round(joursEntre(m.date, j.contrat?.fin ?? m.date) / 30.4);

/** Les pensionnaires du centre dont le contrat s'achève : le directeur sportif donne son avis, une fois par échéance. */
function jeunes(m) {
  const l = m
    .jeunesDe(m.moi)
    .filter((j) => !j.sansSuite && j.contrat && ageDe(j, j.contrat.fin) >= 18 && [6, 3, 1].includes(moisRestants(m, j)))
    .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1));
  if (!l.length) return;
  const seuil = m.clubs.get(m.moi).niveau - 14,
    avis = (j) => (j.moy >= seuil ? 'je conseille une prolongation' : 'une autre piste lui conviendrait mieux');
  vie.poster(m, {
    ...{ type: 'staff', sujet: 'echeance', de: 'Directeur sportif', cle: `contrats-jeunes-${m.date}` },
    lien: l.length === 1 ? `contrat/${l[0].id}` : 'formation',
    objet: l.length === 1 ? `${l[0].nom} peut partir libre` : `${l.length} jeunes peuvent partir libres`,
    corps: [
      ...l.slice(0, 6).map((j) => `[[j:${j.id}]] : encore ${moisRestants(m, j)} mois, ${avis(j)}.`),
      'Sans prolongation, ils quitteront le club à la fin de leur contrat. Une proposition refusée nous ouvre une indemnité de formation s’ils signent à l’étranger.',
    ],
    cibles: l.slice(0, 6).map((j) => ({ joueurId: j.id, clubId: m.moi })),
  });
}
/** Le premier du mois : une seule note, qui regroupe les joueurs arrivés à une échéance. */
export function jour(m) {
  if (!m.moi || !m.date.endsWith('-01')) return;
  jeunes(m);
  const l = m
    .effectif(m.moi)
    .filter((j) => !j.pret && !j.sansSuite && j.contrat && RAPPELS.includes(moisRestants(m, j)))
    .sort((a, b) => (a.contrat.fin < b.contrat.fin ? -1 : a.contrat.fin > b.contrat.fin ? 1 : b.moy - a.moy));
  if (!l.length) return;
  const presse = l.filter((j) => moisRestants(m, j) <= 6);
  vie.poster(m, {
    ...{
      type: 'staff',
      sujet: 'echeance',
      de: 'Directeur sportif',
      lien: 'effectif?onglet=contrats',
      cle: `contrats-${m.date}`,
    },
    objet: presse.length
      ? `${presse.length > 1 ? `${presse.length} contrats se terminent` : `Le contrat de ${presse[0].nom} se termine`} bientôt`
      : 'Contrats : le moment d’y penser',
    corps: [
      ...l.slice(0, 6).map((j) => `[[j:${j.id}]] : encore ${moisRestants(m, j)} mois.`),
      ...(l.length > 6 ? [`Et ${l.length - 6} autres, dans la liste des contrats.`] : []),
      ...(presse.length ? ['À moins de six mois de la fin, un autre club peut déjà les faire signer.'] : []),
    ],
  });
}
/** Le directeur sportif négocie une prolongation, dans la limite d'un salaire. Rend { accord, motif, salaire }. */
export function deleguer(m, { joueurId, maximum, duree }) {
  const j = m.joueurs.get(joueurId),
    non = N.refusContrat(m, joueurId);
  if (non) throw new Error(non);
  let salaire = Math.min(maximum, Math.max(j.contrat.salaire, Math.round(salaireAttendu(m, j, m.moi) * 0.94)));
  for (let k = 0; k < 3; k++) {
    const r = N.contracter(m, { joueurId, salaire, duree, prime: j.contrat.prime ?? 0, clause: j.contrat.clause });
    if (r.accord) return { ...r, salaire };
    if (r.refus) return r;
    if (r.contre.salaire > maximum)
      return { accord: false, motif: 'Il demande plus que votre limite.', demande: r.contre.salaire };
    salaire = r.contre.salaire;
  }
  return { accord: false, motif: 'Les discussions n’ont pas abouti.' };
}
/** Laisser le contrat aller à son terme : plus de rappel, et le joueur comprend. La décision peut s'annuler. */
export function laisser(m, id, oui) {
  const j = m.joueurs.get(id);
  if (Boolean(j.sansSuite) === oui) return;
  j.sansSuite = oui;
  changerJoueur(m, id, oui ? -3 : 2);
}
