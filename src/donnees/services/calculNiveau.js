/** Notes sur 100 : niveau général par poste, et estimation des 58 attributs à partir de faits observables. */
import { ATTRIBUTS, CLES_ATTRIBUTS, FAMILLE_DE } from '../configuration/attributs.js';
import { CODES_POSTES, POSTES, maitrises } from '../configuration/postes.js';
import {
  DISPERSION,
  ECART_AUTRE,
  EFFET_AGE,
  EFFET_BUTS,
  EFFET_CAPITAINE,
  EFFET_TAILLE,
  GARDIEN_AMATEUR,
  MODELE,
  POIDS,
  PROFILS,
  TAILLE_MOYENNE,
  VERSION_NOTATION,
} from '../configuration/notation.js';
import { generateur, normale } from './hasard.js';

const borner = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Interpolation linéaire dans une table [[x, y], …] triée. */
export function interpoler(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++)
    if (x <= table[i][0]) {
      const [xa, ya] = table[i - 1],
        [xb, yb] = table[i];
      return ya + ((yb - ya) * (x - xa)) / (xb - xa);
    }
  return table.at(-1)[1];
}

/** Poids normalisés par poste, sous forme de paires [indice de l'attribut, poids]. */
const POIDS_POSTE = Object.fromEntries(
  CODES_POSTES.map((p) => {
    const liste = Object.entries(POIDS).flatMap(([rang, w]) =>
      PROFILS[p][rang].map((cle) => [CLES_ATTRIBUTS.indexOf(cle), w]),
    );
    const total = liste.reduce((s, [, w]) => s + w, 0);
    return [p, liste.map(([i, w]) => [i, w / total])];
  }),
);
const COMPTE = Object.fromEntries(CODES_POSTES.map((p) => [p, new Set(POIDS_POSTE[p].map(([i]) => i))]));

/** Qualité brute (non arrondie) pour un poste. notes : tableau des 58 attributs. null si une note utile manque. */
export function qualitePoste(notes, poste) {
  let s = 0;
  for (const [i, w] of POIDS_POSTE[poste]) {
    if (!Number.isFinite(notes?.[i])) return null;
    s += notes[i] * w;
  }
  return s;
}
/** Niveau général arrondi, sur 100, au poste demandé. */
export const niveauAuPoste = (notes, poste) => {
  const q = qualitePoste(notes, poste);
  return q === null ? null : Math.round(q);
};
/** Rendement réel à chaque poste : qualités pour le poste, réduites par le manque d'habitude. */
export function niveauxParPoste(notes, principal, secondaires) {
  const m = maitrises(principal, secondaires);
  return Object.fromEntries(
    CODES_POSTES.map((p) => {
      const q = qualitePoste(notes, p);
      return [p, q === null ? null : Math.round(q * (0.7 + 0.3 * (m[p] / 100)))];
    }),
  );
}

/**
 * Niveau actuel estimé à partir d'indices observables. Fonction pure.
 * indices : { poste, age, niveauClub, presence, matchsObserves, niveauSelection, selections, niveauParcours,
 *   matchsParcours, buts, matchsButs, notorieteReduite, distinctions, sansArticle }. Toute valeur inconnue est null.
 * Renvoie { niveau, confiance, effets }.
 */
