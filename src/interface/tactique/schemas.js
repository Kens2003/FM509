/** Petits schémas des consignes : ce que fait l'équipe pour chaque choix, équipe attaquant vers le haut. */
import { h, brut } from '../noyau/html.js';

const n1 = (v) => Math.round(v * 10) / 10;
const pt = (x, y, c = '') => `<circle class="${c}" cx="${n1(x)}" cy="${n1(y)}" r="2.6"/>`;
/** Flèche droite, ou courbée quand `b` est donné. */
function fl(x1, y1, x2, y2, c = '', b = 0) {
  const cx = (x1 + x2) / 2 + b,
    cy = (y1 + y2) / 2,
    a = Math.atan2(y2 - cy, x2 - cx),
    p = (d) => `${n1(x2 - 4 * Math.cos(a + d))} ${n1(y2 - 4 * Math.sin(a + d))}`;
  return `<path class="${c}" d="M${n1(x1)} ${n1(y1)}Q${n1(cx)} ${n1(cy)} ${n1(x2)} ${n1(y2)}M${p(0.5)}L${n1(x2)} ${n1(y2)}L${p(-0.5)}"/>`;
}
const but = '<path class="trait" d="M20 1h24M26 1v4h12V1"/>',
  surface = '<path class="trait" d="M12 1v15h40V1"/>';
const boucle = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

