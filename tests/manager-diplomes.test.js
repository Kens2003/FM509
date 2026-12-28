/** Diplômes du manager : cinq niveaux, dix championnats, petits clubs figés pour la saison, aucun banc sans diplôme. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { passerUnJour, preparer } from '../outils/saisonControle.js';
import * as B from '../src/carriere/banc.js';
import { lancerDefi } from '../src/carriere/defis.js';
import * as M from '../src/carriere/manager/index.js';
import * as K from '../src/carriere/manager/reglages.js';
import { Monde } from '../src/carriere/monde.js';

const JERRY = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'aucun' },
  },
  MARSEILLE = 'C000096',
  { eligibilite: A, emplois: E, etudes } = M,
  NIVEAUX = ['aucun', 'C', 'B', 'A', 'PRO'];
let commun, sauve;
const relire = (w) => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) }),
  creer = (x = {}, moi) => new Monde({ ...commun, graine: 509, date: '2026-07-01', moi, personne: { ...JERRY, ...x } }),
  /** Le même monde neuf, avec un autre diplôme : bien plus rapide que de tout recréer. */
  avec = (diplome) => {
    const w = new Monde({ ...commun, etat: JSON.parse(sauve) });
    w.carriere.personne.diplome = diplome;
    return w;
  },
  tous = (w) => [...w.clubs.values()].filter((c) => c.ligue),
  petit = (w, d) => tous(w).find((c) => c.division === d && A.estPetit(w, c)),
  grand = (w, d) =>
    tous(w)
      .filter((c) => c.division === d && !A.estPetit(w, c))
      .sort((a, b) => b.niveau - a.niveau)[0],
  liberer = (w, c) => {
    B.separer(w, c, 'un essai');
    c.interim.jusque = '2027-06-01';
    return c;
  };
before(async () => {
  commun = await preparer();
  sauve = JSON.stringify(creer().enregistrer());
});

test('petits clubs : 30 % les moins réputés de chaque championnat, arrondis au supérieur, départage par identifiant', () => {
  const w = avec('C');
  assert.equal(Object.keys(w.divisions).length, 10);
  for (const [ligue, l] of Object.entries(w.divisions)) {
    const petits = l.filter((id) => A.estPetit(w, w.clubs.get(id))),
      autres = l.filter((id) => !petits.includes(id)),
      rang = (id) => w.clubs.get(id).niveau;
    assert.equal(petits.length, Math.ceil(l.length * 0.3), ligue);
    const haut = petits.sort((a, b) => rang(b) - rang(a) || (a > b ? -1 : 1))[0];
    for (const id of autres)
      assert.ok(rang(id) > rang(haut) || (rang(id) === rang(haut) && id > haut), `${ligue} ${id}`);
  }
});

test('cinq niveaux dans les cinq pays : le tableau des diplômes, club par club', () => {
  const ouvert = {
    aucun: () => false,
    C: (d, p) => d === 2 && p,
    B: (d) => d === 2,
    A: (d, p) => d === 2 || p,
    PRO: () => true,
  };
  for (const n of NIVEAUX) {
    const w = avec(n);
    for (const c of tous(w)) {
      const p = A.estPetit(w, c),
        non = A.refus(w, c);
      assert.equal(!non, ouvert[n](c.division, p), `${n} ${c.nom}`);
      if (non) assert.match(non, /il faut le diplôme (C|B|A|Pro)\. Vous avez/);
    }
    /* chaque pays offre au moins un banc de chaque sorte */
    for (const pays of new Set(tous(w).map((c) => c.pays)))
      for (const d of [1, 2])
        for (const p of [true, false])
          assert.ok(tous(w).some((c) => c.pays === pays && c.division === d && A.estPetit(w, c) === p));
  }
  assert.deepEqual(
    [petit, grand].flatMap((f) => [2, 1].map((d) => A.requis(avec('PRO'), f(avec('PRO'), d)))),
    ['C', 'A', 'B', 'PRO'],
  );
});

test('la catégorie reste figée pendant la saison, puis suit les montées et les descentes', () => {
  const w = avec('C'),
    c = petit(w, 2),
    g = grand(w, 2);
  Object.assign(c, { niveau: 90 });
  g.niveau = 1;
  assert.ok(A.estPetit(w, c) && !A.estPetit(w, g), 'rien ne bouge en cours de saison');
  assert.ok(A.estPetit(relire(w), relire(w).clubs.get(c.id)), 'ni après une relecture');
  w.annee++;
  A.figer(w);
  assert.ok(!A.estPetit(w, c) && A.estPetit(w, g));
  /* une descente ouvre un club, une montée le ferme */
  const relegue = petit(w, 1);
  assert.match(A.refus(w, relegue), /diplôme A/);
  relegue.division = 2;
  assert.equal(A.refus(w, relegue), null);
});

