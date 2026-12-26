/** Hasard à graine : l'aperçu est identique à chaque ouverture. */
import { mulberry } from '../moteur/outils.js';

export function hasard(graine) {
  const R = mulberry(graine >>> 0);
  return {
    R,
    entre: (a, b) => a + Math.floor(R() * (b - a + 1)),
    un: (l) => l[Math.floor(R() * l.length)],
    autour: (m, e) => m + (R() + R() + R() - 1.5) * (e / 1.5),
    chance: (p) => R() < p,
    poids(l, f) {
      let t = 0;
      const w = l.map((x) => (t += Math.max(0, f(x))));
      const v = R() * t;
      return l[w.findIndex((y) => y >= v)] ?? l[0];
    },
    poisson(m) {
      const L = Math.exp(-m);
      let k = 0,
        p = R();
      while (p > L) {
        k++;
        p *= R();
      }
      return k;
    },
  };
}
export const grain = (t) => {
  let g = 2166136261;
  for (const c of String(t)) g = Math.imul(g ^ c.charCodeAt(0), 16777619);
  return g >>> 0;
};
