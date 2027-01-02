/** Dessins vectoriels originaux : logo, maillots, écussons, drapeaux, avatars, trophées, terrain. */
import { h, brut } from '../noyau/html.js';
import { preferences } from '../noyau/preferences.js';
import { DRAPEAUX } from './drapeaux.js';

export const logo = (cls = '') => h`<span class="logo ${cls}" role="img" aria-label="FM509"
  ><span aria-hidden="true">FM5</span
  ><svg class="logo-zero" viewBox="0 0 60 72" aria-hidden="true"><rect x="6" y="6" width="48" height="60" rx="24" /><path d="M6 36h12M42 36h12" /><circle cx="30" cy="36" r="11" /></svg
  ><span aria-hidden="true">9</span></span>`;

/** Lisibilité : numéro noir ou blanc selon la couleur du maillot. */
function clair(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150;
}
let suite = 0;
const CORPS = 'M22 6 8 12 1 29l11 5 3-6v32q0 3 3 3h28q3 0 3-3V28l3 6 11-5-7-17-14-6q-10 7-20 0Z';
const MOTIFS = {
  uni: () => '',
  rayures: (c) => `<path fill="${c}" d="M19 0h6v64h-6zM29 0h6v64h-6zM39 0h6v64h-6z"/>`,
  bande: (c) => `<path fill="${c}" d="M0 30h64v11H0z"/>`,
  echarpe: (c) => `<path fill="${c}" d="M8 8 20 4l36 48-8 10Z"/>`,
  moitie: (c) => `<path fill="${c}" d="M32 0h32v64H32z"/>`,
  manches: (c) => `<path fill="${c}" d="M0 0h15v40H0zM49 0h15v40H49z"/>`,
};
/** `tenue` : { principale, seconde, motif }. */
export function maillot(tenue, numero, { taille = 34, titre } = {}) {
  const t = tenue || { principale: '#d9d9d6', seconde: '#bdbdb8', motif: 'uni' },
    id = `m${suite++}`,
    encre = t.numero || (clair(t.principale) ? '#111111' : '#ffffff'),
    contour = clair(t.principale) ? '#ffffff' : '#111111',
    motif = (MOTIFS[t.motif] || MOTIFS.uni)(t.seconde);
  const num =
    preferences.maillot === 'numero' && numero !== null && numero !== undefined && numero !== ''
      ? `<text x="32" y="45" text-anchor="middle" font-size="25" font-weight="800" fill="${encre}"${t.motif && t.motif !== 'uni' && t.motif !== 'manches' ? ` stroke="${contour}" stroke-width="4" paint-order="stroke" stroke-linejoin="round"` : ''}>${Number(numero)}</text>`
      : '';
  return h`<svg class="maillot" width="${taille}" height="${taille}" viewBox="0 0 64 66" ${titre ? h`role="img" aria-label="${titre}"` : h`aria-hidden="true"`}><clipPath id="${id}"><path d="${CORPS}"/></clipPath><g clip-path="url(#${id})"><path fill="${t.principale}" d="M0 0h64v66H0z"/>${brut(motif)}<path d="M15 28v36M49 28v36" stroke="#000" stroke-opacity=".12" stroke-width="2"/></g><path d="${CORPS}" fill="none" stroke="#111" stroke-opacity=".34" stroke-width="1.6" stroke-linejoin="round"/><path d="M22 6q10 7 20 0" fill="none" stroke="${t.seconde}" stroke-width="3"/>${brut(num)}</svg>`;
}

