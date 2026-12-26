/** Courbes de développement : elles préparent l'évolution des carrières, attribut par attribut. */

/** Âges repères par ligne : maturité, début du déclin, retraite moyenne. */
export const AGES_REPERES = {
  gardien: { maturite: 29, declin: 35, retraite: 38 },
  defense: { maturite: 27, declin: 32, retraite: 35 },
  milieu: { maturite: 27, declin: 32, retraite: 35 },
  attaque: { maturite: 26, declin: 31, retraite: 35 },
};

/**
 * Type de courbe de chaque attribut. decalage : années ajoutées à l'âge de maturité et de déclin de la ligne.
 * hausse : part du potentiel gagnée par an avant maturité ; baisse : points perdus par an après le début du déclin,
 * accélérés chaque année. Une baisse négative veut dire que l'attribut progresse encore.
 */
export const COURBES = {
  explosif: { decalage: -2, hausse: 0.8, baisse: 1.3, acceleration: 0.22 },
  endurance: { decalage: 0, hausse: 0.9, baisse: 1, acceleration: 0.18 },
  puissance: { decalage: 1, hausse: 1.1, baisse: 0.5, acceleration: 0.12 },
  technique: { decalage: 1, hausse: 1, baisse: 0.3, acceleration: 0.08 },
  defensif: { decalage: 2, hausse: 1.05, baisse: 0.45, acceleration: 0.1 },
  experience: { decalage: 5, hausse: 1.1, baisse: -0.25, acceleration: 0.09 },
  gardien: { decalage: 1, hausse: 1, baisse: 0.6, acceleration: 0.12 },
};
const type = {
  explosif: 'vitesse acceleration agilite explosivite detente reactivite',
  endurance: 'endurance recuperation',
  puissance: 'force equilibre puissanceFrappe touchesLongues courage agressivite',
  defensif: 'taclesDebout taclesGlisses marquage interceptions placementDefensif tete',
  experience:
    'vision intelligenceTactique anticipation decision sangFroid concentration leadership determination collectif discipline communication placement',
  gardien:
    'reflexes priseBalle plongeon sortiesAeriennes unContreUn degagement relanceMain jeuPied arretPenaltys sortiesHorsSurface',
};
export const COURBE_DE = Object.fromEntries(
  Object.entries(type).flatMap(([courbe, cles]) => cles.split(' ').map((c) => [c, courbe])),
);
/** Tout attribut non cité suit la courbe technique. */
export const courbeDe = (attribut) => COURBE_DE[attribut] ?? 'technique';

/** Profils individuels de développement, tirés une fois pour toutes par joueur. */
export const DEVELOPPEMENTS = {
  precoce: { poids: 0.22, decalage: -2 },
  regulier: { poids: 0.56, decalage: 0 },
  tardif: { poids: 0.22, decalage: 2 },
};
export const HASARD_ANNUEL = 0.9; // écart-type, en points par an
