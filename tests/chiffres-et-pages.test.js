/** Ce que les pages montrent : chiffres de la saison, recherche, trophées, et jamais une note de match. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import { noterSaisons } from '../src/carriere/recompenses/notation.js';
import { relever } from '../src/carriere/recompenses/releve.js';
import { PRIX, attribuerClubs, attribuerVotes } from '../src/carriere/recompenses/trophees.js';
import { FORMATIONS } from '../src/tactique/formations.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hash: '#/carriere/quartier' };
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const { cataloguer } = await import('../src/interface/sources/base.js');
const { PAGES } = await import('../src/interface/pages/index.js');
const { totaux } = await import('../src/interface/pages/chiffresLigue.js');
const { calculer, scoreA } = await import('../src/interface/pages/rapide.js');
const { criteres, filtrer, redresser } = await import('../src/interface/recherche/filtres.js');

let m, s;
const SENTINELLE = 7.7131;
before(async () => {
  const commun = await preparer();
  m = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: CLUB });
  while (m.date < '2026-10-20') passerUnJour(m);
  s = await SourceCarriere.ouvrir(
    {
      ...{ id: 'x', date: m.date, manager: { nom: 'Alex Test', nationalite: 'FRA', age: 40 }, clubId: CLUB },
      ...{ tempsJeu: 0, donnees: { monde: m.enregistrer() } },
    },
    { base: commun.base, catalogue: await cataloguer(commun.base), profils: commun.profils },
  );
  /* chaque note lue dans un compte rendu devient une valeur reconnaissable */
  const lire = s.monde.saison.compteRendu.bind(s.monde.saison);
  s.monde.saison.compteRendu = (...a) => {
    const cr = lire(...a);
    for (const e of cr?.equipes ?? []) for (const p of e.joueurs) p.note = SENTINELLE;
    if (cr?.homme) cr.homme.note = SENTINELLE;
    return cr;
  };
});
const rendre = (page, id = null, q = {}) => {
  const ctx = {
      s,
      q,
      id,
      page,
      espace: 'carriere',
      maj() {},
      remplacer() {},
      aller() {},
      filtres: q,
      prefs: {},
      route: { page, id, q },
    },
    r = PAGES[page](ctx);
  assert.ok(r, page);
  return `${r.titre}${r.entete ?? ''}${r.corps ?? ''}`;
};

