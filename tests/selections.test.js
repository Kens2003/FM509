/** Football international : données, viviers, listes, tirages, calendrier, compétitions, poste de sélectionneur. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { Saison } from '../src/saison/saison.js';
import { Monde } from '../src/carriere/monde.js';
import * as demographie from '../src/carriere/demographie.js';
import { joursEntre } from '../src/donnees/services/calculAge.js';
import { generateur } from '../src/donnees/services/hasard.js';
import { ASSOCIATIONS, NATION } from '../src/donnees/configuration/associations.js';
import * as C from '../src/selections/convocations.js';
import * as E from '../src/selections/editions.js';
import * as F from '../src/selections/federations.js';
import * as K from '../src/selections/reglages.js';
import * as P from '../src/selections/poste.js';
import * as T from '../src/selections/tirage.js';
import * as V from '../src/selections/viviers.js';
import { ordre, variation } from '../src/selections/classement.js';

const donnees = await preparer(),
  PERSONNE = { prenom: 'Alex', nom: 'Alex Test', nationalite: 'FRA', profil: 'confirme', diplome: 'PRO', age: 45 },
  monde = (x = {}) => new Monde({ ...donnees, graine: 509, date: '2026-07-01', moi: null, personne: PERSONNE, ...x }),
  relire = (m) => new Monde({ ...donnees, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
const M = monde();

test('données : 211 associations, six confédérations, aucun doublon, une source et une date', () => {
  assert.equal(ASSOCIATIONS.length, 211);
  assert.equal(new Set(ASSOCIATIONS.map((a) => a.code)).size, 211);
  assert.equal(new Set(ASSOCIATIONS.map((a) => a.zone)).size, 6);
  const { selections: S } = donnees;
  assert.deepEqual(Object.keys(S.nations).sort(), [...NATION.keys()].sort());
  assert.ok(S.source && /^\d{4}-\d{2}-\d{2}$/.test(S.releve));
  const ids = S.joueurs.map((j) => j[0]);
  assert.equal(new Set(ids).size, ids.length);
  for (const n of Object.values(S.nations)) assert.equal(new Set(n.appeles.map((a) => a[0])).size, n.appeles.length);
});

test('éligibilité : une nationalité inconnue reste inconnue, un joueur lié à un pays ne change pas librement', () => {
  const mbappe = [...M.joueurs.values()].find((j) => j.nom === 'Kylian Mbappé');
  assert.equal(V.eligibilite(M, mbappe.id, 'FRA').etat, 'eligible');
  assert.equal(V.eligibilite(M, mbappe.id, 'ESP').etat, 'interdit');
  assert.equal(V.eligibilite(M, 'P99999999', 'FRA').etat, 'inconnu');
  /* deux hommes nés le même jour avec un nom en commun restent deux personnes */
  for (const [nom, pays] of [
    ['Robin Risser', 'FRA'],
    ['César Palacios', 'ESP'],
  ]) {
    const j = [...M.joueurs.values()].find((x) => x.nom === nom);
    assert.equal(V.nationDe(M, j), pays, nom);
  }
  /* le même joueur, un seul identifiant, en club comme en sélection */
  assert.equal(V.personne(M, mbappe.id), M.joueurs.get(mbappe.id));
});

test('cent sélections, des premières aux dernières : liste valable, trois gardiens et un onze sans poste impossible', () => {
  const codes = ordre(M.sel.points).filter((_, i) => i % 2 === 0);
  assert.ok(codes.length >= 100);
  for (const code of codes.slice(0, 100)) {
    const { liste } = C.selectionner(M, code),
      joueurs = liste.map((x) => V.personne(M, x.id));
    assert.equal(liste.length, C.TAILLES.fenetre, code);
    assert.equal(new Set(liste.map((x) => x.id)).size, liste.length, code);
    assert.ok(joueurs.filter((j) => j.poste === 'GK').length >= C.GARDIENS, code);
    for (const j of joueurs) assert.equal(C.indisponible(M, j, code), null, `${code} ${j.nom}`);
    const { onze } = C.plan(M, { id: 'essai', dom: code, ext: 'FRA', comp: 'AM-2026' }, code);
    assert.equal(onze.length, 11, code);
    assert.equal(new Set(onze.map((x) => x.j.id)).size, 11, code);
    onze.forEach((x) => assert.equal(x.poste === 'G', x.j.poste === 'GK', `${code} ${x.poste} ${x.j.poste}`));
  }
});

test('grande nation : un joueur très en dessous du groupe ne remplace pas un meilleur au même poste', () => {
  const gardiens = (code) =>
    C.selectionner(M, code)
      .liste.map((x) => V.personne(M, x.id))
      .filter((j) => j.poste === 'GK');
  for (const code of ['FRA', 'ESP', 'ENG', 'GER', 'ITA'])
    assert.ok(
      gardiens(code).every((j) => j.moy >= 76),
      code,
    );
});

