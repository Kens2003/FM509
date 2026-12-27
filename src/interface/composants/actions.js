/**
 * Ce qu'un joueur a fait, en faits comptés. L'évaluation interne d'une prestation ne s'affiche nulle part : les écrans
 * montrent des buts, des arrêts, des duels ou des minutes, selon le poste.
 */
import { pluriel } from '../noyau/format.js';

const minutes = (x) => Math.max(0, (x.fin ?? 90) - x.debut);
/** Les faits d'un match, du plus parlant au moins parlant. `x` : ligne d'un compte rendu. */
function liste(x) {
  const l = [],
    dire = (v, un, plusieurs) => v > 0 && l.push(pluriel(v, un, plusieurs));
  dire(x.buts, 'but');
  dire(x.passesD, 'passe décisive', 'passes décisives');
  if (['GK', 'G'].includes(x.poste)) {
    dire(x.arrets, 'arrêt');
    if (x.encaisses === 0 && minutes(x) >= 80) l.push('aucun but encaissé');
  }
  if (['CB', 'FB', 'DM', 'DF'].includes(x.poste))
    dire((x.tacles ?? 0) + (x.interceptions ?? 0), 'ballon repris', 'ballons repris');
  dire(x.creees, 'occasion créée', 'occasions créées');
  dire(x.cadres, 'tir cadré', 'tirs cadrés');
  if (!l.length) dire(x.arrets, 'arrêt');
  if (!l.length) dire((x.tacles ?? 0) + (x.interceptions ?? 0), 'ballon repris', 'ballons repris');
  if (!l.length) dire(x.reussies, 'passe réussie', 'passes réussies');
  return l;
}
export const faitDuMatch = (x, n = 2) => liste(x).slice(0, n).join(', ') || `${minutes(x)} minutes`;
/** Pour trier : ce qui se compte d'abord, sans jamais rejoindre une note. */
export const poidsDuMatch = (x) =>
  x.buts * 100 + x.passesD * 60 + (x.arrets ?? 0) * 8 + (x.creees ?? 0) * 6 + (x.tacles ?? 0) + (x.interceptions ?? 0);
/** Une saison en une ligne : `st` vient de statsJoueur ou de meilleurs('decisif'). */
export const faitDeLaSaison = (st) => {
  if (!st) return 'Pas encore joué';
  const l = [];
  if (st.buts) l.push(pluriel(st.buts, 'but'));
  if (st.passes) l.push(pluriel(st.passes, 'passe décisive', 'passes décisives'));
  if (!l.length) l.push(pluriel(st.matchs, 'match', 'matchs'));
  return l.join(', ');
};
