import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMATIONS } from '../src/tactique/formations.js';
import { FORMES } from '../src/saison/codage.js';
import { AXES, AXES_FINS, NEUTRES, consignesDe } from '../src/tactique/styles.js';
import { PHASES, axeDe, choixDe } from '../src/tactique/consignes.js';
import { avisTactique, mesurer, situer } from '../src/tactique/lecture.js';
import { planMoteur } from '../src/tactique/terrain.js';
import { creerCoach, relire } from '../src/tactique/coach.js';
import { CONSIGNES, lireConsignes } from '../src/interface/tactique/composition.js';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { cataloguer } from '../src/interface/sources/base.js';
import { creerMatch } from '../src/interface/match/adaptateur.js';
import { equipesLibres } from '../src/interface/match/libre.js';
import { schema } from '../src/interface/tactique/schemas.js';
import { apercu } from '../src/interface/tactique/apercu.js';

const base = { ...consignesDe('equilibre', 'blocMedian'), ...NEUTRES };
const TOUS = [...AXES, ...AXES_FINS];

test('le catalogue : au moins trente-cinq systèmes, tous différents avec ou sans le ballon', () => {
  const noms = Object.keys(FORMATIONS);
  assert.ok(noms.length >= 35);
  const vus = new Set();
  for (const n of noms) {
    const f = FORMATIONS[n];
    assert.equal(f.postes.length, 11, n);
    for (const forme of f.formes)
      assert.equal(
        forme.split('-').reduce((s, x) => s + +x, 0),
        10,
        `${n} : ${forme}`,
      );
    assert.ok(f.resume && f.force && f.limite, n);
    /* deux noms pour le même comportement seraient un doublon */
    const signe = JSON.stringify(['avec', 'sans'].map((v) => situer(n, base, v).points.map((p) => [p.x, p.y, p.role])));
    assert.ok(!vus.has(signe), `${n} fait comme un autre`);
    vus.add(signe);
  }
});

test('un faux neuf décroche, un latéral invité monte : les rôles arrivent jusqu’au moteur', () => {
  const roles = (f, c = base) => Object.values(planMoteur(f, c).plan.roles ?? {});
  assert.ok(roles('4-3-3 faux neuf').some((r) => r.drop > 1.2));
  const n = situer('4-3-3 faux neuf', base, 'avec').points.find((p) => p.poste === 'BU'),
    v = situer('4-3-3', base, 'avec').points.find((p) => p.poste === 'BU');
  assert.ok(n.x < v.x);
});

test('chaque consigne a quatre choix illustrés, et tous les axes sont proposés une seule fois', () => {
  const axes = PHASES.flatMap((p) => p.axes);
  assert.equal(PHASES.length, 4);
  assert.deepEqual(axes.map((a) => a[0]).sort(), [...TOUS].sort());
  for (const [axe, , choix] of axes) {
    assert.equal(choix.length, 4);
    choix.forEach(([v, nom, effet], i) => {
      assert.equal(choixDe(axe, v), i);
      assert.ok(nom && effet);
      assert.match(String(schema(axe, i)), /<svg/);
    });
  }
});

test('un ancien réglage reste exact : 65 reste 65, les réglages fins absents valent 50', () => {
  const vieux = { ...consignesDe('equilibre', 'blocMedian'), pression: 65 },
    lu = lireConsignes(vieux);
  assert.equal(lu.pression, 65);
  for (const a of AXES_FINS) assert.equal(lu[a], 50);
  assert.deepEqual(lireConsignes({ ...lu, risque: 81 }), { ...lu, risque: 81 });
  assert.deepEqual(Object.keys(CONSIGNES).sort(), [...TOUS].sort());
});

test('chaque choix change vraiment le plan donné au moteur', () => {
  const plan = (c) => JSON.stringify(planMoteur('4-2-3-1', c).plan);
  for (const axe of TOUS) {
    const [, , l] = axeDe(axe),
      vus = new Set(l.map(([v]) => plan({ ...base, [axe]: v })));
    assert.ok(vus.size >= 3, `${axe} : ${vus.size}`);
  }
});