export function estimerNiveau(x, M = MODELE) {
  const effets = {};
  let n = x.niveauClub;
  if (!Number.isFinite(n)) return { niveau: null, confiance: 0, effets };
  const ajoute = (nom, v) => {
    effets[nom] = Math.round(v * 100) / 100;
    n += v;
  };

  const { jamais, toujours, inconnue, matchsFiables } = M.presence;
  const poids = x.presence === null ? 0 : borner((x.matchsObserves ?? 0) / matchsFiables, 0, 1);
  const parPresence = x.presence === null ? 0 : jamais + (toujours - jamais) * Math.sqrt(borner(x.presence, 0, 1));
  ajoute('presence', parPresence * poids + inconnue * (1 - poids));

  if (x.age !== null) {
    if (x.age < M.jeune.avant)
      ajoute('jeunesse', -(M.jeune.avant - x.age) * M.jeune.parAn * (1 - 0.7 * (x.presence ?? 0)));
    const seuil = x.poste === 'GK' ? M.vieux.gardien : M.vieux.apres;
    if (x.age > seuil) ajoute('age', -(x.age - seuil) * M.vieux.parAn);
  }
  if (x.niveauParcours !== null && x.matchsParcours > 0) {
    const w = M.parcours.poidsMax * borner(x.matchsParcours / M.parcours.matchsPleinPoids, 0, 1);
    ajoute('parcours', (x.niveauParcours - n) * w);
  }
  if (x.buts !== null && x.matchsButs > 0) {
    const e = ecartButs(x.poste, x.buts, x.matchsButs, M);
    ajoute('buts', borner(e * M.buts.parEcart, -M.buts.max, M.buts.max) * M.buts.lignes[POSTES[x.poste].ligne]);
  }
  if (x.niveauSelection !== null && x.selections > 0) {
    const w = M.selection.poidsMax * Math.sqrt(borner(x.selections / M.selection.selectionsPleinPoids, 0, 1)),
      ecart = x.niveauSelection + M.selection.ecartTitulaire - n;
    /* une petite sélection ne fait jamais baisser un joueur */
    ajoute('selection', Math.max(0, ecart) * w);
  }
  if (x.distinctions) ajoute('distinctions', Math.min(x.distinctions, M.distinctions.max));
  if (x.sansArticle) ajoute('sansArticle', M.sansArticle);
  if (x.notorieteReduite !== null)
    ajoute('notoriete', borner(x.notorieteReduite * M.notoriete.parEcart, -M.notoriete.max, M.notoriete.max));

  if (n > M.sommet.seuil) ajoute('sommet', (n - M.sommet.seuil) * (M.sommet.pente - 1));

  const connus = [x.presence, x.age, x.niveauParcours, x.buts, x.notorieteReduite].filter((v) => v !== null).length;
  return {
    niveau: borner(n, ...M.bornes),
    confiance: Math.round((0.15 + 0.07 * connus + 0.15 * poids + (x.selections > 5 ? 0.05 : 0)) * 100) / 100,
    effets,
  };
}
/** Écart réduit d'efficacité, amorti : deux buts en dix minutes ne font pas un grand attaquant. */
export function ecartButs(poste, buts, matchs, M = MODELE) {
  const [moyenne, ecart] = M.buteursAttendus[poste],
    k = M.buts.matchsInertie,
    taux = (buts + moyenne * k) / (matchs + k);
  return borner((taux - moyenne) / ecart, -2.5, 2.5);
}

/**
 * Estime les 58 attributs pour que le niveau général au poste principal vaille `niveau`.
 * Les faits (âge, taille, efficacité, capitanat) déplacent les attributs concernés ; le reste est un tirage propre
 * à l'identifiant, donc toujours identique.
 */
export function estimerAttributs({
  id,
  niveau,
  poste,
  age = null,
  tailleCm = null,
  efficacite = 0,
  capitaine = false,
}) {
  const R = generateur(id, 'attributs', VERSION_NOTATION),
    profil = PROFILS[poste],
    compte = COMPTE[poste],
    gardien = poste === 'GK';
  const brut = CLES_ATTRIBUTS.map((cle, i) => {
    const tirage = normale(R),
      famille = FAMILLE_DE[cle];
    if (!gardien && famille === 'gardien') {
      const [a, b] = GARDIEN_AMATEUR;
      return borner((a + b) / 2 + (tirage * (b - a)) / 5, a, b);
    }
    let v = niveau + (profil.ecarts[cle] ?? (compte.has(i) ? 0 : ECART_AUTRE)) + tirage * DISPERSION[famille];
    if (tailleCm !== null) v += (EFFET_TAILLE[cle] ?? 0) * borner(tailleCm - TAILLE_MOYENNE[poste], -14, 14);
    if (age !== null && EFFET_AGE[cle]) {
      const [ref, avant, apres] = EFFET_AGE[cle];
      v += age < ref ? (ref - Math.max(age, 16)) * avant : (Math.min(age, 42) - ref) * apres * (gardien ? 0.4 : 1);
    }
    if (!gardien) v += (EFFET_BUTS[cle] ?? 0) * efficacite;
    if (capitaine) v += EFFET_CAPITAINE[cle] ?? 0;
    return v;
  });
  /* recale les attributs qui comptent, puis ceux qui ne comptent pas du même montant */
  let decalage = 0;
  const notes = () =>
    brut.map((v, i) => (!gardien && FAMILLE_DE[CLES_ATTRIBUTS[i]] === 'gardien' ? v : borner(v + decalage, 1, 99)));
  for (let k = 0; k < 12; k++) {
    const ecart = niveau - qualitePoste(notes(), poste);
    if (Math.abs(ecart) < 0.02) break;
    decalage += ecart;
  }
  return notes().map(Math.round);
}

/** Moyenne d'une famille d'attributs, pour l'affichage. */
export function moyenneFamille(notes, famille) {
  const cles = Object.keys(ATTRIBUTS[famille]),
    v = cles.map((c) => notes[CLES_ATTRIBUTS.indexOf(c)]);
  return v.some((x) => !Number.isFinite(x)) ? null : Math.round(v.reduce((s, x) => s + x, 0) / v.length);
}
