/** Match en direct : bancs, formations, arbitre, but entier, prolongation et tirs au but. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { cataloguer } from '../src/interface/sources/base.js';
import { creerMatch, compteRendu } from '../src/interface/match/adaptateur.js';
import { appliquerStyle } from '../src/interface/tactique/composition.js';
import { connaitreCoachs, equipesLibres } from '../src/interface/match/libre.js';
import { jouerTout } from '../outils/affiches.js';
import { consignesDe } from '../src/tactique/styles.js';
import { placesMoteur, planMoteur } from '../src/tactique/terrain.js';
import { FORMATIONS } from '../src/tactique/formations.js';
import { creerCoach, relire } from '../src/tactique/coach.js';
import { TRANSITION, choisirMoments, dureeDe, eclairer, rythme } from '../src/affichage/tempsForts.js';
import { seanceFinie } from '../src/saison/tirsAuBut.js';

let base;
const A = 'C000048',
  B = 'C000015';
before(async () => {
  base = await ouvrirBase();
  await cataloguer(base);
  await readFile(new URL('../package.json', import.meta.url));
});
const equipes = (a = {}, b = {}) =>
  equipesLibres(base, [
    { clubId: A, ...a },
    { clubId: B, ...b },
  ]);
const jouer = (m, voir) => {
  for (let k = 0; m.phase !== 'end'; k++) {
    m.step();
    voir?.(m);
    assert.ok(k < 90000, 'le match se termine');
  }
  return m;
};
const jusqua = (m, si) => {
  for (let k = 0; !si(m) && m.phase !== 'end'; k++) m.step();
  return m;
};
const resume = (m) => JSON.stringify([m.score, m.events.map((e) => [e.min, e.type, e.text]), m.T.map((T) => T.s)]);

test('chaque formation donne dix places et un gardien, toutes différentes', () => {
  for (const f of Object.keys(FORMATIONS)) {
    const l = placesMoteur(f),
      { plan } = planMoteur(f, appliquerStyle('equilibre'));
    assert.equal(l.length, 11);
    assert.equal(l.filter((p) => p.genre === 'GK').length, 1);
    assert.equal(new Set(l.map((p) => p.slot + p.rang)).size, 11, f);
    for (const phase of [plan.off, plan.def]) {
      /* le gardien a son propre placement */
      const pts = Object.values(phase).slice(1);
      assert.ok(pts.every(([x, y]) => x >= 0 && x <= 40 && y >= 5 && y <= 63));
      for (const [i, p] of pts.entries())
        for (const q of pts.slice(i + 1))
          assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 4, `${f} : deux places collées`);
    }
  }
  const centraux = (f) => placesMoteur(f).filter((p) => p.genre === 'CB').length;
  assert.deepEqual([centraux('4-3-3'), centraux('5-3-2'), centraux('3-4-3')], [2, 3, 3]);
});

test('les consignes changent les repères de l’équipe', () => {
  const p = (s) => planMoteur('4-3-3', appliquerStyle(s)).plan;
  assert.ok(p('pressing').maxLine > p('contre').maxLine + 5);
  assert.ok(p('pressing').deux && !p('contre').deux);
  assert.ok(p('possession').keep > p('direct').keep);
  assert.ok(p('ailes').centres > p('possession').centres);
  const l = (s) => Math.max(...Object.values(p(s).off).map((x) => x[1]));
  assert.ok(l('ailes') > l('direct'));
});

test('un match complet : arbitre fluide, cinq remplacements et trois arrêts au plus, formations notées', async () => {
  const eq = await equipes(),
    m = creerMatch(77, eq);
  let v = 0;
  jouer(m, () => {
    const a = m.arbitre;
    v = Math.max(v, Math.hypot(a.x - a.px, a.y - a.py) / 0.05);
    assert.ok(a.x > 0 && a.x < 105 && a.y > 0 && a.y < 68);
  });
  assert.ok(v > 2 && v < 9, `vitesse de l’arbitre : ${v}`);
  for (const T of m.T) {
    assert.ok(T.subs <= 5 && T.fen <= 3);
    assert.equal(T.ps.length + T.s.red, 11);
  }
  const cr = compteRendu(m, eq);
  assert.deepEqual(
    cr.formations,
    eq.map((e) => e.formation),
  );
  assert.equal(cr.tab, null);
});

