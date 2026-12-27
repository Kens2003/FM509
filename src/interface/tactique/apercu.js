/**
 * Aperçu d'une tactique sur un petit terrain, équipe attaquant vers le haut. Les positions sont celles que le moteur
 * recevra (src/tactique/lecture.js) : l'image change dès qu'une consigne change.
 */
import { h, brut } from '../noyau/html.js';
import { LIGNES } from '../composants/dessins.js';
import { mesurer, situer } from '../../tactique/lecture.js';

export const VUES = [
  ['avec', 'Avec le ballon'],
  ['sans', 'Sans le ballon'],
  ['perte', 'À la perte'],
];
const n1 = (v) => Math.round(v * 10) / 10;
/** Mètres du moteur → repère du dessin (68 × 105, but adverse en haut). */
const ecran = (p) => ({ x: n1(p.y), y: n1(105 - p.x) });
function fleche(a, b, cls = '') {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 4) return '';
  const u = { x: (b.x - a.x) / d, y: (b.y - a.y) / d },
    p = (s) => `${n1(b.x - u.x * 2.4 - s * u.y * 1.5)} ${n1(b.y - u.y * 2.4 + s * u.x * 1.5)}`;
  return `<path class="${cls}" d="M${n1(a.x + u.x * 3)} ${n1(a.y + u.y * 3)}L${n1(b.x)} ${n1(b.y)}M${p(1)}L${n1(b.x)} ${n1(b.y)}L${p(-1)}"/>`;
}
/** Courses demandées à une place : appel, décrochage, dédoublement, projection. */
function courses(p, consignes) {
  const e = ecran(p),
    r = p.role,
    l = [];
  if ((r.depth ?? 1) > 1.12 && ['W', 'ST', 'AM'].includes(p.genre))
    l.push(fleche(e, { x: e.x + (34 - e.x) * 0.2, y: e.y - 12 }, 'course'));
  if ((r.drop ?? 1) > 1.12 && ['W', 'ST', 'AM'].includes(p.genre)) l.push(fleche(e, { x: e.x, y: e.y + 11 }, 'course'));
  if (p.genre === 'FB' && (r.overlap ?? 1) * (consignes.lateraux >= 62 ? 1.1 : 1) > 1.12)
    l.push(fleche(e, { x: e.x < 34 ? 5 : 63, y: e.y - 14 }, 'course'));
  if (['CM', 'DM', 'AM'].includes(p.genre) && (r.box ?? 1) > 1.12)
    l.push(fleche(e, { x: e.x + (34 - e.x) * 0.35, y: Math.max(12, e.y - 17) }, 'course'));
  return l.join('');
}
/** `autre` : consignes que l'on survole, montrées en transparence pour comparer avant de choisir. */
export function apercu(formation, consignes, { vue = 'avec', autre = null, numeros = null } = {}) {
  const s = situer(formation, consignes, vue),
    pts = s.points.map((p) => ({ ...p, e: ecran(p) })),
    champ = pts.filter((p) => p.genre !== 'GK'),
    f = autre && situer(formation, autre, vue),
    fond = [],
    traits = [],
    ligne = n1(105 - s.ligne);
  if (vue === 'sans') {
    const haut = n1(105 - s.plan.pressH);
    fond.push(
      `<rect class="zone-pressing" x="2" y="${haut}" width="64" height="${n1(Math.max(4, ligne - haut))}" style="opacity:${n1(0.1 + consignes.pression / 220)}"/>`,
      ...champ
        .filter((p) => p.genre === 'CB' || p.genre === 'DM')
        .map((p) => `<circle class="zone-couverture" cx="${p.e.x}" cy="${p.e.y}" r="${p.genre === 'DM' ? 9 : 7}"/>`),
    );
    if (s.plan.deux)
      for (const p of [...champ].sort((a, b) => b.x - a.x).slice(0, 2))
        traits.push(fleche(p.e, { x: p.e.x + (34 - p.e.x) * 0.3, y: p.e.y - 11 }, 'pressing'));
  } else if (vue === 'avec') {
    /* couloirs vraiment occupés */
    for (const [x, dedans] of [
      [2, (p) => p.y < 16],
      [54, (p) => p.y > 52],
    ]) {
      const n = champ.filter((p) => dedans(p) && p.x > 45).length;
      if (n) fond.push(`<rect class="couloir" x="${x}" y="8" width="12" height="52" style="opacity:${n1(0.12 * n)}"/>`);
    }
    /* soutien : le milieu le plus proche du ballon et ses appuis */
    const porteur = champ.reduce((a, b) =>
        Math.hypot(b.e.x - 34, b.e.y - 52) < Math.hypot(a.e.x - 34, a.e.y - 52) ? b : a,
      ),
      n = consignes.soutien >= 82 ? 5 : consignes.soutien >= 62 ? 4 : consignes.soutien >= 35 ? 3 : 2;
    for (const p of champ
      .filter((q) => q !== porteur)
      .sort((a, b) => dist(a, porteur) - dist(b, porteur))
      .slice(0, n))
      traits.push(`<path class="appui" d="M${porteur.e.x} ${porteur.e.y}L${p.e.x} ${p.e.y}"/>`);
    for (const p of champ) traits.push(courses(p, consignes));
    /* direction privilégiée : d'autant plus longue que le jeu est vertical */
    const direction = (c, x, cls) => fleche({ x, y: 84 }, { x, y: 76 - c.verticalite * 0.26 }, cls);
    traits.push(direction(consignes, 34, 'direction'));
    if (autre && autre.verticalite !== consignes.verticalite) traits.push(direction(autre, 38, 'direction fantome'));
  } else
    for (const p of champ)
      traits.push(fleche(p.e, ecran(p.vers), consignes.reaction >= 62 && p.genre !== 'CB' ? 'pressing' : 'course'));
  const xs = champ.map((p) => p.e.x),
    [g, d] = [Math.min(...xs), Math.max(...xs)],
    bas = vue === 'sans' ? ligne + 7 : ligne + 8;
  traits.push(
    `<path class="cote" d="M${g} ${bas}H${d}M${g} ${bas - 1.6}v3.200M${d} ${bas - 1.6}v3.200"/><path class="ligne-bloc" d="M2 ${ligne + 3.4}H66"/>`,
  );
  if (f)
    traits.push(
      ...f.points
        .filter((p) => p.genre !== 'GK')
        .map((p) => {
          const a = ecran(p),
            b = pts[p.rang]?.e ?? a;
          return `<path class="lien-fantome" d="M${b.x} ${b.y}L${a.x} ${a.y}"/><circle class="fantome-place" cx="${a.x}" cy="${a.y}" r="3"/>`;
        }),
    );
  const nomVue = VUES.find((v) => v[0] === vue)[1];
  return h`<svg class="mini-terrain apercu-terrain" viewBox="0 0 68 105" role="img" aria-label="${formation}, ${nomVue.toLowerCase()} : ligne à ${Math.round(s.ligne)} mètres, largeur ${mesurer(s.points).largeur} mètres"><rect width="68" height="105" rx="4" class="pelouse"/>${brut(fond.join(''))}${LIGNES}<g class="traits">${brut(traits.join(''))}</g>${pts.map(
    (p) =>
      h`<g class="joueur ${p.genre === 'GK' ? 'gardien' : ''}" style="transform:translate(${p.e.x}px,${p.e.y}px)"><circle r="3.300"/>${numeros?.[p.rang] ? h`<text y="1.200" text-anchor="middle" font-size="3.300">${numeros[p.rang]}</text>` : ''}</g>`,
  )}</svg>`;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Chiffres de l'aperçu, en mètres. */
export function chiffres(formation, consignes, vue) {
  const { points, ligne } = situer(formation, consignes, vue),
    m = mesurer(points);
  return [
    ['Ligne', `${Math.round(ligne)} m`],
    ['Largeur', `${m.largeur} m`],
    ['Défense – milieu', m.ecart === null ? '–' : `${m.ecart} m`],
  ];
}
