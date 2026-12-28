/** Patrimoine de départ : saisie, solde unique, bourse, estimation et neutralité. Commande : npm test */
import test, { before, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as manager from '../src/carriere/manager/index.js';
import * as K from '../src/carriere/manager/reglages.js';
import { Monde } from '../src/carriere/monde.js';
import { nouveauMonde } from '../outils/managerControle.js';
import { passerUnJour, preparer } from '../outils/saisonControle.js';

const E = 100,
  { compte, emplois, etudes, patrimoine, reputation } = manager;

describe('la saisie', () => {
  test('espaces de milliers et zéro acceptés, tout le reste refusé avec une raison', () => {
    for (const [t, v] of [
      ['0', 0],
      ['20 000', 20_000],
      ['20\u202f000\u00a0€', 20_000],
      ['1\u00a0234\u00a0567', 1_234_567],
      ['  42  ', 42],
      [String(K.PATRIMOINE_MAX), K.PATRIMOINE_MAX],
    ])
      assert.deepEqual(patrimoine.lireMontant(t), { montant: v }, t);
    for (const [t, dit] of [
      ['', /écrivez 0/],
      ['   ', /écrivez 0/],
      ['-5', /négatif/],
      ['−2 000', /négatif/],
      ['12,5', /entier/],
      ['20.000', /entier/],
      ['Infinity', /chiffres/],
      ['1e6', /chiffres/],
      ['beaucoup', /chiffres/],
      [String(K.PATRIMOINE_MAX + 1), /dépasser/],
      ['9'.repeat(40), /dépasser/],
    ])
      assert.match(patrimoine.lireMontant(t).erreur, dit, t);
  });
  test('la borne laisse les centimes exacts', () =>
    assert.ok(Number.isSafeInteger(K.PATRIMOINE_MAX * 100 * 80), 'encore 80 fois la borne de marge'));
  test('l’estimation de la mission : 14 900 € sur 20 000 €, 3 100 € de manque sur 2 000 €', () => {
    const x = (solde) =>
      patrimoine.estimer('2026-07-01', { solde: solde * E, train: 'econome', diplome: 'aucun', origine: 'debutant' });
    const riche = x(20_000).diplome;
    assert.deepEqual([riche.apres, riche.final, riche.manque], [18_500 * E, 14_900 * E, 0]);
    assert.equal(riche.fin, '2026-10-01');
    assert.deepEqual(
      riche.mensualites.map((y) => y.date),
      ['2026-08-01', '2026-09-01', '2026-10-01'],
    );
    const modeste = x(2_000).diplome;
    assert.deepEqual([modeste.apres, modeste.final, modeste.manque], [500 * E, 0, 3_100 * E]);
    assert.deepEqual([x(0).diplome.bourse, x(600).diplome.bourse, x(1_500).diplome.bourse], [150_000, 90_000, 0]);
  });
});

describe('dans une partie', () => {
  let commun;
  const nu = (plus = {}, moi = null) => nouveauMonde(commun, plus, moi);
  before(async () => (commun = await preparer()));
  const avancer = (m, date) => {
    while (m.date < date) passerUnJour(m);
  };

  test('le montant exact entre une seule fois, quel que soit le profil', () => {
    for (const v of [0, 2_000, 20_000, 10_000_000, 1_234_567]) {
      const m = nu({ patrimoine: v });
      assert.equal(m.carriere.compte.solde, v * E);
      assert.deepEqual(m.carriere.patrimoine, { montant: v * E, date: '2026-07-01' });
      const relu = new Monde({ ...commun, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
      assert.equal(relu.carriere.compte.solde, v * E, 'recharger ne rajoute rien');
    }
    assert.equal(nu({ profil: 'legende', patrimoine: 0 }).carriere.compte.solde, 0, 'zéro n’est pas une absence');
    assert.equal(nu({ profil: 'legende' }).carriere.compte.solde, K.ORIGINES.legende.epargne);
    assert.equal(nu().carriere.compte.solde, 20_000 * E, 'suggestion du débutant');
    assert.equal(nu({ train: 'econome' }).carriere.compte.train, 'econome');
  });
  test('la simulation refuse aussi un montant impossible', () => {
    for (const v of [-1, 1.5, NaN, Infinity, '2000', K.PATRIMOINE_MAX + 1])
      assert.throws(() => nu({ patrimoine: v }), /Patrimoine de départ/, String(v));
    assert.throws(() => nu({ train: 'palais' }), /train de vie/);
  });
  test('une ancienne carrière garde son solde, sans complément', () => {
    const etat = JSON.parse(JSON.stringify(nu({ patrimoine: 7_000 }).enregistrer()));
    delete etat.carriere.patrimoine;
    delete etat.carriere.bourse;
    const m = new Monde({ ...commun, etat });
    assert.equal(m.carriere.compte.solde, 7_000 * E);
    assert.equal(m.carriere.patrimoine ?? null, null, 'le montant de départ inconnu ne s’invente pas');
    assert.equal(etudes.bourseDuJour(m), 0);
    delete etat.carriere;
    assert.equal(new Monde({ ...commun, etat }).carriere.compte.solde, 0, 'avant la V1 : aucun capital rétroactif');
  });
  test('20 000 €, train économe et diplôme C : 14 900 € le 1er octobre, comme estimé', () => {
    const m = nu({ patrimoine: 20_000, train: 'econome' });
    etudes.inscrire(m, { id: 'C' });
    assert.equal(m.carriere.compte.solde, 18_500 * E);
    avancer(m, '2026-09-30');
    assert.equal(m.carriere.personne.diplome, 'aucun', 'la veille');
    avancer(m, '2026-10-01');
    assert.equal(m.carriere.personne.diplome, 'C', 'le jour dit');
    assert.equal(m.carriere.compte.solde, 14_900 * E);
  });
  test('sans argent, la bourse règle le centre une seule fois et mène au diplôme', () => {
    const m = nu({ patrimoine: 600, train: 'econome' });
    assert.match(etudes.refus(m, { id: 'C' }), /manque/);
    assert.equal(etudes.bourseDuJour(m), 900 * E);
    assert.equal(etudes.inscrire(m, { id: 'C', payeur: 'bourse' }), 'inscrit');
    assert.equal(m.carriere.compte.solde, 0, 'la contribution personnelle, et rien de versé');
    assert.deepEqual(
      m.carriere.compte.operations.map((o) => o.montant),
      [-600 * E],
    );
    assert.deepEqual(m.carriere.etudes.enCours[0].parts, { moi: 600 * E, bourse: 900 * E });
    assert.match(etudes.refus(m, { id: 'C', payeur: 'bourse' }), /déjà/);
    /* même si la formation disparaissait, la bourse ne reviendrait pas, y compris après rechargement */
    const relu = new Monde({ ...commun, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
    relu.carriere.etudes.enCours = [];
    assert.match(etudes.refus(relu, { id: 'C', payeur: 'bourse' }), /qu’une fois/);
    avancer(m, '2026-10-01');
    assert.equal(m.carriere.personne.diplome, 'C');
    assert.equal(m.carriere.compte.solde, 0, 'les dépenses se réduisent, sans dette');
    assert.equal(m.incidents.length, 0);
  });
  test('la bourse est refusée en poste, avec assez d’argent ou pour une autre formation', () => {
    assert.match(etudes.refus(nu({ patrimoine: 1_500 }), { id: 'C', payeur: 'bourse' }), /couvre/);
    assert.match(etudes.refus(nu({ patrimoine: 0 }), { id: 'tactique', payeur: 'bourse' }), /Aucune bourse/);
    assert.match(etudes.refus(nu({ patrimoine: 0 }, 'C000096'), { id: 'C', payeur: 'bourse' }), /sans club/);
  });
  test('la fortune ne change ni le recrutement, ni la réputation, ni les caisses des clubs', () => {
    const [pauvre, riche] = [0, 10_000_000].map((v) => nu({ patrimoine: v, diplome: 'PRO' })),
      juger = (m) =>
        [...m.clubs.values()]
          .filter((c) => c.ligue)
          .map((c) => [c.id, emplois.evaluer(m, c), emplois.regarder(m, c), c.fin.caisse, c.fin.budget]);
    assert.deepEqual(juger(riche), juger(pauvre));
    assert.deepEqual(riche.carriere.reputation, pauvre.carriere.reputation);
    assert.equal(reputation.pertinente(riche, 'emploi'), reputation.pertinente(pauvre, 'emploi'));
  });
  test('l’estimation d’un compte ouvert en cours de mois suit les vrais prélèvements', () => {
    const m = nu({ patrimoine: 50_000 }),
      c = m.carriere.compte;
    avancer(m, '2026-07-20');
    const prevu = compte
      .fraisAVenir(K.TRAINS[c.train][1], c.depuis, m.date, '2026-10-01')
      .reduce((s, x) => s + x.montant, 0);
    avancer(m, '2026-10-01');
    assert.equal(c.solde, 50_000 * E - prevu);
  });
});