test('un humain décide seul : triple changement, quatrième arrêt refusé, mi-temps libre, même match rejoué', async () => {
  const eq = await equipes({ humain: true }),
    m = creerMatch(5, eq),
    T = m.T[0],
    paire = (n) =>
      T.ps
        .filter((p) => !p.gk && !p.s.min0)
        .slice(0, n)
        .map((p, i) => ({ sort: p.tr.cle, entre: T.bench.filter((q) => !q.gk)[i].tr.cle }));
  jusqua(m, () => m.clock > 600);
  assert.equal(T.subs, 0, 'rien sans son accord');
  const trois = paire(3);
  m.ordonner({ t: 0, changements: trois });
  assert.equal(T.subs, 0, 'appliqué au prochain arrêt seulement');
  jusqua(m, () => T.subs);
  assert.deepEqual([T.subs, T.fen], [3, 1]);
  assert.equal(
    m.refusChangements(0, [{ sort: paire(1)[0].sort, entre: trois[0].sort }]),
    'Ce joueur n’est pas disponible sur le banc.',
  );
  assert.match(m.refusChangements(0, paire(3)), /Il reste 2 remplacements sur 5/);
  jusqua(m, () => m.phase === 'half');
  m.ordonner({ t: 0, changements: paire(1) });
  assert.deepEqual([T.subs, T.fen], [4, 1], 'la mi-temps ne coûte aucun arrêt');
  T.fen = 3;
  jusqua(m, () => m.phase === 'play');
  assert.match(m.refusChangements(0, paire(1)), /3 arrêts/);
  T.fen = 1;
  jusqua(m, () => m.clock > 3600);
  m.ordonner({ t: 0, formation: '4-2-4', consignes: appliquerStyle('direct') });
  jusqua(m, () => T.formations.length > 1);
  assert.equal(T.formations.at(-1).formation, '4-2-4');
  const x = m.pl.map((p) => [p.x, p.y]);
  m.step();
  m.pl.forEach((p, i) => assert.ok(Math.hypot(p.x - x[i][0], p.y - x[i][1]) < 0.7, 'aucun saut'));
  jouer(m);
  /* rejouer la graine et les ordres rend exactement la même rencontre */
  assert.equal(resume(jouer(creerMatch(5, eq, { ordres: m.journalOrdres }))), resume(m));
});

test('prolongation et tirs au but : égalité cumulée, droits en plus, score séparé', async () => {
  const eq = await equipes();
  let vus = 0;
  for (let g = 1; g < 9 && !vus; g++) {
    const m = creerMatch(g, eq, { regle: { prolongation: true, tab: true } });
    jusqua(m, () => m.half === 2 && m.clock > 5300);
    /* on part d'une égalité certaine pour ne pas attendre une graine favorable */
    m.regle = { ...m.regle, cumul: [m.score[1], m.score[0]] };
    jusqua(m, () => m.half === 3 || m.phase === 'end');
    if (m.half !== 3) continue;
    assert.deepEqual(m.droits, { max: 6, fenetres: 4 });
    jusqua(m, () => m.half === 4 && m.clock > 7100);
    m.regle.cumul = [m.score[1], m.score[0]];
    jusqua(m, () => m.phase === 'tab' || m.phase === 'end');
    if (m.phase !== 'tab') continue;
    vus++;
    const avant = [...m.score],
      buts = m.goals.length;
    jouer(m);
    const cr = compteRendu(m, eq);
    assert.deepEqual(m.score, avant);
    assert.equal(cr.buts.length, buts, 'la séance ne donne aucun but aux joueurs');
    assert.notEqual(cr.tab[0], cr.tab[1]);
    assert.equal(cr.prolongation, true);
    assert.ok(cr.equipes[0].joueurs.some((x) => x.fin === 120));
    assert.ok(seanceFinie(m.tab.tirs));
  }
  assert.equal(vus, 1);
});

test('séance : 3 à 0 l’arrête, la mort subite se joue par paire', () => {
  const o = true,
    n = false;
  assert.equal(
    seanceFinie([
      [o, o, o],
      [n, n, n],
    ]),
    true,
  );
  assert.equal(
    seanceFinie([
      [o, o, o],
      [n, n],
    ]),
    false,
  );
  assert.equal(
    seanceFinie([
      [o, o, o, o, o, o],
      [o, o, o, o, o],
    ]),
    false,
  );
  assert.equal(
    seanceFinie([
      [o, o, o, o, o, o],
      [o, o, o, o, o, n],
    ]),
    true,
  );
});

