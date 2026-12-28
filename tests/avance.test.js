/** Longue avance : destinations, dates limites, arrêts obligatoires et choisis, reprise, et même monde qu'au clic. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { preparer } from '../outils/saisonControle.js';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import * as A from '../src/carriere/avance.js';
import { ALERTES, ALERTES_DEFAUT, clePreference } from '../src/carriere/alertes.js';
import * as B from '../src/carriere/banc.js';
import * as M from '../src/carriere/manager/index.js';
import { Monde } from '../src/carriere/monde.js';
import * as N from '../src/carriere/negociations.js';
import { decider } from '../src/carriere/presse/entretien.js';
import { attentes } from '../src/carriere/attentes.js';
import { joursEntre } from '../src/donnees/services/calculAge.js';

const memoire = new Map();
globalThis.localStorage = {
  getItem: (k) => memoire.get(k) ?? null,
  setItem: (k, v) => void memoire.set(k, String(v)),
  removeItem: (k) => void memoire.delete(k),
};
const { cataloguer } = await import('../src/interface/sources/base.js');
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const { valider, regler, preferences } = await import('../src/interface/noyau/preferences.js');

const JERRY = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'aucun' },
  },
  MARSEILLE = 'C000096',
  MUETTES = Object.fromEntries(Object.keys(ALERTES).map((k) => [k, false]));
let commun, raccord, sansClub, enClub;
const copie = (w) => JSON.parse(JSON.stringify(w.enregistrer())),
  ouvrir = (etat) => new Monde({ ...commun, etat: structuredClone(etat) }),
  creer = (moi, x = {}) => new Monde({ ...commun, graine: 509, date: '2026-07-01', moi, personne: { ...JERRY, ...x } });
before(async () => {
  commun = await preparer();
  const base = await ouvrirBase();
  raccord = {
    base,
    catalogue: await cataloguer(base),
    profils: JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8')),
  };
  sansClub = copie(creer(undefined));
  enClub = copie(creer(MARSEILLE, { diplome: 'PRO' }));
});

/** Ce que ferait un joueur pressé, toujours de la même façon : jouer, refuser, déléguer. */
function traiter(m) {
  if (m.matchDuJour) m.simuler(m.matchDuJour);
  for (let k = 0; k < 30; k++) {
    const [a] = attentes(m);
    if (!a) return;
    if (a.type === 'offre') N.repondre(m, { id: a.id, choix: 'refuser' });
    else if (a.type === 'presse') decider(m, { id: a.id, choix: 'refuser' });
    else throw new Error(`décision inattendue : ${a.raison}`);
  }
}
/** Suit une cible jusqu'à un arrêt, comme la source, sans écran. */
function suivre(m, c, alertes = ALERTES_DEFAUT) {
  c.repere = m.compteur;
  let fin = A.arret(m, c, alertes, { depart: true });
  for (let k = 0; !fin && k < 3000; k++) {
    A.avancerTrajet(m, c);
    fin = A.arret(m, c, alertes);
  }
  assert.ok(fin, 'le trajet se termine');
  A.retenir(m, c);
  return fin;
}

test('dates : fin de mois, année bissextile, date passée, date inexistante, aujourd’hui sans aucun jour', () => {
  const m = ouvrir(sansClub),
    mois = (d) => {
      m.date = d;
      return A.destinations(m).find((x) => x.id === 'mois').date;
    };
  assert.equal(mois('2027-01-31'), '2027-02-28');
  assert.equal(mois('2028-01-31'), '2028-02-29');
  assert.equal(mois('2028-02-29'), '2028-03-29');
  assert.equal(mois('2026-12-31'), '2027-01-31');
  m.date = '2026-07-01';
  assert.match(A.refusDate(m, '2026-06-30'), /passée/);
  for (const d of ['', null, '2027-02-29', '2026-13-01', 'demain']) assert.match(A.refusDate(m, d), /n’existe pas/, d);
  assert.match(A.refusDate(m, '2060-01-01'), /moins de 3 ans/);
  assert.equal(A.refusDate(m, '2028-02-29'), null);
  const avant = JSON.stringify(m.enregistrer()),
    c = A.viser(m, 'date', '2026-07-01');
  assert.equal(suivre(m, c).type, 'arrivee');
  assert.equal(c.jours, 0);
  assert.equal(JSON.stringify(m.enregistrer()), avant, 'aujourd’hui ne consomme rien');
  assert.throws(() => A.viser(m, 'date', '2026-06-30'), /passée/);
  assert.equal(joursEntre('2026-07-01', '2026-10-01'), 92);
});

