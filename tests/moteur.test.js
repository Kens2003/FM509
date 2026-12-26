import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/moteur/match.js';
import { FRANCE } from '../src/donnees/equipes/france.js';
import { BRESIL } from '../src/donnees/equipes/bresil.js';

function jouer(graine, equipes) {
  const m = new Match(graine, equipes);
  let pas = 0;
  while (m.phase !== 'end') {
    m.step();
    assert.ok(++pas < 60000, 'le match doit se terminer');
    if (pas % 20 === 0) for (const p of m.pl) assert.ok(Number.isFinite(p.x + p.y), `position invalide : ${p.name}`);
  }
  return m;
}
const resume = (m) => JSON.stringify([m.score, m.goals, m.T.map((T) => T.s)]);

test('un match va au bout et le bilan est cohérent', () => {
  const m = jouer(12345),
    s = m.summary();
  assert.equal(s.goals.length, m.score[0] + m.score[1]);
  for (const T of m.T) {
    assert.ok(T.subs <= 3);
    assert.equal(T.ps.length + T.s.red, 11);
    assert.ok(T.s.ok <= T.s.pass && T.s.on <= T.s.shot);
  }
});

test('la même graine donne exactement le même match', () => {
  assert.equal(resume(jouer(777)), resume(jouer(777)));
});

test('le moteur accepte les équipes dans un autre ordre', () => {
  const m = jouer(42, [BRESIL, FRANCE]);
  assert.equal(m.summary().teams[0].name, 'Brésil');
});
