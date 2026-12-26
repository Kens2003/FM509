/** Règles financières du jeu. Les montants sont des entiers en centimes d'euro : aucune erreur d'arrondi. */
export const DEVISE = 'EUR';
export const VERSION_FINANCES = 1;

/** Valeur d'un joueur de 26 ans, contrat long, par niveau général (euros). Interpolation géométrique. */
export const VALEUR_NIVEAU = [
  [40, 20e3],
  [50, 90e3],
  [55, 200e3],
  [60, 450e3],
  [65, 1.2e6],
  [70, 3.2e6],
  [75, 9e6],
  [80, 24e6],
  [85, 55e6],
  [90, 110e6],
  [95, 180e6],
  [100, 260e6],
];
/** Multiplicateur selon l'âge. */
export const VALEUR_AGE = [
  [16, 0.75],
  [19, 1.05],
  [22, 1.2],
  [25, 1.1],
  [27, 1],
  [29, 0.8],
  [31, 0.52],
  [33, 0.28],
  [35, 0.13],
  [38, 0.05],
  [45, 0.02],
];
/** Multiplicateur selon les années de contrat restantes. */
export const VALEUR_CONTRAT = [
  [0, 0.25],
  [0.5, 0.45],
  [1, 0.68],
  [2, 0.9],
  [3, 1],
  [5, 1.08],
];
/** Durée supposée quand le contrat réel est inconnu. */
export const CONTRAT_SUPPOSE = 2;
export const VALEUR_LIGNE = { gardien: 0.62, defense: 0.88, milieu: 1, attaque: 1.14 };
/** Poids du potentiel : part de l'écart potentiel - niveau comptée comme niveau, selon l'âge. */
export const POIDS_POTENTIEL = [
  [16, 0.62],
  [20, 0.5],
  [23, 0.35],
  [26, 0.15],
  [29, 0],
  [45, 0],
];

/** Salaire hebdomadaire simulé (euros) d'un joueur de niveau donné en première division anglaise. Jamais un salaire réel. */
export const SALAIRE_NIVEAU = [
  [45, 600],
  [55, 1800],
  [60, 3500],
  [65, 7000],
  [70, 15e3],
  [75, 34e3],
  [80, 75e3],
  [85, 150e3],
  [90, 270e3],
  [96, 420e3],
];
/** Pouvoir d'achat relatif des championnats. */
export const SALAIRE_CHAMPIONNAT = {
  L00001: 1,
  L00002: 0.62,
  L00003: 0.62,
  L00004: 0.36,
  L00005: 0.52,
  L00006: 0.36,
  L00007: 0.62,
  L00008: 0.4,
  L00009: 0.66,
  L00010: 0.5,
};
export const SALAIRE_AGE = [
  [16, 0.25],
  [19, 0.45],
  [22, 0.75],
  [25, 0.95],
  [28, 1.08],
  [32, 1.1],
  [36, 0.85],
];
