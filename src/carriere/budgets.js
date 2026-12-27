/**
 * Le budget salarial : ce que coûtent les contrats, ce qu'ils coûteront, et les moyens de le faire bouger. L'argent vient
 * toujours d'un endroit nommé : le budget de transfert ou la trésorerie. Montants en centimes. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { empreinte } from '../donnees/services/hasard.js';
import { disponible, entier } from './finances.js';
import { enSuspens } from './clauses.js';

/** `depassement` : part du plafond que la direction tolère ; `reserve` : trésorerie qu'elle garde, en part des recettes. */
export const POLITIQUES = {
  prudente: { nom: 'Prudente', depassement: 0, reserve: 0.25, bascule: 0.25, hausse: 0.06 },
  equilibree: { nom: 'Équilibrée', depassement: 0.02, reserve: 0.15, bascule: 0.4, hausse: 0.1 },
  ambitieuse: { nom: 'Ambitieuse', depassement: 0.05, reserve: 0.08, bascule: 0.6, hausse: 0.16 },
};
export const DELAI_DEMANDE = 45;
/** Politique de la direction, fixe pour toute la carrière. */
export const politiqueDe = (m, clubId) =>
  ['prudente', 'equilibree', 'equilibree', 'ambitieuse'][empreinte(`${m.graine}|${clubId}|politique`) % 4];
/** Masse maximale acceptée : le plafond, plus le dépassement toléré quand la trésorerie couvre une demi-année. */
export function plafondAutorise(m, clubId) {
  const f = m.clubs.get(clubId).fin,
    p = POLITIQUES[politiqueDe(m, clubId)];
  return f.caisse > f.plafond * 0.5 ? Math.round(f.plafond * (1 + p.depassement)) : f.plafond;
}
/** Vue complète pour l'écran et les négociations. */
export function etatSalarial(m, clubId) {
  const f = m.clubs.get(clubId).fin,
    masse = m.masse(clubId),
    futurs = m.futurs.reduce((s, x) => (x.vers === clubId ? s + (x.salaire ?? 0) : s), 0),
    saisons = [0, 1, 2, 3].map((k) => {
      const debut = `${m.annee + k}-07-01`,
        fin = `${m.annee + k + 1}-06-30`;
      return {
        saison: `${m.annee + k}-${m.annee + k + 1}`,
        /* contrats encore valables à la fin de cette saison, et arrivées déjà signées */
        montant: k
          ? m.effectif(clubId).reduce((s, j) => (!j.pret && j.contrat?.fin >= fin ? s + j.contrat.salaire : s), 0) +
            m.pretes(clubId).reduce((s, j) => (j.contrat?.fin >= fin ? s + j.contrat.salaire : s), 0) +
            m.futurs.reduce(
              (s, x) =>
                x.vers === clubId && x.type !== 'pret' && +x.arrivee.slice(0, 4) + (x.duree ?? 1) > +debut.slice(0, 4)
                  ? s + (x.salaire ?? 0)
                  : s,
              0,
            )
          : masse + futurs,
      };
    });
  return {
    ...{ plafond: f.plafond, autorise: plafondAutorise(m, clubId), masse, futurs, saisons },
    marge: plafondAutorise(m, clubId) - masse - futurs,
    politique: POLITIQUES[politiqueDe(m, clubId)].nom,
    ...enSuspens(m, clubId),
  };
}
/** Somme du budget de transfert que la direction accepte encore de basculer cette saison. */
export function basculable(m) {
  const f = m.clubs.get(m.moi).fin,
    deja = f.bascule?.annee === m.annee ? f.bascule.montant : 0,
    p = POLITIQUES[politiqueDe(m, m.moi)];
  return Math.max(0, Math.min(disponible(f), Math.floor((f.budget + f.depense + deja) * p.bascule - deja)));
}
export function refusBascule(m, montant) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  if (basculable(m) < 100) return 'La direction ne transfère plus de budget cette saison.';
  if (montant === undefined) return null;
  if (!Number.isSafeInteger(montant) || montant <= 0) return 'Le montant n’est pas valable.';
  return montant > basculable(m) ? 'La direction n’accepte pas de basculer autant.' : null;
}
/** Budget de transfert → budget salarial de la saison, euro pour euro. */
export function basculer(m, montant) {
  const non = refusBascule(m, montant);
  if (non) throw new Error(non);
  const f = m.clubs.get(m.moi).fin,
    deja = f.bascule?.annee === m.annee ? f.bascule.montant : 0;
  f.budget -= entier(montant);
  f.plafond += entier(montant);
  f.bascule = { annee: m.annee, montant: deja + montant };
  return montant;
}
export function refusDemande(m, montant) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  const d = m.clubs.get(m.moi).fin.demandeSalaires,
    j = d ? joursEntre(d.date, m.date) : Infinity;
  if (j < DELAI_DEMANDE)
    return `La direction a déjà répondu. Prochaine demande possible dans ${DELAI_DEMANDE - j} jours.`;
  return montant !== undefined && (!Number.isSafeInteger(montant) || montant <= 0)
    ? 'Le montant n’est pas valable.'
    : null;
}
/**
 * Demande de rallonge à la direction. Elle regarde la trésorerie qui dépasse les transferts prévus et sa réserve ; rien
 * n'est créé : les salaires en plus sortiront de cette trésorerie. Rend { accorde, motif }.
 */
export function demander(m, montant) {
  const non = refusDemande(m, montant);
  if (non) throw new Error(non);
  const f = m.clubs.get(m.moi).fin,
    p = POLITIQUES[politiqueDe(m, m.moi)],
    libre = f.caisse - Math.max(0, f.budget) - f.revenus * p.reserve,
    possible = Math.max(0, Math.floor(Math.min(libre * 0.4, f.plafond * p.hausse))),
    accorde = possible < montant * 0.15 ? 0 : entier(Math.min(montant, possible)),
    motif = !accorde
      ? libre <= 0
        ? 'La trésorerie disponible est déjà réservée aux transferts et au fonctionnement.'
        : 'La demande dépasse trop ce que la trésorerie permet.'
      : accorde < montant
        ? 'La direction accorde une partie de la somme, prise sur la trésorerie.'
        : 'La direction accepte, la somme est prise sur la trésorerie.';
  f.plafond += accorde;
  f.demandeSalaires = { date: m.date, demande: montant, accorde, motif };
  return { accorde, motif };
}
