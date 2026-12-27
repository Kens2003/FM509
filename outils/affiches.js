/**
 * Joue des affiches entre clubs de la base, avec leurs entraîneurs, sur tous les cœurs disponibles.
 * Usage : npm run affiches                      quatorze affiches, un match chacune
 *         npm run affiches -- 5                 les mêmes, cinq matchs chacune
 *         npm run affiches -- 5 systemes        même effectif des deux côtés : ce que change chaque formation
 *         npm run affiches -- 5 styles          pareil pour chaque style
 *         npm run affiches -- 30 nations        France – Brésil
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { trouverClub } from '../src/donnees/services/rechercheClubs.js';
import { connaitreCoachs, equipesLibres } from '../src/interface/match/libre.js';
import { creerMatch } from '../src/interface/match/adaptateur.js';
import { FRANCE } from '../src/donnees/equipes/france.js';
import { BRESIL } from '../src/donnees/equipes/bresil.js';
import { FORMATIONS } from '../src/tactique/formations.js';
import { PROTOTYPES_ATTAQUE, PROTOTYPES_DEFENSE, consignesDe } from '../src/tactique/styles.js';

export const AFFICHES = [
  ['Atlético Madrid', 'Barcelona'],
  ['Inter Milan', 'Barcelona'],
  ['Paris Saint-Germain', 'Manchester City'],
  ['Manchester United', 'Atlético Madrid'],
  ['Real Madrid', 'Barcelona'],
  ['Liverpool', 'Arsenal'],
  ['Bayern Munich', 'Borussia Dortmund'],
  ['Juventus', 'AC Milan'],
  ['Marseille', 'Paris Saint-Germain'],
  ['Chelsea', 'Real Madrid'],
  ['Napoli', 'Inter Milan'],
  ['Bayer Leverkusen', 'Bayern Munich'],
  ['Getafe', 'Barcelona'],
  ['Manchester City', 'Tottenham Hotspur'],
];

/** Une rencontre complète, réduite à ses chiffres. `equipes` vient de `equipesLibres`. */
export function jouerAffiche(graine, equipes) {
  const m = creerMatch(graine, equipes, { cle: ['affiche'] });
  while (m.phase !== 'end') m.step();
  const s = m.summary();
  return {
    noms: equipes.map((e) => e.name),
    formations: equipes.map((e) => e.formation),
    score: [...s.score],
    stats: s.teams.map((t) => t.stats),
  };
}
const NEUTRE = consignesDe();
async function executer(base, { clubs, choix, graine }) {
  if (!clubs) return jouerAffiche(graine, [FRANCE, BRESIL]);
  const l = clubs.map((n, i) => ({ clubId: trouverClub(base, n).id, ...choix?.[i] }));
  return jouerAffiche(graine, await equipesLibres(base, l));
}
/** Répartit les rencontres entre les cœurs ; les résultats gardent l'ordre de la liste. */
export async function jouerTout(taches) {
  const r = Array(taches.length),
    n = Math.min(taches.length, availableParallelism());
  let suivante = 0;
  await Promise.all(
    Array.from(
      { length: n },
      () =>
        new Promise((fin, rate) => {
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: 'affiches' }),
            donner = () =>
              suivante < taches.length ? w.postMessage([suivante, taches[suivante++]]) : w.terminate().then(fin);
          w.on('message', ([i, x]) => {
            r[i] = x;
            donner();
          });
          w.on('error', rate);
          donner();
        }),
    ),
  );
  return r;
}
const moyenne = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length;
const arrondi = (v, d = 1) => +v.toFixed(d);
const somme = (k) => (x) => x.stats[0][k] + x.stats[1][k];

async function principal() {
  const n = Number(process.argv[2]) || 1,
    mode = process.argv[3],
    systemes = mode === 'systemes' || mode === 'styles',
    taches = [];
  if (systemes)
    for (const [f, essai] of mode === 'styles'
      ? [
          ...Object.keys(PROTOTYPES_ATTAQUE).map((a) => [a, { formation: '4-3-3', consignes: consignesDe(a) }]),
          ...Object.keys(PROTOTYPES_DEFENSE).map((d) => [
            d,
            { formation: '4-3-3', consignes: consignesDe('equilibre', d) },
          ]),
        ]
      : Object.keys(FORMATIONS).map((f) => [f, { formation: f, consignes: NEUTRE }]))
      for (let i = 0; i < n; i++) {
        /* même club, mêmes consignes, une fois à domicile, une fois à l'extérieur */
        const choix = [essai, { formation: '4-3-3', consignes: NEUTRE }];
        taches.push({
          cle: f,
          cote: i % 2,
          clubs: ['Barcelona', 'Barcelona'],
          choix: i % 2 ? choix.reverse() : choix,
          graine: 500 + i,
        });
      }
  else if (mode === 'nations')
    for (let i = 0; i < n; i++) taches.push({ cle: 'France – Brésil', cote: 0, graine: 1000 + i * 77 });
  else
    for (const clubs of AFFICHES)
      for (let i = 0; i < n; i++) taches.push({ cle: clubs.join(' – '), cote: 0, clubs, graine: 500 + i });
  const r = await jouerTout(taches),
    lignes = {};
  for (const cle of new Set(taches.map((t) => t.cle))) {
    const l = r.map((x, i) => ({ x, c: taches[i].cote, cle: taches[i].cle })).filter((y) => y.cle === cle),
      de = (k, autre = 0) => arrondi(moyenne(l, ({ x, c }) => x.stats[autre ? 1 - c : c][k]));
    lignes[cle] = {
      ...(systemes ? {} : { formations: l[0].x.formations.join(' / ') }),
      score:
        n === 1
          ? l[0].x.score.join('-')
          : arrondi(moyenne(l, ({ x, c }) => x.score[c])) + '-' + arrondi(moyenne(l, ({ x, c }) => x.score[1 - c])),
      possession: `${de('possPct')} / ${de('possPct', 1)}`,
      tirs: `${de('shot')} / ${de('shot', 1)}`,
      passes: `${de('pass')} / ${de('pass', 1)}`,
      xG: `${arrondi(de('xg'), 2)} / ${arrondi(de('xg', 1), 2)}`,
      fautes: de('foul') + de('foul', 1),
    };
  }
  if (!process.argv.includes('court')) console.table(lignes);
  const passes = moyenne(r, somme('pass'));
  console.log(
    `${r.length} matchs : ${arrondi(
      moyenne(r, (x) => x.score[0] + x.score[1]),
      2,
    )} buts, ${arrondi(moyenne(r, somme('shot')))} tirs, ${arrondi(moyenne(r, somme('xg')), 2)} xG, ${Math.round(passes)} passes à ${arrondi((100 * moyenne(r, somme('ok'))) / passes)} %, ${arrondi(moyenne(r, somme('foul')))} fautes. Possession la plus haute : ${Math.max(...r.flatMap((x) => x.stats.map((s) => s.possPct)))} %.`,
  );
}
if (!isMainThread && workerData === 'affiches') {
  const base = await ouvrirBase();
  connaitreCoachs(JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8')));
  parentPort.on('message', async ([i, t]) => parentPort.postMessage([i, await executer(base, t)]));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) await principal();