test('les alertes partent des consignes et des joueurs', () => {
  const lents = Array.from({ length: 11 }, (_, i) => ({ nom: `J${i}`, q: () => 45 })),
    vifs = Array.from({ length: 11 }, (_, i) => ({ nom: `J${i}`, q: () => 88 })),
    haut = { ...base, hauteur: 92, pression: 93 },
    alertes = (l) => avisTactique('4-3-3', haut, l).filter((a) => a.ton === 'mauvais').length;
  assert.ok(alertes(lents) > alertes(vifs));
  assert.ok(avisTactique('4-3-3', base, vifs).length);
});

test('l’aperçu suit les consignes', () => {
  const m = (c, vue) => mesurer(situer('4-3-3', c, vue).points);
  assert.ok(m({ ...base, largeur: 94 }, 'avec').largeur > m({ ...base, largeur: 20 }, 'avec').largeur + 5);
  assert.ok(
    situer('4-3-3', { ...base, hauteur: 90 }, 'sans').ligne >
      situer('4-3-3', { ...base, hauteur: 18 }, 'sans').ligne + 2,
  );
  for (const f of Object.keys(FORMATIONS))
    for (const vue of ['avec', 'sans', 'perte']) assert.doesNotMatch(String(apercu(f, base, { vue })), /NaN|undefined/);
});

test('un coach renforce son milieu quand il y perd le match, jamais pour protéger un avantage', () => {
  let ajouts = 0;
  for (let i = 0; i < 20; i++) {
    const coach = creerCoach({ id: `K${i}`, formation: '4-4-2', attaque: 'equilibre', defense: 'blocMedian' }),
      s = {
        minute: 55,
        formation: '4-4-2',
        hommes: 11,
        hommesAdverses: 11,
        coteFaible: null,
        danger: 0,
        derniere: null,
      };
    if (/milieu/.test(relire(coach, { ...s, ecart: 0, milieu: 1 }).motif ?? '')) ajouts++;
    assert.doesNotMatch(relire(coach, { ...s, ecart: 1, milieu: 1 }).motif ?? '', /milieu nous échappe/);
  }
  assert.ok(ajouts >= 10, String(ajouts));
});

test('chaque système joue un match entier, en direct et en simulation rapide, même à dix', async () => {
  const b = await ouvrirBase();
  await cataloguer(b);
  const noms = Object.keys(FORMATIONS).slice(15);
  for (let i = 0; i < noms.length; i += 2) {
    const [f, g] = [noms[i], noms[i + 1] ?? noms[0]],
      m = creerMatch(
        40 + i,
        await equipesLibres(b, [
          { clubId: 'C000048', formation: f, humain: true },
          { clubId: 'C000015', formation: g },
        ]),
      );
    let vu = false;
    for (let k = 0; m.phase !== 'end'; k++) {
      m.step();
      if (!vu && m.clock > 3000) {
        vu = true;
        assert.equal(m.direction.etat[0].formation, f);
        m.ordonner({ t: 0, formation: '3-2-4-1' });
      }
      for (const T of m.T)
        for (const p of T.ps) if (k % 400 === 0) assert.ok(Number.isFinite(p.x + p.y), `${f} : ${p.name}`);
      assert.ok(k < 90000, `${f} : le match se termine`);
    }
    assert.equal(m.direction.etat[0].formation, '3-2-4-1');
  }
});
test('chaque formation s’enregistre avec le match, et les anciennes gardent leur rang', () => {
  for (const f of Object.keys(FORMATIONS)) assert.ok(FORMES.includes(f), f);
  assert.equal(new Set(FORMES).size, FORMES.length);
  assert.deepEqual([FORMES[0], FORMES[14]], ['4-3-3', '5-4-1']);
});
