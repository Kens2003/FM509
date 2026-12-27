/**
 * Habitudes d'un joueur, telles que le moteur les lit (`p.e`). Chaque réglage part d'une valeur neutre : un joueur sans
 * habitude joue exactement comme avant. Une habitude change une envie ou une manière de faire, jamais la réussite.
 * Le catalogue et l'attribution sont dans src/tactique/traits.js.
 */
/** Multiplicateurs, neutres à 1. */
const FOIS = {
  /* conduite : envie générale, axe, côtés, vers l'axe, vers la ligne, malgré un adversaire, juste après le contrôle */
  ...{ porter: 1, axe: 1, gauche: 1, droite: 1, dedans: 1, dehors: 1, osee: 1, elan: 1, duel: 1, feinte: 1, garde: 1 },
  /* passes */
  ...{ court: 1, long: 1, renverse: 1, avant: 1, recycle: 1, profondeur: 1, lignes: 1, pique: 1, transition: 1 },
  ...{ remise: 1, troisieme: 1, give: 1, oppose: 1, tempo: 1, appui: 1 },
  /* centres */
  ...{ centre: 1, fond: 1, retrait: 1, recule: 1 },
  /* tirs */
  ...{ tirer: 1, lob: 1, enroule: 1, puissance: 1 },
  /* courses sans ballon */
  ...{ depth: 1, drop: 1, overlap: 1, box: 1, rayon: 1 },
  /* défense et gardien */
  ...{ faute: 1, centraux: 1, pointes: 1, contre: 1, mene: 1, avance: 1 },
};
/** Ajouts, neutres à 0. */
const PLUS = {
  ...{ parVitesse: 0, parTechnique: 0, serre: 0, corps: 0, exterieur: 0, premiere: 0, surete: 0 },
  ...{ precoce: 0, tendu: 0, interieur: 0, dedansOverlap: 0, alterne: 0, echange: 0 },
  ...{ loin: 0, place: 0, attente: 0, contourne: 0, vite: 0, volee: 0, tete: 0, poteau: 0, rebond: 0 },
  ...{ coupe: 0, presse: 0, tacle: 0, appuis: 0, piedFaible: 0, degage: 0, sort: 0, main: 0 },
  /* décalages en mètres : x vers le but adverse, y vers l'axe */
  ...{ offX: 0, offY: 0, defX: 0, defY: 0 },
};
export const NEUTRE = Object.freeze({ ...FOIS, ...PLUS });
export const estMultiplicateur = (k) => k in FOIS;
export const habitudes = (e) => (e ? { ...NEUTRE, ...e } : { ...NEUTRE });
