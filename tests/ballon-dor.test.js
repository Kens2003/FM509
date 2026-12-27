/** Ballon d'or : mérite, scrutin, calendrier et secret. Les saisons ci-dessous sont fabriquées pour ces tests seuls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateur, normale } from '../src/donnees/services/hasard.js';
import {
  POIDS,
  adversite,
  enjeu,
  fiabilite,
  noterSaisons,
  participation,
  pointsTitres,
} from '../src/carriere/recompenses/notation.js';
import { BAREME, bulletins, depouiller } from '../src/carriere/recompenses/scrutin.js';
import { datesDuPrix } from '../src/carriere/recompenses/calendrier.js';
import * as BO from '../src/carriere/recompenses/ballonOr.js';

const POSTES = ['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
/** Une saison dont chaque mesure est à `n` écarts du joueur moyen de son poste. */
const saison = (id, poste, n = 0, { matchs = 45, minutes = matchs * 85, prestige = 0, role, ...autres } = {}) => ({
  ...{
    id,
    postes: { [poste]: minutes },
    matchs,
    minutes,
    jaunes: 3,
    rouges: 0,
    prestige,
    role: role ?? 0.95,
  },
  ...{ note: 6.55 + 0.16 * n, offensive: 0.35 + 0.15 * n, solidite: 0.05 + 0.18 * n, influence: 0.05 + 0.2 * n },
  ...{ arrets: poste === 'GK' ? 0.68 + 0.035 * n : null, hauts: 0.2 + 0.08 * n, homme: Math.max(0, 0.04 + 0.03 * n) },
  ...{ grands: { n: 10, note: 6.5 + 0.2 * n, faits: 0.3 + 0.12 * n }, surprise: 0, adaptation: null },
  ...autres,
});
const R = generateur('population', 'essai');
const FOND = Array.from({ length: 660 }, (_, i) =>
  saison(`F${String(i).padStart(4, '0')}`, POSTES[i % POSTES.length], normale(R) * 0.95, {
    matchs: 25 + Math.floor(R() * 25),
    prestige: R() < 0.12 ? R() * 14 : 0,
    surprise: normale(R) * 0.1,
  }),
);
const premier = (...cas) => noterSaisons([...FOND, ...cas])[0].id;
const rang = (id, ...cas) => noterSaisons([...FOND, ...cas]).findIndex((x) => x.id === id) + 1;