test('aucune page ne laisse voir une note de match ni une moyenne de notes', () => {
  const ligue = m.clubs.get(CLUB).ligue,
    j = m.effectif(CLUB)[0].id,
    match = s.matchs.filter((x) => x.score && [x.dom, x.ext].includes(CLUB)).at(-1).id,
    vues = [
      ...[['quartier'], ['effectif'], ['formation'], ['chiffres'], ['competitions'], ['monde'], ['finances']],
      ...[['transferts'], ['personnel'], ['calendrier'], ['messagerie'], ['manager'], ['preparation']],
      ...[
        ['joueur', j],
        ['club', CLUB],
        ['rencontre', s.prochains(CLUB, 1)[0].id],
        ['rapport', match],
        ['competition', ligue],
      ],
      ...['championnats', 'forme', 'stats', 'saison', 'matchs', 'historique'].map((o) => ['joueur', j, { onglet: o }]),
      ...['equipes', 'joueurs'].flatMap((o) => [
        ['chiffres', null, { onglet: o }],
        ['competition', ligue, { onglet: 'chiffres', de: o }],
      ]),
    ];
  for (const [page, id, q] of vues) {
    const t = rendre(page, id, q);
    assert.ok(t.length > 700, `${page} est vide`);
    assert.doesNotMatch(t, /7[.,]71/, `${page} montre une note`);
    assert.doesNotMatch(t, /undefined|NaN|\[object/, page);
  }
});

test('chaque entraîneur a sa fiche, en poste ou parti, et chaque club y mène', () => {
  const adverse = [...m.clubs.values()].find((c) => c.id !== CLUB && c.ligue);
  assert.match(rendre('club', adverse.id), new RegExp(`entraineur/${adverse.coach.id}`));
  assert.match(rendre('entraineur', adverse.coach.id), new RegExp(adverse.nom));
  const parti = 'E999999';
  s.monde.profils.set(parti, { nom: 'Sans Banc', grade: 'B', attaque: 'possession', defense: 'blocMedian' });
  s.monde.clubs.get(adverse.id).bancs = [
    { id: parti, nom: 'Sans Banc', debut: '2025-07-01', fin: '2026-09-01', motif: 'essai', v: 1, n: 1, d: 6 },
  ];
  const t = rendre('entraineur', parti);
  assert.match(t, /Sans club/);
  assert.match(t, /1 V, 1 N, 6 D/);
});

test('pronostics : l’onglet existe en championnat, pas en coupe', () => {
  assert.match(rendre('competition', m.clubs.get(CLUB).ligue, { onglet: 'pronostics' }), /Points attendus/);
  const coupe = Object.values(m.epreuves).find((e) => e.type === 'coupe');
  assert.doesNotMatch(rendre('competition', coupe.id), /Pronostics/);
});

test('chiffres de la saison : autant de buts marqués que d’encaissés, et chaque match compté deux fois', () => {
  const l = s.matchs.filter((x) => x.score && x.comp === m.clubs.get(CLUB).ligue),
    { equipes } = totaux(l),
    e = [...equipes.values()],
    somme = (k) => e.reduce((t, x) => t + x[k], 0);
  assert.equal(somme('bp'), somme('bc'));
  assert.equal(somme('mj'), 2 * l.length);
  assert.equal(somme('v'), somme('d'));
  const chezSoi = [...totaux(l, { lieu: 'dom' }).equipes.values()];
  assert.equal(
    chezSoi.reduce((t, x) => t + x.mj, 0),
    l.length,
  );
});

test('recherche : bornes remises à l’endroit, et critères qui se combinent', () => {
  const q = redresser({ age_min: '30', age_max: '20' });
  assert.deepEqual([q.age_min, q.age_max], ['20', '30']);
  const l = filtrer(s.joueurs, criteres(s, { poste: 'DD,DG', strict: '1', a1: 'Endurance', a1_min: '80' }));
  assert.ok(l.length > 5 && l.length < s.joueurs.length / 5);
  assert.ok(filtrer(s.joueurs, criteres(s, { age_max: '20', moy_min: '72' })).every((j) => j.age <= 20 && j.moy >= 72));
});

test('trophées : un onze valable, un gardien primé qui garde les buts, un seul lauréat par prix', () => {
  const { saisons } = relever(m),
    parId = new Map(saisons.map((x) => [x.id, x])),
    candidats = noterSaisons(saisons).map((n) => ({ ...parId.get(n.id), ...n, golden: false })),
    t = { ...attribuerClubs(m, parId), ...attribuerVotes(m, candidats, m.annee) };
  assert.deepEqual(Object.keys(t.prix).sort(), Object.keys(PRIX).sort());
  assert.equal(t.prix.gardien.poste, 'GK');
  assert.ok(FORMATIONS[t.onze.formation]);
  assert.equal(new Set(t.onze.joueurs.map((x) => x.id)).size, 11);
  t.soulier.slice(1).forEach((x, i) => assert.ok(x.points <= t.soulier[i].points));
  /* l'explication du Golden Boy reste à part : aucune note dans les prix affichés */
  const { noteGolden: _a, dauphins: _b, ...affiches } = t;
  assert.doesNotMatch(JSON.stringify(affiches), /merite|note/);
});

test('résultat rapide : le score suit les buts, et un match sans fin s’arrête', async () => {
  const buts = [
    { camp: 0, min: 12 },
    { camp: 1, min: 40 },
    { camp: 0, min: 88 },
  ];
  assert.deepEqual([scoreA(buts, 10), scoreA(buts, 40), scoreA(buts, 90)].flat(), [0, 0, 1, 1, 2, 1]);
  assert.deepEqual(await calculer({ phase: 'play', step() {} }, { max: 1000 }), { trop: true });
});
