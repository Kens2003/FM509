/** Temps de course, danger des zones et xG. */
import { L, CY, clamp, hyp, smooth } from './outils.js';

/* temps pour qu'un joueur atteigne un point à portée re */
export function ttr(o, X, Y, re) {
  const r = 0.2,
    dx = X - o.x - o.vx * r,
    dy = Y - o.y - o.vy * r,
    D = Math.sqrt(dx * dx + dy * dy),
    d = D - re;
  if (d <= 0) return r * 0.6;
  const va = (o.vx * dx + o.vy * dy) / (D + 0.01);
  return r + d / (o.vm * 0.88) + clamp((o.vm * 0.8 - va) / o.vm, 0, 1.5) * 0.9 * Math.min(1, d / 5);
}
/* danger d'une zone, repère de l'équipe qui attaque vers x = 105 */
export function valF(x, y) {
  const d = hyp(L - x, (y - CY) * 1.15);
  return 0.004 + 0.026 * Math.pow(clamp(x, 0, L) / L, 1.3) + 0.29 * Math.exp(-d / 11.5);
}
/** La porte de la surface : l'axe et les deux couloirs intérieurs, aux abords puis dans la surface. De 0 à 1. */
export function porte(x, y) {
  return smooth(70, 82, x) * (1 - smooth(9, 19, Math.abs(y - CY)));
}
/** Part du but encore visible, de 0 (collé à la ligne de fond) à 1 : elle ne pèse que dans les angles très fermés. */
export function angleOuvert(x, y) {
  const dx = Math.max(0.05, L - x),
    a = Math.abs(Math.atan2(CY + 3.66 - y, dx) - Math.atan2(CY - 3.66 - y, dx));
  return clamp((a - 0.06) / 0.16, 0, 1);
}
export function xgF(x, y) {
  const dx = Math.max(0.3, L - x),
    a = Math.abs(Math.atan2(CY + 3.66 - y, dx) - Math.atan2(CY - 3.66 - y, dx)),
    d = hyp(dx, y - CY);
  return 1 / (1 + Math.exp(-(-1.35 + 1.79 * a - 0.1 * d)));
}