const FORMES = [
  'M32 3 58 10v24q0 18-26 27Q6 52 6 34V10Z',
  'M32 3a29 29 0 1 0 0 58 29 29 0 0 0 0-58Z',
  'M8 5h48v32q0 13-24 24Q8 50 8 37Z',
  'M32 2 60 18v28L32 62 4 46V18Z',
];
const PARTITIONS = [
  (c) => `<path fill="${c}" d="M32 0h32v64H32z"/>`,
  (c) => `<path fill="${c}" d="M0 0h64v22H0z"/>`,
  (c) => `<path fill="${c}" d="M0 46 46 0h18v18L18 64H0Z"/>`,
  (c) => `<path fill="none" stroke="${c}" stroke-width="7" d="M0 50 32 24l32 26"/>`,
  (c) => `<circle cx="32" cy="32" r="16" fill="none" stroke="${c}" stroke-width="6"/>`,
];
/** `club.ecusson` : { forme, partition, sigle } ; un club sans écusson reçoit une forme neutre. */
export function ecusson(club, taille = 34) {
  /* une nation porte son drapeau, à la même place que l'écusson d'un club */
  if (club?.nation)
    return h`<span class="ecusson ecusson-nation" style="--t:${taille}px">${drapeau(club.drapeau, taille)}</span>`;
  const e = club?.ecusson || { forme: 0, partition: 4, sigle: '' },
    a = club?.tenue?.principale || '#e4e4e0',
    b = club?.tenue?.seconde || '#c9c9c4',
    id = `e${suite++}`,
    f = FORMES[e.forme % FORMES.length],
    encre = clair(a) ? '#111' : '#fff';
  return h`<svg class="ecusson" width="${taille}" height="${taille}" viewBox="0 0 64 64" role="img" aria-label="${club ? `Écusson ${club.nom}` : 'Aucun club'}"><clipPath id="${id}"><path d="${f}"/></clipPath><g clip-path="url(#${id})"><path fill="${a}" d="M0 0h64v64H0z"/>${brut(PARTITIONS[e.partition % PARTITIONS.length](b))}</g><path d="${f}" fill="none" stroke="#111" stroke-opacity=".78" stroke-width="2.6"/>${e.sigle ? h`<text x="32" y="${e.forme === 0 || e.forme === 2 ? 37 : 40}" text-anchor="middle" font-size="${e.sigle.length > 2 ? 17 : 22}" font-weight="850" fill="${encre}" stroke="${encre === '#fff' ? '#111' : '#fff'}" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round">${e.sigle}</text>` : ''}</svg>`;
}

const v3 = (a, b, c) =>
  `<path fill="${a}" d="M0 0h10v20H0z"/><path fill="${b}" d="M10 0h10v20H10z"/><path fill="${c}" d="M20 0h10v20H20z"/>`;
const h3 = (a, b, c) =>
  `<path fill="${a}" d="M0 0h30v7H0z"/><path fill="${b}" d="M0 6.67h30v6.67H0z"/><path fill="${c}" d="M0 13.33h30V20H0z"/>`;
const croix = (f, c, x = 15, l = 4, c2) =>
  `<path fill="${f}" d="M0 0h30v20H0z"/><path stroke="${c}" stroke-width="${l}" d="M${x} 0v20M0 10h30"/>${c2 ? `<path stroke="${c2}" stroke-width="${l / 2}" d="M${x} 0v20M0 10h30"/>` : ''}`;
const etoile = (x, y, r, c) =>
  `<path fill="${c}" d="M${Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      k = i % 2 ? r * 0.4 : r;
    return `${(x + k * Math.cos(a)).toFixed(2)} ${(y + k * Math.sin(a)).toFixed(2)}`;
  }).join('L')}Z"/>`;
