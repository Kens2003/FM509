import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/carriere/chronique.js';

const monde = () => ({
  annee: 2030,
  date: '2031-05-20',
  chronique: C.neuve(),
  clubs: new Map([
    ['A', { nom: 'Alpha', rivaux: [] }],
    ['B', { nom: 'Beta', rivaux: ['C'] }],
    ['C', { nom: 'Gamma', rivaux: [] }],
  ]),
  epreuves: { K: { type: 'coupe', nom: 'Coupe' }, R: { type: 'barrage' } },
  joueurs: new Map(),
  base: { championnats: new Map() },
});

test('rivalité : née de finales répétées, sans doublon, jamais d’un match ordinaire', () => {
  const m = monde(),
    finale = (id) => ({ id, comp: 'K', tour: 'Finale', dom: 'A', ext: 'B', score: [1, 0] });
  C.apresMatch(m, { id: 'l1', comp: 'L1', dom: 'A', ext: 'B', score: [5, 0] });
  C.apresMatch(m, { ...finale('x'), comp: 'R' });
  assert.equal(C.intensite(m, 'A', 'B'), 0);
  C.apresMatch(m, finale('f1'));
  C.apresMatch(m, finale('f1'));
  assert.equal(C.intensite(m, 'B', 'A'), 5);
  assert.equal(C.estRival(m, 'A', 'B'), false);
  /* beaucoup d'affrontements dans la même saison ne suffisent pas */
  for (const k of [2, 3, 4, 5]) C.apresMatch(m, finale(`f${k}`));
  assert.ok(C.intensite(m, 'A', 'B') >= C.SEUIL_RIVAL);
  assert.equal(C.estRival(m, 'A', 'B'), false);
  for (const an of [2031, 2032, 2033]) {
    assert.equal(C.estRival(m, 'A', 'B'), false);
    m.annee = an;
    C.apresMatch(m, { ...finale(`g${an}`), date: `${an + 1}-05-20` });
  }
  assert.equal(C.estRival(m, 'A', 'B'), true);
  assert.equal(m.chronique.faits.filter((f) => f.genre === 'rivalite').length, 1);
  /* les rivalités de départ restent */
  assert.equal(C.estRival(m, 'C', 'B'), true);
});

test('trajectoire : une mauvaise saison ne suffit pas, deux ouvrent la crise, puis le redressement', () => {
  const p = (ecarts, avant = null, rang = 12) => C.phaseDe({ ecarts, rang, taille: 20, avant });
  assert.equal(p([-8]), 'transition');
  assert.equal(p([0, -8]), 'transition');
  assert.equal(p([-6, -8]), 'crise');
  assert.equal(p([-8, -8], 'crise'), 'reconstruction');
  assert.equal(p([-8, 7], 'crise'), 'redressement');
  assert.equal(p([6, 6]), 'montee');
  assert.equal(p([0], null, 1), 'titre');
});

test('chronique : un fait ne s’écrit qu’une fois et se retrouve par club et saison', () => {
  const m = monde();
  assert.ok(C.noter(m, { cle: 'c', genre: 'champion', clubs: ['A'], poids: 4 }));
  assert.equal(C.noter(m, { cle: 'c', genre: 'champion', clubs: ['A'] }), false);
  assert.equal(C.chercher(m, { club: 'A', annee: 2030 }).length, 1);
  assert.equal(C.chercher(m, { club: 'B' }).length, 0);
  assert.deepEqual(C.neuve(JSON.parse(JSON.stringify(m.chronique))), m.chronique);
});