test('sans diplôme : toutes les portes restent fermées, avec la raison', () => {
  const w = avec('aucun'),
    c = liberer(w, petit(w, 2));
  assert.match(B.refusCandidature(w, c.id), /diplôme C/);
  assert.throws(() => B.postuler(w, c.id), /diplôme C/);
  assert.equal(E.inviter(w, c, 'agent'), null);
  assert.equal(E.offrir(w, c, 'Essai.', 'approche'), null);
  assert.throws(() => B.changerDeClub(w, c.id), /diplôme C/);
  assert.equal(E.ouverts(w).length, 0);
  assert.equal(w.moi, null);
  assert.match(E.regarder(w, c).acces.refus, /aucun diplôme/, 'le club reste consultable');
});

test('sans diplôme pendant quatre mois : zéro invitation, zéro offre ; le C ouvre le marché le jour exact', () => {
  const w = avec('aucun');
  M.agent.engager(w, Object.keys(K.AGENTS)[0]);
  const appels = () => w.messages.filter((x) => x.decision?.dossier || x.cle?.startsWith?.('emp'));
  for (let k = 0; k < 62; k++) passerUnJour(w);
  assert.equal(w.date, '2026-09-01');
  etudes.inscrire(w, { id: 'C' });
  const { fin } = w.carriere.etudes.enCours[0];
  let veille;
  while (w.carriere.personne.diplome === 'aucun' && w.date < '2027-02-01') {
    assert.equal(w.carriere.emplois.length, 0, w.date);
    veille = w.date;
    passerUnJour(w);
  }
  assert.ok(veille < fin);
  assert.equal(w.date, fin, 'validé le jour annoncé');
  assert.equal(appels().filter((x) => x.date < fin).length, 0);
  assert.equal(w.poste.libreDepuis, fin, 'les mois sans diplôme ne comptent pas dans l’attente');
  const m = w.messages.find((x) => x.objet === 'Diplôme C obtenu');
  assert.match(m.corps.join(' '), /petits clubs de deuxième division/);
  assert.equal(m.lien, 'emplois');
  /* le secours cherche ensuite parmi les seuls petits clubs de deuxième division */
  for (let k = 0; k < 60 && !w.carriere.emplois.length; k++) passerUnJour(w);
  assert.ok(w.carriere.emplois.length);
  for (const d of w.carriere.emplois) assert.equal(A.requis(w, w.clubs.get(d.clubId)), 'C');
});

test('la réputation garde son rôle : un Pro inconnu est écouté sans illusion, un C célèbre reste limité', () => {
  const pro = avec('PRO'),
    geant = liberer(pro, grand(pro, 1));
  for (const k of Object.keys(pro.carriere.reputation.axes ?? pro.carriere.reputation))
    if (typeof pro.carriere.reputation[k] === 'number') pro.carriere.reputation[k] = 15;
  assert.equal(B.refusCandidature(pro, geant.id), null);
  assert.equal(E.regarder(pro, geant).chances, 'Faibles');
  assert.ok(E.probabilite(E.evaluer(pro, geant).note) < 0.1);
  const c = creer({ profil: 'legende', diplome: 'C' });
  assert.match(B.refusCandidature(c, liberer(c, grand(c, 1)).id), /diplôme Pro/);
  /* le diplôme ferme la porte : il n'enlève pas de points en plus */
  for (const n of ['aucun', 'C']) {
    const w = avec(n);
    assert.ok(!E.evaluer(w, petit(w, 2)).raisons.some((r) => r.cle === 'diplome' && r.v < 0));
  }
});

test('contrat déjà signé préservé, dossiers ouverts revérifiés, signature refusée sans diplôme', () => {
  const w = creer({}, MARSEILLE);
  assert.equal(w.moi, MARSEILLE, 'choisir son club à la création reste possible');
  for (let k = 0; k < 10; k++) passerUnJour(w);
  assert.equal(w.moi, MARSEILLE);
  w.carriere.personne.diplome = 'PRO';
  const c = liberer(w, grand(w, 1)),
    d = E.offrir(w, c, 'Essai.', 'approche');
  assert.equal(E.refusSigner(w, d.id), null);
  w.carriere.personne.diplome = 'B';
  assert.match(E.refusSigner(w, d.id), /diplôme Pro/);
  assert.match(E.refusNegocier(w, d.id), /diplôme Pro/);
  assert.throws(() => E.signer(w, d.id), /diplôme Pro/);
  passerUnJour(w);
  assert.equal(d.issue, 'diplome');
  assert.equal(w.messages.filter((x) => x.objet === `${c.nom} ne peut pas vous engager`).length, 1);
  passerUnJour(w);
  assert.equal(
    w.messages.filter((x) => x.objet === `${c.nom} ne peut pas vous engager`).length,
    1,
    'dit une seule fois',
  );
  assert.equal(w.moi, MARSEILLE);
});

test('anciennes sauvegardes et défis : la liste se fige à l’ouverture, un défi garde ses règles', () => {
  const etat = JSON.parse(sauve);
  delete etat.carriere.petits;
  const w = new Monde({ ...commun, etat });
  assert.equal(w.carriere.petits.annee, w.annee);
  const defi = avec('aucun');
  lancerDefi(defi, 'sommets');
  assert.equal(A.suivie(defi), false);
  assert.equal(A.refus(defi, grand(w, 1)), null);
});