/** Un dessin par axe ; `i` : rang du choix, de 0 à 3. Repère 64 × 44. */
const DESSINS = {
  verticalite: (i) =>
    [
      () =>
        pt(10, 36) +
        pt(28, 34) +
        pt(46, 36) +
        pt(38, 22) +
        fl(13, 36, 25, 34) +
        fl(31, 34, 43, 36) +
        fl(45, 33, 40, 25),
      () => pt(14, 38) + pt(34, 28) + pt(22, 14) + fl(16, 36, 31, 29) + fl(33, 25, 24, 17),
      () => pt(26, 39) + pt(38, 23) + pt(32, 7) + fl(27, 36, 36, 26) + fl(37, 20, 33, 11),
      () => pt(30, 40) + pt(36, 5) + pt(14, 24, 'pale') + pt(50, 24, 'pale') + fl(31, 37, 36, 9, 'fort'),
    ][i](),
  tempo: (i) => pt(12, 22) + boucle(i + 1, (k) => `<path class="fort" d="M${21 + k * 10} 13l8 9-8 9"/>`),
  soutien: (i) => {
    const d = [24, 18, 13, 10][i],
      n = [2, 3, 4, 5][i];
    return (
      boucle(n, (k) => {
        const a = -Math.PI / 2 + ((k + 0.5) * 2 * Math.PI) / n;
        const x = 32 + Math.cos(a) * d * 1.15,
          y = 23 + Math.sin(a) * d * 0.78;
        return `<path class="trait" d="M32 23L${n1(x)} ${n1(y)}"/>${pt(x, y)}`;
      }) + pt(32, 23, 'ballon')
    );
  },
  risque: (i) =>
    pt(32, 38, 'ballon') +
    pt(22, 18, 'eux') +
    pt(42, 18, 'eux') +
    [
      fl(29, 37, 12, 33) + pt(9, 32),
      fl(35, 36, 51, 22) + pt(54, 20),
      fl(32, 34, 32, 9, 'fort') + pt(32, 6),
      fl(32, 34, 32, 9, 'fort') + fl(30, 34, 15, 9, 'fort') + fl(34, 34, 49, 9, 'fort'),
    ][i],
  largeur: (i) => {
    const d = [10, 17, 23, 28][i];
    return (
      `<path class="fort" d="M${32 - d} 40h${2 * d}M${32 - d} 37v6M${32 + d} 37v6"/>` +
      pt(32 - d, 14) +
      pt(32 + d, 14) +
      pt(32 - d * 0.4, 22) +
      pt(32 + d * 0.4, 22) +
      pt(32, 9)
    );
  },
  renversements: (i) =>
    pt(8, 26, 'ballon') +
    pt(56, 22) +
    [
      fl(11, 25, 22, 14) + pt(25, 12),
      fl(11, 25, 29, 29) + fl(34, 29, 53, 23) + pt(31, 30),
      `<g class="fort">${fl(11, 24, 53, 20, '', 0.1)}</g>` + pt(32, 32, 'pale'),
      `<path class="fort" d="M10 22Q32 -2 53 17M48 16l5 1-1-5"/><path class="fort" d="M54 27Q32 48 11 31M16 32l-5-1 1 5"/>`,
    ][i],
  lateraux: (i) => {
    const y = [36, 27, 15, 7][i];
    return (
      pt(24, 38) +
      pt(40, 38) +
      (i ? fl(7, 36, 7, y + 3, 'fort') + fl(57, 36, 57, y + 3, 'fort') : '') +
      pt(7, y) +
      pt(57, y)
    );
  },
  combinaisons: (i) =>
    pt(20, 36, 'ballon') +
    pt(44, 26) +
    fl(23, 35, 41, 27) +
    (i > 0 ? fl(42, 23, 24, 14, i > 1 ? 'fort' : '') : '') +
    (i > 1 ? fl(19, 33, 20, 16, 'course') : '') +
    (i > 2 ? pt(22, 12) + fl(25, 11, 42, 6, 'fort') + pt(45, 5) : ''),
  centres: (i) =>
    but +
    surface +
    [
      fl(8, 26, 26, 24) + pt(6, 26, 'ballon') + pt(29, 24),
      fl(7, 18, 28, 11, '', 0) + pt(5, 20, 'ballon') + pt(32, 11),
      fl(6, 14, 28, 9, 'fort') + fl(58, 14, 38, 10, 'fort') + pt(33, 10),
      fl(6, 12, 27, 7, 'fort') +
        fl(58, 12, 37, 7, 'fort') +
        fl(6, 28, 26, 13, 'fort') +
        fl(58, 28, 38, 13, 'fort') +
        pt(32, 10),
    ][i],
  tirs: (i) => {
    const y = [12, 19, 29, 38][i];
    return (
      but +
      surface +
      pt(32, y, 'ballon') +
      fl(32, y - 3, 31, 6, 'fort') +
      (i > 2 ? pt(14, 30) + fl(16, 28, 28, 7, 'fort') + pt(50, 30) + fl(48, 28, 36, 7, 'fort') : '')
    );
  },
  appels: (i) =>
    `<path class="ligne-def" d="M6 20h52"/>` +
    [
      pt(32, 26) + fl(32, 29, 32, 39, 'course') + pt(16, 28) + pt(48, 28),
      pt(20, 28) + fl(20, 25, 22, 11, 'course') + pt(44, 25) + fl(44, 28, 42, 38, 'course'),
      pt(20, 28) + fl(20, 25, 23, 9, 'fort') + pt(44, 28) + fl(44, 25, 41, 9, 'fort'),
      pt(12, 28) +
        fl(12, 25, 17, 8, 'fort') +
        pt(32, 28) +
        fl(32, 25, 32, 7, 'fort') +
        pt(52, 28) +
        fl(52, 25, 47, 8, 'fort'),
    ][i],
  surface: (i) =>
    but +
    surface +
    [
      [[32, 10]],
      [
        [26, 10],
        [40, 12],
      ],
      [
        [22, 9],
        [34, 8],
        [43, 13],
      ],
      [
        [18, 9],
        [28, 7],
        [38, 8],
        [46, 12],
        [31, 14],
      ],
    ][i]
      .map(([x, y]) => pt(x, y))
      .join('') +
    boucle(3 - Math.min(i, 3), (k) => pt(20 + k * 12, 32, 'pale')),
  hauteur: (i) => {
    const y = [36, 27, 18, 10][i];
    return (
      `<rect class="zone" x="4" y="${y - 9}" width="56" height="12" rx="2"/><path class="trait" d="M4 22h56"/><path class="fort" d="M4 ${y + 3}h56"/>` +
      boucle(4, (k) => pt(12 + k * 13.3, y))
    );
  },
  pression: (i) =>
    pt(32, 12, 'eux') +
    [
      pt(20, 32) + pt(32, 34) + pt(44, 32),
      pt(32, 32) + fl(32, 29, 32, 17, 'course') + pt(16, 34) + pt(48, 34),
      pt(20, 28) + fl(21, 26, 28, 16, 'fort') + pt(44, 28) + fl(43, 26, 36, 16, 'fort') + pt(32, 36),
      pt(12, 20) +
        fl(15, 19, 27, 14, 'fort') +
        pt(52, 20) +
        fl(49, 19, 37, 14, 'fort') +
        pt(32, 32) +
        fl(32, 29, 32, 17, 'fort'),
    ][i],
  reaction: (i) =>
    pt(32, 10, 'eux') +
    [
      pt(18, 20) +
        fl(18, 23, 18, 39, 'course') +
        pt(46, 20) +
        fl(46, 23, 46, 39, 'course') +
        fl(32, 24, 32, 39, 'course') +
        pt(32, 21),
      pt(32, 26) +
        fl(32, 23, 32, 15) +
        pt(14, 24) +
        fl(14, 27, 14, 38, 'course') +
        pt(50, 24) +
        fl(50, 27, 50, 38, 'course'),
      pt(18, 24) + fl(20, 22, 28, 13, 'fort') + pt(46, 24) + fl(44, 22, 36, 13, 'fort') + pt(32, 36),
      `<circle class="zone" cx="32" cy="12" r="13"/>` +
        pt(14, 14) +
        fl(17, 13, 27, 11, 'fort') +
        pt(50, 14) +
        fl(47, 13, 37, 11, 'fort') +
        pt(24, 28) +
        fl(25, 25, 30, 15, 'fort') +
        pt(40, 28) +
        fl(39, 25, 34, 15, 'fort'),
    ][i],
  compacite: (i) => {
    const e = [15, 11, 8, 5.5][i],
      m = 23;
    return [-1, 0, 1]
      .map((k) => `<path class="trait" d="M8 ${m + k * e}h48"/>` + boucle(4, (j) => pt(13 + j * 12.6, m + k * e)))
      .join('')
      .concat(`<path class="fort" d="M61 ${m - e}v${2 * e}M59 ${m - e}h4M59 ${m + e}h4"/>`);
  },
  repli: (i) => {
    const y = [9, 18, 27, 34][i];
    return (
      `<path class="ligne-def" d="M6 39h52"/>` +
      (i ? fl(18, 7, 18, y - 3, 'course') + fl(46, 7, 46, y - 3, 'course') : '') +
      pt(18, y) +
      pt(46, y) +
      pt(32, Math.min(y, 24)) +
      boucle(4, (k) => pt(12 + k * 13.3, 39, 'pale'))
    );
  },
};
export const schema = (axe, i) =>
  h`<svg class="schema" viewBox="0 0 64 44" aria-hidden="true">${brut(DESSINS[axe](i))}</svg>`;
