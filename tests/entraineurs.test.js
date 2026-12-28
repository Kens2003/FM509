/** Entraîneurs : jugement à plusieurs facteurs, départ, intérim, candidats, poste du manager humain, sauvegarde. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as B from '../src/carriere/banc.js';
import * as C from '../src/carriere/confiance.js';
import { decliner, ouverts } from '../src/carriere/manager/emplois.js';
import { relever } from '../src/carriere/presse/faits.js';

let commun, m;
before(async () => {
  commun = await preparer();
  m = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: CLUB });
  while (m.date < '2026-11-10') passerUnJour(m);
});
const relire = (w) => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) });
const copie = () => relire(m);
const avancer = (w, n) => {
  for (let k = 0; k < n; k++) passerUnJour(w);
};
const autres = (w) => [...w.clubs.values()].filter((c) => c.ligue && c.id !== w.moi && !c.interim);
const valeur = (w, c, cle) => C.elements(w, c).l.find((x) => x.cle === cle)?.v ?? 0;
/** Notre club au bord du gouffre, toutes conditions réunies. */
const enDanger = (w, confiance = 8) => {
  const s = w.clubs.get(w.moi).siege;
  Object.assign(s, { confiance, alerte: '2026-09-20', depuis: '2026-01-01', v: 1, n: 2, d: 9 });
  return s;
};

test('le jugement pèse de nombreux éléments, et chaque direction les pèse autrement', () => {
  const w = copie(),
    cles = new Set(autres(w).flatMap((c) => C.elements(w, c).l.map((x) => x.cle)));
  for (const k of ['classement', 'forme', 'serie', 'reputation', 'jeunes', 'anciennete']) assert.ok(cles.has(k), k);
  assert.equal(new Set(autres(w).map((c) => C.caractere(w, c))).size, 7);
  const c = autres(w)[0],
    avant = C.elements(w, c).l.reduce((s, x) => s + x.v, 0);
  c.siege.echecs = 2;
  c.siege.conflit = 8;
  assert.ok(C.elements(w, c).l.reduce((s, x) => s + x.v, 0) < avant - 12);
  c.siege.titres = 2;
  assert.ok(valeur(w, c, 'trophees') > 0);
  const deja = valeur(w, c, 'blessures');
  for (const j of w.effectif(c.id).slice(0, 7)) j.blessure ??= { type: 'Cuisse', gravite: 30, debut: w.date };
  assert.ok(valeur(w, c, 'blessures') > deja, 'une infirmerie pleine excuse en partie');
});

test('entraîneur performant : confiance élevée. En difficulté : confiance basse, sans départ immédiat', () => {
  const l = autres(m)
    .map((c) => ({ c, ecart: c.bilan ? c.bilan.attendu - c.bilan.rang : 0 }))
    .sort((a, b) => b.ecart - a.ecart);
  const moyenne = (x) => x.reduce((s, y) => s + y.c.siege.confiance, 0) / x.length;
  assert.ok(moyenne(l.slice(0, 15)) > moyenne(l.slice(-15)) + 25);
  /* deux défaites ne suffisent jamais : il faut des matchs, une alerte, du temps */
  for (const x of m.journal.filter((y) => y.type === 'banc-depart')) {
    const p = m.clubs.get(x.clubId).bancs.find((y) => y.fin === x.date);
    assert.ok(p.v + p.n + p.d >= 6, `${x.clubId} : ${p.v + p.n + p.d} matchs`);
    assert.ok(x.motif);
  }
});

test('licenciement, intérim, candidats comparés, nomination, historique', () => {
  const w = copie(),
    c = autres(w).find((x) => C.caractere(w, x) === 'exigeante'),
    ancien = c.coach.id;
  Object.assign(c.siege, { confiance: 5, alerte: '2026-09-01', depuis: '2026-01-01', v: 1, d: 10 });
  for (let k = 0; k < 40 && !c.interim; k++) {
    c.siege.confiance = Math.min(c.siege.confiance, 6);
    passerUnJour(w);
  }
  assert.ok(c.interim, 'aucun départ');
  assert.equal(c.coach.id[0], 'I');
  const l = c.interim.candidats;
  assert.ok(l.length >= 3);
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);
  for (const x of l) assert.ok(x.atout && x.salaire > 0 && x.formation && x.id !== ancien);
  /* la sauvegarde garde l'intérim et ses candidats */
  assert.deepEqual(relire(w).clubs.get(c.id).interim, c.interim);
  const r = relire(w).clubs.get(c.id);
  avancer(w, 24);
  assert.equal(c.interim, null);
  assert.ok(l.some((x) => x.id === c.coach.id));
  assert.equal(c.bancs.at(-1).id, ancien);
  assert.ok(c.contratCoach.fin > w.date);
  assert.ok(c.siege.confiance > 50, 'le nouvel entraîneur repart avec du crédit');
  assert.ok(r.bancs.length);
});

