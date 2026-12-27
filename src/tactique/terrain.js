/**
 * D'une formation dessinée à l'écran aux repères du moteur : dix places et un gardien sur 105 × 68 m, avec et sans le
 * ballon. `off` et `def` : [avance sur la ligne défensive, largeur], en mètres. Aucun accès à la page.
 */
import { FORMATIONS } from './formations.js';
import { placesPour } from './onze.js';
import { NEUTRES, consignesDe } from './styles.js';

const TYPES = {
  G: ['GK', 'GK'],
  DD: ['RB', 'FB'],
  DG: ['LB', 'FB'],
  MDC: ['DM', 'DM'],
  MC: ['CM', 'CM'],
  MD: ['RW', 'W'],
  MG: ['LW', 'W'],
  MOC: ['AM', 'AM'],
  AD: ['RW', 'W'],
  AG: ['LW', 'W'],
  BU: ['ST', 'ST'],
};
const borner = (v, a, b) => Math.max(a, Math.min(b, v));
/** Ligne brisée : points [x, y] triés par x. */
const ligne = (points, x) => {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++)
    if (x <= points[i][0]) {
      const [a, b] = [points[i - 1], points[i]];
      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
  return points.at(-1)[1];
};
/** Hauteur sur le schéma (0 : attaque) → avance avec, puis sans le ballon. */
const AVEC = [
    [13, 36],
    [24, 31],
    [35, 25],
    [48, 17],
    [58, 10],
    [68, 9],
    [76, 0],
  ],
  SANS = [
    [14, 26],
    [24, 15],
    [36, 17],
    [48, 10.5],
    [58, 9],
    [68, 0],
  ];
/** Part de la largeur du schéma gardée [avec, sans] le ballon, selon le métier. */
const LARGEUR = { CB: [0.8, 0.62], FB: [0.92, 0.575], DM: [0.8, 0.7], CM: [0.85, 0.7], W: [1.06, 0.78] };

/** Places du moteur pour `n` joueurs : { cle, slot, genre, rang, poste, i }, dans l'ordre de la formation. */
export function placesMoteur(formation, n = 11) {
  const vus = {},
    l = placesPour(formation, n),
    sansSentinelle = !l.some((p) => p.poste === 'MDC'),
    centres = l.filter((p) => p.poste === 'MC');
  return l.map((p) => {
    let [slot, genre] = TYPES[p.poste] ?? [p.x >= 50 ? 'RCB' : 'LCB', 'CB'];
    /* métier décrit par la formation : un faux neuf se comporte en meneur, pas en buteur */
    const metier = FORMATIONS[formation].metiers?.[p.rang];
    if (metier) [slot, genre] = metier;
    /* sans milieu défensif, le plus reculé des milieux centraux couvre les montées */
    else if (sansSentinelle && centres.length > 1 && p === centres.reduce((a, b) => (b.y > a.y ? b : a)))
      [slot, genre] = ['DM', 'DM'];
    /* deux milieux défensifs : l'un tient sa place, l'autre accompagne */
    if (slot === 'DM' && vus.DM !== undefined) [slot, genre] = ['CM', 'CM'];
    const rang = (vus[slot] = (vus[slot] ?? -1) + 1);
    return { cle: `p${p.rang}`, slot, genre, rang, poste: p.poste, i: p.rang, x: p.x, y: p.y };
  });
}
const entre = (v, a, b) => a + ((b - a) * v) / 100;

/** Envie d'une place, de 0 à 3 : ce que demande la formation, puis ce que demandent les consignes. */
function envies(p, role = {}, c) {
  const r = { ...role },
    fois = (k, v) => v !== 1 && (r[k] = Math.round((r[k] ?? 1) * v * 100) / 100);
  if (p.genre === 'FB') fois('overlap', entre(c.lateraux, 0.4, 1.6));
  if (['W', 'ST', 'AM'].includes(p.genre)) fois('depth', entre(c.appels, 0.72, 1.28));
  if (['CM', 'AM', 'DM'].includes(p.genre)) fois('box', entre(c.surface, 0.6, 1.4));
  fois('give', entre(c.combinaisons, 0.5, 1.5));
  return r;
}
/**
 * Repères et réglages d'équipe. `consignes` : les axes de styles.js. Une place décrite par `avec` ou `sans` dans la
 * formation va là où le système la demande ; les autres suivent la règle commune à leur métier.
 */
