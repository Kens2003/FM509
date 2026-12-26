/** Terrain, constantes et petites fonctions mathématiques. */
export const L = 105,
  W = 68,
  CY = 34,
  G = 9.81;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const hyp = (a, b) => Math.sqrt(a * a + b * b);
export const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
export const angDiff = (a, b) => {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
};
export const mulberry = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const hash01 = (a, b) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
export const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax,
    dy = by - ay,
    l = dx * dx + dy * dy;
  const k = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
  return hyp(px - ax - dx * k, py - ay - dy * k);
};
