import test from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../../src/donnees/services/lecteurNode.js';
import * as R from '../../src/donnees/configuration/references.js';
import { Monde } from '../../src/carriere/monde.js';
import { valeurDe, ageDe } from '../../src/carriere/joueurs.js';
import { moyenne } from '../../src/donnees/services/calculMoyenne.js';
import { CLES_ATTRIBUTS } from '../../src/donnees/configuration/attributs.js';

const base = await ouvrirBase(),
  contrats = new Map();
for (const l of base.editions.keys()) {
  await base.chargerChampionnat(l);
  for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
}
const monde = (plus = {}) => new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: 'C000048', ...plus });
const neuf = monde(),
  note = (j, c) => j.notes[CLES_ATTRIBUTS.indexOf(c)];

test('les six listes de référence sont complètes et exactes au départ d’une carrière', () => {
  const tailles = { MOY: 250, VALEUR: 50, SALAIRE: 50, BUDGET: 40 };
  for (const [k, n] of Object.entries(tailles)) assert.equal(Object.keys(R[`${k}_REFERENCE`]).length, n, k);
  const de = (id) => neuf.joueurs.get(id);
  for (const [id, v] of Object.entries(R.MOY_REFERENCE)) {
    assert.equal(de(id).moy, v, de(id).nom);
    assert.equal(moyenne(de(id).notes, de(id).poste), v, `${de(id).nom} : la MOY vient de ses attributs`);
  }
  for (const [id, v] of Object.entries(R.FINITION_REFERENCE)) assert.equal(note(de(id), 'finition'), v, de(id).nom);
  for (const [id, v] of Object.entries(R.VITESSE_REFERENCE)) assert.equal(note(de(id), 'vitesse'), v, de(id).nom);
  for (const [id, v] of Object.entries(R.VALEUR_REFERENCE))
    assert.equal(valeurDe(de(id), neuf.date), Math.round(v * 1e8), de(id).nom);
  for (const [id, v] of Object.entries(R.SALAIRE_REFERENCE))
    assert.equal(de(id).contrat.salaire, Math.round(v * 1e8), de(id).nom);
  for (const [id, v] of Object.entries(R.BUDGET_REFERENCE))
    assert.equal(neuf.clubs.get(id).fin.budget, Math.round(v * 1e8), id);
});

test('les finisseurs hors liste restent sous les meilleurs et Doku garde son profil', () => {
  for (const j of neuf.joueurs.values())
    if (!j.fictif && !(j.id in R.FINITION_REFERENCE))
      assert.ok(note(j, 'finition') <= 88, `${j.nom} ${note(j, 'finition')}`);
  const doku = neuf.joueurs.get('P00000504');
  assert.equal(doku.moy, 87);
  assert.ok(note(doku, 'vitesse') >= 94 && note(doku, 'dribble') >= 90 && note(doku, 'finition') <= 75);
});

test('la valeur de référence suit le joueur sans toucher à son contrat signé', () => {
  const j = structuredClone(neuf.joueurs.get('P00001937')),
    avant = valeurDe(j, neuf.date),
    salaire = j.contrat.salaire;
  j.moy -= 6;
  assert.ok(valeurDe(j, neuf.date) < avant);
  assert.ok(valeurDe({ ...j, moy: 95 }, `${+neuf.date.slice(0, 4) + 5}-01-01`) < avant);
  assert.equal(j.contrat.salaire, salaire);
  assert.ok(ageDe(j, neuf.date) > 0);
});

test('une sauvegarde d’avant les références garde ses notes, ses salaires et ses budgets', () => {
  const etat = JSON.parse(JSON.stringify(neuf.enregistrer()));
  assert.equal(etat.calibrage, 3);
  assert.equal(monde({ etat }).joueurs.get('P00001605').moy, 96);
  delete etat.calibrage;
  etat.joueurs = {};
  const vieux = monde({ etat }),
    r = vieux.joueurs.get('P00001605');
  assert.equal(r.moy, 90);
  assert.equal(r.cote, undefined);
  assert.equal(note(r, 'finition'), 96);
  assert.equal(vieux.joueurs.get('P00001937').contrat.salaire < 11e8, true);
  assert.equal(vieux.enregistrer().calibrage, 2);
});