export function planMoteur(formation, consignes, n = 11) {
  const c = { ...NEUTRES, ...consignesDe(), ...consignes },
    f = FORMATIONS[formation],
    places = placesMoteur(formation, n),
    roles = {},
    off = {},
    def = {},
    /* derrière trois centraux, les latéraux jouent toute la longueur du couloir */
    pistons = places.filter((p) => p.genre === 'CB').length > 2,
    aile = entre(c.largeur, 0.86, 1.14),
    serre = entre(c.compacite, 1.14, 0.9);
  for (const p of places) {
    if (p.genre === 'GK') {
      off[p.cle] = [0, 34];
      def[p.cle] = [0, 34];
      continue;
    }
    const e = (p.x / 100) * 68 - 34,
      [kA, kD] = LARGEUR[p.genre] ?? [1, 0.8],
      /* une ligne de cinq se resserre moins : elle couvre déjà toute la largeur */
      cote = p.genre === 'CB' || p.genre === 'FB';
    const role = envies(p, f.roles?.[p.i], c);
    if (Object.keys(role).length) roles[p.cle] = role;
    const a = f.avec?.[p.i],
      s = f.sans?.[p.i],
      monte = p.genre === 'FB' ? entre(c.lateraux, -4, 4) : 0,
      /* un ailier ou un buteur qui ne replie pas garde de l'avance pour repartir */
      reste = ['W', 'ST', 'AM'].includes(p.genre) ? entre(c.repli, 5, -5) : 0;
    const avance =
      p.genre === 'CB'
        ? pistons && Math.abs(e) > 5
          ? 4
          : 0
        : p.genre === 'FB' && pistons
          ? 24
          : ligne(AVEC, p.genre === 'CM' ? Math.min(p.y, 52) : p.y);
    off[p.cle] = a
      ? [Math.max(0, ligne(AVEC, a[1]) + monte), borner(34 + (a[0] * 0.68 - 34) * (cote ? 1 : aile), 6, 62)]
      : [Math.max(0, avance + monte), borner(34 + e * kA * (cote ? 1 : aile), 6, 62)];
    const recul = s
      ? ligne(SANS, s[1]) * serre
      : cote
        ? 0
        : (p.genre === 'W' && p.y > 30 ? ligne(SANS, p.y) + 1 : ligne(SANS, p.y)) * serre;
    def[p.cle] = [
      Math.max(0, recul + reste),
      34 + (s ? (s[0] * 0.68 - 34) * 0.78 : e * kD) * (cote ? 1 : entre(c.compacite, 1.1, 0.95)),
    ];
  }
  return {
    places,
    plan: {
      off,
      def,
      /* sans ballon : où l'on presse, combien de temps on chasse à la perte, où se place la dernière ligne */
      counterPress: entre(c.reaction, 0, 4.5),
      pressH: entre(c.hauteur * 0.5 + c.pression * 0.5, 48, 74),
      deux: c.pression >= 72,
      maxLine: entre(c.hauteur, 36, 48),
      defShift: entre(c.hauteur, -2.5, 2) + entre(c.compacite, -0.5, 0.5),
      /* avec ballon : risque accepté, jeu court, passes vers l'avant, centres */
      vertical: entre(c.verticalite * 0.6 + c.tempo * 0.4, 0.95, 1.25),
      /* à trois derrière, faire tourner entre centraux ne mène à rien : on cherche plus tôt un joueur devant */
      avant: entre(c.verticalite * 0.6 + c.tempo * 0.4, 0.92, 1.12) + (pistons ? 0.09 : 0),
      keep: entre(c.soutien, 0.0185, 0.0225) - (pistons ? 0.002 : 0),
      /* secondes de possession avant de devoir avancer : longue pour qui aime le ballon, courte pour qui va vite */
      patience: entre(c.soutien * 0.5 + (100 - c.verticalite) * 0.3 + (100 - c.tempo) * 0.2, 5, 28),
      court: entre(c.soutien, 0.92, 1.08),
      centres: entre(c.centres, 0.86, 1.14),
      /* réglages fins : 1 ou 0 au milieu de l'axe, donc sans effet tant qu'on n'y touche pas */
      roles,
      risque: entre(c.risque, 0.82, 1.18),
      renversements: entre(c.renversements, 0.7, 1.3),
      appels: entre(c.appels, 1.35, 0.65),
      tirs: entre(c.tirs, -0.012, 0.012),
      combine: entre(c.combinaisons, 0.9, 1.1),
    },
  };
}
export const formationMoteur = (f) => Boolean(FORMATIONS[f]);
