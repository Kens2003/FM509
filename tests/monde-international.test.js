/** Autour du monde international : séance de tirs au but, gardien buteur, scrutin, Golden Boy, staff, population. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { preparer } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as demographie from '../src/carriere/demographie.js';
import * as staffClubs from '../src/carriere/staffClubs.js';
import { bulletins, depouiller, JURES, PROFILS } from '../src/carriere/recompenses/scrutin.js';
import { POIDS } from '../src/carriere/recompenses/notation.js';
import { eligibleGolden, noterGolden, POIDS_GOLDEN } from '../src/carriere/recompenses/trophees.js';
import { combiner, PARTS } from '../src/carriere/recompenses/international.js';
import { generateur } from '../src/donnees/services/hasard.js';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { cataloguer } from '../src/interface/sources/base.js';
import { creerMatch } from '../src/interface/match/adaptateur.js';
import { connaitreCoachs, equipesLibres } from '../src/interface/match/libre.js';
import { GARDIEN_BUTEUR, jouerRapide, plafonner } from '../src/saison/matchRapide.js';
import * as selections from '../src/selections/index.js';
import { egaliser, seance, seanceFinie } from '../src/saison/tirsAuBut.js';

const donnees = await preparer(),
  monde = (x = {}) => new Monde({ ...donnees, graine: 509, date: '2026-07-01', moi: null, ...x }),
  M = monde();

/* ---------- Tirs au but ---------- */
/** Résultats alternés d'une séance voulue : `a` et `b` buts, les manqués d'abord pour aller au bout. */
const suite = (n, buts) => Array.from({ length: n }, (_, i) => i >= n - buts);
test('tirs au but : 5-5 et 6-6 continuent, 6-5 et 12-11 s’arrêtent après une paire complète', () => {
  const o = (n) => Array(n).fill(true);
  assert.equal(seanceFinie([o(5), o(5)]), false);
  assert.equal(seanceFinie([o(6), o(5)]), false, 'la deuxième équipe doit encore tirer');
  assert.equal(seanceFinie([o(6), [...o(5), false]]), true);
  assert.equal(seanceFinie([o(6), o(6)]), false);
  assert.equal(seanceFinie([o(12), [...o(11), false]]), true);
  assert.equal(seanceFinie([suite(5, 1), suite(5, 1)]), false);
});
test('tirs au but : effectifs réduits à égalité, et personne ne retire avant que tous aient tiré', () => {
  const [a, b] = egaliser([Array.from({ length: 11 }), Array.from({ length: 9 })]);
  assert.deepEqual([a.length, b.length], [9, 9]);
  const equipe = (k, n) => ({
    tireurs: Array.from({ length: n }, (_, i) => ({ id: `${k}${i}`, qualite: 99 })),
    gardien: 30,
  });
  let long = 0;
  for (let g = 0; g < 400; g++) {
    const s = seance([equipe('a', 11), equipe('b', 9)], generateur(g, 'seance'));
    assert.notEqual(s.score[0], s.score[1]);
    for (const camp of [0, 1]) {
      const l = s.detail.filter((x) => x.camp === camp).map((x) => x.id);
      l.forEach((id, i) => i >= 9 && assert.equal(id, l[i - 9], 'le deuxième tour reprend le même ordre'));
      assert.equal(new Set(l.slice(0, 9)).size, Math.min(9, l.length));
    }
    if (s.detail.length > 22) long++;
  }
  assert.ok(long > 0, 'au moins une séance au-delà de onze tirs chacun');
});
test('tirs au but en direct : 12-11, le premier tireur revient et la mise en scène ne change pas le résultat', async () => {
  const profils = JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8')),
    base = await ouvrirBase();
  connaitreCoachs(profils);
  const catalogue = await cataloguer(base),
    ids = catalogue.clubs.slice(0, 2).map((c) => ({ clubId: c.id })),
    eq = await equipesLibres(base, ids),
    jouer = (resultats) => {
      const m = creerMatch(3, eq),
        tireurs = [[], []],
        etats = new Set(),
        finir = m.finirTir.bind(m);
      m.ouvrirTab();
      const n = [0, 0];
      m.finirTir = () => {
        const { camp, tireur } = m.tab;
        tireurs[camp].push(tireur.name);
        finir(resultats(camp === m.tab.premier ? 0 : 1, n[camp]++));
      };
      for (let k = 0; m.phase === 'tab'; k++) {
        etats.add(m.tab.etat);
        m.step();
        assert.ok(k < 60000, 'la séance se termine');
      }
      return { m, tireurs, etats };
    };
  const { m, tireurs, etats } = jouer((camp, i) => !(camp === 1 && i === 11));
  assert.deepEqual(
    m.tab.tirs.map((t) => t.filter(Boolean).length).sort((a, b) => b - a),
    [12, 11],
  );
  for (const l of tireurs) {
    assert.equal(l.length, 12);
    assert.equal(l[11], l[0], 'le douzième tireur est le premier');
    assert.equal(new Set(l.slice(0, 11)).size, 11);
  }
  for (const e of ['annonce', 'marche', 'recul', 'souffle', 'elan', 'vol', 'fini']) assert.ok(etats.has(e), e);
  const court = jouer((camp) => camp === 0);
  assert.equal(court.m.tab.tirs.flat().length, 6, '3 à 0 arrête tout');
});

