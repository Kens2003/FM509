/**
 * Ce que l'UEFA verse aux clubs, en centimes : participation, résultats de la phase de ligue, classement final et tours
 * passés. Ligue des champions : montants 2026-2027 publiés. Ligue Europa et Conférence : estimations d'après le cycle en
 * cours. La part liée à l'audience et au coefficient n'est pas simulée.
 */
const M = 100_000_000;
export const PRIMES_UEFA = {
  UCL: { depart: 18.62 * M, victoire: 2.1 * M, nul: 0.7 * M, part: 0.275 * M, tete: 2 * M, titre: 6.5 * M },
  UEL: { depart: 4.31 * M, victoire: 0.45 * M, nul: 0.15 * M, part: 0.075 * M, tete: 0.6 * M, titre: 6 * M },
  UECL: { depart: 3.17 * M, victoire: 0.4 * M, nul: 0.133 * M, part: 0.028 * M, tete: 0.4 * M, titre: 3 * M },
};
/** Prime versée aux clubs qui atteignent un tour. */
export const PRIMES_TOURS = {
  UCL: { Barrages: 1 * M, Huitièmes: 11 * M, Quarts: 12.5 * M, 'Demi-finales': 15 * M, Finale: 18.5 * M },
  UEL: { Barrages: 0.3 * M, Huitièmes: 1.75 * M, Quarts: 2.5 * M, 'Demi-finales': 4.2 * M, Finale: 7 * M },
  UECL: { Barrages: 0.2 * M, Huitièmes: 0.8 * M, Quarts: 1.3 * M, 'Demi-finales': 2.5 * M, Finale: 4 * M },
};
export const primeDuTour = (comp, tour) =>
  Object.entries(PRIMES_TOURS[comp]).find(([k]) => tour.startsWith(k))?.[1] ?? 0;
/** Prime de classement : trente-six parts pour le premier, une pour le dernier, et un supplément pour les huit premiers. */
export const primeDuRang = (comp, rang, n = 36) =>
  Math.round(PRIMES_UEFA[comp].part * (n + 1 - rang) + (rang <= 8 ? PRIMES_UEFA[comp].tete : 0));