/** Pays connus de l'interface : [nom, dessin du drapeau]. */
export const NATIONS = {
  ALB: [
    'Albanie',
    '<path fill="#e41e20" d="M0 0h30v20H0z"/><path fill="#111" d="m15 3 2 4 5-1-3 4 2 5-4-1-2 4-2-4-4 1 2-5-3-4 5 1Z"/>',
  ],
  ALG: [
    'Algérie',
    '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#063" d="M0 0h15v20H0z"/><path fill="#d21034" d="M18.500 13.500a5 5 0 1 1 0-7 4 4 0 1 0 0 7Z"/>' +
      etoile(17.6, 10, 2, '#d21034'),
  ],
  AUT: ['Autriche', h3('#ed2939', '#fff', '#ed2939')],
  BFA: [
    'Burkina Faso',
    '<path fill="#ef2b2d" d="M0 0h30v10H0z"/><path fill="#009e49" d="M0 10h30v10H0z"/>' + etoile(15, 10, 4, '#fcd116'),
  ],
  BUL: ['Bulgarie', h3('#fff', '#00966e', '#d62612')],
  CAN: [
    'Canada',
    '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d80621" d="M0 0h7.500v20H0zM22.500 0H30v20h-7.500zM15 3l1.500 3 2-1-.5 4 3-1.500-.5 2 1.500 1-4 3 .5 1.500-3-.5V17h-1v-2.500l-3 .5.5-1.500-4-3 1.500-1-.5-2L12 9l-.5-4 2 1Z"/>',
  ],
  CHI: [
    'Chili',
    '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#d52b1e" d="M0 10h30v10H0z"/><path fill="#0039a6" d="M0 0h10v10H0z"/>' +
      etoile(5, 5, 3, '#fff'),
  ],
  COD: [
    'RD Congo',
    '<path fill="#007fff" d="M0 0h30v20H0z"/><path stroke="#f7d618" stroke-width="6" d="M-2 22 32-2"/><path stroke="#ce1021" stroke-width="4" d="M-2 22 32-2"/>' +
      etoile(6, 5, 3.6, '#f7d618'),
  ],
  COL: [
    'Colombie',
    '<path fill="#fcd116" d="M0 0h30v10H0z"/><path fill="#003893" d="M0 10h30v5H0z"/><path fill="#ce1126" d="M0 15h30v5H0z"/>',
  ],
  EST: ['Estonie', h3('#0072ce', '#111', '#fff')],
  FIN: ['Finlande', croix('#fff', '#003580', 11, 5)],
  GAB: ['Gabon', h3('#009e60', '#fcd116', '#3a75c4')],
  GHA: ['Ghana', h3('#ce1126', '#fcd116', '#006b3f') + etoile(15, 10, 3, '#111')],
  GUI: ['Guinée', v3('#ce1126', '#fcd116', '#009460')],
  HUN: ['Hongrie', h3('#ce2939', '#fff', '#477050')],
  ISL: ['Islande', croix('#02529c', '#fff', 11, 6, '#dc1e35')],
  JAM: [
    'Jamaïque',
    '<path fill="#009b3a" d="M0 0h30v20H0z"/><path fill="#111" d="m0 0 15 10L0 20ZM30 0 15 10l15 10Z"/><path stroke="#fed100" stroke-width="3.500" d="m0 0 30 20M30 0 0 20"/>',
  ],
  LTU: ['Lituanie', h3('#fdb913', '#006a44', '#c1272d')],
  LUX: ['Luxembourg', h3('#ed2939', '#fff', '#00a1de')],
  NOR: ['Norvège', croix('#ba0c2f', '#fff', 11, 6, '#00205b')],
  ROU: ['Roumanie', v3('#002b7f', '#fcd116', '#ce1126')],
  RUS: ['Russie', h3('#fff', '#0039a6', '#d52b1e')],
  SCO: [
    'Écosse',
    '<path fill="#005eb8" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="3.600" d="m0 0 30 20M30 0 0 20"/>',
  ],
  SLE: ['Sierra Leone', h3('#1eb53a', '#fff', '#0072c6')],
  CZE: [
    'Tchéquie',
    '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#d7141a" d="M0 10h30v10H0z"/><path fill="#11457e" d="m0 0 15 10L0 20Z"/>',
  ],
  TUN: [
    'Tunisie',
    '<path fill="#e70013" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="5.500" fill="#fff"/><path fill="#e70013" d="M17 13a4 4 0 1 1 0-6 3 3 0 1 0 0 6Z"/>' +
      etoile(16.4, 10, 1.8, '#e70013'),
  ],
  TUR: [
    'Turquie',
    '<path fill="#e30a17" d="M0 0h30v20H0z"/><path fill="#fff" d="M15 14a5 5 0 1 1 0-8 4 4 0 1 0 0 8Z"/>' +
      etoile(17.5, 10, 2.3, '#fff'),
  ],
  UKR: ['Ukraine', '<path fill="#005bbb" d="M0 0h30v10H0z"/><path fill="#ffd500" d="M0 10h30v10H0z"/>'],
  USA: [
    'États-Unis',
    '<path fill="#fff" d="M0 0h30v20H0z"/><path stroke="#b22234" stroke-width="1.540" d="M0 .8h30M0 3.850h30M0 6.900h30M0 10h30M0 13.100h30M0 16.150h30M0 19.200h30"/><path fill="#3c3b6e" d="M0 0h13v10.800H0z"/><path stroke="#fff" stroke-width="1" stroke-dasharray="1 1.600" d="M1.500 2.500h11M1.500 5.400h11M1.500 8.300h11"/>',
  ],
  ALL: ['Allemagne', h3('#111', '#d00', '#ffce00')],
  ANG: ['Angleterre', croix('#fff', '#ce1124')],
  ARG: ['Argentine', h3('#74acdf', '#fff', '#74acdf') + '<circle cx="15" cy="10" r="2" fill="#f6b40e"/>'],
  BEL: ['Belgique', v3('#111', '#fae042', '#ed2939')],
  BRE: [
    'Brésil',
    '<path fill="#009b3a" d="M0 0h30v20H0z"/><path fill="#fedf00" d="m15 2 12 8-12 8L3 10Z"/><circle cx="15" cy="10" r="4" fill="#002776"/>',
  ],
  CMR: ['Cameroun', v3('#007a5e', '#ce1126', '#fcd116') + etoile(15, 10, 3, '#fcd116')],
  CIV: ['Côte d’Ivoire', v3('#f77f00', '#fff', '#009e60')],
  DAN: ['Danemark', croix('#c60c30', '#fff', 11, 3)],
  ESP: ['Espagne', '<path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/>'],
  FRA: ['France', v3('#0055a4', '#fff', '#ef4135')],
  HAI: [
    'Haïti',
    '<path fill="#00209f" d="M0 0h30v10H0z"/><path fill="#d21034" d="M0 10h30v10H0z"/><path fill="#fff" d="M11 7h8v6h-8z"/><path fill="#016a16" d="M14 8h2v4h-2z"/>',
  ],
  IRL: ['Irlande', v3('#169b62', '#fff', '#ff883e')],
  ITA: ['Italie', v3('#009246', '#fff', '#ce2b37')],
  JAP: ['Japon', '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>'],
  MLI: ['Mali', v3('#14b53a', '#fcd116', '#ce1126')],
  MAR: ['Maroc', '<path fill="#c1272d" d="M0 0h30v20H0z"/>' + etoile(15, 10.5, 5, '#006233')],
  NGA: ['Nigeria', v3('#008751', '#fff', '#008751')],
  PBS: ['Pays-Bas', h3('#ae1c28', '#fff', '#21468b')],
  POL: ['Pologne', '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#dc143c" d="M0 10h30v10H0z"/>'],
  POR: [
    'Portugal',
    '<path fill="#060" d="M0 0h12v20H0z"/><path fill="#f00" d="M12 0h18v20H12z"/><circle cx="12" cy="10" r="3.6" fill="#ff0" stroke="#fff"/>',
  ],
  SEN: ['Sénégal', v3('#00853f', '#fdef42', '#e31b23') + etoile(15, 10, 3, '#00853f')],
  SUE: ['Suède', croix('#006aa7', '#fecc00', 11, 4)],
  SUI: [
    'Suisse',
    '<path fill="#d52b1e" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="3.4" d="M15 4.5v11M9.500 10h11"/>',
  ],
};
const autres = { EUR: 'Europe' };
/** Noms des pays venus de la base ; ceux de l'interface gardent leur dessin. */
export const ajouterPays = (noms) => void Object.assign(autres, noms);
export const nomPays = (code) => NATIONS[code]?.[0] || autres[code] || code || 'Nationalité inconnue';
/** Pays sans dessin : leur code, plutôt qu'un drapeau approximatif. */
const sansDessin = (code) =>
  `<path fill="#ececea" d="M0 0h30v20H0z"/><text x="15" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#111">${/^[A-Z]{3}$/.test(code) ? code : '?'}</text>`;