test('match très inégal : le géant gagne presque toujours, sans scores absurdes ni format dépassé', () => {
  const bilan = (a, b, n = 60) => {
    let pour = 0,
      tirs = 0;
    for (let i = 0; i < n; i++) {
      const r = jouerRapide([509, i, a, b], selections.plans(M, { id: `x${i}`, dom: a, ext: b, comp: 'AM-2026' }), {});
      pour += r.score[0] / n;
      tirs = Math.max(tirs, r.stats[0].tirs);
    }
    return { pour, tirs };
  };
  const geant = bilan('ESP', 'SMR'),
    grand = bilan('FRA', 'HAI');
  assert.ok(geant.pour > 4 && geant.pour < 6.5, `${geant.pour} buts`);
  assert.ok(geant.tirs < 70, `${geant.tirs} tirs`);
  assert.ok(grand.pour > 2 && grand.pour < geant.pour);
  assert.equal(plafonner(1.5), 1.5);
});
test('gardien buteur : possible, très rare', () => {
  /* dix corners en fin de match chaque week-end : moins d'un but de gardien tous les deux cents matchs */
  assert.ok(GARDIEN_BUTEUR.corner > 0 && GARDIEN_BUTEUR.corner < 0.005);
  assert.ok(GARDIEN_BUTEUR.degagement > 0 && GARDIEN_BUTEUR.degagement < GARDIEN_BUTEUR.corner / 10);
});

/* ---------- Scrutin ---------- */
const candidat = (i, x = {}) => ({
  id: `J${String(i).padStart(2, '0')}`,
  club: `C${i % 12}`,
  poste: ['ST', 'RW', 'CM', 'CB', 'GK', 'DM'][i % 6],
  merite: 80 - i * 0.6,
  detail: Object.fromEntries(Object.entries(POIDS).map(([k, w]) => [k, w * (0.9 - ((i * 7) % 11) * 0.03)])),
  international: { poids: 0.36, note: 40 + ((i * 13) % 50) },
  ...x,
});
test('scrutin : cent bulletins de dix noms différents, le même à chaque lecture, et des regards distincts', () => {
  const l = Array.from({ length: 30 }, (_, i) => candidat(i)),
    b = bulletins(l, 5, '2029-2030');
  assert.equal(
    PROFILS.reduce((s, p) => s + p.n, 0),
    JURES,
  );
  assert.deepEqual(b, bulletins(l, 5, '2029-2030'));
  for (const x of b) assert.equal(new Set(x).size, 10);
  assert.ok(new Set(b.map((x) => x[0])).size >= 3, 'les jurés ne votent pas tous pareil');
  const c = depouiller(l, b);
  assert.equal(c.length, 30);
});
test('scrutin : un joueur très au-dessus gagne, même avec des coéquipiers : aucun quota par club', () => {
  const l = Array.from({ length: 30 }, (_, i) =>
      candidat(i, i < 4 ? { club: 'A', merite: i ? 88 - i : 97, ...(i ? {} : { detail: POIDS }) } : { merite: 60 - i }),
    ),
    c = depouiller(l, bulletins(l, 9, 'x'));
  assert.equal(c[0].id, 'J00');
  assert.ok(c.slice(0, 6).filter((x) => +x.id.slice(1) < 4).length >= 3);
});
test('année de Coupe du monde : la sélection pèse entre trente et quarante pour cent, sans s’ajouter au club', () => {
  assert.ok(PARTS.mondial >= 0.3 && PARTS.mondial <= 0.4);
  assert.equal(combiner(80, { poids: PARTS.mondial, note: 80 }), 80);
  assert.ok(combiner(80, { poids: PARTS.mondial, note: 100 }) < 100);
});

