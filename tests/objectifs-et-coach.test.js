import test from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { Monde } from '../src/carriere/monde.js';
import { fixerObjectifs } from '../src/carriere/objectifs.js';
import { coachDeLaSaison, POIDS } from '../src/carriere/recompenses/coach.js';

const base = await ouvrirBase(),
  contrats = new Map();
for (const l of base.editions.keys()) {
  await base.chargerChampionnat(l);
  for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
}
const m = new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: 'C000048' });
const parNom = (nom) => [...m.clubs.values()].find((c) => c.nom === nom);
const objectifs = (id) => {
  m.moi = id;
  fixerObjectifs(m);
  return m.objectifs;
};

test('objectifs : un prétendant joue le titre, un petit effectif le maintien sans quart de coupe', () => {
  const barca = parNom('Barcelona'),
    grand = objectifs(barca.id);
  assert.equal(grand.vise, 1);
  const clubs = m.divisions[barca.ligue],
    petits = clubs.map(objectifs).filter((o) => o.coupeVisee === false);
  assert.ok(petits.length > 0);
  assert.ok(petits.every((o) => o.vise > clubs.length / 2));
  assert.equal(grand.grands.length, 6);
});

test('coach de l’année : mêmes faits, même podium, et jamais sans assez de matchs', () => {
  const ligue = parNom('Barcelona').ligue,
    finals = { [ligue]: [...m.divisions[ligue]] };
  assert.deepEqual(coachDeLaSaison(m, finals), []);
  for (const x of m.saison.championnats.get(ligue).matchs) x.score = [1, 0];
  const podium = coachDeLaSaison(m, finals);
  assert.equal(podium.length, 5);
  assert.deepEqual(coachDeLaSaison(m, finals), podium);
  assert.ok(podium[0].merite >= podium[1].merite);
});

test('coach de l’année : huit critères qui comptent, dont l’effectif et la discipline', () => {
  assert.equal(Object.keys(POIDS).length, 8);
  assert.equal(Math.round(Object.values(POIDS).reduce((s, p) => s + p, 0) * 100), 100);
  const ligue = parNom('Barcelona').ligue,
    finals = { [ligue]: [...m.divisions[ligue]] },
    premier = coachDeLaSaison(m, finals)[0],
    club = m.clubs.get(premier.clubId);
  club.niveauDepart = club.niveau - 2;
  const apres = coachDeLaSaison(m, finals).find((x) => x.clubId === premier.clubId);
  assert.ok(apres.merite > premier.merite);
});

test('coach de l’année : le champion qui gagne aussi la Ligue des champions devance nettement un bon troisième', () => {
  const neuf = new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: null }),
    liga = parNom('Barcelona').ligue,
    anglais = parNom('Crystal Palace').ligue,
    /* le club cité gagne tout, l'autre finit troisième derrière plus riche que lui */
    jouer = (ligue, favori, points) => {
      const l = neuf.saison.championnats.get(ligue).matchs;
      l.filter((x) => [x.dom, x.ext].includes(favori)).forEach((x, i) => {
        const gagne = i % 10 < points;
        x.score = (x.dom === favori) === gagne ? [2, 0] : [0, 2];
      });
      for (const x of l) x.score ??= [1, 1];
    },
    ordre = (ligue, id, place) => {
      const l = neuf.divisions[ligue].filter((x) => x !== id);
      l.splice(place - 1, 0, id);
      return l;
    },
    barca = parNom('Barcelona').id,
    palace = parNom('Crystal Palace').id;
  jouer(liga, barca, 8);
  jouer(anglais, palace, 6);
  const finale = {
    id: 'UCL-F',
    comp: 'UCL',
    tour: 'Finale',
    dom: barca,
    ext: palace,
    score: [2, 0],
    date: '2027-05-29',
  };
  neuf.saison.matchs = [...neuf.saison.matchs, finale];
  neuf.epreuves = { ...neuf.epreuves, UCL: { ...neuf.epreuves.UCL, id: 'UCL', type: 'europe', vainqueur: barca } };
  const l = coachDeLaSaison(neuf, { [liga]: ordre(liga, barca, 1), [anglais]: ordre(anglais, palace, 3) }, 60),
    flick = l.find((x) => x.clubId === barca),
    glasner = l.find((x) => x.clubId === palace);
  assert.equal(l[0].clubId, barca);
  assert.ok(flick.merite >= glasner.merite + 8, `${flick.merite} contre ${glasner.merite}`);
});

test('classement de départ : le PSG devant, puis le Barça au-dessus du Real, Arsenal à leur niveau', () => {
  const neuf = new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: 'C000048' }),
    force = (nom) => {
      const c = [...neuf.clubs.values()].find((x) => x.nom === nom);
      neuf.mesurer(c.id);
      return c.force;
    },
    psg = force('Paris Saint-Germain'),
    barca = force('Barcelona'),
    real = force('Real Madrid');
  assert.ok(psg > barca && barca - real >= 0.4 && barca - real <= 1.5);
  assert.ok(Math.abs(force('Arsenal') - real) < 1);
});