test('mis sous pression, un entraîneur souple change de système', () => {
  const w = copie(),
    c = autres(w).find((x) => x.coach.souplesse > 55 && x.coach.variante !== x.coach.formation && !x.siege.alerte);
  Object.assign(c.siege, { confiance: 22, depuis: '2026-01-01', d: 9 });
  const avant = c.coach.formation;
  for (let k = 0; k < 8 && !c.siege.alerte; k++) passerUnJour(w);
  assert.ok(c.siege.alerte);
  assert.notEqual(c.coach.formation, avant);
  assert.match(c.coach.motif, /Système revu/);
});

test('manager humain : avertissement, réunion qui attend une réponse, échéance tenue', () => {
  const w = copie(),
    s = enDanger(w, 20),
    c = w.clubs.get(w.moi);
  for (let k = 0; k < 8 && !w.messages.some((x) => x.decision?.reunion); k++) {
    s.confiance = Math.min(s.confiance, 20);
    passerUnJour(w);
  }
  const x = w.messages.find((y) => y.decision?.reunion);
  assert.ok(x?.decision.bloquante);
  assert.ok(relever(w).some((f) => f.s === 'pression'));
  B.repondreReunion(w, 'plan');
  x.decision.reponse = 'plan';
  assert.ok(s.sursis.points >= 2 && s.sursis.points <= 15);
  assert.ok(relever(w).some((f) => f.s === 'sursis'));
  s.sursis.points = 0;
  passerUnJour(w);
  assert.equal(s.sursis, null);
  assert.ok(s.confiance > 20);
  assert.equal(w.moi, c.id);
});

test('échéance manquée : licenciement, puis la carrière continue avec d’autres clubs', () => {
  const w = copie(),
    s = enDanger(w),
    c = w.clubs.get(w.moi);
  s.sursis = { points: 40, matchs: 1, depuis: '2026-09-01' };
  passerUnJour(w);
  assert.equal(w.moi, null);
  assert.equal(w.poste.historique.at(-1).motif, 'licencie');
  assert.ok(c.interim && c.coach.id !== 'moi');
  assert.match(w.messages[0].objet + w.messages[1]?.objet, /met fin à votre contrat|propose son banc/);
  assert.ok(w.messages.every((y) => !y.decision?.bloquante || y.decision.reponse));
  /* sans club, le temps passe et une proposition finit toujours par arriver */
  let offre = null;
  for (let k = 0; k < 75 && !offre; k++) {
    passerUnJour(w);
    offre = w.messages.find((y) => y.decision?.poste && !y.decision.reponse);
  }
  assert.ok(offre, 'aucune proposition');
  assert.notEqual(offre.decision.poste, c.id);
  B.changerDeClub(w, offre.decision.poste);
  assert.equal(w.moi, offre.decision.poste);
  assert.equal(w.clubs.get(w.moi).coach.id, 'moi');
  assert.equal(w.poste.contrat.clubId, w.moi);
  assert.equal(w.objectifs?.clubId, w.moi);
  avancer(w, 20);
  assert.ok(w.clubs.get(c.id).coach.id !== 'moi');
});

test('candidater : trois au plus, une seule par club, réponse datée', () => {
  const w = copie();
  /* le diplôme Pro ouvre tous les bancs : ici, seul le nombre de candidatures compte */
  w.carriere.personne.diplome = 'PRO';
  B.demissionner(w);
  assert.equal(w.moi, null);
  assert.equal(w.poste.historique.at(-1).motif, 'demission');
  const libres = autres(w).slice(0, 4);
  for (const c of libres) B.separer(w, c, 'un essai');
  for (const c of libres) c.interim.jusque = '2026-12-20';
  /* un club qui nous a déjà écrit n'attend pas de candidature : on décline d'abord */
  for (const d of ouverts(w)) decliner(w, d.id);
  assert.ok(B.postesOuverts(w).length >= 4);
  for (const c of libres.slice(0, 3)) B.postuler(w, c.id);
  assert.throws(() => B.postuler(w, libres[0].id), /déjà envoyée/);
  assert.throws(() => B.postuler(w, libres[3].id), /Trois candidatures/);
  const r = relire(w);
  avancer(r, 4);
  assert.ok(r.poste.candidatures.slice(0, 3).every((x) => x.reponse));
});

test('un défi protège le poste jusqu’à son terme', () => {
  const w = copie();
  w.defi = { id: 'sommets', debut: w.date, annee: w.annee, statut: 'encours' };
  const s = enDanger(w);
  s.sursis = { points: 40, matchs: 1, depuis: '2026-09-01' };
  passerUnJour(w);
  assert.equal(w.moi, CLUB);
  assert.throws(() => B.demissionner(w), /défi/);
});

test('ancienne sauvegarde : le siège, le contrat et le parcours se créent seuls', () => {
  const etat = JSON.parse(JSON.stringify(m.enregistrer()));
  delete etat.poste;
  for (const c of Object.values(etat.clubs)) for (const k of ['siege', 'bancs', 'contratCoach']) delete c[k];
  const w = new Monde({ ...commun, etat });
  assert.equal(w.poste.contrat.clubId, CLUB);
  avancer(w, 10);
  assert.equal(w.moi, CLUB);
  assert.ok(w.clubs.get(CLUB).siege.confiance > 40);
});
