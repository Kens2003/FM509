/**
 * Lire un tour de négociation, clause par clause : ce qui était sur la table, ce que le manager a demandé, ce que le club
 * a répondu. Rien n'est deviné : une réponse que le club n'a pas donnée reste non précisée. Aucun accès à la page.
 */
import { POUVOIRS } from './contrat.js';

const champ = (id, nom, genre, lire = (t) => t[id]) => ({ id, nom, genre, lire });
/** Toutes les clauses négociables d'une proposition. `genre` : argent, saisons, mois, jours, date ou choix (oui ou non). */
export const CLAUSES = [
  champ('salaire', 'Salaire brut par an', 'argent'),
  champ('ans', 'Durée', 'saisons'),
  champ('budget', 'Budget de transfert promis', 'argent'),
  champ('europe', 'Prime d’Europe ou de montée', 'argent', (t) => t.primes?.europe),
  champ('titre', 'Prime de titre', 'argent', (t) => t.primes?.titre),
  champ('indemniteMois', 'Indemnité de renvoi', 'mois'),
  champ('preavis', 'Préavis', 'jours'),
  ...Object.entries(POUVOIRS).map(([id, [nom]]) => champ(id, `Pouvoir : ${nom}`, 'choix', (t) => t.pouvoirs?.[id])),
];
/** Ce qui se discute quand on montre une offre à sa propre direction. */
export const CLAUSES_ACTUEL = [
  champ('salaire', 'Salaire brut par an', 'argent'),
  champ('fin', 'Fin du contrat', 'date'),
];
export const STATUTS = {
  acceptee: 'Acceptée',
  modifiee: 'Modifiée',
  refusee: 'Refusée',
  inchangee: 'Inchangée',
  absente: 'Non précisée',
};
/**
 * Statut d'une clause. `refus` : le club l'a refusée en toutes lettres. Zéro est une vraie valeur ; seule une valeur
 * absente ne se compare pas.
 */
export function statut({ avant, demande, reponse, refus = false }) {
  if (refus) return 'refusee';
  if (reponse === null || avant === null || demande === null) return 'absente';
  if (demande === avant) return reponse === avant ? 'inchangee' : 'modifiee';
  return reponse === demande ? 'acceptee' : reponse === avant ? 'refusee' : 'modifiee';
}
/**
 * Un tour prêt à lire, ou null pour un tour d'avant l'enregistrement des chiffres. `initiale` : la première offre du club.
 * { lignes, compte, global } ; `global` : le club a tout refusé sans répondre clause par clause.
 */
export function comparer(tour, initiale = null, clauses = CLAUSES) {
  if (!tour.avant || !tour.demande) return null;
  const refusees = tour.refusees ?? [],
    lignes = clauses.map(({ id, nom, genre, lire }) => {
      const [a, d, r] = [tour.avant, tour.demande, tour.reponse].map((t) => (t ? (lire(t) ?? null) : null)),
        s = statut({ avant: a, demande: d, reponse: r, refus: refusees.includes(id) }),
        compte = typeof r === 'number' && typeof d === 'number';
      return {
        ...{ id, nom, genre, initiale: initiale ? (lire(initiale) ?? null) : null },
        ...{ avant: a, demande: d, reponse: r, statut: s, ecart: compte ? r - d : null },
      };
    }),
    compte = Object.fromEntries(Object.keys(STATUTS).map((k) => [k, lignes.filter((l) => l.statut === k).length]));
  return { lignes, compte, global: !tour.reponse };
}
