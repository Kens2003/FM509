/**
 * Le contrat du manager : ce qu'un club propose, les pouvoirs qui vont avec et leurs limites réelles. Un contrat signé
 * avant cette version garde tous ses droits. Montants en centimes. Aucun accès à la page.
 */
import { joursEntre } from '../../donnees/services/calculAge.js';
import { arrondirMontant } from '../../donnees/services/calculValeur.js';
import { caractere } from '../confiance.js';
import { mouvement } from '../finances.js';
import { POLITIQUES, politiqueDe } from '../budgets.js';
import * as vie from '../vie.js';
import { encaisser, payerAuMieux, regler, solder } from './compte.js';
import { borner } from './reglages.js';
import { pertinente } from './reputation.js';

/** Chaque pouvoir : son nom, ce qu'il permet, ce qui se passe sans lui. Tous sont appliqués par le jeu. */
export const POUVOIRS = {
  recrutement: [
    'Recrutements',
    'Vous décidez seul de chaque achat, dans la limite du budget.',
    'La direction bloque tout achat au-dessus de 40 % du budget de transfert.',
  ],
  ventes: [
    'Ventes',
    'Vous pouvez vendre n’importe quel joueur.',
    'La direction garde la main sur la vente des joueurs majeurs.',
  ],
  staff: [
    'Staff',
    'Vous pouvez augmenter le budget du staff de moitié.',
    'Le budget du staff ne dépasse que de 10 % celui trouvé en arrivant.',
  ],
  infrastructures: [
    'Centre et installations',
    'Vos demandes de moyens pour les jeunes sont mieux écoutées. Les travaux restent du ressort du club.',
    'La direction décide seule pour le centre et les installations.',
  ],
  tactique: [
    'Liberté tactique',
    'Personne ne juge votre style de jeu.',
    'Le club attend un style précis, vérifié en fin de saison.',
  ],
};
/** Vrai si le contrat le permet ; un contrat sans détail donne tout, comme avant. */
export const peut = (m, quoi) => m.poste.contrat?.pouvoirs?.[quoi] ?? true;
/** Achat trop cher pour décider seul : la raison, ou null. */
export function refusAchat(m, montant) {
  if (peut(m, 'recrutement') || !montant) return null;
  const f = m.clubs.get(m.moi).fin,
    limite = Math.round((f.budget + f.depense) * 0.4);
  return montant > limite
    ? `Votre contrat limite chaque achat à ${vie.euros(limite)}. Au-delà, la direction doit choisir elle-même.`
    : null;
}
export const refusVente = (m, j) =>
  peut(m, 'ventes') || (j.moy < m.clubs.get(m.moi).niveau && !['icone', 'pilier'].includes(j.contrat?.statut))
    ? null
    : 'Votre contrat laisse à la direction la vente des joueurs majeurs.';

/* ---------- Les moyens réels d'un club ---------- */
/**
 * Argent que le club peut vraiment ajouter : la caisse, moins les transferts déjà prévus, les annuités de l'année et la
 * réserve de sa politique. Jamais deux fois la même somme.
 */
export function capacite(m, c) {
  const f = c.fin,
    p = POLITIQUES[politiqueDe(m, c.id)];
  return Math.max(0, Math.round((f.caisse - Math.max(0, f.budget) - f.revenus * p.reserve * 0.06) * 0.8));
}

/* ---------- Une proposition ---------- */
const DUREES = { patiente: 3, fidele: 3, jeunes: 3, prudente: 2, exigeante: 2, resultats: 2, instable: 1 },
  INDEMNITES = { patiente: 12, fidele: 12, jeunes: 9, prudente: 6, exigeante: 6, resultats: 4, instable: 4 };
/** `base` : salaire habituel du poste, en centimes par an. Le nom du manager le déplace de -15 à +35 %. */
export function proposition(m, c, base) {
  const nom = pertinente(m, 'emploi', c.pays),
    type = caractere(m, c),
    salaire = arrondirMontant(Math.max(6_000_000, base * (0.85 + nom / 200)));
  return {
    ...{ ans: DUREES[type], salaire, reference: base, budget: 0 },
    primes: {
      europe: arrondirMontant(salaire * (c.division === 1 ? 0.1 : 0.15)),
      titre: arrondirMontant(salaire * 0.25),
    },
    ...{ indemniteMois: INDEMNITES[type], preavis: 30, prolongation: true },
    pouvoirs: {
      recrutement: nom >= 45,
      ventes: nom >= 40,
      staff: nom >= 35,
      infrastructures: nom >= 65,
      tactique: !(c.culture.attache >= 70 && nom < 55),
    },
  };
}
/** Fourchette annoncée avant toute discussion. */
export function fourchette(m, c, base) {
  const { salaire } = proposition(m, c, base);
  return [arrondirMontant(salaire * 0.9), arrondirMontant(salaire * 1.2)];
}

/* ---------- La fin d'un contrat ---------- */
/** Indemnité de licenciement : le temps qui reste, dans la limite signée. Un an au plus, comme avant, sans limite écrite. */
export function indemnite(m, k) {
  if (!k) return 0;
  const reste = Math.max(0, joursEntre(m.date, k.fin)),
    maximum = Math.round(((k.indemniteMois ?? 12) * 365) / 12);
  return Math.round((k.salaire * Math.min(maximum, reste)) / 365);
}
/** Jours de préavis non effectués, retenus sur le compte du manager quand c'est lui qui part. */
export const coutPreavis = (m) => {
  const k = m.poste.contrat;
  return k ? Math.round((k.salaire * Math.min(k.preavis ?? 0, Math.max(0, joursEntre(m.date, k.fin)))) / 365) : 0;
};
/**
 * Dernier jour : salaire dû, puis indemnité ou préavis, écrits des deux côtés. Rend l'indemnité brute versée.
 * `motif` : licencie, terme, demission, parti ou retrait (club sorti des divisions jouées).
 */
export function liquider(m, motif) {
  const k = m.poste.contrat,
    c = m.clubs.get(k?.clubId);
  if (!c) return 0;
  solder(m);
  const commun = { clubId: c.id, contrepartie: c.nom };
  if (motif === 'licencie' || motif === 'retrait') {
    const v = indemnite(m, k);
    if (!v) return 0;
    mouvement(c.fin, -v, 'Départs du staff');
    encaisser(m, {
      ...{ ...commun, id: `indemnite|${k.id}`, type: 'indemnite', brut: v, mandatId: k.id },
      motif: 'Indemnité de licenciement',
    });
    return v;
  }
  if (motif === 'demission' || motif === 'parti') {
    const paye = payerAuMieux(m, {
      ...{ ...commun, id: `preavis|${k.id}`, type: 'preavis', montant: coutPreavis(m) },
      motif: 'Préavis non effectué',
    });
    if (paye) mouvement(c.fin, paye, 'Préavis du manager');
  }
  return 0;
}
/** Nouveau salaire : le mois en cours se paie d'abord à l'ancien tarif, jusqu'à la veille. */
export function changerSalaire(m, salaire, reference = null) {
  regler(m);
  const k = m.poste.contrat;
  Object.assign(k, { salaire, reference: borner(reference ?? k.reference ?? salaire, 0, Infinity) });
}