test('tirage : chapeaux respectés, contraintes tenues, même graine même tirage, blocage jamais contourné', () => {
  const equipes = Array.from({ length: 48 }, (_, i) => `N${i}`),
    chapeaux = T.chapeauxDe(equipes, 12),
    zone = (c) => +c.slice(1) % 6,
    permis = (groupe, c) => groupe.filter((x) => zone(x) === zone(c)).length < 2,
    tirer = (g) => T.tirerGroupes(chapeaux, 12, generateur(g, 'essai'), { permis });
  const g = tirer(3);
  assert.deepEqual(g, tirer(3));
  assert.notDeepEqual(g, tirer(4));
  assert.equal(new Set(g.flat()).size, 48);
  for (const l of g) {
    assert.equal(l.length, 4);
    for (const c of chapeaux) assert.equal(l.filter((x) => c.includes(x)).length, 1);
    for (let z = 0; z < 6; z++) assert.ok(l.filter((x) => zone(x) === z).length <= 2);
  }
  assert.throws(
    () => T.tirerGroupes(chapeaux, 12, generateur(1, 'x'), { permis: (l) => l.length < 2 }),
    T.TirageImpossible,
  );
});

test('calendrier d’un groupe : chaque paire une fois, et un groupe partiel donne autant de matchs à chacun', () => {
  for (const n of [3, 4, 5, 6]) {
    const l = Array.from({ length: n }, (_, i) => `N${i}`),
      tours = T.journees(l);
    assert.equal(tours.flat().length, (n * (n - 1)) / 2);
    assert.equal(new Set(tours.flat().map((p) => [...p].sort().join())).size, (n * (n - 1)) / 2);
    for (const j of tours) assert.equal(new Set(j.flat()).size, 2 * j.length, 'une équipe joue une fois par journée');
    assert.equal(T.journees(l, true).flat().length, n * (n - 1));
  }
});

test('places au Mondial : 48 équipes, et les quotas des confédérations font le compte avec deux barragistes', () => {
  const directes = Object.values(K.QUOTAS).reduce((a, b) => a + b, 0);
  assert.equal(directes + 2, 48);
});

test('classement mondial : somme nulle hors élimination, le perdant d’une phase finale ne perd rien', () => {
  const [a, b] = variation([1800, 1500], [0, 1], { importance: 25 });
  assert.ok(a < 0 && b > 0 && Math.abs(a + b) < 0.02);
  const [c, d] = variation([1800, 1500], [0, 1], { importance: 60, elimination: true });
  assert.equal(c, 0);
  assert.ok(d > 0);
});

test('fenêtres : aucun match de club pendant une trêve, trois jours de repos au moins pour chaque sélection', () => {
  const clubs = M.saison.matchs;
  assert.deepEqual(
    clubs.filter((x) => K.fenetreDu(x.date)).map((x) => x.id),
    [],
  );
  for (const [code, dates] of M.sel.agenda) {
    const l = [...dates].sort();
    l.slice(1).forEach((d, i) => assert.ok(joursEntre(l[i], d) >= 3, `${code} ${l[i]} ${d}`));
  }
  assert.equal(M.sel.conflits.length, 0);
});

test('une fenêtre jouée : appelés hors du club, rentrés ensuite, chaque match compté une fois, sauvegarde identique', () => {
  const m = monde({ moi: CLUB });
  while (m.date < '2026-09-24') passerUnJour(m);
  const partis = m.effectif(CLUB).filter((j) => j.appel);
  assert.ok(partis.length >= 5, `${partis.length} internationaux partis`);
  for (const j of partis) {
    assert.ok(m.sel.appels[j.appel.nation].liste.some((x) => x.id === j.id));
    assert.equal(partis.filter((x) => x.id === j.id).length, 1);
  }
  const copie = relire(m);
  assert.ok(JSON.stringify(copie.enregistrer()) === JSON.stringify(m.enregistrer()));
  while (m.date < '2026-10-20') passerUnJour(m);
  while (copie.date < '2026-10-20') passerUnJour(copie);
  assert.ok(isDeepStrictEqual(copie.enregistrer(), m.enregistrer()), 'la suite est la même');
  assert.equal(m.effectif(CLUB).filter((j) => j.appel).length, 0);
  const joues = m.sel.saison.matchs.filter((x) => x.score);
  assert.ok(joues.length > 150, `${joues.length} matchs`);
  assert.equal(new Set(joues.map((x) => x.id)).size, joues.length);
  /* une nation compte autant de résultats que de matchs joués */
  for (const code of ['FRA', 'HAI', 'JPN']) {
    const n = joues.filter((x) => [x.dom, x.ext].includes(code)).length,
      c = m.sel.coachs[code];
    assert.equal(c.v + c.n + c.d, n, code);
  }
});

