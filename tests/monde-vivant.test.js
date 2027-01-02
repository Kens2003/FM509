import test from 'node:test';
import assert from 'node:assert/strict';
import { preparer, passerUnJour, CLUB } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as medical from '../src/carriere/medical.js';
import * as projet from '../src/carriere/projet.js';
import * as analyste from '../src/carriere/analyste.js';
import * as rotation from '../src/carriere/rotation.js';
import * as personnel from '../src/carriere/personnel.js';
import * as reports from '../src/competitions/reports.js';
import { coachsDesChampionnats } from '../src/carriere/recompenses/coach.js';
import { classementDe } from '../src/carriere/saisons.js';
import { REPOS_MINIMAL, instant } from '../src/competitions/espacement.js';
import { ajouterJours } from '../src/donnees/services/calculAge.js';

const donnees = await preparer();
const neuf = () => new Monde({ ...donnees, graine: 509, date: '2026-07-01', moi: CLUB });
const jusque = (m, d) => {
  while (m.date < d) passerUnJour(m);
  return m;
};
const copie = (m) => JSON.stringify(m.enregistrer());
const relire = (texte) => new Monde({ ...donnees, etat: JSON.parse(texte) });
const socle = copie(jusque(neuf(), '2026-09-01'));

test('ancienne sauvegarde : les nouveautés démarrent vides, sans champion, prix ni jeune en plus', () => {
  const etat = JSON.parse(socle);
  for (const k of ['chronique', 'memoireTactique', 'reports', 'projet', 'nomsCoachs']) delete etat[k];
  const m = new Monde({ ...donnees, etat });
  assert.equal(m.chronique.faits.length, 0);
  assert.deepEqual(m.reports, {});
  assert.equal(m.projet, null);
  assert.equal(m.joueurs.size, relire(socle).joueurs.size);
  assert.equal(m.recompenses.length, relire(socle).recompenses.length);
  passerUnJour(m);
});

test('soins : prudent allonge, anticipé raccourcit, répétition sans effet, limite gardée après relecture', () => {
  const m = relire(socle),
    j = m.effectif(CLUB)[0];
  j.blessure = {
    type: 'cuisse',
    debut: m.date,
    fin: ajouterJours(m.date, 30),
    retourMin: ajouterJours(m.date, 20),
    gravite: 50,
  };
  const prevue = j.blessure.fin;
  assert.deepEqual(medical.soigner(m, { joueurId: j.id, protocole: 'prudent' }), []);
  const prudente = j.blessure.fin;
  assert.ok(prudente > prevue);
  medical.soigner(m, { joueurId: j.id, protocole: 'prudent' });
  assert.equal(j.blessure.fin, prudente);
  medical.soigner(m, { joueurId: j.id, protocole: 'anticipe', limite: 30 });
  assert.equal(j.blessure.fin, j.blessure.retourMin);
  assert.equal(medical.soigner(m, { joueurId: j.id, limite: 45 }).length, 1);
  const relu = relire(copie(m)).joueurs.get(j.id);
  assert.equal(relu.blessure.limite, 30);
  assert.equal(relu.blessure.fin, j.blessure.fin);
});

test('report : même identifiant, repos respecté, gardé après relecture, match joué intouchable', () => {
  const m = relire(socle),
    x = m.saison.matchs.find((y) => !y.score && !y.fixe && y.date > ajouterJours(m.date, 5) && y.dom === CLUB),
    initiale = x.date,
    total = m.saison.matchs.length;
  assert.equal(reports.reporter(m, x, reports.MOTIFS[0]), true);
  assert.ok(x.date > initiale);
  assert.equal(m.saison.matchs.length, total);
  for (const y of m.saison.matchs)
    if (y !== x && [y.dom, y.ext].some((c) => c === x.dom || c === x.ext))
      assert.ok(Math.abs(instant(y) - instant(x)) >= REPOS_MINIMAL);
  const relu = relire(copie(m));
  assert.equal(relu.saison.parId.get(x.id).date, x.date);
  assert.equal(relu.reports[x.id].initiale, initiale);
  const joue = m.saison.matchs.find((y) => y.score);
  if (joue) assert.equal(reports.reporter(m, joue, reports.MOTIFS[0]), false);
});

test('report impossible : le match reste à sa date, noté non résolu, sans score inventé', () => {
  const m = relire(socle),
    x = m.saison.matchs.find((y) => !y.score && !y.fixe && y.date > ajouterJours(m.date, 5)),
    date = x.date;
  m.annee -= 1; // plus aucun créneau avant la fin de « saison »
  assert.equal(reports.reporter(m, x, reports.MOTIFS[0]), false);
  assert.equal(x.date, date);
  assert.equal(x.score ?? null, null);
  assert.equal(m.reports[x.id].nonResolu, true);
});

test('plan à trois saisons : un seul par saison, aucune opération de marché à la réponse', () => {
  const m = relire(socle);
  assert.ok(m.projet);
  const messages = m.messages.length,
    mouvements = m.transferts.length,
    budget = m.clubs.get(CLUB).fin.budget;
  projet.proposer(m);
  assert.equal(m.messages.length, messages);
  projet.repondre(m, { reponse: 'accepter' });
  assert.equal(m.projet.etat, 'accepte');
  assert.equal(m.transferts.length, mouvements);
  assert.equal(m.clubs.get(CLUB).fin.budget, budget);
  assert.throws(() => projet.repondre(m, { choix: 'autre' }));
});

test('analyste, rotation : lisibles sans muter la partie ni le onze', () => {
  const m = relire(socle),
    avant = copie(m),
    x = m.saison.matchs.find((y) => !y.score && (y.dom === CLUB || y.ext === CLUB)),
    r = analyste.rapport(m, x.dom === CLUB ? x.ext : x.dom);
  assert.ok(Array.isArray(r.faits) && Array.isArray(r.inconnues));
  assert.ok(rotation.conseils(m, 4).length > 0);
  assert.equal(copie(m), avant);
});

test('staff : une seule approche à la fois, départ sans double emploi', () => {
  const m = relire(socle);
  const s = personnel.equipe(m);
  s.approche = null;
  assert.ok(personnel.approcher(m, 1));
  assert.equal(personnel.approcher(m, 1), null);
  const id = s.approche.id;
  personnel.laisser(m);
  assert.equal(s.approche, null);
  assert.ok(!s.membres.some((p) => p.id === id));
  personnel.laisser(m);
  assert.equal(s.anciens.length, 1);
});

test('entraîneur de l’année : jamais sans nom, même sans fiche', () => {
  const m = jusque(relire(socle), '2027-03-15');
  m.profils = new Map();
  const finals = Object.fromEntries(Object.keys(m.divisions).map((l) => [l, classementDe(m, l).map((x) => x.clubId)]));
  const l = coachsDesChampionnats(m, finals);
  assert.ok(l.length > 0);
  assert.ok(l.every((x) => x.nom));
});