test('but : tout le ballon doit franchir la ligne', async () => {
  const eq = await equipes(),
    tir = (x) => {
      const m = creerMatch(3, eq);
      jusqua(m, () => m.mode === 'play');
      Object.assign(m.b, { x, y: 34, z: 0.3, vx: 5, vy: 0, vz: 0, owner: null, held: false, pass: null, shot: null });
      m.b.last = m.T[0].ps[9];
      m.bounds(104.9, 34);
      return m.score[0];
    };
  assert.equal(tir(105.05), 0, 'seul le centre est passé');
  assert.equal(tir(105.12), 1);
});

test('à dix, l’équipe se réorganise sans perdre sa défense', async () => {
  const m = creerMatch(9, await equipes({ humain: true }));
  jusqua(m, () => m.clock > 900);
  const p = m.T[0].ps.find((q) => q.kind === 'CB');
  m.pendCard.push({ p, card: 'red' });
  m.dead('throw', 0, 50, 0, 1, 2);
  assert.equal(m.T[0].ps.length, 10);
  assert.ok(m.T[0].ps.filter((q) => q.kind === 'CB').length >= 2);
  assert.equal(m.T[0].ps.filter((q) => q.gk).length, 1);
  assert.match(m.refusChangements(0, [{ sort: p.tr.cle, entre: m.T[0].bench[3].tr.cle }]), /plus sur le terrain/);
});

test('gardien exclu : le remplaçant entre au but, sinon un joueur de champ dépanne, et un corner se joue', async () => {
  const exclure = (m, vider) => {
    jusqua(m, () => m.clock > 900);
    const T = m.T[0];
    if (vider) T.bench = T.bench.filter((q) => !q.gk);
    m.pendCard.push({ p: T.ps.find((q) => q.gk), card: 'red' });
    m.dead('throw', 0, 50, 0, 1, 2);
    const g = T.ps.filter((q) => q.gk);
    assert.equal(T.ps.length, 10);
    assert.equal(g.length, 1, 'toujours un gardien, et un seul');
    assert.equal(g[0].slot, 'GK');
    m.dead('corner', 1, m.dir[1] > 0 ? 104.6 : 0.4, 0.4, 1, 2);
    for (let i = 0; i < 200; i++) m.step();
    return [T, T.ps.find((q) => q.gk)];
  };
  const [ia, g] = exclure(creerMatch(9, await equipes()));
  assert.ok(!g.depanne && ia.subs === 1, 'l’entraîneur sacrifie un joueur pour son gardien remplaçant');
  assert.ok(exclure(creerMatch(9, await equipes()), true)[1].depanne, 'banc sans gardien');

  const m = creerMatch(9, await equipes({ humain: true })),
    [T, d] = exclure(m);
  assert.ok(d.depanne && T.subs === 0, 'rien n’est changé à la place de l’humain');
  const sort = T.ps.find((q) => q.kind === 'ST'),
    entre = T.bench.find((q) => q.gk);
  assert.equal(m.changer(0, [{ sort: sort.tr.cle, entre: entre.tr.cle }]), null);
  assert.deepEqual([entre.slot, d.gk, T.ps.filter((q) => q.gk).length], ['GK', false, 1]);
});

test('mené 0 à 1 à la 70e : l’audacieux passe en 4-2-4, le prudent corrige le côté qui souffre', () => {
  const de = (x) => ({ ...creerCoach('essai', null, { formation: '4-3-3' }), ...x }),
    s = {
      ...{ minute: 70, ecart: -1, formation: '4-3-3', hommes: 11, coteFaible: 'DG', danger: 0.8, derniere: null },
    },
    a = relire(de({ audace: 90, patience: 20, souplesse: 80 }), s),
    p = relire(de({ audace: 15, patience: 50, souplesse: 50 }), s);
  assert.deepEqual([a.type, a.formation], ['systeme', '4-2-4']);
  assert.deepEqual([p.type, p.cote], ['cote', 'DG']);
  assert.ok(a.motif && p.motif);
});

