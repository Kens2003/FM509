/** Vie du club dirigé : programme d'entraînement, staff et comptes mois par mois. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import { PROGRAMMES, choisirProgramme, progression, semaine } from '../src/carriere/entrainement.js';
import * as P from '../src/carriere/personnel.js';
import * as T from '../src/interface/sources/traduction.js';
import { rejoindreDivision } from '../src/carriere/finances.js';

let donnees;
before(async () => {
  donnees = await preparer();
});
const monde = () => new Monde({ ...donnees, graine: 509, date: '2026-07-01', moi: CLUB });
const relire = (etat) => new Monde({ ...donnees, etat: JSON.parse(JSON.stringify(etat)) });
const jours = (m, n) => {
  for (let k = 0; k < n; k++) passerUnJour(m);
  return m;
};
const moy = (l) => l.reduce((s, v) => s + v, 0) / l.length;

test('le programme choisi remplit la semaine, sauf autour des matchs', () => {
  const m = monde();
  choisirProgramme(m, Array(7).fill('tactique'));
  for (let k = 0; k < 70; k++) {
    for (const j of semaine(m)) assert.equal(j.reserve, j.type !== 'Tactique', `${j.date} ${j.type}`);
    passerUnJour(m);
  }
  assert.throws(() => choisirProgramme(m, ['repos']), /incomplet/);
  assert.throws(() => choisirProgramme(m, Array(7).fill('match')), /incomplet/);
  assert.equal(relire(m.enregistrer()).programme.join(), Array(7).fill('tactique').join());
});
test('un programme physique fatigue, un programme allégé repose, et la progression suit le travail', () => {
  const cond = (jours_) => {
    const m = monde();
    choisirProgramme(m, jours_);
    jours(m, 21);
    return [moy(m.effectif(CLUB).map((j) => j.cond)), m];
  };
  const [dur, a] = cond(Array(7).fill('physique')),
    [doux] = cond(PROGRAMMES.allege.jours);
  assert.ok(doux > dur + 1, `${doux} contre ${dur}`);
  a.travail = { parts: [60, 20, 20], libres: 110 };
  const j = a.effectif(CLUB)[0],
    p = progression(a, j),
    total = [...new Set(p.decalage)].reduce((s, v) => s + v, 0);
  assert.ok(p.decalage.some((v) => v > 0) && p.decalage.some((v) => v < 0));
  assert.ok(Math.abs(total) < 0.7, 'ce que gagne un domaine, un autre le perd');
  /* aucun effet pour les autres clubs, ni sans travail mesuré */
  assert.deepEqual(progression(a, a.effectif('C000060')[0]), {});
  a.travail = { parts: [0, 0, 0], libres: 0 };
  assert.equal(progression(a, j).decalage, undefined);
});
test('staff : embauche unique, poste limité, départ payé une fois', () => {
  const m = monde(),
    fin = m.clubs.get(CLUB).fin,
    ancien = P.equipe(m).membres.find((p) => p.metier === 'physique'),
    ailleurs = P.effet(m, 'physique', 'C000060');
  /* les autres clubs ont leur propre staff : un effet léger, que le nôtre ne touche pas */
  assert.ok(Math.abs(ailleurs) <= 0.2);
  assert.equal(P.equipe(m).membres.length, 11);
  for (const k of Object.keys(P.METIERS)) assert.equal(P.effet(m, k), 0, 'garder son staff ne change rien');
  assert.throws(() => P.embaucher(m, P.candidats(m, 'physique')[0].id), /déjà occupé/);
  const avant = fin.caisse,
    du = P.indemnite(m, ancien);
  P.separer(m, ancien.id);
  assert.equal(fin.caisse, avant - du);
  assert.throws(() => P.separer(m, ancien.id), /ne travaille plus/);
  assert.equal(fin.caisse, avant - du);
  assert.ok(P.effet(m, 'physique') < -0.2, 'un poste vide coûte');
  const [meilleur] = P.candidats(m, 'physique').sort((a, b) => P.qualite(b) - P.qualite(a));
  P.embaucher(m, meilleur.id);
  assert.throws(() => P.embaucher(m, meilleur.id), /plus disponible/);
  assert.equal(P.equipe(m).membres.filter((p) => p.metier === 'physique').length, 1);
  assert.ok(P.effet(m, 'physique') > -0.15);
  assert.equal(P.effet(m, 'physique', 'C000060'), ailleurs);
  /* la partie relue garde le même staff et les mêmes candidats */
  const b = relire(m.enregistrer());
  assert.deepEqual(b.staff, m.staff);
  assert.deepEqual(P.candidats(b, 'kine'), P.candidats(m, 'kine'));
});
test('le budget du staff est plafonné', () => {
  const m = monde(),
    s = P.equipe(m);
  P.separer(m, s.membres.find((p) => p.metier === 'kine').id);
  s.membres[0].contrat.salaire = P.plafondStaff(m);
  assert.match(P.refusEmbauche(m, P.candidats(m, 'kine')[0].id), /budget du staff/);
});
test('comptes : un mois en cours dès le premier jour, puis des mois clôturés qui se rapprochent', () => {
  const m = monde();
  assert.deepEqual(
    T.finances(m).mois.map((x) => [x.mois, x.encours]),
    [['2026-07-01', true]],
  );
  while (m.date < '2026-11-03') passerUnJour(m);
  const f = T.finances(m),
    clos = f.mois.filter((x) => !x.encours);
  assert.deepEqual(
    clos.map((x) => x.mois),
    ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01'],
  );
  for (const [i, x] of clos.entries()) {
    assert.ok(x.depenses.Salaires > 0 && x.depenses.Staff > 0 && x.depenses.Fonctionnement > 0);
    if (i) assert.ok(Math.abs(clos[i - 1].tresorerie + x.totalR - x.totalD - x.tresorerie) < 10);
  }
  /* la billetterie suit les matchs à domicile : rien en juillet, puis la part de chaque match, à quelques pour cent près selon l'humeur
     des supporters (de 0 à 100, 55 étant neutre) */
  assert.equal(clos[0].recettes.Billetterie, undefined);
  const n = m.saison.matchs.filter((x) => x.dom === CLUB && x.comp === 'L00003' && x.date.startsWith('2026-10')).length;
  assert.ok(n > 0);
  const part = clos[3].recettes.Billetterie / ((n * f.recettes.Billetterie) / 19);
  assert.ok(part >= 1 - 55 / 900 && part <= 1 + 45 / 900, `billetterie : ${part}`);
  if (m.presse.supporters > 60) assert.ok(part > 1);
});
test('une sauvegarde d’avant le staff et les programmes s’ouvre normalement', () => {
  const m = jours(monde(), 12),
    etat = m.enregistrer();
  for (const k of ['staff', 'programme', 'travail']) delete etat[k];
  const b = relire(etat);
  assert.equal(b.staff.membres.length, 11);
  assert.equal(semaine(b).length, 7);
  jours(b, 3);
  assert.equal(b.date, '2026-07-16');
});
test('perdre tous ses gardiens n’arrête pas la partie', () => {
  const m = monde();
  for (const j of m.effectif(CLUB).filter((x) => x.poste === 'GK')) m.liberer(j);
  m.mesurer(CLUB);
  while (m.date < '2026-09-02') passerUnJour(m);
  assert.ok(m.effectif(CLUB).some((j) => j.poste === 'GK'));
});
test('un club promu couvre ses salaires', () => {
  const f = { revenus: 1000, recettes: { Recettes: 1000 }, charges: 0 };
  rejoindreDivision(f, 2000);
  assert.ok(f.revenus >= 2400 && f.recettes['Droits télévisés'] === 1400);
  rejoindreDivision(f, 2000);
  assert.equal(f.revenus, 2400);
});