test('destinations : fermées sans club ou sans diplôme en cours, avec une raison et un raccourci', () => {
  const lire = (m) => Object.fromEntries(A.destinations(m).map((d) => [d.id, d])),
    seul = ouvrir(sansClub),
    d = lire(seul);
  for (const id of ['jour', 'semaine', 'mois', 'date']) assert.equal(d[id].raison, null, id);
  assert.equal(d.semaine.date, '2026-07-08');
  assert.match(d.match.raison, /pas de club/);
  assert.equal(d.match.raccourci.lien, 'emplois');
  assert.match(d.mercato.raison, /pas de club/);
  assert.match(d.diplome.raison, /Aucun diplôme/);
  assert.match(d.diplome.raccourci.lien, /formations/);
  assert.throws(() => A.viser(seul, 'match'), /pas de club/);
  /* un module n'est pas un diplôme */
  M.compte.operer(seul, { id: 'essai', nature: 'prime', montant: 5e6 });
  M.etudes.inscrire(seul, { id: 'tactique' });
  assert.match(lire(seul).diplome.raison, /Aucun diplôme/);
  const w = lire(ouvrir(enClub));
  assert.equal(w.match.raison, null);
  assert.equal(w.mercato.raison, null);
  assert.ok(w.mercato.date > '2026-07-01');
});

test('jusqu’au diplôme : la fin d’un module arrête sans confondre, puis le diplôme arrive', () => {
  const m = ouvrir(sansClub);
  M.compte.operer(m, { id: 'essai', nature: 'prime', montant: 5e6 });
  M.etudes.inscrire(m, { id: 'tactique' });
  M.etudes.inscrire(m, { id: 'C' });
  const c = A.viser(m, 'diplome'),
    a = suivre(m, c);
  assert.equal(a.type, 'alerte');
  assert.deepEqual([...new Set(a.evenements.map((x) => x.type))], ['formation']);
  assert.equal(m.carriere.personne.diplome, 'aucun');
  assert.ok(m.date < c.date);
  const b = suivre(m, c);
  assert.equal(b.type, 'arrivee');
  assert.equal(m.carriere.personne.diplome, 'C');
  assert.equal(m.date, '2026-10-01');
  /* alerte coupée : la destination choisie reste prioritaire et le module n'arrête plus */
  const n = ouvrir(sansClub);
  M.compte.operer(n, { id: 'essai', nature: 'prime', montant: 5e6 });
  M.etudes.inscrire(n, { id: 'tactique' });
  M.etudes.inscrire(n, { id: 'C' });
  assert.equal(suivre(n, A.viser(n, 'diplome'), MUETTES).type, 'arrivee');
  assert.equal(n.carriere.personne.diplome, 'C');
});

test('formation déplacée ou abandonnée : la date se suit, la disparition s’explique', () => {
  const m = ouvrir(sansClub);
  M.compte.operer(m, { id: 'essai', nature: 'prime', montant: 5e6 });
  M.etudes.inscrire(m, { id: 'C' });
  const c = A.viser(m, 'diplome'),
    x = m.carriere.etudes.enCours[0];
  x.fin = '2026-11-15';
  assert.equal(A.situer(m, c).date, '2026-11-15');
  m.carriere.etudes.enCours = [];
  const fin = suivre(m, c);
  assert.equal(fin.type, 'impossible');
  assert.match(fin.raison, /n’est plus en cours/);
  assert.equal(c.jours, 0);
});

test('jusqu’au prochain match : le jour de la rencontre, avant le coup d’envoi, même reportée ; annulé ou club quitté', () => {
  const m = ouvrir(enClub),
    c = A.viser(m, 'match'),
    x = m.saison.matchs.find((y) => y.id === c.matchId);
  let fin;
  do {
    traiter(m);
    fin = suivre(m, c);
  } while (fin.type !== 'arrivee');
  assert.equal(m.date, x.date);
  assert.equal(x.score ?? null, null, 'le match reste à jouer');
  assert.equal(m.matchDuJour.id, x.id);
  assert.ok(fin.evenements.some((e) => e.type === 'match'));
  /* reporté */
  const r = ouvrir(enClub),
    d = A.viser(r, 'match'),
    y = r.saison.matchs.find((z) => z.id === d.matchId);
  y.date = '2026-12-30';
  assert.equal(A.situer(r, d).date, '2026-12-30');
  r.saison.matchs = r.saison.matchs.filter((z) => z !== y);
  assert.match(A.situer(r, d).impossible, /plus au calendrier/);
  /* club quitté */
  const q = ouvrir(enClub),
    e = A.viser(q, 'match'),
    t = A.viser(q, 'date', '2026-09-01');
  B.demissionner(q);
  assert.match(A.situer(q, e).impossible, /changé de situation/);
  const club = A.obligations(q, t).find((o) => o.type === 'club');
  assert.match(club.texte, /ne dirigez plus/);
  A.retenir(q, t);
  assert.equal(
    A.obligations(q, t).some((o) => o.type === 'club'),
    false,
    'dit une seule fois',
  );
});

