/**
 * La MOY d'un joueur : une note entière sur 100, la même partout (fiche, listes, tactique, marché). Elle vient de six
 * moyennes de champ, plus GAR pour les gardiens, pondérées selon le poste naturel. Elle ne dépend ni du club, ni de la
 * forme, ni du poste occupé un jour de match. Aucun accès à la page.
 */
import { CLES_ATTRIBUTS } from '../configuration/attributs.js';

export const VERSION_MOYENNE = 1;
/** Composition des moyennes, en pourcentage. */
export const GROUPES_MOY = {
  PAS: { passesCourtes: 35, passesLongues: 25, vision: 25, centres: 15 },
  VIT: { acceleration: 45, vitesse: 55 },
  DRI: { dribble: 40, controle: 35, agilite: 25 },
  TIR: { finition: 40, puissanceFrappe: 20, tirsLoin: 20, sangFroid: 20 },
  DEF: { placementDefensif: 30, interceptions: 30, taclesDebout: 25, marquage: 15 },
  PHY: { endurance: 35, force: 30, equilibre: 20, detente: 15 },
  GAR: { reflexes: 30, priseBalle: 20, sortiesAeriennes: 15, placement: 20, unContreUn: 15 },
};
export const NOMS_MOY = {
  PAS: 'Passe',
  VIT: 'Vitesse',
  DRI: 'Dribble',
  TIR: 'Tir',
  DEF: 'Défense',
  PHY: 'Physique',
  GAR: 'Gardien',
};
const champ = (PAS, VIT, DRI, TIR, DEF, PHY) => ({ PAS, VIT, DRI, TIR, DEF, PHY });
const AVANT = champ(10, 15, 15, 40, 0, 20),
  AILIER = champ(20, 25, 30, 20, 0, 5),
  MILIEU = champ(35, 10, 20, 10, 15, 10),
  LATERAL = champ(20, 20, 15, 5, 25, 15),
  CENTRAL = champ(10, 10, 5, 0, 50, 25);
/** Mélange de deux profils pour les postes hybrides ; k = part du second. */
const entre = (a, b, k = 0.5) => Object.fromEntries(Object.keys(a).map((c) => [c, a[c] * (1 - k) + b[c] * k]));
export const POIDS_MOY = {
  GK: { GAR: 80, PAS: 12, PHY: 8 },
  CB: CENTRAL,
  LB: LATERAL,
  RB: LATERAL,
  LWB: entre(LATERAL, AILIER, 0.3),
  RWB: entre(LATERAL, AILIER, 0.3),
  DM: entre(MILIEU, CENTRAL, 0.4),
  CM: MILIEU,
  AM: entre(MILIEU, AILIER),
  LM: entre(AILIER, MILIEU, 0.35),
  RM: entre(AILIER, MILIEU, 0.35),
  LW: AILIER,
  RW: AILIER,
  SS: entre(AVANT, AILIER, 0.45),
  ST: AVANT,
};
/**
 * Correction d'échelle par poste, en points. Les attributs de la base sont dispersés autour du niveau général : sans
 * elle, un même niveau donnerait des MOY différentes d'un poste à l'autre. Mesurée sur les 5 535 joueurs des dix
 * championnats : c'est l'écart moyen entre le niveau général et la moyenne pondérée, arrondi au demi-point.
 */
export const ECHELLE_MOY = {
  GK: 3,
  CB: 4,
  LB: 3,
  RB: 3,
  LWB: 4,
  RWB: 3.5,
  DM: 4.5,
  CM: 3.5,
  AM: 4,
  LM: 3,
  RM: 3.5,
  LW: 0.5,
  RW: 0.5,
  SS: 3,
  ST: 3,
};

const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
const LISTES = Object.fromEntries(
  Object.entries(GROUPES_MOY).map(([g, p]) => [g, Object.entries(p).map(([c, w]) => [RANG[c], w])]),
);
function groupe(notes, g) {
  let s = 0,
    t = 0;
  for (const [i, w] of LISTES[g]) {
    if (!Number.isFinite(notes?.[i])) continue;
    s += notes[i] * w;
    t += w;
  }
  return t ? s / t : null;
}
/** MOY avant arrondi. `null` si aucune moyenne utile n'est connue. */
export function moyenneBrute(notes, poste) {
  let s = 0,
    t = 0;
  for (const [g, w] of Object.entries(POIDS_MOY[poste] ?? MILIEU)) {
    if (!w) continue;
    const v = groupe(notes, g);
    if (v === null) continue;
    s += v * w;
    t += w;
  }
  return t ? s / t + (ECHELLE_MOY[poste] ?? 0) : null;
}
/** Un seul arrondi, à la fin. */
export function moyenne(notes, poste) {
  const v = moyenneBrute(notes, poste);
  return v === null ? null : Math.min(99, Math.max(1, Math.round(v)));
}
/** Les moyennes affichées sur la fiche ; `aRevoir` si une moyenne indispensable au poste manque. */
export function moyennes(notes, poste) {
  const poids = POIDS_MOY[poste] ?? MILIEU,
    l = Object.fromEntries(
      Object.keys(GROUPES_MOY)
        .filter((g) => g !== 'GAR' || poste === 'GK')
        .map((g) => {
          const v = groupe(notes, g);
          return [g, v === null ? null : Math.round(v)];
        }),
    );
  return {
    ...l,
    MOY: moyenne(notes, poste),
    aRevoir: Object.entries(poids).some(([g, w]) => w >= 20 && l[g] === null),
  };
}

