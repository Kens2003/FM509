/** Drapeaux simplifiés des autres nations. Un pays absent affiche son code, plutôt qu'un dessin approximatif. */
const r = (c, x, y, l, t) => `<path fill="${c}" d="M${x} ${y}h${l}v${t}h-${l}z"/>`,
  h = (...c) => c.map((k, i) => r(k, 0, (20 / c.length) * i, 30, 20 / c.length)).join(''),
  v = (...c) => c.map((k, i) => r(k, (30 / c.length) * i, 0, 30 / c.length, 20)).join(''),
  rond = (c, x, y, d) => `<circle cx="${x}" cy="${y}" r="${d}" fill="${c}"/>`,
  tri = (c, l = 13) => `<path fill="${c}" d="m0 0 ${l} 10L0 20Z"/>`,
  etoile = (c, x, y, d) =>
    `<path fill="${c}" d="M${Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        k = i % 2 ? d * 0.4 : d;
      return `${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}`;
    }).join('L')}Z"/>`,
  croissant = (c, fond, x, y, d) => rond(c, x, y, d) + rond(fond, x + d * 0.35, y, d * 0.8),
  croix = (fond, a, l, b) =>
    `${r(fond, 0, 0, 30, 20)}<path stroke="${a}" stroke-width="${l}" d="M11 0v20M0 10h30"/>${b ? `<path stroke="${b}" stroke-width="${l / 2}" d="M11 0v20M0 10h30"/>` : ''}`,
  union = `${r('#012169', 0, 0, 15, 10)}<path stroke="#fff" stroke-width="2" d="m0 0 15 10M15 0 0 10"/><path stroke="#fff" stroke-width="3.4" d="M7.500 0v10M0 5h15"/><path stroke="#c8102e" stroke-width="2" d="M7.500 0v10M0 5h15"/>`;