test('jusqu’au mercato : la prochaine ouverture, jour exact', () => {
  const m = ouvrir(enClub);
  m.date = '2026-12-20';
  const c = A.viser(m, 'mercato');
  assert.equal(c.date, m.horizon(m.moi).ouverture);
  assert.match(c.date, /^2027-01-0/);
  m.date = c.date;
  assert.equal(A.situer(m, c).atteinte, true);
  assert.equal(m.horizon(m.moi).ouvert, true);
});

test('arrêts obligatoires : jamais franchis, même toutes alertes coupées, et tous les faits du jour ensemble', () => {
  const m = ouvrir(enClub),
    c = A.viser(m, 'date', '2026-10-01');
  let matchs = 0;
  for (let k = 0; k < 200; k++) {
    const fin = suivre(m, c, MUETTES);
    if (fin.type === 'arrivee') break;
    assert.equal(fin.type, 'obligatoire');
    if (m.matchDuJour) matchs++;
    /* sans réponse, repartir ne bouge pas d'un jour */
    const jour = m.date;
    if (attentes(m).length || m.matchDuJour) {
      assert.equal(suivre(m, c, MUETTES).type, 'obligatoire');
      assert.equal(m.date, jour);
    }
    traiter(m);
  }
  assert.equal(m.date, '2026-10-01');
  assert.equal(c.jours, 92);
  assert.ok(matchs >= 5, `${matchs} matchs, tous arrêtés`);
  /* deux nouvelles et un match le même jour */
  const w = ouvrir(enClub),
    d = A.viser(w, 'date', '2026-10-01');
  d.repere = w.compteur;
  w.messages.unshift(
    {
      ...{ id: `msg${++w.compteur}`, date: w.date, type: 'club', sujet: 'emploi' },
      objet: 'Un banc',
      lien: 'emplois/D1',
    },
    { ...{ id: `msg${++w.compteur}`, date: w.date, type: 'offre' }, objet: 'Une réponse', lien: 'offre/O1' },
  );
  const l = A.arret(w, d);
  assert.deepEqual(l.evenements.map((e) => [e.type, e.lien]).sort(), [
    ['emploi', 'emplois/D1'],
    ['transfert', 'offre/O1'],
  ]);
  A.retenir(w, d);
  assert.equal(A.arret(w, d), null, 'une nouvelle ne s’annonce qu’une fois');
});

test('dernier jour pour répondre : arrêt obligatoire une fois, et une seconde échéance n’est pas sautée', () => {
  const m = ouvrir(enClub),
    c = A.viser(m, 'date', '2026-10-01'),
    poser = (id, echeance) =>
      m.messages.unshift({
        ...{ id, date: m.date, type: 'staff', objet: id, corps: [], lu: false },
        decision: { options: [{ id: 'oui', nom: 'Oui' }], reponse: null, echeance },
      });
  poser('msg1', m.date);
  const a = A.arret(m, c, MUETTES);
  assert.equal(a.type, 'obligatoire');
  assert.match(a.evenements[0].texte, /Dernier jour/);
  A.retenir(m, c);
  assert.equal(A.arret(m, c, MUETTES), null);
  poser('msg2', m.date);
  assert.deepEqual(
    A.arret(m, c, MUETTES).evenements.map((x) => x.id),
    ['fin-msg2'],
  );
});

/* ---------- Même monde qu'au clic ---------- */
test('1er juillet au 1er octobre 2026 avec un club : 92 jours, interrompus en août, exactement le monde du clic par clic', () => {
  const clic = ouvrir(enClub);
  while (clic.date < '2026-10-01') {
    traiter(clic);
    A.pas(clic);
  }
  const loin = ouvrir(enClub),
    c = A.viser(loin, 'date', '2026-10-01'),
    aout = [];
  for (let k = 0; k < 300; k++) {
    /* l'arrêt et la cible passent par la sauvegarde à chaque reprise */
    const fin = suivre(loin, c);
    if (fin.type === 'arrivee') break;
    if (loin.date.startsWith('2026-08')) aout.push(fin.type);
    traiter(loin);
  }
  assert.ok(aout.length > 0, 'interrompu en août puis repris');
  assert.equal(c.jours, 92);
  assert.equal(loin.date, '2026-10-01');
  const x = copie(loin),
    y = copie(clic);
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) assert.deepEqual(x[k], y[k], k);
});

