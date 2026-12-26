/**
 * Joue des matchs sans écran et affiche les moyennes.
 * Usage : npm run simuler -- 10
 *         npm run simuler -- 10 "Paris Saint-Germain" "Marseille"   (deux clubs de la base, par nom ou identifiant)
 */
import { Match } from '../src/moteur/match.js';

const n = Number(process.argv[2]) || 10,
  total = {};
let equipes; // France – Brésil par défaut
if (process.argv[3]) {
  const { ouvrirBase } = await import('../src/donnees/services/lecteurNode.js'),
    { trouverClub } = await import('../src/donnees/services/rechercheClubs.js'),
    { preparerMatch } = await import('../src/donnees/adaptateurs/adaptateurMoteur.js'),
    base = await ouvrirBase(),
    clubs = [process.argv[3], process.argv[4]].map((t) => trouverClub(base, t));
  if (clubs[0] === clubs[1]) throw new Error('Choisir deux clubs différents');
  equipes = preparerMatch(
    ...(await Promise.all(clubs.map(async (club) => ({ club, joueurs: await base.effectif(club.id) })))),
  );
}
const ajouter = (k, v) => {
  total[k] = (total[k] || 0) + v;
};
for (let i = 0; i < n; i++) {
  const m = new Match(1000 + i * 77, equipes);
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