export const drapeau = (code, taille = 21) =>
  h`<svg class="drapeau" width="${taille}" height="${Math.round((taille * 2) / 3)}" viewBox="0 0 30 20" role="img" aria-label="${nomPays(code)}"><title>${nomPays(code)}</title>${brut(NATIONS[code]?.[1] || DRAPEAUX[code] || sansDessin(code))}</svg>`;

export const TENUES_AVATAR = ['costume', 'survetement', 'col', 'chemise'];
/** Silhouette neutre, sans visage. */
export function avatar(p, taille = 48) {
  const nom = p?.nom || '';
  if (preferences.avatar === 'initiales' && nom)
    return h`<span class="avatar avatar-lettres" style="--t:${taille}px" aria-hidden="true">${nom
      .split(/\s+/)
      .map((m) => m[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()}</span>`;
  const t = p?.avatar?.tenue || 'costume',
    c = p?.avatar?.couleur || '#ff4000',
    coupe = p?.avatar?.coupe || 'courte',
    id = `a${suite++}`;
  const cheveux = {
    courte: '<path d="M21 25q-1-14 11-14t11 14q-3-7-11-7t-11 7Z"/>',
    longue: '<path d="M19 38q-3-28 13-28t13 28l-4 1q3-20-9-20t-9 20Z"/>',
    chignon: '<circle cx="32" cy="9" r="4.500"/><path d="M21 25q-1-14 11-14t11 14q-3-7-11-7t-11 7Z"/>',
    casquette: '<path d="M20 22q0-12 12-12t12 12l7 2v2H20Z"/>',
    aucune: '',
  }[coupe];
  const habit = {
    costume: `<path d="M26 44l6 9 6-9 4 2-8 18h-4l-8-18Z" fill="#fff"/><path d="m32 50 2.500 3-1.500 11h-2l-1.500-11Z" fill="${c}"/>`,
    survetement: `<path d="M32 46v18" stroke="#fff" stroke-width="1.500"/><path d="M12 54l10 10M52 54 42 64" stroke="${c}" stroke-width="4"/>`,
    col: `<path d="M24 42h16v7H24Z" fill="${c}"/>`,
    chemise: `<path d="m25 43 7 7 7-7 3 4-7 8-3-4-3 4-7-8Z" fill="${c}"/>`,
  }[t];
  return h`<svg class="avatar" width="${taille}" height="${taille}" viewBox="0 0 64 64" aria-hidden="true"><clipPath id="${id}"><rect width="64" height="64" rx="16"/></clipPath><g clip-path="url(#${id})"><path fill="#f3f2ef" d="M0 0h64v64H0z"/><circle cx="54" cy="10" r="22" fill="none" stroke="#ff4000" stroke-opacity=".28" stroke-width="2"/><path d="M6 66q2-23 26-23t26 23Z" fill="#2b2b2a"/>${brut(habit)}<path d="M27 36h10v7q-5 4-10 0Z" fill="#b9b4ab"/><rect x="22" y="14" width="20" height="26" rx="10" fill="#cfcac1"/><g fill="#2b2b2a">${brut(cheveux)}</g></g></svg>`;
}