test(
  'changement de saison sans club : le calendrier continue, les transferts restent comptés',
  { timeout: 120000 },
  () => {
    const m = ouvrir(sansClub),
      c = A.viser(m, 'date', '2027-08-01');
    const fin = suivre(m, c, MUETTES);
    assert.equal(fin.type, 'arrivee');
    assert.equal(m.date, '2027-08-01');
    assert.equal(m.annee, 2027);
    assert.equal(c.jours, joursEntre('2026-07-01', '2027-08-01'));
    assert.ok(c.transferts > 0 && c.matchs > 1000);
    assert.ok(c.depenses > 0, 'le train de vie se voit');
  },
);

/* ---------- Par l'interface ---------- */
const partie = (etat, plus = {}) => ({
    ...{
      id: 'essai',
      date: '2026-07-01',
      saison: '2026-2027',
      tempsJeu: 0,
      clubId: null,
      manager: { ...JERRY, age: 36 },
    },
    donnees: { monde: structuredClone(etat), ...plus },
  }),
  relue = async (s) =>
    SourceCarriere.ouvrir({ ...partie(copie(s.monde), { trajet: structuredClone(s.trajet) }), date: s.date }, raccord);

test('pause, rechargement, reprise, arrêt : la cible se garde ou s’oublie, sans double départ', async () => {
  const s = await SourceCarriere.ouvrir(partie(sansClub), raccord),
    deux = [
      s.agir('voyager', { destination: 'date', date: '2026-10-01' }),
      s.agir('voyager', { destination: 'date', date: '2026-10-01' }),
    ];
  s.suivi = (v) => v.jours === 20 && s.interrompre('pause');
  const [a, b] = await Promise.all(deux);
  assert.equal(a, b, 'un double départ rend la même avance');
  assert.equal(a.type, 'pause');
  assert.equal(s.date, '2026-07-21');
  assert.equal(s.voyage.date, '2026-10-01');
  const r = await relue(s);
  assert.equal(r.date, '2026-07-21', 'rien ne repart tout seul');
  assert.equal(r.voyage.etat, 'pause');
  assert.equal(r.voyage.jours, 20);
  r.suivi = (v) => v.jours === 30 && r.interrompre('arreter');
  assert.equal((await r.agir('reprendre')).type, 'arreter');
  assert.equal(r.date, '2026-07-31', 'les jours passés restent');
  assert.equal(r.voyage, null);
  assert.match(r.refus('reprendre'), /pause/);
  /* l'autre partie va au bout */
  s.suivi = null;
  let fin;
  do fin = await s.agir('reprendre');
  while (fin.type === 'alerte');
  assert.equal(fin.type, 'arrivee');
  assert.equal(fin.voyage.jours, 92);
  assert.equal(s.trajet, null);
});

test('erreur en route : dernier jour validé annoncé, rien de l’état partiel n’est enregistré', async () => {
  const s = await SourceCarriere.ouvrir(partie(sansClub), raccord),
    jour = s.monde.jour.bind(s.monde),
    muet = console.error;
  s.monde.jour = () => {
    if (s.monde.date === '2026-07-05') throw new Error('panne');
    return jour();
  };
  console.error = () => {};
  try {
    await assert.rejects(s.agir('voyager', { destination: 'date', date: '2026-08-01' }), (e) => {
      assert.equal(e.valide, '2026-07-05');
      return /05\/07\/2026/.test(e.message);
    });
  } finally {
    console.error = muet;
  }
  assert.throws(() => s.sauvegarder(), /Dernier jour validé/);
  await assert.rejects(s.agir('avancer'), /Dernier jour validé/);
});

test('alertes : dix actives et deux coupées par défaut, réglables ; anciennes parties et trajets abîmés acceptés', async () => {
  assert.deepEqual(
    Object.keys(ALERTES).filter((k) => !ALERTES_DEFAUT[k]),
    ['resultats', 'actualites'],
  );
  const p = valider({ theme: 'sombre', arretBlessure: false, arretEmploi: 'non' });
  assert.equal(p.arretBlessure, false);
  assert.equal(p.arretEmploi, true, 'une valeur abîmée revient au réglage de départ');
  globalThis.document = { documentElement: { dataset: {} }, querySelector: () => null };
  regler(clePreference('emploi'), false);
  assert.equal(preferences.arretEmploi, false);
  assert.match(memoire.get('fm509.preferences') ?? [...memoire.values()].join(), /"arretEmploi":false/);
  regler(clePreference('emploi'), true);
  delete globalThis.document;
  for (const x of [undefined, null, 'x', {}, { genre: 'date', date: '2026-99-99' }])
    assert.equal(A.relireTrajet(x), null);
  const s = await SourceCarriere.ouvrir(partie(sansClub), raccord);
  assert.equal(s.voyage, null, 'une partie d’avant n’a pas de trajet');
});