export const DRAPEAUX = {
  ARM: h('#d90012', '#0033a0', '#f2a800'),
  AUS:
    r('#012169', 0, 0, 30, 20) +
    union +
    etoile('#fff', 7.5, 15, 2.6) +
    etoile('#fff', 22, 5, 1.6) +
    etoile('#fff', 22, 16, 1.6) +
    etoile('#fff', 18, 10, 1.6) +
    etoile('#fff', 26, 9, 1.6),
  AZE: h('#0092bc', '#e4002b', '#00af66') + croissant('#fff', '#e4002b', 14, 10, 2.8) + etoile('#fff', 17.6, 10, 1.6),
  BEN: r('#fcd116', 12, 0, 18, 10) + r('#e8112d', 12, 10, 18, 10) + r('#008751', 0, 0, 12, 20),
  BHR: r('#ce1126', 0, 0, 30, 20) + '<path fill="#fff" d="M0 0h8l4 2-4 2 4 2-4 2 4 2-4 2 4 2-4 2 4 2-4 2H0Z"/>',
  BIH: r('#002395', 0, 0, 30, 20) + '<path fill="#fecb00" d="M9 0h17v18Z"/>',
  BOL: h('#d52b1e', '#f9e300', '#007934'),
  BOT: r('#75aadb', 0, 0, 30, 20) + r('#fff', 0, 7, 30, 6) + r('#111', 0, 8, 30, 4),
  CGO: '<path fill="#009543" d="M0 0h20L0 20Z"/><path fill="#fbde4a" d="M20 0h10L10 20H0Z"/><path fill="#dc241f" d="M30 0v20H10Z"/>',
  CHN:
    r('#ee1c25', 0, 0, 30, 20) +
    etoile('#ff0', 5, 5, 3) +
    etoile('#ff0', 10, 2, 1) +
    etoile('#ff0', 12, 4, 1) +
    etoile('#ff0', 12, 7, 1) +
    etoile('#ff0', 10, 9, 1),
  CPV:
    r('#003893', 0, 0, 30, 20) +
    r('#fff', 0, 10, 30, 5) +
    r('#cf2027', 0, 11.7, 30, 1.7) +
    '<circle cx="11" cy="12.500" r="4" fill="none" stroke="#f7d116" stroke-width="1.200" stroke-dasharray="1.200 1.300"/>',
  CRC: r('#002b7f', 0, 0, 30, 20) + r('#fff', 0, 3.3, 30, 13.4) + r('#ce1126', 0, 6.6, 30, 6.8),
  CRO:
    h('#f00', '#fff', '#171796') +
    r('#fff', 12, 5, 6, 8) +
    r('#f00', 12, 5, 2, 2) +
    r('#f00', 16, 5, 2, 2) +
    r('#f00', 14, 7, 2, 2) +
    r('#f00', 12, 9, 2, 2) +
    r('#f00', 16, 9, 2, 2) +
    r('#f00', 14, 11, 2, 2),
  CUB: h('#002a8f', '#fff', '#002a8f', '#fff', '#002a8f') + tri('#cf142b', 14) + etoile('#fff', 5, 10, 2.6),
  CUW:
    r('#002b7f', 0, 0, 30, 20) + r('#f9e814', 0, 12.5, 30, 2.5) + etoile('#fff', 4, 4, 1.6) + etoile('#fff', 8, 7, 2.2),
  DOM:
    r('#002d62', 0, 0, 30, 20) +
    r('#ce1126', 15, 0, 15, 10) +
    r('#ce1126', 0, 10, 15, 10) +
    r('#fff', 12.5, 0, 5, 20) +
    r('#fff', 0, 7.5, 30, 5),
  ECU: r('#fd0', 0, 0, 30, 10) + r('#034ea2', 0, 10, 30, 5) + r('#ed1c24', 0, 15, 30, 5) + rond('#8b5a2b', 15, 9, 2.6),
  EGY: h('#ce1126', '#fff', '#111') + rond('#c09300', 15, 10, 2.2),
  EQG: h('#3e9a00', '#fff', '#e32118') + tri('#0073ce', 8),
  FRO: croix('#fff', '#0065bd', 6, '#ed2939'),
  GAM: r('#ce1126', 0, 0, 30, 7) + r('#fff', 0, 6, 30, 8) + r('#0c1c8c', 0, 7.2, 30, 5.6) + r('#3a7728', 0, 14, 30, 6),
  GEO:
    r('#fff', 0, 0, 30, 20) +
    '<path stroke="#f00" stroke-width="4" d="M15 0v20M0 10h30"/><path stroke="#f00" stroke-width="1" d="M6.500 2.500v3.500M4.750 4.250h3.500M23.500 2.500v3.500M21.750 4.250h3.500M6.500 14v3.500M4.750 15.750h3.500M23.500 14v3.500M21.750 15.750h3.500"/>',
  GNB:
    r('#fcd116', 10, 0, 20, 10) + r('#009e49', 10, 10, 20, 10) + r('#ce1126', 0, 0, 10, 20) + etoile('#111', 5, 10, 3),
  GRE: `${h('#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf')}${r('#0d5eaf', 0, 0, 11.1, 11.1)}<path stroke="#fff" stroke-width="2.200" d="M5.550 0v11.100M0 5.550h11.100"/>`,
  GUA: v('#4997d0', '#fff', '#4997d0') + rond('#3a7d3a', 15, 10, 2),
  HON:
    h('#00bce4', '#fff', '#00bce4') +
    [
      [15, 10],
      [11, 8.5],
      [19, 8.5],
      [11, 11.5],
      [19, 11.5],
    ]
      .map(([x, y]) => etoile('#00bce4', x, y, 1.2))
      .join(''),
  IDN: h('#ce1126', '#fff'),
  IND: h('#f93', '#fff', '#138808') + '<circle cx="15" cy="10" r="2.500" fill="none" stroke="#000080"/>',
  IRN:
    h('#239f40', '#fff', '#da0000') +
    '<path fill="none" stroke="#da0000" d="M13 8q-1 3 2 4.500Q18 11 17 8M15 7.500v5"/>',
  IRQ: h('#ce1126', '#fff', '#111') + '<path stroke="#007a3d" stroke-width="1.600" d="M10 10h3M14 10h2M17 10h3"/>',
  ISR:
    r('#fff', 0, 0, 30, 20) +
    r('#0038b8', 0, 2, 30, 3) +
    r('#0038b8', 0, 15, 30, 3) +
    '<path fill="none" stroke="#0038b8" stroke-width=".8" d="m15 6.500 3 5.200h-6ZM15 13.500l3-5.200h-6Z"/>',
  JOR: h('#111', '#fff', '#007a3d') + tri('#ce1126', 15) + etoile('#fff', 5, 10, 1.6),
  KEN:
    h('#111', '#b00', '#060') +
    r('#fff', 0, 6, 30, 1) +
    r('#fff', 0, 13, 30, 1) +
    '<ellipse cx="15" cy="10" rx="2.600" ry="6" fill="#b00" stroke="#fff"/>',
  KOR:
    r('#fff', 0, 0, 30, 20) +
    '<path fill="#cd2e3a" d="M10 10a5 5 0 0 1 10 0Z"/><path fill="#0047a0" d="M10 10a5 5 0 0 0 10 0Z"/><path stroke="#111" stroke-width="2.600" d="m5 6 3-3.500M22 2.500 25 6M5 14l3 3.500M22 17.500l3-3.500"/>',
  KOS:
    r('#244aa5', 0, 0, 30, 20) +
    '<path fill="#d0a650" d="m15 7 4 4-3 5-4-4Z"/>' +
    [8, 11, 14, 17, 20].map((x) => etoile('#fff', x, 4, 1)).join(''),
  KSA:
    r('#006c35', 0, 0, 30, 20) +
    '<path stroke="#fff" stroke-width="1.400" d="M8 14h14"/><path stroke="#fff" stroke-width="2.600" stroke-dasharray="2 .8" d="M8 8.500h14"/>',
  KUW: h('#007a3d', '#fff', '#ce1126') + '<path fill="#111" d="m0 0 8 6.700v6.600L0 20Z"/>',
  LBN:
    r('#ed1c24', 0, 0, 30, 5) +
    r('#fff', 0, 5, 30, 10) +
    r('#ed1c24', 0, 15, 30, 5) +
    '<path fill="#00a651" d="m15 5.500 4 7.500h-3v1.500h-2V13h-3Z"/>',
  LBY:
    r('#e70013', 0, 0, 30, 5) +
    r('#111', 0, 5, 30, 10) +
    r('#239e46', 0, 15, 30, 5) +
    croissant('#fff', '#111', 14, 10, 2.6) +
    etoile('#fff', 17.4, 10, 1.4),
  LVA: r('#9e3039', 0, 0, 30, 20) + r('#fff', 0, 8, 30, 4),
  MAD: r('#fc3d32', 10, 0, 20, 10) + r('#007e3a', 10, 10, 20, 10) + r('#fff', 0, 0, 10, 20),
  MEX: v('#006847', '#fff', '#ce1126') + rond('#8c6b3f', 15, 10, 2.2),
  MKD:
    r('#d20000', 0, 0, 30, 20) +
    '<path stroke="#ffe600" stroke-width="3" d="M15 0v20M0 10h30M0 0l30 20M30 0 0 20"/>' +
    rond('#d20000', 15, 10, 4) +
    rond('#ffe600', 15, 10, 3),
  MLT: v('#fff', '#cf142b') + r('#b7b7b7', 2, 2, 3, 3),
  MNE: r('#d4af3a', 0, 0, 30, 20) + r('#c40308', 1, 1, 28, 18) + rond('#d4af3a', 15, 10, 3.4),
  MOZ:
    r('#007168', 0, 0, 30, 6.5) +
    r('#fff', 0, 6, 30, 8) +
    r('#111', 0, 7, 30, 6) +
    r('#fce100', 0, 14, 30, 6) +
    tri('#d21034', 13) +
    etoile('#fce100', 4.5, 10, 2.6),
  MTN:
    r('#d01c1f', 0, 0, 30, 20) +
    r('#00a95c', 0, 3.5, 30, 13) +
    '<path fill="#ffd700" d="M9 9a6 5 0 0 0 12 0 6.500 3.500 0 0 1-12 0Z"/>' +
    etoile('#ffd700', 15, 7.6, 1.8),
  NAM:
    '<path fill="#003580" d="M0 0h30L0 20Z"/><path fill="#009543" d="M30 0v20H0Z"/><path stroke="#fff" stroke-width="6.500" d="M0 20 30 0"/><path stroke="#d21034" stroke-width="4.500" d="M0 20 30 0"/>' +
    rond('#ffce00', 6, 6, 2.4),
  NCA: h('#0067c6', '#fff', '#0067c6') + '<path fill="none" stroke="#c8a951" d="m15 8 2 3.500h-4Z"/>',
  NIG: h('#e05206', '#fff', '#0db02b') + rond('#e05206', 15, 10, 2.4),
  NIR: croix('#fff', '#ce1124', 4).replace('M11 0v20', 'M15 0v20') + etoile('#fff', 15, 10, 2.6),
  NZL:
    r('#012169', 0, 0, 30, 20) +
    union +
    [
      [22, 4],
      [22, 16],
      [18.5, 9],
      [25.5, 8],
    ]
      .map(([x, y]) => etoile('#cc142b', x, y, 1.7))
      .join(''),
  OMA: h('#fff', '#db161b', '#008000') + r('#db161b', 0, 0, 8, 20),
  PAN:
    r('#fff', 0, 0, 30, 20) +
    r('#da121a', 15, 0, 15, 10) +
    r('#072357', 0, 10, 15, 10) +
    etoile('#072357', 7.5, 5, 2.6) +
    etoile('#da121a', 22.5, 15, 2.6),
  PAR: h('#d52b1e', '#fff', '#0038a8') + '<circle cx="15" cy="10" r="2" fill="none" stroke="#3a7d3a"/>',
  PER: v('#d91023', '#fff', '#d91023'),
  PHI: h('#0038a8', '#ce1126') + tri('#fff', 15) + rond('#fcd116', 5, 10, 2.2),
  PLE: h('#111', '#fff', '#007a3d') + tri('#ce1126', 10),
  PRK:
    r('#024fa2', 0, 0, 30, 20) +
    r('#fff', 0, 3.3, 30, 13.4) +
    r('#ed1c27', 0, 4.2, 30, 11.6) +
    rond('#fff', 10, 10, 4) +
    etoile('#ed1c27', 10, 10, 3.8),
  QAT:
    r('#8d1b3d', 0, 0, 30, 20) +
    `<path fill="#fff" d="M0 0h9${Array.from({ length: 9 }, () => 'l3 1.111-3 1.111').join('')}H0Z"/>`,
  RSA:
    r('#de3831', 0, 0, 30, 10) +
    r('#002395', 0, 10, 30, 10) +
    '<path fill="none" stroke="#fff" stroke-width="6.600" d="m-1-1 15 11L-1 21M13 10h18"/><path fill="none" stroke="#007a4d" stroke-width="4" d="m-1-1 15 11L-1 21M13 10h18"/><path fill="#ffb612" d="m0 3 9.500 7L0 17Z"/><path fill="#111" d="m0 4.700 7.200 5.300L0 15.300Z"/>',
  SLV: h('#0047ab', '#fff', '#0047ab') + '<circle cx="15" cy="10" r="2" fill="none" stroke="#c8a951"/>',
  SRB: h('#c6363c', '#0c4076', '#fff') + r('#c6363c', 8, 5, 5, 8) + r('#fff', 10, 6, 1, 5) + r('#fff', 9, 8, 3, 1),
  SUR:
    r('#377e3f', 0, 0, 30, 20) + r('#fff', 0, 4, 30, 12) + r('#b40a2d', 0, 6, 30, 8) + etoile('#ecc81d', 15, 10, 3.4),
  SVK:
    h('#fff', '#0b4ea2', '#ee1c25') +
    '<path fill="#ee1c25" stroke="#fff" d="M6 5h8v6q0 3-4 4.500Q6 14 6 11Z"/><path stroke="#fff" stroke-width="1.200" d="M10 6v8M8 8h4M7.500 10.500h5"/>',
  SVN:
    h('#fff', '#005da4', '#ed1c24') +
    '<path fill="#005da4" stroke="#ed1c24" stroke-width=".6" d="M6 3.500h6V8q0 2.500-3 3.500-3-1-3-3.500Z"/><path fill="#fff" d="m9 5.500 2.300 3.500H6.700Z"/>',
  SYR: h('#007a3d', '#fff', '#111') + [9, 15, 21].map((x) => etoile('#ce1126', x, 10, 2)).join(''),
  TAN: '<path fill="#1eb53a" d="M0 0h30L0 20Z"/><path fill="#00a3dd" d="M30 0v20H0Z"/><path stroke="#fcd116" stroke-width="7" d="M0 20 30 0"/><path stroke="#111" stroke-width="5" d="M0 20 30 0"/>',
  THA: r('#a51931', 0, 0, 30, 20) + r('#f4f5f8', 0, 3.3, 30, 13.4) + r('#2d2a4a', 0, 6.7, 30, 6.6),
  TOG:
    h('#006a4e', '#ffce00', '#006a4e', '#ffce00', '#006a4e') + r('#d21034', 0, 0, 12, 12) + etoile('#fff', 6, 6, 3.4),
  TRI:
    r('#ce1126', 0, 0, 30, 20) +
    '<path fill="#fff" d="M0 0h10l20 20H20Z"/><path fill="#111" d="M1.700 0h6.600l20 20h-6.600Z"/>',
  UAE:
    r('#00732f', 8, 0, 22, 6.67) +
    r('#fff', 8, 6.67, 22, 6.67) +
    r('#111', 8, 13.33, 22, 6.67) +
    r('#f00', 0, 0, 8, 20),
  UGA:
    h('#111', '#fcdc04', '#d90000', '#111', '#fcdc04', '#d90000') +
    rond('#fff', 15, 10, 3.4) +
    rond('#9ca69c', 15, 10, 1.6),
  URU:
    h('#fff', '#0038a8', '#fff', '#0038a8', '#fff', '#0038a8', '#fff', '#0038a8', '#fff') +
    r('#fff', 0, 0, 11, 11) +
    rond('#fcd116', 5.5, 5.5, 3),
  UZB:
    r('#0099b5', 0, 0, 30, 6.5) +
    r('#fff', 0, 6.9, 30, 6.2) +
    r('#1eb53a', 0, 13.5, 30, 6.5) +
    r('#ce1126', 0, 6.5, 30, 0.5) +
    r('#ce1126', 0, 13, 30, 0.5) +
    croissant('#fff', '#0099b5', 5, 3.3, 2.3),
  VEN: h('#ffcc00', '#00247d', '#cf142b') + [10, 12, 14, 16, 18, 20].map((x) => etoile('#fff', x, 9.5, 0.9)).join(''),
  VIE: r('#da251d', 0, 0, 30, 20) + etoile('#ff0', 15, 10, 5),
  WAL: h('#fff', '#00ab39') + '<path fill="#d30731" d="M7 12q3-6 8-5l5-3-1 4 5 1-3 2 2 4h-3l-3-2-4 1-1 2H9l1-3Z"/>',
  ZAM:
    r('#198a00', 0, 0, 30, 20) +
    r('#de2010', 21, 8, 3, 12) +
    r('#111', 24, 8, 3, 12) +
    r('#ef7d00', 27, 8, 3, 12) +
    '<path fill="#ef7d00" d="M21 5q4-3 8 0l-4 1Z"/>',
};