/**
 * Déplace les attributs pour que la MOY vaille `cible`, en gardant le profil : à la hausse, les points forts montent
 * plus que les points faibles ; à la baisse, ce sont les points faibles qui cèdent d'abord. `fixes` : valeurs imposées,
 * comme une finition de 98.
 */
export function calibrerProfil(notes, poste, cible, fixes = {}) {
  const poids = POIDS_MOY[poste] ?? MILIEU,
    max = Math.max(...Object.values(poids)),
    gardien = poste === 'GK',
    premier = CLES_ATTRIBUTS.indexOf('reflexes'),
    base = notes.map((v, i) => fixes[CLES_ATTRIBUTS[i]] ?? v),
    champ = notes.slice(0, premier),
    moy = champ.reduce((s, v) => s + v, 0) / champ.length,
    /* les notes de gardien d'un joueur de champ ne bougent pas, ni les valeurs imposées */
    fige = (i) => CLES_ATTRIBUTS[i] in fixes || (!gardien && i >= premier),
    sens = Math.sign(cible - moyenneBrute(base, poste)),
    part = CLES_ATTRIBUTS.map((c, i) => {
      const g = Object.keys(GROUPES_MOY).find((x) => c in GROUPES_MOY[x]),
        role = gardien ? (g === 'GAR' ? 1 : 0.4) : g ? 0.3 + (0.7 * (poids[g] ?? 0)) / max : 0.35;
      return gardien ? role : role * Math.min(1.6, Math.max(0.5, 1 + (sens * (notes[i] - moy)) / 45));
    });
  let k = 0;
  const bouger = () => base.map((v, i) => (fige(i) ? v : Math.min(99, Math.max(1, v + k * part[i]))));
  for (let n = 0; n < 80; n++) {
    const e = cible - moyenneBrute(bouger(), poste);
    if (Math.abs(e) < 0.05) break;
    k += e;
  }
  const r = bouger().map(Math.round);
  /* l'arrondi des attributs peut faire perdre un demi-point */
  for (let n = 0, i = 0; n < 300 && moyenne(r, poste) !== cible; n++, i = (i + 1) % r.length)
    if (!fige(i) && part[i] > 0.5) r[i] = Math.min(99, Math.max(1, r[i] + Math.sign(cible - moyenneBrute(r, poste))));
  return r;
}

/**
 * Première version du calage, gardée pour relire les carrières déjà commencées.
 * Déplace les attributs pour que la MOY vaille `cible`. Les moyennes qui comptent le plus au poste bougent davantage :
 * un buteur monte surtout en tir, un défenseur surtout en défense. `plafonds` : maximum par attribut.
 */
export function calibrer(notes, poste, cible, plafonds = {}) {
  const poids = POIDS_MOY[poste] ?? MILIEU,
    max = Math.max(...Object.values(poids)),
    part = CLES_ATTRIBUTS.map((c) => {
      const g = Object.keys(GROUPES_MOY).find((x) => c in GROUPES_MOY[x]);
      if (g === 'GAR' || POIDS_MOY.GK === poids) return g === 'GAR' ? 1 : 0.5;
      return g ? 0.55 + (0.45 * (poids[g] ?? 0)) / max : 0.6;
    }),
    gardien = poste === 'GK',
    borne = (v, i) => Math.min(plafonds[CLES_ATTRIBUTS[i]] ?? 99, Math.max(1, v)),
    /* les notes de gardien d'un joueur de champ ne bougent pas */
    fige = (i) => !gardien && i >= CLES_ATTRIBUTS.indexOf('reflexes');
  let k = 0;
  const bouger = () => notes.map((v, i) => (fige(i) ? v : borne(v + k * part[i], i)));
  for (let n = 0; n < 40; n++) {
    const e = cible - moyenneBrute(bouger(), poste);
    if (Math.abs(e) < 0.1) break;
    k += e;
  }
  const r = bouger().map(Math.round);
  /* l'arrondi des attributs peut faire perdre un demi-point */
  for (let n = 0, i = 0; n < 200 && moyenne(r, poste) !== cible; n++, i = (i + 1) % r.length) {
    if (fige(i)) continue;
    const v = borne(r[i] + Math.sign(cible - moyenneBrute(r, poste)), i);
    r[i] = v;
  }
  return r;
}
