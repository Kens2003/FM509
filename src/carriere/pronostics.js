/**
 * Où finira le championnat ? Le reste du calendrier est rejoué trois cents fois, légèrement, avec un tirage à part :
 * regarder un pronostic ne change jamais la saison. Aucun accès à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { classementDe } from './saisons.js';

const ESSAIS = 300,
  MEMOIRE = new WeakMap();
const poisson = (R, l) => {
  let n = 0;
  for (let p = Math.exp(-l), s = p, u = R(); u > s && n < 9; s += p) p *= l / ++n;
  return n;
};
/** { clubId: { titre, europe, descente, points } } en parts de 0 à 1. Calculé une fois par jour de championnat joué. */
export function pronostic(m, ligue) {
  const ch = m.saison.championnats.get(ligue);
  if (!ch) return null;
  const joues = ch.matchs.filter((x) => x.score).length,
    cle = `${m.annee}|${ligue}|${joues}`,
    memo = MEMOIRE.get(m) ?? new Map();
  MEMOIRE.set(m, memo);
  if (memo.has(cle)) return memo.get(cle);
  const cl = classementDe(m, ligue),
    e = m.edition(ligue),
    R = generateur(m.graine, m.annee, ligue, joues, 'pronostic'),
    ids = cl.map((x) => x.clubId),
    rang = new Map(ids.map((id, i) => [id, i])),
    force = ids.map((id) => m.clubs.get(id).force),
    base = cl.map((x) => [x.pts, x.bp - x.bc]),
    reste = ch.matchs
      .filter((x) => !x.score)
      .map((x) => {
        const a = rang.get(x.dom),
          b = rang.get(x.ext),
          d = (force[a] - force[b]) / 14 + 0.13;
        return [a, b, 1.4 * Math.exp(d), 1.4 * Math.exp(-d)];
      }),
    n = ids.length,
    q = e.qualificationsEuropeennes,
    places = q
      ? (q.ligueChampions?.length ?? 0) + (q.ligueEuropa?.length ?? 0) + (q.conference?.length ?? 0)
      : (e.promotions?.directes?.length ?? 0),
    bas = e.relegations?.directes?.length ?? 0,
    t = ids.map(() => [0, 0, 0, 0]),
    essais = reste.length ? ESSAIS : 1;
  for (let k = 0; k < essais; k++) {
    const pts = base.map((x) => [...x]);
    for (const [a, b, la, lb] of reste) {
      const x = poisson(R, la),
        y = poisson(R, lb);
      pts[a][0] += x > y ? 3 : x === y ? 1 : 0;
      pts[b][0] += y > x ? 3 : x === y ? 1 : 0;
      pts[a][1] += x - y;
      pts[b][1] += y - x;
    }
    const ordre = ids.map((_, i) => i).sort((a, b) => pts[b][0] - pts[a][0] || pts[b][1] - pts[a][1] || a - b);
    ordre.forEach((i, place) => {
      if (!place) t[i][0]++;
      if (place < places) t[i][1]++;
      if (place >= n - bas) t[i][2]++;
      t[i][3] += pts[i][0];
    });
  }
  const r = Object.fromEntries(
    ids.map((id, i) => [
      id,
      {
        titre: t[i][0] / essais,
        haut: t[i][1] / essais,
        descente: t[i][2] / essais,
        points: Math.round(t[i][3] / essais),
      },
    ]),
  );
  /* une seule journée gardée par championnat */
  for (const k of memo.keys()) if (k.split('|')[1] === ligue) memo.delete(k);
  memo.set(cle, r);
  return r;
}
/** Vrai quand plus aucun calcul ne peut priver le premier de son titre. */
export function titreAcquis(m, ligue) {
  const cl = classementDe(m, ligue),
    total = m.edition(ligue).nombreJournees;
  return cl[0].mj && cl.slice(1).every((x) => x.pts + 3 * (total - x.mj) < cl[0].pts) ? cl[0].clubId : null;
}
