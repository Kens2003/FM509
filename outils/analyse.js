/**
 * Analyse le moteur sur quelques matchs entre clubs de la base : tirs, buts, buteurs et passeurs par poste, types de
 * buts, gestes, combinaisons, changements d'aile.
 * Usage : npm run analyser -- 20        vingt matchs, en changeant d'affiche à chaque fois
 *         npm run analyser -- 20 5000   mêmes affiches, autres graines
 * Une affiche sur trois oppose un club modeste à un grand : c'est là que se juge la possession.
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { trouverClub } from '../src/donnees/services/rechercheClubs.js';
import { readFile } from 'node:fs/promises';
import { connaitreCoachs, equipesLibres } from '../src/interface/match/libre.js';
import { compteRendu, creerMatch } from '../src/interface/match/adaptateur.js';

const AFFICHES = [
  ...[
    ['Atlético Madrid', 'Barcelona'],
    ['Inter Milan', 'Barcelona'],
    ['Paris Saint-Germain', 'Manchester City'],
  ],
  ...[
    ['Manchester United', 'Atlético Madrid'],
    ['Real Madrid', 'Barcelona'],
    ['Liverpool', 'Arsenal'],
  ],
  ...[
    ['Bayern Munich', 'Borussia Dortmund'],
    ['Juventus', 'AC Milan'],
    ['Marseille', 'Paris Saint-Germain'],
  ],
  ...[
    ['Chelsea', 'Real Madrid'],
    ['Napoli', 'Inter Milan'],
    ['Bayer Leverkusen', 'Bayern Munich'],
  ],
  ...[
    ['Getafe', 'Barcelona'],
    ['Manchester City', 'Tottenham Hotspur'],
  ],
  ...[
    ['Real Madrid', 'Getafe'],
    ['Metz', 'Paris Saint-Germain'],
    ['Lecce', 'Inter Milan'],
  ],
  ...[
    ['Getafe', 'Villarreal'],
    ['Liverpool', 'Burnley'],
    ['Bayern Munich', 'Heidenheim'],
  ],
];
const KINDS = { GK: 'Gardien', CB: 'Défenseur central', FB: 'Latéral', DM: 'Milieu défensif', CM: 'Milieu' };
const poste = (k) => KINDS[k] ?? { AM: 'Milieu offensif', W: 'Ailier', ST: 'Avant-centre' }[k];

async function jouer(base, [i, graine]) {
  const eq = await equipesLibres(
      base,
      AFFICHES[i % AFFICHES.length].map((n) => ({ clubId: trouverClub(base, n).id })),
    ),
    m = creerMatch(graine, eq, { cle: ['analyse'] });
  while (m.phase !== 'end') m.step();
  const cr = compteRendu(m, eq);
  return {
    cr,
    noms: AFFICHES[i % AFFICHES.length],
    gestes: m.gestes.map((g) => g.nom),
    T: m.T.map((T) => T.s),
    xg: m.T.reduce((n, T) => n + T.s.xg, 0),
  };
}
if (!isMainThread && workerData === 'analyse') {
  const base = await ouvrirBase();
  connaitreCoachs(JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8')));
  parentPort.on('message', async (x) => parentPort.postMessage(await jouer(base, x)));
  parentPort.postMessage(null);
} else {
  const n = Number(process.argv[2]) || 20,
    depart = Number(process.argv[3]) || 1000,
    taches = Array.from({ length: n }, (_, i) => [i, depart + i * 77]),
    r = [];
  await Promise.all(
    Array.from(
      { length: Math.min(n, availableParallelism()) },
      () =>
        new Promise((ok, non) => {
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: 'analyse' });
          w.on('error', non);
          w.on('message', (x) => {
            if (x) r.push(x);
            const t = taches.shift();
            if (t) w.postMessage(t);
            else w.terminate().then(ok);
          });
        }),
    ),
  );
  const moy = (f) => +(r.reduce((s, x) => s + f(x), 0) / r.length).toFixed(2),
    deux = (k) => moy((x) => x.cr.equipes[0].stats[k] + x.cr.equipes[1].stats[k]),
    T = (k) => moy((x) => (x.T[0][k] ?? 0) + (x.T[1][k] ?? 0)),
    compter = (l) => {
      const c = {};
      for (const k of l) c[k] = (c[k] ?? 0) + 1;
      return Object.fromEntries(
        Object.entries(c)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => [k, `${v} (${Math.round((v / l.length) * 100)} %)`]),
      );
    },
    buts = r.flatMap((x) => x.cr.buts.map((b) => ({ ...b, x }))),
    postes = (cle) =>
      r.flatMap((x) => x.cr.equipes.flatMap((e) => e.joueurs.flatMap((j) => Array(j[cle]).fill(poste(j.poste)))));
  console.log(r.map((x) => x.cr.score.join('-')).join('  '));
  console.table({
    ...{
      tirs: deux('tirs'),
      cadres: deux('cadres'),
      buts: moy((x) => x.cr.score[0] + x.cr.score[1]),
      xg: moy((x) => x.xg),
    },
    ...{ passes: deux('passes'), reussies: deux('reussies'), fautes: deux('fautes'), corners: deux('corners') },
    ...{ poteaux: deux('poteaux'), horsJeu: deux('horsJeu'), renversements: T('renversements') },
    ...{ dehors: T('renversementsDehors'), reussis: T('switch'), unedeux: T('unedeux'), troisieme: T('troisieme') },
    ...{ triangles: T('triangle'), gestes: moy((x) => x.gestes.length), cartons: deux('jaunes') },
  });
  const issues = { reussis: 'renvReussis', interceptes: 'renvInterceptes', controles: 'renvControles' },
    parIssue = Object.fromEntries(
      Object.entries({ ...issues, sortis: 'renvSortis', autres: 'renvAutres' }).map(([k, v]) => [
        k,
        r.reduce((n, x) => n + x.T[0][v] + x.T[1][v], 0),
      ]),
    ),
    suivis = Object.values(parIssue).reduce((a, b) => a + b, 0);
  console.log('Changements d’aile', suivis, parIssue, `échecs ${((1 - parIssue.reussis / suivis) * 100).toFixed(1)} %`);
  console.log('Buteurs', compter(postes('buts')));
  console.log(
    'Passeurs',
    compter(postes('passesD')),
    'buts avec passe',
    buts.filter((b) => b.passeur).length,
    '/',
    buts.length,
  );
  console.log('Tireurs', compter(postes('tirs')));
  const seuls = buts.filter((b) => !b.passeur);
  console.log(
    'Buts sans passe',
    compter(seuls.map((b) => (b.pen ? 'penalty' : b.csc ? 'csc' : b.rebond ? 'rebond' : b.origine))),
  );
  const affiches = {};
  for (const x of r) {
    const a = (affiches[x.noms.join(' – ')] ??= { matchs: 0, possession: 0, tirs: [0, 0], buts: [0, 0] });
    a.matchs++;
    a.possession += x.cr.equipes[0].stats.possession;
    for (const c of [0, 1]) {
      a.tirs[c] += x.cr.equipes[c].stats.tirs;
      a.buts[c] += x.cr.score[c];
    }
  }
  console.table(
    Object.fromEntries(
      Object.entries(affiches).map(([k, a]) => [
        k,
        {
          matchs: a.matchs,
          possession: `${Math.round(a.possession / a.matchs)} / ${100 - Math.round(a.possession / a.matchs)}`,
          tirs: a.tirs.map((v) => +(v / a.matchs).toFixed(1)).join(' / '),
          buts: a.buts.join(' / '),
        },
      ]),
    ),
  );
  console.log('Types', compter(buts.map((b) => b.type)));
  console.log('Origines', compter(buts.map((b) => b.origine)));
  console.log('Corps', compter(buts.map((b) => b.corps ?? 'csc')));
  console.log('Gestes', compter(r.flatMap((x) => x.gestes)));
}