export const trophee = (type = 'coupe', taille = 64) =>
  h`<svg class="trophee" width="${taille}" height="${taille}" viewBox="0 0 64 64" aria-hidden="true">${brut(
    type === 'championnat'
      ? '<path d="M12 6h40v26q0 14-20 22Q12 46 12 32Z" fill="#ffe3d8" stroke="#111" stroke-width="2.400"/><path d="M12 20h40M32 6v47" stroke="#ff4000" stroke-width="3"/><path d="M20 60h24" stroke="#111" stroke-width="4" stroke-linecap="round"/>'
      : '<path d="M18 6h28v16q0 15-14 15T18 22Z" fill="#ffe3d8" stroke="#111" stroke-width="2.400"/><path d="M18 11H8q0 14 12 15M46 11h10q0 14-12 15" fill="none" stroke="#111" stroke-width="2.400"/><path d="M32 37v11" stroke="#111" stroke-width="4"/><path d="M25 14v9q1 5 4 7" fill="none" stroke="#ff4000" stroke-width="3" stroke-linecap="round"/><path d="M20 58q0-9 12-9t12 9Z" fill="#111"/>',
  )}</svg>`;

/** Trophée du Ballon d'or : dessin original, un ballon doré sur son socle. */
export const ballonOr = (taille = 96) =>
  h`<svg class="ballon-or" width="${taille}" height="${taille}" viewBox="0 0 96 96" aria-hidden="true">${brut(
    '<defs><radialGradient id="bo-or" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fbeab8"/><stop offset=".5" stop-color="#d9b25a"/><stop offset="1" stop-color="#9a6f1c"/></radialGradient></defs><path d="M27 88l7-15q14-8 28 0l7 15Z" fill="#111"/><path d="M31 80h34" stroke="#d9b25a" stroke-width="2"/><circle cx="48" cy="40" r="33" fill="url(#bo-or)"/><g fill="none" stroke="#7a5710" stroke-width="1.800" stroke-linejoin="round"><path d="M48 27l12 9-4.500 14h-15L36 36Z" fill="#c1953a"/><path d="M48 27V13M60 36l13-6M55.500 50l9 12M40.500 50l-9 12M36 36l-13-6M48 13l-13-3M48 13l13-3M73 30l6 9M73 30l-4-12M23 30l-6 9M23 30l4-12M64.500 62L60 71M64.500 62l12-6M31.500 62L36 71M31.500 62l-12-6"/></g><path d="M27 27q6-11 17-13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".65"/>',
  )}</svg>`;

