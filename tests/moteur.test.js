import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/moteur/match.js';
import { porte } from '../src/moteur/evaluation.js';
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

/* ---------- Buts, passes, pieds et changements d'aile ---------- */
test('chaque but dit qui marque, qui passe et comment, sans passeur abusif', () => {
  let buts = 0;
  for (const g of [11, 12, 13, 14]) {
    const m = jouer(g),
      noms = m.T.map((T) => new Set(T.all.map((p) => p.name)));
    for (const b of m.goals) {
      buts++;
      assert.ok(b.type && b.origine, JSON.stringify(b));
      if (b.own || b.pen || b.type === 'coupFranc' || b.rebond) assert.equal(b.passeur, null, b.type);
      if (b.passeur) assert.ok(noms[b.team].has(b.passeur) && b.passeur !== b.name);
      if (b.avant) assert.ok(b.passeur && b.avant !== b.passeur && b.avant !== b.name);
    }
    const passes = m.T.flatMap((T) => T.all).reduce((n, p) => n + p.s.assist, 0);
    assert.equal(passes, m.goals.filter((b) => b.passeur).length, 'une seule passe décisive par but');
  }
  assert.ok(buts > 0);
});
test('un ballon repoussé efface la dernière passe', () => {
  const m = jouer(5),
    [a, b] = m.T[0].all;
  m.lastPass = { from: a, to: b, t: m.t };
  m.repousser(0);
  assert.equal(m.lastPass, null);
});
test('un gardien sorti dégage un ballon vif au lieu de le laisser filer dans son but', () => {
  const m = new Match(1);
  while (m.clock < 60) m.step();
  const g = m.T[0].ps.find((p) => p.gk),
    s = m.dir[0];
  Object.assign(g, { x: m.fx(0, 24), y: 34, noTouch: 0, face: s > 0 ? 0 : Math.PI });
  Object.assign(m.b, { x: g.x, y: 34, z: 0.3, vx: -s * 13, vy: 0, vz: 0, owner: null, held: false, off: null });
  m.b.pass = { team: 1, from: m.T[1].ps[5], to: m.T[1].ps[9], kind: 'deep' };
  m.R = () => 0.5;
  assert.equal(m.control(g, 0.3, 13), true);
  assert.ok(m.b.vx * s > 5, 'le ballon repart vers l’avant');
});
test('la porte de la surface : dans l’axe et à l’approche, pas sur l’aile ni au milieu du terrain', () => {
  assert.ok(porte(85, 34) > 0.95 && porte(85, 28) > 0.9);
  assert.ok(porte(85, 6) < 0.05 && porte(60, 34) < 0.05);
});
test('le mauvais pied coûte d’autant plus cher qu’il est faible', () => {
  const m = new Match(1),
    p = { pied: 'D', face: 0, x: 50, y: 30, faible: 0.9 };
  assert.equal(m.footPenalty(p, 60, 30), 1, 'devant lui, son bon pied');
  const bon = m.footPenalty(p, 50, 40),
    moyen = m.footPenalty({ ...p, faible: 0.5 }, 50, 40),
    faible = m.footPenalty({ ...p, faible: 0.1 }, 50, 40);
  assert.ok(1 < bon && bon < moyen && moyen < faible && faible < 1.5);
  assert.equal(m.footPenalty({ ...p, pied: 'G' }, 50, 40), 1);
});
test('un changement d’aile sort rarement du terrain', () => {
  let n = 0,
    dehors = 0;
  for (const g of [21, 22, 23, 24])
    for (const T of jouer(g).T) {
      n += T.s.renversements;
      dehors += T.s.renversementsDehors;
    }
  assert.ok(n > 20, `${n} changements d’aile`);
  assert.ok(dehors / n < 0.12, `${dehors} sur ${n}`);
});
