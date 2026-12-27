/** La saison : calendrier, résultats rapides, classement et écriture serrée. Tout tourne sans page. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { joursEntre } from '../src/donnees/services/calculAge.js';
import { creerCalendrier } from '../src/saison/calendrier.js';
import { classer } from '../src/saison/classement.js';
import { ecrireMatch, ecrireRencontre, lireMatch, lireRencontre } from '../src/saison/codage.js';
import { jouerRapide } from '../src/saison/matchRapide.js';

let base;
before(async () => {
  base = await ouvrirBase();
});
const reglement = (id) => {
  const e = base.editions.get(id);
  return { id, clubs: e.clubs, debut: e.dateDebut, fin: e.dateFin, journees: e.nombreJournees };
};
const stade = (id) => base.club(id).stadeId;

test('chaque championnat a un calendrier complet, équilibré et dans ses dates', () => {
  for (const id of base.editions.keys()) {
    const c = reglement(id),
      l = creerCalendrier(c, 509, stade);
    assert.equal(l.length, c.clubs.length * (c.clubs.length - 1), id);
    assert.equal(new Set(l.map((m) => m.dom + m.ext)).size, l.length, 'chaque affiche une seule fois');
    assert.equal(new Set(l.map((m) => m.id)).size, l.length);
    assert.equal(
      l.reduce((a, m) => (m.date < a ? m.date : a), '9'),
      c.debut,
    );
    assert.ok(l.every((m) => m.date.slice(0, c.fin.length) <= c.fin));
    for (const club of c.clubs) {
      const siens = l.filter((m) => m.dom === club || m.ext === club);
      assert.equal(siens.filter((m) => m.dom === club).length, c.journees / 2);
      assert.deepEqual(
        siens.map((m) => m.journee),
        Array.from({ length: c.journees }, (_, i) => i + 1),
      );
      siens.slice(1).forEach((m, i) => assert.ok(joursEntre(siens[i].date, m.date) >= 3, `${club} ${m.date}`));
      const suite = siens.map((m) => (m.dom === club ? 'D' : 'E')).join('');
      assert.doesNotMatch(suite, /D{4}|E{4}/);
    }
  }
});

test('le calendrier dépend de la graine, et deux clubs d’un même stade ne reçoivent jamais le même jour', () => {
  const c = reglement('L00007'),
    a = creerCalendrier(c, 1, stade);
  assert.deepEqual(a, creerCalendrier(c, 1, stade));
  assert.notDeepEqual(a, creerCalendrier(c, 2, stade));
  for (const graine of [1, 2, 3]) {
    const pris = new Set();
    for (const m of creerCalendrier(c, graine, stade)) {
      const k = `${m.date} ${stade(m.dom)}`;
      assert.ok(!pris.has(k), k);
      pris.add(k);
    }
  }
  assert.throws(() => creerCalendrier({ ...c, clubs: c.clubs.slice(1) }, 1));
});

test('un résultat rapide est cohérent, reproductible et relu à l’identique', async () => {
  await base.chargerChampionnat('L00005');
  const equipes = await Promise.all(['C000100', 'C000096'].map((id) => base.effectif(id))),
    rang = (camp, id) => equipes[camp].findIndex((j) => j.id === id);
  assert.deepEqual(jouerRapide([1, 'x'], equipes), jouerRapide([1, 'x'], equipes));
  for (let g = 0; g < 150; g++) {
    const r = jouerRapide([g, 'x'], equipes),
      lu = lireMatch(ecrireMatch(r, rang));
    assert.deepEqual(lu.score, r.score);
    assert.deepEqual(lu.stats, r.stats);
    r.feuilles.forEach((l, camp) => {
      assert.equal(new Set(l.map((x) => x.j.id)).size, l.length, 'aucun joueur aligné deux fois');
      assert.equal(l.filter((x) => !x.debut).length, 11);
      assert.equal(
        l.reduce((s, x) => s + x.buts, 0) +
          r.faits.filter((f) => f.type === 'goal' && f.camp === camp && f.genre === 'csc').length,
        r.score[camp],
      );
      assert.ok(l.reduce((s, x) => s + x.passesD, 0) <= r.score[camp]);
      l.forEach((x, i) => {
        const y = lu.feuilles[camp][i];
        assert.equal(y.rang, rang(camp, x.j.id));
        for (const k of ['note', 'debut', 'fin', 'buts', 'passesD', 'jaunes', 'rouge']) assert.equal(y[k], x[k], k);
      });
    });
    for (const f of r.faits.filter((x) => x.type === 'goal')) {
      assert.ok(f.x.debut < f.min && f.min <= f.x.fin, 'le buteur est sur le terrain');
      assert.notEqual(f.x, f.passeur);
      if (f.pen || f.genre === 'csc' || f.genre === 'coupFranc') assert.equal(f.passeur ?? null, null, f.genre);
      if (f.avant) assert.ok(f.passeur && f.avant !== f.passeur && f.avant !== f.x);
    }
    const nature = (l) => l.filter((x) => x.type === 'goal').map((x) => [x.min, x.camp, x.pen, x.genre, x.origine]);
    assert.deepEqual(nature(lu.faits), nature(r.faits));
  }
});

test('résultats rapides : moyennes réalistes, sans club avantagé', async () => {
  const id = 'L00005',
    c = reglement(id);
  await base.chargerChampionnat(id);
  const ef = new Map(await Promise.all(c.clubs.map(async (x) => [x, await base.effectif(x)])));
  let n = 0,
    buts = 0,
    dom = 0,
    nuls = 0,
    tirs = 0,
    cadres = 0;
  for (const g of [1, 2, 3])
    for (const m of creerCalendrier(c, g, stade)) {
      const { score, stats } = jouerRapide([g, m.id], [ef.get(m.dom), ef.get(m.ext)]);
      n++;
      buts += score[0] + score[1];
      dom += score[0] > score[1];
      nuls += score[0] === score[1];
      tirs += stats[0].tirs + stats[1].tirs;
      cadres += stats[0].cadres + stats[1].cadres;
    }
  assert.ok(buts / n > 2.7 && buts / n < 3.2, `buts ${buts / n}`);
  assert.ok(tirs / n > 24 && tirs / n < 28, `tirs ${tirs / n}`);
  assert.ok(cadres / tirs > 0.29 && cadres / tirs < 0.37, `cadrés ${cadres / tirs}`);
  assert.ok(dom / n > 0.36 && dom / n < 0.52, `victoires à domicile ${dom / n}`);
  assert.ok(nuls / n > 0.17 && nuls / n < 0.32, `nuls ${nuls / n}`);
  /* mêmes joueurs, autres noms de club : seul l'effectif compte */
  const [a, b] = [ef.get('C000100'), ef.get('C000096')];
  assert.deepEqual(
    jouerRapide([1, 'y'], [a, b]).score,
    jouerRapide(
      [1, 'y'],
      [a, b].map((l) => l.map((j) => ({ ...j, clubActuelId: 'autre' }))),
    ).score,
  );
});