/** Regarde le résumé d'un match à 60 images par seconde, sans attendre. */
function regarder(graine, eq) {
  const e = eclairer(() => creerMatch(graine, eq));
  while (!e.avancer(1e6));
  const { fin, moments, temps } = e.resultat,
    choisis = choisirMoments(moments, fin, 0, { temps }),
    m = creerMatch(graine, eq),
    vus = new Set(),
    fautes = new Set();
  let t = 0,
    du = 0,
    premier = null;
  while (m.phase !== 'end') {
    const r = rythme(m, choisis, fin);
    if (!r.montre) {
      while (m.pas < r.vers && m.phase !== 'end') m.step();
      if (m.phase !== 'end') t += TRANSITION;
      premier ??= t;
      continue;
    }
    premier ??= t;
    t += 1 / 60;
    for (du += r.pas / 60; du >= 1 && m.phase !== 'end'; du--) {
      m.step();
      for (const g of m.goals) vus.add(g);
      if (m.rs?.type === 'penalty') fautes.add(m.rs);
    }
    assert.ok(t < 400);
  }
  return { t, vus, fautes, premier, choisis, moments, m };
}
test('temps forts : de deux minutes et demie à cinq minutes, chaque but montré avec son action, même match', async () => {
  const eq = await equipes();
  for (const g of [21, 23]) {
    const { t, vus, premier, choisis, moments, m } = regarder(g, eq);
    assert.ok(t >= 145 && t <= 305, `${Math.round(t)} secondes`);
    assert.ok(choisis.length >= 6 && choisis.length <= 18, `${choisis.length} actions`);
    assert.ok(premier < 2, 'la première action arrive tout de suite');
    assert.equal(vus.size, m.goals.length);
    /* un but à l'ultime seconde finit avec le match : il n'y a plus rien à montrer après lui */
    for (const b of m.goals)
      assert.ok(
        choisis.some((x) => x.de <= b.pas - 200 && (x.a > b.pas || (x.a === b.pas && b.pas === m.pas))),
        'on voit la construction du but',
      );
    for (const p of moments.filter((x) => x.score >= 50 && x.a < m.pas))
      assert.ok(choisis.some((x) => x.de <= p.de && x.a >= p.a, p.genre));
    choisis.slice(1).forEach((x, i) => assert.ok(x.de > choisis[i].a, 'aucune action montrée deux fois'));
    assert.equal(resume(m), resume(jouer(creerMatch(g, eq))));
  }
});
test('temps forts : après un ordre, on ne remontre rien et le temps déjà vu compte', () => {
  const l = Array.from({ length: 30 }, (_, i) => ({
      de: i * 800,
      a: i * 800 + 380,
      score: 2 + (i % 5),
      cle: `${i % 7}`,
    })),
    suite = choisirMoments(l, 24000, 12000, { deja: 120 });
  assert.ok(suite.every((x) => x.de >= 12000));
  assert.ok(dureeDe(suite) <= 170);
});

test('à effectif égal, aucune formation ne confisque le ballon', async () => {
  const neutre = consignesDe(),
    systemes = ['5-3-2', '4-4-2 losange'].filter((f) => f in FORMATIONS),
    /* la possession varie de six points d'un match à l'autre : quatre matchs ne suffisaient pas pour juger une moyenne */
    n = 16,
    taches = systemes.flatMap((f) =>
      Array.from({ length: n }, (_, i) => {
        const choix = [
          { formation: f, consignes: neutre },
          { formation: '4-3-3', consignes: neutre },
        ];
        return {
          cote: i % 2,
          clubs: ['Barcelona', 'Barcelona'],
          choix: i % 2 ? choix.reverse() : choix,
          graine: 500 + i,
        };
      }),
    ),
    r = await jouerTout(taches);
  assert.ok(systemes.length === 2, 'formations connues');
  for (const [k, f] of systemes.entries()) {
    const l = r.slice(k * n, k * n + n).map((x, i) => x.stats[i % 2].possPct),
      m = l.reduce((s, v) => s + v, 0) / n;
    /* avant correction : 61 % à cinq défenseurs, 70 % en losange */
    assert.ok(m > 38 && m < 58, `${f} : ${m} %`);
  }
});
test('un club joue avec le système de son entraîneur, dans le match test aussi', async () => {
  const profils = JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8')),
    id = base.club(A).sportif.entraineurId;
  connaitreCoachs(profils);
  const [e] = await equipes();
  assert.equal(
    e.formation,
    creerCoach(
      id,
      profils.find((p) => p.id === id),
    ).formation,
  );
});

test('faits de match : barre, petit filet et vérifications sont annoncés, sans jamais changer le score', async () => {
  const eq = await equipes(),
    vus = new Set();
  /* des faits rares (une vérification dans un match sur huit) : la série s’arrête dès qu’ils sont tous vus, au plus trente-deux matchs */
  for (let g = 65; g < 97 && !['poteau', 'filet', 'var'].every((t) => vus.has(t)); g++) {
    const m = jouer(creerMatch(g, eq));
    for (const e of m.events) if (e.text) vus.add(e.type);
    assert.equal(m.goals.length, m.score[0] + m.score[1]);
    assert.equal(m.events.filter((e) => e.type === 'goal').length, m.goals.length);
  }
  for (const type of ['poteau', 'filet', 'var']) assert.ok(vus.has(type), type);
});