/** Terrain vertical, but adverse en haut. Repère 68 × 105. */
export const LIGNES = brut(
  '<g fill="none" stroke="currentColor" stroke-width=".45"><rect x="2" y="2" width="64" height="101" rx=".6"/><path d="M2 52.500h64M15.500 2v15h37V2M25.500 2v5.500h17V2M15.500 103V88h37v15M25.500 103v-5.500h17v5.500"/><circle cx="34" cy="52.500" r="8.600"/><path d="M27 17q7 5.500 14 0M27 88q7-5.500 14 0"/></g><g fill="currentColor"><circle cx="34" cy="52.500" r=".7"/><circle cx="34" cy="12.500" r=".6"/><circle cx="34" cy="92.500" r=".6"/></g>',
);
/** Mini-terrain : `points` = [{ x, y, texte, fort }] en pourcentages, y = 100 devant notre but. */
export const miniTerrain = (points, { cls = '', titre = 'Terrain' } = {}) =>
  h`<svg class="mini-terrain ${cls}" viewBox="0 0 68 105" role="img" aria-label="${titre}"><rect width="68" height="105" rx="4" class="pelouse"/>${LIGNES}${points.map(
    (p) =>
      h`<g class="point ${p.fort ? 'fort' : ''} ${p.cls || ''}"><circle cx="${(p.x * 0.68).toFixed(1)}" cy="${(p.y * 1.05).toFixed(1)}" r="${p.r || 3.6}"/>${p.texte ? h`<text x="${(p.x * 0.68).toFixed(1)}" y="${(p.y * 1.05 + 1.25).toFixed(1)}" text-anchor="middle" font-size="3.400">${p.texte}</text>` : ''}</g>`,
  )}</svg>`;

/** Tracé décoratif : quart de rond central et trajectoire. */
export const trace = (cls = '') =>
  h`<svg class="trace ${cls}" viewBox="0 0 400 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><g fill="none" stroke="var(--orange)" stroke-width="1.500"><circle cx="330" cy="110" r="72"/><path d="M330-10v240"/><path d="M120 230Q210 20 420 40" stroke-dasharray="3 7"/></g><circle cx="330" cy="110" r="5" fill="var(--orange)"/></svg>`;