test('une rencontre du calendrier est relue à l’identique', () => {
  for (const x of [
    { dom: 0, ext: 23, jour: 0, heure: '13:00' },
    { dom: 12, ext: 3, jour: 340, heure: '20:45' },
  ])
    assert.deepEqual(lireRencontre(ecrireRencontre(x)), x);
  assert.throws(() => ecrireRencontre({ dom: 95, ext: 1, jour: 1, heure: '20:00' }));
  assert.throws(() => lireMatch('##'));
});

test('classement : points, puis critères du règlement', () => {
  const m = (dom, ext, a, b) => ({ dom, ext, score: [a, b], date: '2026-09-01' }),
    ordre = (l, o) => classer(['A', 'B', 'C'], l, o).map((x) => x.clubId + x.pts);
  /* A et B à égalité : B a la meilleure différence, A a gagné les deux confrontations */
  const l = [
    m('A', 'B', 1, 0),
    m('B', 'A', 0, 1),
    m('B', 'C', 6, 0),
    m('C', 'B', 0, 5),
    m('A', 'C', 0, 1),
    m('C', 'A', 1, 0),
  ];
  assert.deepEqual(ordre(l), ['B6', 'A6', 'C6']);
  const direct = ['points', 'confrontations directes : points', 'différence de buts'];
  assert.deepEqual(ordre(l.slice(0, 4), { departage: direct }), ['A6', 'B6', 'C0']);
  /* confrontation encore incomplète : on passe au critère suivant */
  assert.deepEqual(ordre([l[0], l[2]], { departage: direct }), ['B3', 'A3', 'C0']);
  assert.deepEqual(
    classer(['A', 'B', 'C'], []).map((x) => x.clubId),
    ['A', 'B', 'C'],
  );
  assert.equal(classer(['A', 'B', 'C'], l, { lieu: 'ext' }).find((x) => x.clubId === 'B').mj, 2);
});

test('un match écrit avant la nature des buts se relit toujours', () => {
  const vieux =
      "~%%#%&c,'%w%P$%&H-)$u$W'%*37F~#C~9?`%=P3?~/P~:?`*Ij-H~'J~)Dj0BP$B`(>`+Lj2Jj3#=~$B~.C~,Cj3Ij0B~->`/@~&A`+Qt(^~9G`%E`1Dj*Fj'Et:'$)%.,#'4%'A*%B-('D&#G(+/P.&&V-#)V')V+)W)1`.+1`/)/`/%/`0)3`+1j0'1j1&/j1*/j2-#l1-1t2,",
    m = lireMatch(vieux);
  assert.deepEqual(m.score, [2, 3]);
  assert.deepEqual(
    m.faits.filter((f) => f.type === 'goal').map((f) => [f.min, f.camp, f.x.rang]),
    [
      [11, 1, 8],
      [31, 1, 5],
      [36, 0, 12],
      [51, 1, 5],
      [72, 0, 8],
    ],
  );
  assert.ok(m.faits.every((f) => f.genre === undefined));
});
