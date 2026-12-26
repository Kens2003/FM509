/** Potentiel, développement et vieillissement. Le potentiel est une estimation, jamais une promesse. */
import { CLES_ATTRIBUTS } from '../configuration/attributs.js';
import { POSTES } from '../configuration/postes.js';
import { MARGE_AGE, PLAFOND_POTENTIEL, VERSION_NOTATION } from '../configuration/notation.js';
import { AGES_REPERES, COURBES, DEVELOPPEMENTS, HASARD_ANNUEL, courbeDe } from '../configuration/progression.js';
import { interpoler } from './calculNiveau.js';
import { generateur, normale } from './hasard.js';

/** Potentiel estimé, fourchette et repères d'âge d'un joueur. Déterministe pour un identifiant donné. */
export function estimerPotentiel({ id, niveau, age, poste }) {
  const R = generateur(id, 'potentiel', VERSION_NOTATION),
    de = R(),
    t = normale(R),
    t2 = normale(R),
    t3 = normale(R),
    t4 = normale(R);
  let cumul = 0,
    developpement = 'regulier';
  for (const [nom, { poids }] of Object.entries(DEVELOPPEMENTS)) {
    cumul += poids;
    if (de < cumul) {
      developpement = nom;
      break;
    }
  }
  const dec = DEVELOPPEMENTS[developpement].decalage,
    rep = AGES_REPERES[POSTES[poste].ligne],
    ages = {
      ageMaturite: Math.round(rep.maturite + dec * 0.7 + t2 * 0.6),
      ageDeclin: Math.round(rep.declin + dec * 0.6 + t3 * 0.8),
      ageRetraite: Math.round(rep.retraite + dec * 0.4 + t4 * 1.3),
    };
  if (age !== null) ages.ageRetraite = Math.max(ages.ageRetraite, age + 1);
  if (niveau === null) return { potentiel: null, potentielMin: null, potentielMax: null, developpement, ...ages };
  /* plus on est déjà haut, plus la marge se réduit */
  const marge = interpoler(MARGE_AGE, (age ?? 26) - dec * 0.5) * Math.min(1, (PLAFOND_POTENTIEL - niveau) / 32),
    borne = (v) => Math.round(Math.min(PLAFOND_POTENTIEL, Math.max(niveau, v)));
  const p = niveau + marge * Math.max(0.1, 0.72 + 0.28 * t),
    potentiel = borne(p);
  return {
    potentiel,
    potentielMin: Math.min(potentiel, borne(niveau + marge * 0.25)),
    potentielMax: borne(p + marge * 0.55),
    developpement,
    ...ages,
  };
}

/** Évolution attendue d'un attribut sur un an, sans hasard : positive ou négative. */
export function evolutionAttendue({ attribut, note, plafond, age, poste, developpement = 'regulier' }) {
  const c = COURBES[courbeDe(attribut)],
    rep = AGES_REPERES[POSTES[poste].ligne],
    dec = c.decalage + (DEVELOPPEMENTS[developpement]?.decalage ?? 0),
    maturite = rep.maturite + dec,
    declin = rep.declin + dec;
  if (age < maturite) return (Math.max(0, plafond - note) / Math.max(1.5, maturite - age + 1)) * c.hausse;
  if (age < declin) return Math.max(0, Math.min(0.4, (plafond - note) * 0.1));
  return -(c.baisse + c.acceleration * (age - declin));
}

/**
 * Fait évoluer les 58 attributs sur une durée (en années). Renvoie un nouveau tableau, sans arrondi : la carrière
 * garde les décimales, l'affichage arrondit.
 * R : hasard de la carrière. facteur : 1 = temps de jeu et entraînement normaux, 0 = aucune progression.
 */
export function faireEvoluer(notes, { age, poste, niveau, potentiel, developpement, duree = 1, facteur = 1, R }) {
  const marge = Math.max(0, (potentiel ?? niveau) - niveau);
  return notes.map((note, i) => {
    if (!Number.isFinite(note)) return note;
    const attribut = CLES_ATTRIBUTS[i];
    let d = evolutionAttendue({ attribut, note, plafond: note + marge, age, poste, developpement });
    if (d > 0) d *= facteur;
    d = d * duree + normale(R) * HASARD_ANNUEL * Math.sqrt(duree);
    return Math.min(99, Math.max(1, note + d));
  });
}

/** Probabilité de prendre sa retraite dans l'année : jamais certaine à un âge fixe. */
export function probabiliteRetraite(age, ageRetraite) {
  if (age === null || age < 30) return 0;
  return Math.min(0.97, 1 / (1 + Math.exp(-(age - ageRetraite) * 1.1)));
}
