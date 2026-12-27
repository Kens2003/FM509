/** Caractéristiques de jeu : catalogue, attribution, effets dans le moteur, évolution et sauvegarde. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { preparer, CLUB } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as H from '../src/carriere/habitudes.js';
import { habitudes, NEUTRE } from '../src/moteur/habitudes.js';
import { FAMILLES, LISTE, TRAITS, compatibles, effetsDe, habitudesDe, refusTravail } from '../src/tactique/traits.js';

const m = new Monde({ ...(await preparer()), graine: 509, date: '2026-07-01', moi: CLUB }),
  reels = [...m.joueurs.values()].filter((j) => !j.fictif && j.clubId);

test('le catalogue est riche, classé et sans contradiction de forme', () => {
  assert.ok(LISTE.length >= 90, `${LISTE.length}`);
  for (const f of Object.keys(FAMILLES)) assert.ok(LISTE.filter((t) => t.famille === f).length >= 9, f);
  assert.equal(new Set(LISTE.map((t) => t.nom)).size, LISTE.length);
  for (const t of LISTE) {
    assert.ok(Object.keys(t.effets).length, `${t.id} ne change rien au jeu`);
    for (const k of Object.keys(t.effets)) assert.ok(k in NEUTRE, `${t.id} : effet inconnu ${k}`);
    for (const c of t.contre) assert.ok(TRAITS[c].contre.has(t.id), `${t.id} et ${c}`);
  }
});

test('les habitudes viennent du joueur : stables, compatibles, variées et propres au poste', () => {
  const vus = new Set();
  let total = 0;
  for (const j of reels) {
    const l = H.habitudesDuJoueur(j);
    total += l.length;
    for (const x of l) {
      vus.add(x.id);
      for (const y of l) if (x !== y) assert.ok(compatibles(x.id, y.id), `${j.nom} : ${x.id} et ${y.id}`);
      assert.ok(x.famille !== 'gardien' || j.poste === 'GK', `${j.nom} : ${x.id}`);
    }
    assert.deepEqual(l, habitudesDe([...j.notes], j.poste, j.id, { annee: +j.naissance.slice(0, 4) }));
  }
  assert.equal(vus.size, LISTE.length, 'toutes les caractéristiques existent chez de vrais joueurs');
  assert.ok(total / reels.length > 2 && total / reels.length < 8, `${total / reels.length}`);
});
test('un joueur sans habitude joue exactement comme avant', () => {
  assert.equal(effetsDe([]), null);
  assert.deepEqual({ ...habitudes(null) }, { ...NEUTRE });
});

test('le travail individuel installe une habitude en quelques mois, puis peut l’effacer', () => {
  const j = m.effectif(CLUB).find((x) => x.poste !== 'GK' && !x.blessure),
    cible = H.travaillables(j).apprendre.find((x) => !x.niveau).id,
    messages = () => m.messages.filter((x) => x.objet.includes(j.nom) && x.de === 'Entraîneur adjoint').length;
  H.travailler(m, j, { id: cible });
  let n = 0;
  const niveau = () => H.habitudesDuJoueur(j).find((x) => x.id === cible)?.niveau ?? 0,
    semaine = () => {
      m.date = '2026-07-06';
      H.jour(m);
      n++;
    };
  while (!niveau() && n < 60) semaine();
  assert.ok(n >= 4 && n <= 26, `${n} semaines pour un premier palier`);
  assert.equal(messages(), 1);
  H.travailler(m, j, { id: cible, sens: 'oublier' });
  for (let k = 0; k < 60 && j.apprend; k++) semaine();
  assert.equal(niveau(), 0);
  assert.equal(j.apprend, null, 'le travail s’arrête une fois l’habitude perdue');
});
test('les refus sont précis : autre club, poste, contradiction, nombre de places', () => {
  const autre = reels.find((j) => j.clubId !== CLUB),
    gardien = m.effectif(CLUB).find((j) => j.poste === 'GK');
  assert.match(H.refusHabitude(m, autre, { id: 'courtes' }), /pas dans votre club/);
  assert.match(refusTravail([], gardien.poste, 'repique'), /poste/);
  const [a] = LISTE.filter((t) => t.contre.size),
    [b] = a.contre;
  assert.match(refusTravail([{ id: b, niveau: 2, nom: TRAITS[b].nom }], posteDe(a), a.id) ?? '', /contredit/);
  const l = m.effectif(CLUB).filter((j) => !j.blessure);
  for (const j of l.slice(0, 5)) H.travailler(m, j, { id: H.travaillables(j).apprendre[0].id });
  assert.match(H.refusHabitude(m, l[5]), /déjà 5/);
});
const posteDe = (t) =>
  ({ G: 'GK', D: 'CB', L: 'LB', B: 'DM', M: 'CM', O: 'AM', W: 'LW', A: 'ST' })[Object.keys(t.postes)[0]];

test('une sauvegarde garde l’acquis et le travail ; une ancienne s’ouvre sans eux', async () => {
  const etat = JSON.parse(JSON.stringify(m.enregistrer())),
    base = await preparer(),
    n = new Monde({ ...base, etat });
  for (const j of m.effectif(CLUB)) {
    assert.deepEqual(n.joueurs.get(j.id).habits ?? null, j.habits ?? null);
    assert.deepEqual(n.joueurs.get(j.id).apprend ?? null, j.apprend ?? null);
  }
  for (const r of Object.values(etat.joueurs)) {
    delete r.habits;
    delete r.apprend;
  }
  const vieux = new Monde({ ...base, etat });
  assert.ok(vieux.effectif(CLUB).every((j) => Array.isArray(H.habitudesDuJoueur(j))));
});
