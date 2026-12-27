/** Note MOY, repères de niveau, force des clubs, styles de jeu et entraîneurs importés. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { replier } from '../src/donnees/configuration/attributs.js';
import { MOY_VOULUE } from '../src/donnees/configuration/calibrage.js';
import { FINITION_REFERENCE, MOY_REFERENCE } from '../src/donnees/configuration/references.js';
import { GROUPES_MOY, POIDS_MOY, moyennes } from '../src/donnees/services/calculMoyenne.js';
import { joueur } from '../src/interface/sources/raccordement.js';
import { forceChampionnat, forceClub } from '../src/carriere/force.js';
import { FORMATIONS } from '../src/tactique/formations.js';
import { VERS_BASE, choisirBanc, meilleurOnze } from '../src/tactique/onze.js';
import {
  AXES,
  PROTOTYPES_ATTAQUE,
  PROTOTYPES_DEFENSE,
  consignesDe,
  proximite,
  styleAttaque,
  styleDefense,
} from '../src/tactique/styles.js';

const base = await ouvrirBase();
await Promise.all([...base.editions.keys()].map((id) => base.chargerChampionnat(id)));
const court = (j) => ({
  id: j.id,
  poste: j.profilSportif.postePrincipal,
  secondaires: j.profilSportif.postesSecondaires ?? [],
  notes: replier(j.caracteristiques),
  moy: j.profilSportif.moyenne,
});
const effectif = (id) =>
  base.index
    .duClub(id)
    .filter((j) => j.profilSportif.postePrincipal && j.profilSportif.moyenne)
    .map(court);

test('MOY : les poids font 100, la note est entière et la même sur la fiche', () => {
  for (const l of [...Object.values(GROUPES_MOY), ...Object.values(POIDS_MOY)])
    assert.equal(Math.round(Object.values(l).reduce((s, x) => s + x, 0)), 100);
  for (const [id, cible] of Object.entries(MOY_REFERENCE)) {
    const f = base.index.parId.get(id),
      vue = joueur(f, null, '2026-07-01');
    assert.equal(f.profilSportif.moyenne, cible, f.identite.nomUsuel);
    assert.equal(vue.moy, cible);
    assert.equal(vue.moyennes.MOY, cible);
    assert.equal('potentiel' in vue, false);
  }
});
test('MOY : une donnée absente reste non évaluée, jamais zéro', () => {
  const m = moyennes(Array(58).fill(null), 'ST');
  assert.equal(m.MOY, null);
  assert.equal(m.TIR, null);
  assert.equal(m.aRevoir, true);
});
test('repères : Frenkie de Jong vaut 87, et la liste de référence prime sur les anciens repères', () => {
  assert.equal(base.index.parId.get('P00001615').profilSportif.moyenne, 87);
  for (const [id, v] of Object.entries(MOY_REFERENCE)) assert.equal(MOY_VOULUE[id], v);
});
test('repères : la finition suit la liste et la base sur le disque ne change pas', () => {
  for (const id of Object.keys(MOY_VOULUE)) {
    const v = base.index.parId.get(id).caracteristiques.techniques.finition;
    assert.ok(v <= (FINITION_REFERENCE[id] ?? 88), id);
  }
  assert.equal(base.index.parId.get('P00001934').identite.nom, 'Vinícius');
  assert.match(
    base.index.parId.get('P00001934').identite.nomComplet ?? base.index.parId.get('P00001934').identite.nomUsuel,
    /Vin/,
  );
});

test('force : le Real Madrid, le Paris Saint-Germain et la Premier League sortent en tête du calcul', () => {
  const ligues = new Map(),
    clubs = [];
  for (const [id, e] of base.editions) {
    const l = e.clubs.map((c) => {
      const j = effectif(c),
        f = Math.max(...['4-3-3', '4-2-3-1', '3-5-2'].map((x) => forceClub(j, x).force));
      return { nom: base.club(c).identite.nomCourt, f };
    });
    clubs.push(...l);
    ligues.set(base.championnats.get(id).nomCourt, forceChampionnat(l.map((x) => x.f)));
  }
  const tete = clubs
    .sort((a, b) => b.f - a.f)
    .slice(0, 4)
    .map((x) => x.nom);
  assert.ok(tete.includes('Real Madrid') && tete.includes('Paris Saint-Germain'), tete.join());
  assert.equal([...ligues].sort((a, b) => b[1] - a[1])[0][0], 'Premier League');
});
test('onze : chaque formation reçoit onze joueurs différents, un gardien au but, et un banc utile', () => {
  const l = effectif('C000048');
  for (const f of Object.keys(FORMATIONS)) {
    const onze = meilleurOnze(l, f);
    assert.equal(new Set(onze.map((x) => x.j.id)).size, 11, f);
    assert.equal(onze[0].j.poste, 'GK');
    assert.ok(onze.slice(1).every((x) => x.j.poste !== 'GK' && VERS_BASE[x.poste]));
    const banc = choisirBanc(l, onze);
    assert.equal(banc.length, 12);
    assert.equal(banc[0].poste, 'GK');
    assert.ok(!banc.some((j) => onze.some((x) => x.j.id === j.id)));
  }
});

test('style : l’exemple du cahier des charges donne Possession à 98', () => {
  const c = { verticalite: 25, tempo: 45, largeur: 55, centres: 25, soutien: 85 },
    v = Object.values(c);
  assert.equal(proximite(v, PROTOTYPES_ATTAQUE.possession.v), 98);
  assert.equal(styleAttaque(c).cles[0], 'possession');
  assert.equal(styleAttaque(c).raisons.length, 2);
});
test('style : le pressing seul ne change que la signature défensive', () => {
  const a = consignesDe('possession', 'blocMedian'),
    b = { ...a, pression: 95, hauteur: 85, reaction: 75 };
  assert.equal(styleAttaque(a).nom, styleAttaque(b).nom);
  assert.notEqual(styleDefense(a).nom, styleDefense(b).nom);
});
test('style : chaque base de départ se reconnaît, un réglage extrême devient « Sur mesure »', () => {
  for (const k of Object.keys(PROTOTYPES_ATTAQUE)) assert.equal(styleAttaque(consignesDe(k)).cles[0], k);
  for (const k of Object.keys(PROTOTYPES_DEFENSE)) assert.equal(styleDefense(consignesDe('equilibre', k)).cles[0], k);
  const x = styleAttaque({ verticalite: 0, tempo: 100, largeur: 0, centres: 100, soutien: 0 });
  assert.equal(x.nom, 'Sur mesure');
  assert.deepEqual(Object.keys(consignesDe()).sort(), [...AXES].sort());
});

test('entraîneurs : profils uniques, styles et formations connus du jeu', () => {
  const l = JSON.parse(readFileSync(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8'));
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);
  for (const x of l) {
    assert.ok(x.nom);
    assert.ok(PROTOTYPES_ATTAQUE[x.attaque] && PROTOTYPES_DEFENSE[x.defense], x.nom);
    assert.ok(FORMATIONS[x.formation] && FORMATIONS[x.variante], `${x.nom} ${x.formation} ${x.variante}`);
  }
});
