import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFinances, cloturerMois, mouvement } from '../src/carriere/finances.js';
import { finDeSaison } from '../src/carriere/clauses.js';
import { aptitudeAu } from '../src/tactique/onze.js';
import { renonce } from '../src/carriere/menage.js';
import { CLES_ATTRIBUTS } from '../src/donnees/configuration/attributs.js';
import { aptitude, inhabituel } from '../src/interface/tactique/composition.js';
import { verifier, FORMAT } from '../src/interface/noyau/sauvegardes.js';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { Monde } from '../src/carriere/monde.js';
import { avisDuJoueur } from '../src/carriere/marche.js';
import { leverOption } from '../src/carriere/negociations.js';
import { jouerRapide } from '../src/saison/matchRapide.js';
import { Match } from '../src/moteur/match.js';

test('retour dans un ancien club : un vieux mois détaillé ne bloque plus la clôture', () => {
  const f = creerFinances('X', null, 0);
  cloturerMois(f, '2026-07', 1200, { staff: 0 });
  cloturerMois(f, '2026-08', 2400);
  cloturerMois(f, '2026-09', 2400);
  assert.equal(cloturerMois(f, '2026-10', 1200, { staff: 0 }), true);
  assert.equal(f.solde, f.caisse);
});

test('une clôture refusée ne modifie rien et peut être relancée', () => {
  const f = creerFinances('X', null, 0);
  cloturerMois(f, '2026-07', 1200);
  f.caisse += 5;
  const avant = structuredClone(f);
  assert.throws(() => cloturerMois(f, '2026-08', 1200), /Rapprochement/);
  assert.deepEqual(f, avant);
  f.caisse -= 5;
  mouvement(f, 10, 'Billetterie');
  assert.equal(cloturerMois(f, '2026-08', 1200), true);
});

test('les clauses actives ne sont jamais tronquées', () => {
  const m = {
    clubs: new Map(),
    moi: null,
    clauses: Array.from({ length: 401 }, (_, i) => ({ id: i, etat: 'encours' })),
  };
  finDeSaison(m);
  assert.equal(m.clauses.length, 401);
});

test('l’aptitude suit les postes secondaires sans remplacer le tableau de notes', () => {
  const j = { poste: 'CB', secondaires: [], notes: CLES_ATTRIBUTS.map(() => 80) },
    avant = aptitudeAu(j, 'MDC');
  j.secondaires = ['DM'];
  assert.ok(aptitudeAu(j, 'MDC') > avant);
});

test('l’aile opposée est compatible, un ailier en défense centrale ne l’est pas', () => {
  const ailier = { poste: 'AD', autresPostes: [] };
  assert.equal(aptitude(ailier, { poste: 'AG' }), 85);
  assert.equal(inhabituel(ailier, { poste: 'AG' }), false);
  assert.equal(inhabituel(ailier, { poste: 'DC' }), true);
});

test('une fin de contrat n’est pas une retraite le jour même', () => {
  const m = { date: '2027-07-01', annee: 2027, graine: 1 },
    j = { id: 'P1', clubId: null, naissance: '1995-01-01', moy: 93, sansClub: '2027-07-01' };
  assert.equal(renonce(m, j), false);
  assert.equal(renonce({ ...m, date: '2028-07-01' }, j), false);
  assert.equal(renonce({ ...m, date: '2028-07-01' }, { ...j, naissance: '1989-01-01' }), true);
});

test('une sauvegarde sans clubs ni joueurs est refusée à l’import', () => {
  const s = {
    ...{ format: FORMAT, version: 3, id: 'abcd1234', nom: 'Essai', date: '2026-07-01', saison: '2026-2027' },
    manager: { nom: 'Essai', nationalite: 'HT', age: 30 },
    donnees: { monde: { joueurs: {}, clubs: {} } },
  };
  assert.throws(() => verifier(s), /aucun club ni aucun joueur/);
  assert.doesNotThrow(() => verifier({ ...s, donnees: {} }));
});

test('des primes ne remplacent pas un salaire fixe dérisoire', async () => {
  const base = await ouvrirBase(),
    contrats = new Map();
  for (const l of base.editions.keys()) {
    await base.chargerChampionnat(l);
    for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
  }
  const m = new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: 'C000048' }),
    j = [...m.joueurs.values()].find((x) => x.clubId && x.clubId !== m.moi && x.poste === 'ST' && x.moy >= 78),
    offre = { statut: 'cadre', salaire: 1_000_000, primes: { but: 500_000_000 } };
  assert.equal(avisDuJoueur(m, j, m.moi, offre).reponse === 'oui', false);

  /* option d'achat : levée une seule fois, débit unique */
  const pret = [...m.effectif(j.clubId)].find((x) => x.id !== j.id && x.poste !== 'GK' && !x.pret),
    de = pret.clubId;
  assert.deepEqual(
    m.appliquer({
      ...{ id: 'op-pret', type: 'pret', joueurId: pret.id, de, vers: m.moi, montant: 0, option: 100_000_000 },
      ...{ salaire: pret.contrat.salaire, part: 0.5, horsPeriode: true },
    }),
    [],
  );
  const budget = m.clubs.get(m.moi).fin.budget;
  leverOption(m, pret.id);
  assert.equal(m.joueurs.get(pret.id).clubId, m.moi);
  assert.equal(m.joueurs.get(pret.id).pret, null);
  assert.equal(budget - m.clubs.get(m.moi).fin.budget, 100_000_000);
  assert.throws(() => leverOption(m, pret.id), /pas prêté/);
});

test('calcul rapide : le second jaune exclut et deux buts d’une équipe n’ont pas la même minute', async () => {
  const base = await ouvrirBase();
  await base.chargerChampionnat('L00005');
  const a = await base.effectif('C000100'),
    b = await base.effectif('C000096');
  let doubles = 0;
  for (let g = 1; g <= 400; g++) {
    const { faits, feuilles } = jouerRapide([g, 'jaunes'], [a, b]);
    for (const x of feuilles.flat()) {
      assert.ok(x.jaunes <= 2);
      if (x.jaunes === 2) {
        doubles++;
        assert.equal(x.rouge, true);
      }
    }
    const buts = faits.filter((f) => f.type === 'goal').map((f) => `${f.camp}|${f.min}`);
    assert.equal(new Set(buts).size, buts.length);
  }
  assert.ok(doubles > 0);
});

test('moteur détaillé : un penalty est le plus souvent marqué', () => {
  let tires = 0,
    buts = 0;
  for (let g = 1; g <= 160; g++) {
    const m = new Match(g);
    for (let k = 0; m.phase !== 'play' && k < 2000; k++) m.step();
    const camp = g % 2,
      avant = m.score[0] + m.score[1];
    m.dead('penalty', camp, m.dir[camp] > 0 ? 94 : 11, 34, 6.5, 7.5);
    let tire = false;
    for (let i = 0; i < 900; i++) {
      m.step();
      if (m.b.shot?.pen) tire = true;
      if (m.score[0] + m.score[1] > avant) {
        buts++;
        break;
      }
      if (tire && (!m.b.shot || m.rs)) break;
    }
    tires += tire ? 1 : 0;
  }
  assert.ok(tires > 150);
  assert.ok(buts / tires > 0.68 && buts / tires < 0.88, `penalties marqués ${buts / tires}`);
});
