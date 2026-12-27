/**
 * Demander des moyens à la direction, pour un besoin précis. Elle lit les faits : l'argent en caisse, sa confiance, le
 * besoin réel, ce qui a été fait des sommes déjà données. Elle répond en quelques jours, s'en souvient, et vérifie plus
 * tard. Montants en centimes. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { empreinte } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { POLITIQUES, politiqueDe } from './budgets.js';
import { siegeDe } from './confiance.js';
import { entier } from './finances.js';
import { disponible } from './joueurs.js';
import { besoins } from './marche.js';
import * as vie from './vie.js';

export const USAGES = {
  transferts: 'Budget de transfert',
  salaires: 'Budget salarial',
};
/** Une raison vaut par les faits qui la soutiennent. */
export const RAISONS = {
  renfort: 'Renforcer un poste trop juste',
  blessures: 'Compenser des absences',
  europe: 'Tenir le rythme des coupes',
  titre: 'Viser plus haut que prévu',
  prolonger: 'Garder nos meilleurs joueurs',
  jeunes: 'Investir sur des joueurs d’avenir',
};
const DELAI = 45;
export function refus(m, x = {}) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  const d = m.demandes[0];
  if (d?.etat === 'attente') return 'La direction étudie déjà une demande.';
  const n = d ? DELAI - joursEntre(d.date, m.date) : 0;
  if (n > 0) return `La direction a répondu récemment. Prochaine demande possible dans ${n} jour${n > 1 ? 's' : ''}.`;
  if (x.montant === undefined) return null;
  if (![x.montant, x.minimum ?? 0].every((v) => Number.isSafeInteger(v) && v >= 0) || !x.montant)
    return 'Le montant n’est pas valable.';
  if ((x.minimum ?? 0) > x.montant) return 'Le minimum utile ne peut pas dépasser la demande.';
  return USAGES[x.usage] && RAISONS[x.raison] ? null : 'Choisissez un usage et une raison.';
}
/** De 0 à 1 : la raison donnée correspond-elle à la situation du club ? */
function fondement(m, raison) {
  const c = m.clubs.get(m.moi),
    l = m.effectif(m.moi);
  if (raison === 'renfort') return Math.min(1, (besoins(m, m.moi)[0]?.score ?? 0) / 55);
  if (raison === 'blessures') return Math.min(1, l.filter((j) => j.blessure && !disponible(j)).length / 5);
  if (raison === 'europe') return m.europeDe(m.moi) ? 0.9 : 0.1;
  if (raison === 'titre') return c.bilan && c.bilan.rang < c.bilan.attendu ? 0.9 : 0.35;
  if (raison === 'prolonger')
    return Math.min(
      1,
      l.filter((j) => j.moy >= c.niveau - 1 && joursEntre(m.date, j.contrat?.fin ?? '2099') < 550).length / 3,
    );
  return Math.min(1, ((c.jeunes ?? 50) - 30) / 45);
}
export function demander(m, { usage, raison, montant, minimum = 0 }) {
  const non = refus(m, { usage, raison, montant, minimum });
  if (non) throw new Error(non);
  const id = `dem${++m.compteur}`;
  m.demandes.unshift({
    ...{ id, date: m.date, usage, raison, montant: entier(montant), minimum: entier(minimum), etat: 'attente' },
    reponseLe: ajouterJours(m.date, 2 + (empreinte(`${m.graine}|${id}`) % 3)),
  });
  m.demandes.length = Math.min(m.demandes.length, 12);
  return id;
}
function decider(m, d) {
  const c = m.clubs.get(m.moi),
    f = c.fin,
    s = siegeDe(m, c),
    p = POLITIQUES[politiqueDe(m, m.moi)],
    /* ce qu'il reste une fois tous les transferts prévus payés : jamais deux fois le même argent */
    marge = f.caisse - Math.max(0, f.budget),
    /* une direction prudente garde davantage de côté ; quelques semaines de recettes couvrent le reste */
    libre = marge - f.revenus * p.reserve * 0.06,
    passe = m.demandes.filter((x) => x !== d && x.bilan).slice(0, 3),
    credit = passe.reduce((t, x) => t + (x.bilan === 'utile' ? 0.08 : -0.12), 0),
    envie =
      0.28 * fondement(m, d.raison) + 0.4 * (s.confiance / 100) + 0.22 * (p.hausse / 0.16) + credit - s.conflit / 60,
    base = d.usage === 'transferts' ? libre * 0.8 : Math.min(libre * 0.4, f.plafond * p.hausse),
    possible = Math.max(0, base * Math.min(1, envie * 1.45));
  let accorde = Math.min(d.montant, arrondirMontant(possible)),
    motif;
  if (envie < 0.3) {
    accorde = 0;
    motif =
      s.confiance < 40
        ? 'Les résultats doivent d’abord rassurer.'
        : 'Le besoin ne nous paraît pas assez clair aujourd’hui.';
  } else if (libre <= 0) {
    accorde = 0;
    motif = 'La trésorerie est déjà réservée aux transferts prévus et au fonctionnement.';
  } else if (accorde < d.montant * 0.12 || accorde < d.minimum) {
    /* trop peu pour être utile : une autre voie plutôt qu'une demi-mesure */
    d.piste = m.effectif(m.moi).some((j) => j.liste) ? 'vente' : 'ventePossible';
    accorde = 0;
    motif = 'Nous ne pouvons pas aller jusque-là. Une vente vous rendrait trois quarts de son montant pour recruter.';
  } else if (accorde < d.montant) motif = 'Nous faisons une partie du chemin, prise sur la trésorerie.';
  else motif = 'La demande est claire et le club en a les moyens.';
  if (accorde) {
    if (d.usage === 'transferts') f.budget += accorde;
    else f.plafond += accorde;
    d.depense = f.depense;
    d.revoirLe = ajouterJours(m.date, 45);
  }
  Object.assign(d, { etat: accorde ? (accorde < d.montant ? 'partiel' : 'accorde') : 'refuse', accorde, motif });
  vie.poster(m, {
    ...{ type: 'club', de: 'Direction', lien: 'finances?onglet=direction', cle: d.id },
    objet: accorde
      ? `Votre demande est ${accorde < d.montant ? 'acceptée en partie' : 'acceptée'}`
      : 'Votre demande n’est pas retenue',
    corps: [
      ...(accorde ? [`${vie.euros(accorde)} s’ajoutent : ${USAGES[d.usage].toLowerCase()}.`] : []),
      motif,
      ...(accorde ? ['Nous regarderons dans quelques semaines ce que cet argent a permis.'] : []),
    ],
  });
}
/** Six semaines plus tard : la somme a-t-elle servi, et l'équipe avance-t-elle ? */
function verifier(m, d) {
  const c = m.clubs.get(m.moi),
    s = siegeDe(m, c),
    servi = d.usage === 'salaires' ? m.masse(m.moi) > c.fin.plafond - d.accorde : c.fin.depense > d.depense,
    bien = servi && s.confiance >= 50;
  d.revoirLe = null;
  d.bilan = bien ? 'utile' : 'decevant';
  s.confiance = Math.max(0, Math.min(100, s.confiance + (bien ? 2 : servi ? -3 : -1)));
  vie.poster(m, {
    ...{ type: 'club', de: 'Direction', lien: 'finances?onglet=direction', objet: 'Le point sur les moyens accordés' },
    corps: [
      bien
        ? 'Les moyens supplémentaires ont été bien employés. Votre prochaine demande sera mieux écoutée.'
        : servi
          ? 'L’argent a été dépensé, mais les résultats ne suivent pas encore.'
          : 'La somme accordée n’a pas été utilisée. Nous nous en souviendrons à la prochaine demande.',
    ],
  });
}
export function jour(m) {
  if (!m.moi) return void (m.demandes = []);
  for (const d of m.demandes) {
    if (d.etat === 'attente' && d.reponseLe <= m.date) decider(m, d);
    else if (d.revoirLe && d.revoirLe <= m.date) verifier(m, d);
  }
}
