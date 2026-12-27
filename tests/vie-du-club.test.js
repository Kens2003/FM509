/** Prêts, temps de jeu, centre de formation, mandats, direction, cours des joueurs, pronostics : ce qui les relie. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { attentes } from '../src/carriere/attentes.js';
import * as direction from '../src/carriere/direction.js';
import * as formation from '../src/carriere/formation.js';
import { valeurDe } from '../src/carriere/joueurs.js';
import * as mandats from '../src/carriere/mandats.js';
import { Monde } from '../src/carriere/monde.js';
import { relever } from '../src/carriere/presse/faits.js';
import { relationAvec } from '../src/carriere/presse/relations.js';
import { cout, PARTS, partAccueil, partProprietaire } from '../src/carriere/prets.js';
import { pronostic } from '../src/carriere/pronostics.js';
import * as temps from '../src/carriere/tempsDeJeu.js';
import * as transit from '../src/carriere/transit.js';
import { reviser } from '../src/carriere/valeurs.js';
import { FORMATIONS, formationActuelle } from '../src/tactique/formations.js';

let commun, m;
before(async () => {
  commun = await preparer();
  m = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: CLUB });
  while (m.date < '2026-10-20') passerUnJour(m);
});
const copie = () => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
const cibleDe = (w) =>
  [...w.joueurs.values()].find((j) => j.clubId && j.clubId !== w.moi && !mandats.refus(w, { joueurId: j.id }));

test('prêts : la part affichée et la part enregistrée se répondent, sans centime perdu', () => {
  for (const p of PARTS) assert.equal(partAccueil({ part: partProprietaire(p / 100) }), p);
  const x = cout({ salaire: 520_000_00, accueil: 70, frais: 120_000_00, semaines: 26 });
  assert.deepEqual(
    [x.accueil.semaine, x.proprietaire.semaine, x.accueil.total, x.proprietaire.total, x.proprietaire.recu],
    [7_000_00, 3_000_00, 302_000_00, 78_000_00, 120_000_00],
  );
});

test('temps de jeu : blessé ou suspendu, un match ne compte pas ; une promesse tenue rapproche, rompue éloigne', () => {
  const w = copie(),
    [j, k] = w.effectif(w.moi).filter((x) => !x.blessure && !x.suivi?.promesse && x.poste !== 'GK'),
    x = { date: w.date, comp: w.clubs.get(w.moi).ligue };
  j.suivi = k.suivi = null;
  j.blessure = { type: 'x', gravite: 20, debut: w.date, fin: '2026-12-01' };
  temps.apresMatch(w, x, new Map());
  assert.equal(j.suivi, null);
  j.blessure = null;
  j.suivi = { matchs: [] };
  k.suivi = { matchs: [] };
  temps.promettre(w, j);
  temps.promettre(w, k);
  const avant = [relationAvec(w, j.id), relationAvec(w, k.id)];
  for (let i = 0; i < 3; i++) temps.apresMatch(w, x, new Map([[j.id, { minutes: 90, debut: 0 }]]));
  assert.ok(relationAvec(w, j.id) > avant[0]);
  assert.ok(relationAvec(w, k.id) < avant[1]);
  assert.equal(j.suivi.promesse, null);
  assert.equal(k.suivi.promesse, null);
});

test('centre : un joueur écarté quitte le groupe, la presse en parle, et il revient après rechargement', () => {
  const w = copie(),
    j = w.effectif(w.moi).find((x) => x.poste !== 'GK' && !formation.refusEnvoi(w, x.id, 'comportement'));
  formation.envoyer(w, j.id, 'comportement');
  assert.ok(!w.effectif(w.moi).includes(j));
  assert.ok(w.jeunesDe(w.moi).includes(j));
  assert.ok(relever(w).some((f) => f.s === 'ecarte' && f.v.j === j.id));
  const r = new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) });
  assert.equal(r.joueurs.get(j.id).equipe, 'jeunes');
  formation.revenir(r, j.id);
  assert.ok(r.effectif(r.moi).some((x) => x.id === j.id));
  assert.throws(() => formation.revenir(r, j.id));
});

test('centre : l’équipe des jeunes joue pour de vrai, et chaque joueur n’y est qu’une fois', () => {
  const v = formation.vue(m),
    l = m.jeunesDe(m.moi).map((j) => j.id);
  assert.ok(v && l.length >= 11);
  assert.equal(new Set(l).size, l.length);
  assert.ok(!m.effectif(m.moi).some((j) => l.includes(j.id)));
});

test('mandats : le directeur sportif respecte ses limites et ne suit pas deux fois un joueur', () => {
  const w = copie(),
    j = cibleDe(w),
    x = { joueurId: j.id, montant: 1e9, maximum: 1.2e9, salaire: 1e8, ans: 4 };
  assert.ok(mandats.refus(w, { ...x, maximum: 5e8 }));
  assert.ok(mandats.refus(w, { ...x, montant: -1 }));
  assert.ok(mandats.refus(w, { ...x, ans: 9 }));
  assert.equal(mandats.garanti(x), 1e9 + 4e8);
  mandats.confier(w, x);
  assert.throws(() => mandats.confier(w, x));
});

test('direction : une demande à la fois, une réponse motivée, et l’argent change vraiment de poche', () => {
  const w = copie(),
    f = () => w.clubs.get(w.moi).fin,
    avant = f().budget;
  assert.ok(direction.refus(w, { usage: 'transferts', raison: 'renfort', montant: 1e9, minimum: 2e9 }));
  direction.demander(w, { usage: 'transferts', raison: 'renfort', montant: 5e8 });
  assert.throws(() => direction.demander(w, { usage: 'transferts', raison: 'titre', montant: 5e8 }));
  w.date = w.demandes[0].reponseLe;
  direction.jour(w);
  const d = w.demandes[0];
  assert.ok(['accorde', 'partiel', 'refuse'].includes(d.etat) && d.motif);
  assert.equal(f().budget - avant, d.accorde);
});

test('direction : selon les moyens et les résultats, elle accepte, aide en partie, propose une vente ou refuse', () => {
  const w = copie(),
    vus = new Set();
  for (const id of Object.values(w.divisions).flat().slice(0, 60))
    for (const part of [0.01, 0.12]) {
      Object.assign(w, { moi: id, demandes: [], date: '2026-10-20' });
      const f = w.clubs.get(id).fin,
        { budget, plafond } = f;
      direction.demander(w, { usage: 'transferts', raison: 'renfort', montant: Math.round(f.revenus * part) });
      const [d] = w.demandes;
      w.date = d.reponseLe;
      direction.jour(w);
      vus.add(d.piste ? 'piste' : d.etat);
      assert.ok(f.budget <= Math.max(budget, f.caisse), `${id} dépense de l’argent déjà promis`);
      Object.assign(f, { budget, plafond });
    }
  for (const k of ['accorde', 'partiel', 'piste']) assert.ok(vus.has(k), k);
});

test('transit : le lendemain dans le même pays, deux ou trois jours depuis l’étranger', () => {
  const w = copie(),
    j = w.effectif(w.moi)[0],
    ici = [...w.clubs.values()].find((c) => c.id !== w.moi && w.paysDuClub(c.id) === w.paysDuClub(w.moi)).id,
    loin = [...w.clubs.values()].find((c) => w.paysDuClub(c.id) !== w.paysDuClub(w.moi)).id;
  transit.partir(w, j, ici);
  assert.equal(j.transit.disponible, '2026-10-21');
  transit.partir(w, j, loin);
  assert.ok(['2026-10-22', '2026-10-23'].includes(j.transit.disponible));
  assert.ok(transit.etat(j, w.date).nom);
});

test('cours : jouer fait monter la valeur, disparaître la fait baisser, dans des limites sages', () => {
  const w = copie(),
    [a, b] = w.effectif(w.moi).filter((j) => !j.blessure && j.moy > 78);
  for (const j of [a, b]) Object.assign(j, { cote: 1, cours: [0, 0, 0, 5, 0], matchsEquipe: 5, forme: 56 });
  Object.assign(a, { minutes: 450, forme: 75 });
  b.minutes = 0;
  const v = [a, b].map((j) => valeurDe(j, w.date));
  reviser(w);
  assert.ok(valeurDe(a, w.date) > v[0] && valeurDe(a, w.date) < v[0] * 1.05);
  assert.ok(valeurDe(b, w.date) < v[1] && valeurDe(b, w.date) > v[1] * 0.95);
});

test('pronostics : les chances de titre font un, et les lire ne change rien au monde', () => {
  const avant = JSON.stringify(m.enregistrer()),
    p = pronostic(m, m.clubs.get(m.moi).ligue),
    t = Object.values(p).reduce((s, x) => s + x.titre, 0);
  assert.ok(Math.abs(t - 1) < 0.02, `${t}`);
  assert.deepEqual(pronostic(m, m.clubs.get(m.moi).ligue), p);
  assert.equal(JSON.stringify(m.enregistrer()), avant);
});

test('attentes : une conférence ouverte retient le calendrier, puis le libère', async () => {
  const P = await import('../src/carriere/presse/entretien.js'),
    w = copie(),
    e = P.inviter(w, { genre: 'point' });
  assert.ok(attentes(w).some((x) => x.type === 'presse' && x.id === e.id));
  P.decider(w, { id: e.id, choix: 'refuser' });
  assert.ok(!attentes(w).some((x) => x.type === 'presse'));
});

test('formations : trente-sept, le 4-6-0 devient un 4-3-3 sans avant-centre, et une ancienne carrière s’ouvre', () => {
  assert.equal(Object.keys(FORMATIONS).length, 37);
  assert.ok(!FORMATIONS['4-6-0'] && FORMATIONS[formationActuelle('4-6-0')]);
  const etat = JSON.parse(JSON.stringify(m.enregistrer()));
  Object.values(etat.clubs)[0].coach.formation = '4-6-0';
  const w = new Monde({ ...commun, etat });
  for (const c of w.clubs.values()) assert.ok(FORMATIONS[c.coach.formation], c.coach.formation);
});

test('références : les notes demandées sont là', () => {
  const note = (nom) => [...m.joueurs.values()].filter((j) => j.nom.includes(nom)).map((j) => j.moy);
  assert.ok(note('Kvaratskhelia').includes(91) && note('Dembélé').some((n) => n >= 92), 'Paris');
});
