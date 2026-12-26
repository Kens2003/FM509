/** Joue des matchs sans écran et affiche les moyennes. Usage : npm run simuler -- 10 */
import { Match } from '../src/moteur/match.js';

const n = Number(process.argv[2]) || 10,
  total = {};
const ajouter = (k, v) => {
  total[k] = (total[k] || 0) + v;
};
for (let i = 0; i < n; i++) {
  const m = new Match(1000 + i * 77);
  while (m.phase !== 'end') m.step();
  const [a, b] = m.summary().teams.map((t) => t.stats);
  console.log(`${m.data[0].code} ${m.score.join('-')} ${m.data[1].code}`);
  ajouter('buts domicile', m.score[0]);
  ajouter('buts extérieur', m.score[1]);
  ajouter('possession extérieur %', b.possPct);
  for (const [k, nom] of [
    ['shot', 'tirs'],
    ['on', 'tirs cadrés'],
    ['xg', 'xG'],
    ['pass', 'passes'],
    ['ok', 'passes réussies'],
    ['foul', 'fautes'],
    ['corner', 'corners'],
    ['off', 'hors-jeu'],
  ])
    ajouter(nom, a[k] + b[k]);
}
console.table(Object.fromEntries(Object.entries(total).map(([k, v]) => [k, +(v / n).toFixed(2)])));
