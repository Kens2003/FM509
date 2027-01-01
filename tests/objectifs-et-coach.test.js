import test from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { Monde } from '../src/carriere/monde.js';
import { fixerObjectifs } from '../src/carriere/objectifs.js';
import { coachDeLaSaison } from '../src/carriere/recompenses/coach.js';

const base = await ouvrirBase(),
  contrats = new Map();
for (const l of base.editions.keys()) {
  await base.chargerChampionnat(l);
  for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
}
const m = new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: 'C000048' });
const parNom = (nom) => [...m.clubs.values()].find((c) => c.nom === nom);
const objectifs = (id) => {
  m.moi = id;
  fixerObjectifs(m);
  return m.objectifs;
};

test('objectifs : un prétendant joue le titre, un petit effectif le maintien sans quart de coupe', () => {
  const barca = parNom('Barcelona'),
    grand = objectifs(barca.id);
  assert.equal(grand.vise, 1);
  const clubs = m.divisions[barca.ligue],
    petits = clubs.map(objectifs).filter((o) => o.coupeVisee === false);
  assert.ok(petits.length > 0);
  assert.ok(petits.every((o) => o.vise > clubs.length / 2));
  assert.equal(grand.grands.length, 6);
});

test('coach de l’année : mêmes faits, même podium, et jamais sans assez de matchs', () => {
  const ligue = parNom('Barcelona').ligue,
    finals = { [ligue]: [...m.divisions[ligue]] };
  assert.deepEqual(coachDeLaSaison(m, finals), []);
  for (const x of m.saison.championnats.get(ligue).matchs) x.score = [1, 0];
  const podium = coachDeLaSaison(m, finals);
  assert.equal(podium.length, 5);
  assert.deepEqual(coachDeLaSaison(m, finals), podium);
  assert.ok(podium[0].merite >= podium[1].merite);
});