test('sélectionneur : un seul emploi, le diplôme compte, liste contrôlée, départ sans double poste', () => {
  const m = monde();
  assert.throws(() => P.commencer(monde({ personne: { ...PERSONNE, diplome: 'B' } }), 'FRA'), /diplôme/);
  assert.throws(() => P.commencer(monde({ moi: CLUB }), 'HAI'), /club et une sélection/);
  P.commencer(m, 'HAI');
  while (m.date < '2026-09-10') passerUnJour(m);
  assert.equal(m.sel.coachs.HAI.coach.id, 'moi');
  assert.equal(Object.values(m.sel.coachs).filter((c) => c.coach.id === 'moi').length, 1);
  assert.ok(P.refusPostuler(m, 'JAM'), 'pas de deuxième sélection');
  const l = P.proposer(m).liste.map((x) => x.id);
  assert.equal(P.refusListe(m, l), null);
  assert.ok(P.refusListe(m, l.slice(0, 5)));
  assert.ok(P.refusListe(m, [...l.slice(1), l[1]]), 'un joueur ne compte pas deux fois');
  P.enregistrerListe(m, l);
  while (m.date < '2026-09-22') passerUnJour(m);
  assert.deepEqual(m.sel.appels.HAI.liste.map((x) => x.id).sort(), [...l].sort());
  const solde = m.carriere.compte.operations?.filter((o) => o.motif === 'Salaire de sélectionneur').length;
  if (solde !== undefined) assert.ok(solde >= 2, 'un salaire par mois');
  const r = relire(m);
  assert.ok(JSON.stringify(r.enregistrer()) === JSON.stringify(m.enregistrer()));
  while (P.refusDemission(m) && m.date < '2026-11-30') passerUnJour(m);
  P.demissionner(m);
  assert.equal(m.sel.poste, null);
  assert.ok(Object.values(m.sel.coachs).every((c) => c.coach.id !== 'moi' || c.interim));
});

test('marché des sélectionneurs : un grand entraîneur en poste ne part pas, et personne n’occupe deux bancs', () => {
  const noms = [...M.clubs.values()]
    .filter((c) => c.ligue)
    .map((c) => c.coach.id)
    .concat(Object.values(M.sel.coachs).map((c) => c.coach.id));
  assert.equal(new Set(noms).size, noms.length);
  const simeone = [...M.clubs.values()].find((c) => c.nom === 'Atlético Madrid')?.coach.id;
  assert.ok(simeone);
  assert.ok(!F.candidatsPour(M, 'ESP').some((x) => x.id === simeone), 'Simeone ne va pas à la sélection espagnole');
});

test('ancienne sauvegarde : le football international s’ouvre à la date atteinte, sans toucher aux clubs', () => {
  const m = monde({ moi: CLUB, selections: null });
  assert.equal(m.sel, null);
  while (m.date < '2026-11-20') passerUnJour(m);
  const etat = JSON.parse(JSON.stringify(m.enregistrer())),
    scores = m.saison.matchs.filter((x) => x.score).map((x) => [x.id, x.date, x.score.join()]);
  const n = new Monde({ ...donnees, etat });
  assert.equal(n.date, '2026-11-20');
  assert.deepEqual(
    n.saison.matchs.filter((x) => x.score).map((x) => [x.id, x.date, x.score.join()]),
    scores,
  );
  assert.ok(n.sel.saison.matchs.every((x) => x.score || x.date >= n.date));
  for (let k = 0; k < 10; k++) passerUnJour(n);
  /* et sans les données, le monde tourne comme avant */
  for (let k = 0; k < 3; k++) passerUnJour(m);
});

test('population : repère posé à l’ouverture, retraités et effectifs anonymes hors du compte', () => {
  assert.equal(M.population.reference, demographie.compter(M));
  const j = [...M.joueurs.values()].find((x) => x.clubId);
  assert.equal(demographie.actif({ ...j, retraite: '2026-07-01' }), false);
  assert.equal(demographie.BANDE, 0.02);
});

test('saison : un match ancien garde son score à la relecture, sans compte rendu', () => {
  const s = new Saison({ competitions: [], stadeDe: () => null, graine: 1, debut: '2026-07-01' }),
    brut = { resume: true, score: [2, 2], tab: [5, 4] };
  s.ajouter([{ id: 'a', comp: 'X', date: '2027-03-26', dom: 'FRA', ext: 'ESP', brut, score: [2, 2], tab: [5, 4] }]);
  const r = new Saison({ competitions: [], stadeDe: () => null, etat: JSON.parse(JSON.stringify(s.enregistrer())) });
  assert.deepEqual(
    [r.parId.get('a').score, r.parId.get('a').tab],
    [
      [2, 2],
      [5, 4],
    ],
  );
  assert.equal(r.compteRendu(r.parId.get('a')), null);
});
test('éditions : une phase se crée une fois, l’ouverture la même semaine ne double aucun match', () => {
  const m = monde();
  while (m.date < '2026-08-10') passerUnJour(m);
  const avant = m.sel.saison.matchs.length;
  E.avancer(m);
  E.avancer(m);
  assert.equal(m.sel.saison.matchs.length, avant);
});
