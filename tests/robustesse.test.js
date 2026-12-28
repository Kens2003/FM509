import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFinances, echeancier, liberer, payer, reserver, verifierFinances } from '../src/carriere/finances.js';
import { anniversaire } from '../src/carriere/finances.js';
import { deplacerAnnee, Monde } from '../src/carriere/monde.js';
import { DEFAUT, reglementDe } from '../src/carriere/reglements.js';
import { Porteur } from '../src/moteur/porteur.js';
import { classer } from '../src/saison/classement.js';
import { preparer } from '../outils/saisonControle.js';
import { CLES_ATTRIBUTS } from '../src/donnees/configuration/attributs.js';

const jour = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
const ecart = (a, b) => Math.abs(new Date(a) - new Date(b)) / 86_400_000;

test('calendrier sportif : même jour de semaine, sans dérive sur trente saisons', () => {
  for (const d of ['2026-08-21', '2027-05-30', '2027-01-01', '2028-02-29'])
    for (let n = 1; n <= 30; n++) {
      const x = deplacerAnnee(d, n);
      assert.equal(jour(x), jour(d), `${d} + ${n}`);
      assert.ok(ecart(x, anniversaire(d, n)) <= 3, `${d} + ${n} : ${x}`);
    }
  assert.equal(anniversaire('2026-06-30', 10), '2036-06-30', 'une échéance civile ne bouge pas');
});

test('finances : les montants et versements invalides sont refusés sans rien modifier', () => {
  const f = creerFinances('X', null, 0, 65),
    avant = structuredClone(f);
  for (const v of [-1, NaN, Infinity]) assert.throws(() => reserver(f, v));
  assert.throws(() => liberer(f, -5));
  for (const n of [0, -2, 1.5, NaN]) assert.throws(() => echeancier(1000, n), /versements/);
  assert.throws(() => echeancier(-1000, 2));
  assert.throws(() => payer(f, null, 1000, '2026-07-01', 0));
  assert.deepEqual(f, avant);
  verifierFinances(f, 'X');
  assert.throws(() => verifierFinances({ ...f, engage: -1 }, 'X'), /endommagée/);
  assert.throws(() => verifierFinances({ ...f, budget: null }, 'X'), /endommagée/);
});

test('règlement : surcharges par pays, championnat et saison, la plus précise l’emporte', () => {
  assert.deepEqual(reglementDe({ pays: 'FRA', saison: 2026 }), DEFAUT);
  const s = {
    pays: { FRA: { prets: { sens: 8 } } },
    associations: { UEFA: { maillots: 2 } },
    competitions: { L00005: { prets: { sens: 7 } } },
    saisons: { 2030: { maillots: 4 } },
  };
  const r = reglementDe({ pays: 'FRA', competition: 'L00005', saison: 2030 }, s);
  assert.equal(r.prets.sens, 7);
  assert.equal(r.prets.entreDeux, 3);
  assert.equal(r.maillots, 4);
  assert.equal(reglementDe({ pays: 'ESP' }, s).maillots, 2);
});

const match = (dom, ext, score, faits = []) => ({ dom, ext, score, date: '2026-09-01', brut: { score, faits } });

test('départage : le fair-play passe avant l’ordre de la liste', () => {
  const l = [match('A', 'B', [1, 1], [{ type: 'red', camp: 0 }]), match('B', 'A', [0, 0])];
  const c = classer(['A', 'B'], l, { departage: ['points', 'fair-play'] });
  assert.deepEqual(
    c.map((x) => x.clubId),
    ['B', 'A'],
  );
});

test('départage : le tirage au sort ne tranche qu’à la fin, et toujours de la même façon', () => {
  const l = ['A', 'B', 'C', 'D'].flatMap((a) =>
    ['A', 'B', 'C', 'D'].filter((b) => b !== a).map((b) => match(a, b, [1, 1])),
  );
  const ordre = (matchs) =>
    classer(['A', 'B', 'C', 'D'], matchs, { departage: ['points', 'tirage au sort'] }).map((x) => x.clubId);
  const fin = ordre(l);
  assert.deepEqual(ordre(l), fin);
  assert.deepEqual(ordre([...l.slice(0, -1), { ...l.at(-1), score: null }]).length, 4);
});

test('Nico Paz : un créateur, qui n’est plus le tireur de penaltys d’office', async () => {
  const d = await preparer();
  const note = (m, k) => m.joueurs.get('P00003870').notes[CLES_ATTRIBUTS.indexOf(k)];
  const neuf = new Monde({ ...d, graine: 1, date: '2026-07-01' });
  assert.equal(note(neuf, 'finition'), 70);
  assert.equal(note(neuf, 'penaltys'), 74);
  /* une carrière commencée avant la correction avait ses notes enregistrées */
  const j = neuf.joueurs.get('P00003870');
  j.notes = [...j.notes];
  j.notes[CLES_ATTRIBUTS.indexOf('finition')] = 80;
  const ancien = neuf.enregistrer();
  delete ancien.retouches;
  const repris = new Monde({ ...d, date: ancien.date, moi: ancien.moi, etat: ancien });
  assert.equal(note(repris, 'finition'), 70);
});

test('sauvegarde : l’état suit l’écriture durable, et signale un échec', async () => {
  let echouer = false;
  const table = {
    put() {},
    delete() {},
    getAllKeys: () => requete([]),
    getAll: () => requete([]),
    get: () => requete(undefined),
  };
  function requete(result) {
    const r = { result };
    queueMicrotask(() => r.onsuccess?.());
    return r;
  }
  const db = {
    transaction() {
      const t = { objectStore: () => table, error: new Error('plein') };
      setTimeout(() => (echouer ? t.onerror?.() : t.oncomplete?.()), 5);
      return t;
    },
  };
  globalThis.indexedDB = { open: () => requete(db) };
  const S = await import('../src/interface/noyau/stockage.js');
  await S.preparerStockage();
  S.stockage.ecrire('carriere.a', '1');
  assert.equal(S.etatEcriture(), 'cours');
  await S.ecrituresFinies();
  assert.equal(S.etatEcriture(), 'ok');
  echouer = true;
  const erreur = console.error;
  console.error = () => {};
  S.stockage.ecrire('carriere.a', '2');
  await S.ecrituresFinies();
  console.error = erreur;
  assert.equal(S.etatEcriture(), 'echec');
  echouer = false;
  S.stockage.ecrire('carriere.a', '3');
  await S.ecrituresFinies();
  assert.equal(S.etatEcriture(), 'ok');
  delete globalThis.indexedDB;
});

test('relance : une passe sûre vers l’avant l’emporte sur la passe entre défenseurs', () => {
  const Relance = Porteur(class {}),
    moteur = new Relance(),
    passe = (kind, X, P = 0.8) => ({ type: 'pass', m: { kind }, X, P, note: 1 });
  const options = (cible) => [passe('CB', 30), cible, { type: 'hold', note: 1 }];
  const S = options(passe('W', 55));
  moteur.relancer({ kind: 'CB' }, { bx: 30 }, S);
  assert.ok(S[1].note > 1 && S[0].note < 1 && S[2].note < 1);
  /* sans solution sûre, la défense fait tourner comme avant */
  const bouche = options(passe('W', 55, 0.3));
  moteur.relancer({ kind: 'CB' }, { bx: 30 }, bouche);
  assert.deepEqual(
    bouche.map((o) => o.note),
    [1, 1, 1],
  );
});