test('Golden Boy : né à la bonne date, première division, jamais deux fois ; ses critères diffèrent du Kopa', () => {
  const j = [...M.joueurs.values()].find((x) => x.nom === 'Pau Cubarsí'),
    club = j.clubId,
    ok = (m, x = {}) => eligibleGolden(m, 2026, { id: j.id, club, minutes: 2000, ...x });
  assert.ok(j.naissance >= '2007-01-01');
  assert.equal(ok(M), true);
  assert.equal(ok(M, { minutes: 300 }), false);
  assert.equal(
    ok({
      ...M,
      joueurs: M.joueurs,
      clubs: M.clubs,
      recompenses: [{ annee: 2025, trophees: { golden: { id: j.id } } }],
    }),
    false,
  );
  assert.ok(Math.abs(Object.values(POIDS_GOLDEN).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const c = { detail: POIDS, faits: { minutes: 2800 }, international: null };
  assert.ok(noterGolden({ ...c, progression: 1 }).note > noterGolden({ ...c, progression: 0 }).note + 15);
});

test('club décimé pendant un rassemblement : un gardien et quatorze joueurs quoi qu’il arrive', () => {
  const m = monde(),
    x = m.saison.matchs[0],
    l = m.effectif(x.dom),
    blessure = { type: 'essai', debut: '2026-07-01', fin: '2026-12-01' };
  /* les gardiens sont partis avec leur sélection, presque tous les autres sont blessés */
  for (const j of l)
    if (j.poste === 'GK') j.appel = { nation: 'FRA', debut: m.date, retour: '2026-12-01', objet: 'essai' };
  l.filter((j) => j.poste !== 'GK').forEach((j, i) => i > 8 && (j.blessure = blessure));
  const { onze } = m.plan(x.dom, x, { nous: 70, eux: 70 });
  assert.equal(onze.length, 11);
  assert.equal(onze.filter((y) => y.j.poste === 'GK').length, 1);
});
test('staff des clubs : un été de marché, aucun poste vide, personne dans deux clubs, une seule fois', () => {
  const m = monde();
  m.annee++;
  m.date = '2027-07-01';
  staffClubs.ete(m);
  const copie = JSON.stringify(m.staffMonde);
  staffClubs.ete(m);
  assert.equal(JSON.stringify(m.staffMonde), copie, 'la deuxième demande ne change rien');
  const tous = Object.values(m.staffMonde.clubs).flatMap((l) => {
    assert.deepEqual(l.map((p) => p[0]).sort(), [...staffClubs.POSTES].sort());
    return l.map((p) => p[1]);
  });
  assert.equal(
    new Set([...tous, ...m.staffMonde.libres.map((p) => p[1])]).size,
    tous.length + m.staffMonde.libres.length,
  );
});

test('population : la relève comble les départs sans dépasser deux pour cent', () => {
  const m = monde(),
    avant = demographie.compter(m);
  let n = 0;
  for (const j of m.joueurs.values())
    if (demographie.actif(j) && j.clubId && n < 250 && j.moy < 70 && m.effectif(j.clubId).length > 26) {
      j.retraite = '2027-06-30';
      n++;
    }
  assert.ok(n > 150);
  const nes = [];
  demographie.relever(m, (c, poste) => nes.push([c.id, poste]));
  const apres = demographie.compter(m) + nes.length;
  assert.ok(Math.abs(apres / avant - 1) <= demographie.BANDE, `${avant} puis ${apres}`);
});