test('la note reste entre 0 et 100, même avec des mesures absentes', () => {
  assert.equal(
    Object.values(POIDS).reduce((s, v) => s + v, 0),
    100,
  );
  const vide = { ...saison('X', 'CM', 5), influence: null, offensive: null, grands: { n: 0 }, surprise: null },
    l = noterSaisons([...FOND, vide, saison('Y', 'GK', 9, { prestige: 60 }), saison('Z', 'ST', -9, { rouges: 20 })]);
  assert.equal(l.length, FOND.length + 3);
  assert.ok(l.every((x) => Number.isFinite(x.merite) && x.merite >= 0 && x.merite <= 100));
  /* une mesure absente n'est pas un zéro */
  assert.ok(rang('X', vide) <= 30);
});
test('chaque poste peut gagner avec une saison méritante, et aucun n’accapare les trente', () => {
  for (const poste of ['GK', 'CB', 'LB', 'DM', 'CM', 'AM', 'LW', 'ST'])
    assert.equal(premier(saison('H', poste, 3.6, { prestige: 15 })), 'H', poste);
  const groupes = {};
  for (const x of noterSaisons(FOND).slice(0, 30)) {
    const p = Object.keys(FOND.find((y) => y.id === x.id).postes)[0];
    groupes[p] = (groupes[p] ?? 0) + 1;
  }
  assert.ok(Object.keys(groupes).length >= 6, JSON.stringify(groupes));
  assert.ok(Math.max(...Object.values(groupes)) <= 12, JSON.stringify(groupes));
});
test('le mérite passe avant les titres, et les titres comptent', () => {
  /* buteur prolifique contre des équipes faibles, sans influence, face à un milieu dominateur et champion */
  const buteur = { ...saison('B', 'ST', 1.2), offensive: 0.95 };
  assert.equal(premier(buteur, saison('M', 'CM', 3, { prestige: 7 })), 'M');
  assert.equal(premier(saison('S', 'AM', 4.2), saison('C', 'AM', 1, { prestige: 20 })), 'S', 'exceptionnel sans titre');
  assert.equal(
    premier(saison('A', 'CB', 3), saison('T', 'CB', 3, { prestige: 14 })),
    'T',
    'à égalité, le titre départage',
  );
  /* champion de tout, mais défenseur médiocre */
  assert.ok(rang('D', saison('D', 'CB', -1, { prestige: 24 })) > 30);
});
test('un temps de jeu réduit ne suffit pas', () => {
  const rempla = saison('R', 'ST', 3.5, { matchs: 10, minutes: 500, prestige: 21 * 0.35, role: 0.35 });
  assert.notEqual(premier(rempla, saison('H', 'CM', 3, { prestige: 9 })), 'R');
  assert.ok(rang('N', saison('N', 'LW', 4, { matchs: 4, minutes: 90 })) > 30);
  /* une vedette sans saison n'entre pas dans les trente ; un joueur modeste et brillant peut gagner */
  assert.ok(rang('V', saison('V', 'ST', -1.5, { matchs: 14 })) > 30);
  /* blessé six mois, mais remarquable avant : il reste en course */
  assert.ok(rang('I', saison('I', 'CB', 4, { matchs: 22, prestige: 8 })) <= 30);
});
test('adversité, enjeu, fiabilité, titres et participation restent bornés', () => {
  assert.equal(adversite(40, 74), 0.9);
  assert.equal(adversite(99, 74, true), 1.12);
  assert.equal(enjeu('europe', 'Finale'), 1.15);
  assert.ok(enjeu('super', 'Finale') < enjeu('coupe', 'Finale') && enjeu(undefined, null) === 1);
  assert.equal(fiabilite(2000), 1);
  assert.ok(fiabilite(500) === 0.5);
  assert.ok(pointsTitres(30) < 22 && pointsTitres(20) < 2 * pointsTitres(10));
  assert.equal(participation(0), 0);
  assert.ok(Math.abs(participation(0.2) - 0.35) < 1e-9 && participation(0.95, true) === 1);
});
test('scrutin : cent bulletins, dix noms distincts, barème exact et résultat reproductible', () => {
  const c = Array.from({ length: 30 }, (_, i) => ({ id: `P${i}`, merite: 80 - i * 0.7 })),
    v = bulletins(c, 509, '2026-2027'),
    r = depouiller(c, v);
  assert.equal(v.length, 100);
  assert.ok(v.every((b) => b.length === 10 && new Set(b).size === 10));
  assert.equal(
    r.reduce((s, x) => s + x.points, 0),
    100 * BAREME.reduce((s, x) => s + x, 0),
  );
  assert.deepEqual(
    r.map((x) => x.position),
    Array.from({ length: 30 }, (_, i) => i + 1),
  );
  assert.equal(new Set(r.map((x) => x.id)).size, 30);
  assert.equal(
    r.reduce((s, x) => s + x.premieres, 0),
    100,
  );
  assert.deepEqual(
    depouiller(c, bulletins([...c].reverse(), 509, '2026-2027')),
    r,
    'l’ordre des candidats ne compte pas',
  );
  /* un écart net ne se retourne jamais */
  c[0].merite = 92;
  for (let g = 0; g < 40; g++) assert.equal(depouiller(c, bulletins(c, g, 's'))[0].id, 'P0');
});
test('égalités : premières places, puis deuxièmes, puis mérite, puis identifiant', () => {
  const c = ['a', 'b', 'c', 'd'].map((id) => ({ id, merite: id === 'd' ? 60 : 50 })),
    /* a : 15 + 5, b : 12 + 8 ; c et d sans voix */
    b = (x) => [...x, ...Array.from({ length: 10 - x.length }, (_, i) => `z${i}`)],
    tous = [...c, ...Array.from({ length: 10 }, (_, i) => ({ id: `z${i}`, merite: 1 }))],
    v = [b(['a', 'b']), ['z0', 'z1', 'z2', 'b', 'z3', 'a', 'z4', 'z5', 'z6', 'z7']],
    r = depouiller(tous, v);
  const de = (id) => r.find((x) => x.id === id);
  assert.equal(de('a').points, de('b').points);
  assert.ok(de('a').position < de('b').position);
  assert.ok(de('d').position < de('c').position && de('c').points === 0);
});
test('calendrier : premier jeudi de septembre, dernier lundi d’octobre', () => {
  assert.deepEqual(datesDuPrix(2027), { nomination: '2027-09-02', ceremonie: '2027-10-25' });
  for (let a = 2027; a < 2047; a++) {
    const d = datesDuPrix(a);
    assert.equal(new Date(`${d.nomination}T12:00Z`).getUTCDay(), 4);
    assert.ok(+d.nomination.slice(8) <= 7);
    assert.equal(new Date(`${d.ceremonie}T12:00Z`).getUTCDay(), 1);
    assert.ok(+d.ceremonie.slice(8) >= 25);
  }
});

