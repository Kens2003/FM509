/**
 * Séries de comparaison : mêmes affiches, mêmes graines, moitié à domicile et moitié à l'extérieur. Le fichier produit
 * garde les graines, les compositions et les chiffres : la même série peut être rejouée après une modification.
 * Usage : npm run comparer -- 100 avant.json            toutes les séries, cent matchs chacune
 *         npm run comparer -- 100 apres.json classique  une seule série
 *         npm run comparer -- lire avant.json apres.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { AFFICHES, jouerTout } from './affiches.js';

const DIRECTS = ['Arsenal', 'Manchester City', 'Liverpool', 'Chelsea', 'Aston Villa', 'Tottenham Hotspur'];
/** Chaque série : le club suivi, ses adversaires, et le duo que l'on observe. */
export const SERIES = {
  classique: { nous: 'Barcelona', eux: ['Real Madrid'], paire: ['Mbappé', 'Vinícius'] },
  getafe: { nous: 'Real Madrid', eux: ['Getafe'], paire: ['Mbappé', 'Vinícius'] },
  united: { nous: 'Manchester United', eux: DIRECTS },
  general: { affiches: AFFICHES },
};
export const tachesDe = (nom, n, graine = 500) => {
  const s = SERIES[nom];
  return Array.from({ length: n }, (_, i) => {
    const paire = s.affiches ? s.affiches[i % s.affiches.length] : [s.nous, s.eux[(i >> 1) % s.eux.length]],
      dehors = i % 2 === 1;
    return {
      serie: nom,
      clubs: dehors ? [...paire].reverse() : paire,
      cote: +dehors,
      graine: graine + (i >> 1),
      paire: s.paire,
      detail: true,
    };
  });
};
const moy = (l) => l.reduce((s, v) => s + v, 0) / Math.max(1, l.length),
  ecart = (l) => Math.sqrt(moy(l.map((v) => (v - moy(l)) ** 2))),
  fr = (v, d = 1) => v.toFixed(d).replace('.', ',');

/** Moyenne et dispersion de chaque chiffre, puis les joueurs les plus en vue ramenés à 90 minutes. */
export function resumer(l, serie) {
  const suivi = SERIES[serie].nous,
    col = (f) => ({ m: moy(l.map(f)), e: ecart(l.map(f)) }),
    r = { matchs: l.length, equipes: {}, joueurs: [] };
  for (const [nom, k] of [
    [suivi ?? 'Domicile', 0],
    [suivi ? 'Adversaire' : 'Extérieur', 1],
  ]) {
    const de = (f) => col((x) => f(x, x.cote ? 1 - k : k));
    r.equipes[nom] = {
      buts: de((x, c) => x.score[c]),
      tirs: de((x, c) => x.stats[c].shot),
      cadres: de((x, c) => x.stats[c].on),
      xg: de((x, c) => x.stats[c].xg),
      possession: de((x, c) => x.stats[c].possPct),
      victoires: de((x, c) => 100 * (x.score[c] > x.score[1 - c])),
      nuls: de((x) => 100 * (x.score[0] === x.score[1])),
    };
  }
  r.buts = col((x) => x.score[0] + x.score[1]);
  r.tirs = col((x) => x.stats[0].shot + x.stats[1].shot);
  const t = new Map();
  for (const x of l)
    for (const j of x.joueurs) {
      const y = t.get(j.id) ?? t.set(j.id, { nom: j.nom, n: 0 }).get(j.id);
      y.n++;
      for (const k of ['minutes', 'buts', 'tirs', 'tirsCadres', 'xg', 'passesDecisives', 'occasionsCreees', 'eclairs'])
        y[k] = (y[k] ?? 0) + j[k];
    }
  r.joueurs = [...t.values()].filter((j) => j.minutes > 500).sort((a, b) => b.buts - a.buts);
  const duos = l.map((x) => x.duo).filter((d) => d?.n);
  if (duos.length) {
    const s = (k) => duos.reduce((n, d) => n + d[k], 0);
    r.duo = {
      ...{ ecart: s('ecart') / s('n'), proches: (100 * s('proches')) / s('n') },
      ...{ ensemble: (100 * s('ensemble')) / s('n'), couloir: (100 * s('couloir')) / s('n') },
      places: [0, 1].map((i) => [0, 1].map((a) => duos.reduce((n, d) => n + d.places[i][a], 0) / s('n'))),
    };
  }
  return r;
}
export function raconter(r, nom) {
  const c = (x, d = 1) => `${fr(x.m, d)} ±${fr(x.e, d)}`,
    l = [`== ${nom} : ${r.matchs} matchs, ${c(r.buts, 2)} buts, ${c(r.tirs)} tirs`];
  for (const [n, e] of Object.entries(r.equipes))
    l.push(
      `${n} : ${c(e.buts, 2)} buts, ${c(e.tirs)} tirs, ${c(e.cadres)} cadrés, ${c(e.xg, 2)} buts attendus, ${c(e.possession, 0)} % de possession, ${fr(e.victoires.m, 0)} % de victoires, ${fr(e.nuls.m, 0)} % de nuls`,
    );
  if (r.duo)
    l.push(
      `Duo : ${fr(r.duo.ecart)} m d'écart, trop proches ${fr(r.duo.proches)} % du temps, appels simultanés ${fr(r.duo.ensemble)} %, couloir gauche occupé ${fr(r.duo.couloir)} %, places ${r.duo.places.map((p) => p.map((v) => fr(v, 0)).join('/')).join(' et ')}`,
    );
  for (const j of r.joueurs.slice(0, 14)) {
    const p = (k, d = 2) => fr((90 * j[k]) / j.minutes, d);
    l.push(
      `  ${j.nom.padEnd(16)} ${String(j.minutes).padStart(5)} min  buts ${p('buts')}  xG ${p('xg')}  tirs ${p('tirs', 1)}  passes déc. ${p('passesDecisives')}  occasions ${p('occasionsCreees', 1)}  éclairs ${p('eclairs')}`,
    );
  }
  return l.join('\n');
}
async function principal() {
  const [a, b, c] = process.argv.slice(2);
  if (a === 'lire') {
    for (const f of [b, c].filter(Boolean)) {
      const d = JSON.parse(readFileSync(f, 'utf8'));
      console.log(`\n### ${f}`);
      for (const [nom, l] of Object.entries(d.series)) console.log(raconter(resumer(l, nom), nom));
    }
    return;
  }
  const n = Number(a) || 100,
    noms = c ? c.split(',') : Object.keys(SERIES),
    taches = noms.flatMap((x) => tachesDe(x, n)),
    r = await jouerTout(taches),
    series = {};
  r.forEach((x, i) =>
    (series[taches[i].serie] ??= []).push({
      ...x,
      cote: taches[i].cote,
      clubs: taches[i].clubs,
      graine: taches[i].graine,
    }),
  );
  if (b) writeFileSync(b, JSON.stringify({ series }));
  for (const [nom, l] of Object.entries(series)) console.log(raconter(resumer(l, nom), nom));
}
if (process.argv[1]?.endsWith('comparer.js')) await principal();
