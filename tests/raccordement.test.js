/** Vraie carrière branchée sur la base de données : tout est traduit, rien n'est inventé ni modifié. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { cataloguer } = await import('../src/interface/sources/base.js');
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const R = await import('../src/interface/sources/raccordement.js');
const { POSTES } = await import('../src/interface/tactique/formations.js');

const PSG = 'C000100',
  sauvegarde = (clubId) => ({
    id: 'essai',
    date: '2026-07-01',
    saison: '2026-2027',
    manager: { nom: 'Alex Test', age: 30, nationalite: 'FRA' },
    clubId,
    tempsJeu: 0,
    donnees: {},
  });
let raccord;
before(async () => {
  const base = await ouvrirBase();
  raccord = { base, catalogue: await cataloguer(base) };
});
const carriere = (clubId = PSG) => new SourceCarriere(sauvegarde(clubId), raccord);

test('cinq pays, dix championnats et des clubs complets', () => {
  const { pays, competitions, clubs } = raccord.catalogue;
  assert.deepEqual(pays.map((p) => p.id).sort(), ['ALL', 'ANG', 'ESP', 'FRA', 'ITA']);
  assert.equal(competitions.length, 10);
  for (const c of competitions) {
    assert.ok(c.zones.length, c.nom);
    assert.ok(
      c.zones.every(([a, b]) => a <= b && b <= c.clubs.length),
      c.nom,
    );
    for (const id of c.clubs) assert.equal(clubs.find((x) => x.id === id)?.comp, c.id);
  }
  for (const c of clubs) assert.ok(c.nom && c.code && /^#[0-9a-f]{6}$/i.test(c.tenue.principale), c.id);
});

test('l’effectif, les salaires annuels et les âges viennent de la base', async () => {
  const s = carriere();
  await s.preparer({ page: 'effectif' });
  const l = s.effectif();
  assert.equal(l.length, (await raccord.base.effectif(PSG)).length);
  const j = l.find((x) => x.nom === 'Fabián Ruiz'),
    source = await raccord.base.joueur(j.id),
    contrat = await raccord.base.contrat(source);
  assert.equal(j.contrat.salaire, Math.round((contrat.salaireHebdoEstime * 52) / 100));
  assert.equal(j.valeur, Math.round(source.valeur.estimeeMoteur / 100));
  assert.equal(j.age, 30);
  assert.equal(j.attributs.technique.Finition, source.caracteristiques.techniques.finition);
  assert.ok(Object.isFrozen(source), 'la base reste en lecture seule');
});

test('tous les joueurs sont lisibles, sans moral, cohésion ni fait inventé', async () => {
  const s = carriere();
  await Promise.all([s.tousLesJoueurs(), s.tousLesJoueurs()]);
  assert.equal(new Set(s.joueurs.map((j) => j.id)).size, s.joueurs.length, 'aucun joueur en double');
  assert.equal(s.joueurs.length, raccord.base.manifeste.compteurs.joueursDansLesDixChampionnats);
  for (const j of s.joueurs) {
    assert.ok(j.nom && s.club(j.clubId) && POSTES[j.poste], j.id);
    assert.ok(
      j.autresPostes.every((p) => POSTES[p] && p !== j.poste),
      j.id,
    );
    assert.equal(j.condition, null);
    assert.ok(j.age === null || (j.age >= 14 && j.age < 50), `${j.id} ${j.age}`);
    assert.equal(Boolean(j.attributs.gardien), j.poste === 'G');
    for (const g of Object.values(j.attributs))
      for (const v of Object.values(g)) assert.ok(v === null || (v >= 0 && v <= 100), j.id);
  }
  /* les noms de champs, pas les noms de famille : « Morales » est un joueur */
  const champs = new Set(
    s.joueurs.flatMap((j) => [...Object.keys(j), ...Object.values(j.attributs).flatMap(Object.keys)]),
  );
  assert.ok(![...champs].some((k) => /moral|coh[ée]sion|personnalit/i.test(k)), [...champs].join(' '));
});

test('une carrière neuve ne montre aucun résultat futur', async () => {
  const s = carriere();
  await s.preparer({ page: 'joueur', id: 'P00003084' });
  assert.ok(s.classement('L00005').every((x) => x.mj === 0 && x.pts === 0));
  assert.equal(s.matchs.length, 0);
  assert.ok(s.saisonsJoueur('P00003084').length > 5);
  assert.ok(s.saisonsJoueur('P00003084').every((x) => x.saison < '2026-2027'));
  assert.ok(s.transferts.length && s.transferts.every((t) => t.date <= s.date));
  assert.ok(s.palmares.length && s.palmares.every((p) => p.saison < '2026-2027'));
  assert.ok(s.monClub.titres(s.date).every((t) => t.saisons.every((x) => x < '2026')));
  assert.equal(s.monClub.entraineur, 'Alex Test');
  assert.ok(s.finances.transferts.initial > 0);
});

test('un club inconnu de la base n’empêche pas d’ouvrir la carrière', async () => {
  const s = carriere('C999999');
  await s.preparer({ page: 'effectif' });
  assert.equal(s.monClub, null);
  assert.equal(s.sauvegarde.clubId, 'C999999', 'la sauvegarde garde son club');
  await s.preparer({ page: 'joueur', id: 'P99999999' });
  assert.equal(s.joueur('P99999999'), null);
});

test('un fait inconnu reste inconnu', () => {
  assert.equal(R.enEuros(null), null);
  assert.equal(R.codePays(undefined), null);
  assert.equal(R.codePays('ENG'), 'ANG');
  assert.deepEqual(R.saisons([{ saison: '2024-2025', clubId: 'x', matchs: 3, buts: null }], '2026-2027')[0].buts, null);
});