/* ---------- Vie d'une édition ---------- */
const faits = { matchs: 40, buts: 12, passes: 9, inviolables: null, homme: 5, hommeFinale: [], titres: [], note: 7.21 };
function mondeFactice() {
  const nommes = Array.from({ length: 30 }, (_, i) => ({
      ...{
        id: `P${i}`,
        nom: `Joueur ${String(i).padStart(2, '0')}`,
        poste: 'CM',
        faits,
        merite: 80 - ((i * 7) % 30),
      },
      clubs: [{ id: 'C1', nom: 'Club A', matchs: 40, minutes: 3500 }],
    })),
    m = {
      ...{ graine: 7, date: '2027-07-02', annee: 2027, moi: 'C2', compteur: 0, messages: [], articles: [] },
      joueurs: new Map(nommes.map((n) => [n.id, { id: n.id, nom: n.nom, naissance: '2000-01-01', clubId: 'C2' }])),
      clubs: new Map([
        ['C1', { nom: 'Club A' }],
        ['C2', { nom: 'Club B' }],
      ]),
    };
  m.recompenses = [
    {
      ...{ annee: 2026, saison: '2026-2027', etat: 'prepare', etape: 0, nommes },
      ...{ dateNomination: '2027-09-02', dateCeremonie: '2027-10-25' },
    },
  ];
  return m;
}
const vue = (m) => BO.vuePublique(m.recompenses[0], m.date);
const recharger = (m) => (m.recompenses = BO.lirePrix(JSON.parse(JSON.stringify(m.recompenses))));

test('une édition avance une seule fois, sans rien révéler trop tôt, et survit au rechargement', () => {
  const m = mondeFactice(),
    aller = (d) => {
      m.date = d;
      BO.jour(m);
      BO.jour(m);
      recharger(m);
    };
  aller('2027-09-01');
  assert.deepEqual([vue(m).nommes, m.articles], [[], []]);
  aller('2027-09-02');
  assert.equal(vue(m).nommes.length, 30);
  assert.equal(m.articles.length, 1);
  assert.equal(m.messages.length, 1, 'nos joueurs nommés');
  assert.throws(() => BO.avancerCeremonie(m, { annee: 2026, etape: 1 }));
  assert.throws(() => BO.passerCeremonie(m, { annee: 2026 }));
  aller('2027-10-25');
  const r = structuredClone(m.recompenses[0].classement);
  assert.equal(m.recompenses[0].etat, 'ceremonie');
  assert.equal(m.messages.length, 2);
  /* rien de secret ne sort : ni mérite, ni place, ni points */
  const secret = (v) => /merite|points|premieres/.test(JSON.stringify(v));
  assert.ok(!secret(vue(m)) && vue(m).devoiles.length === 0 && !vue(m).laureat && !vue(m).finalistes);
  assert.equal(BO.prixDuJoueur(m, r[0].id)[0].place, null);
  for (let k = 1; k < BO.ETAPE_LAUREAT; k++) {
    BO.avancerCeremonie(m, { annee: 2026, etape: k });
    BO.avancerCeremonie(m, { annee: 2026, etape: k });
    recharger(m);
    assert.equal(m.recompenses[0].etape, k);
    assert.ok(!secret(vue(m)) && !vue(m).laureat);
    assert.equal(vue(m).devoiles.length, 31 - BO.ETAPES[k].seuil);
  }
  const noms = vue(m).finalistes.map((n) => n.nom);
  assert.deepEqual(
    noms,
    [...noms].sort((a, b) => a.localeCompare(b, 'fr')),
    'finalistes sans ordre caché',
  );
  assert.ok(vue(m).finalistes.every((n) => !('position' in n)));
  const articles = m.articles.length;
  BO.avancerCeremonie(m, { annee: 2026, etape: BO.ETAPE_LAUREAT });
  BO.passerCeremonie(m, { annee: 2026 });
  recharger(m);
  assert.equal(m.articles.length, articles + 1, 'un seul article');
  assert.equal(vue(m).laureat.id, r[0].id);
  assert.deepEqual(m.recompenses[0].classement, r, 'le vote ne bouge plus');
  assert.equal(BO.prixDuJoueur(m, r[0].id)[0].nom, 'Ballon d’or');
  assert.match(m.articles[0].corps.join(' '), /12 buts, 9 passes décisives/);
  assert.match(m.articles[0].corps.join(' '), /désormais le maillot de \[\[c:C2\]\]/);
});
test('un saut de plusieurs mois ou une retraite ne perdent rien, et une édition abîmée est écartée', () => {
  const m = mondeFactice();
  m.joueurs.get('P0').retraite = '2027-07-01';
  m.date = '2027-12-01';
  BO.jour(m);
  assert.equal(m.recompenses[0].etat, 'ceremonie');
  assert.equal(m.recompenses[0].nommes[0].clubJour, null);
  BO.passerCeremonie(m, { annee: 2026 });
  assert.equal(vue(m).devoiles.length, 30);
  assert.deepEqual(BO.lirePrix(undefined), []);
  const casse = structuredClone(m.recompenses[0]);
  casse.classement[3].position = 9;
  assert.deepEqual(BO.lirePrix([casse]), []);
});
