/** Formations payées par le club : quatre réponses, montants dits avant l'accord, écritures justes des deux côtés. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { passerUnJour, preparer } from '../outils/saisonControle.js';
import * as B from '../src/carriere/banc.js';
import * as M from '../src/carriere/manager/index.js';
import * as K from '../src/carriere/manager/reglages.js';
import { capacite } from '../src/carriere/manager/contrat.js';
import { Monde } from '../src/carriere/monde.js';
import * as suites from '../src/carriere/suites.js';

const JERRY = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'C' },
  },
  MARSEILLE = 'C000096',
  B_COUT = K.DIPLOMES.B.cout,
  { etudes, compte } = M;
let commun, sauve;
const relire = (w) => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) }),
  neuf = (graine = 509) => {
    const w = new Monde({ ...commun, etat: JSON.parse(sauve) });
    w.graine = graine;
    return w;
  },
  club = (w) => w.clubs.get(w.moi),
  /** Règle la confiance pour obtenir la note voulue : le reste du calcul est celui du jeu. */
  noter = (w, note, id = 'B') => {
    club(w).siege.confiance = 50;
    club(w).siege.confiance = 50 + note - etudes.avisDuClub(w, id).note;
    assert.ok(Math.abs(etudes.avisDuClub(w, id).note - note) <= 1);
  },
  demander = (w, note, id = 'B') => {
    if (note !== null) noter(w, note, id);
    etudes.inscrire(w, { id, payeur: 'club' });
    w.date = '2026-07-04';
    etudes.jour(w);
    return w.carriere.etudes.demande;
  },
  etat = (w) => ({ solde: w.carriere.compte.solde, caisse: club(w).fin.caisse, fin: w.poste.contrat.fin });
before(async () => {
  commun = await preparer();
  const w = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: MARSEILLE, personne: JERRY });
  M.compte.operer(w, { id: 'essai', type: 'autre', montant: 0, motif: '' });
  w.poste.contrat.fin = '2028-06-30';
  sauve = JSON.stringify(w.enregistrer());
});

test('accord intégral : le club paie tout, le manager rien, la formation commence', () => {
  const w = neuf(),
    avant = etat(w),
    d = demander(w, 80);
  assert.equal(d.etat, 'accorde');
  assert.deepEqual(etat(w), { ...avant, caisse: avant.caisse - B_COUT });
  assert.deepEqual(w.carriere.etudes.enCours[0].parts, { club: B_COUT });
  assert.ok(d.facteurs.length >= 2);
});

test('accord partiel : 2 500 € chacun pour le diplôme B, après un accord explicite et une seule fois', () => {
  let w = neuf();
  const avant = etat(w),
    d = demander(w, 50);
  assert.equal(d.etat, 'condition');
  assert.deepEqual(d.offre, { type: 'partiel', club: 250_000, moi: 250_000 });
  assert.deepEqual(etat(w), avant, 'rien n’est payé avant l’accord');
  const m = w.messages.find((x) => x.decision?.suite?.type === 'etude');
  assert.match(m.corps[0], /2\s500\s€ sur 5\s000\s€.*reste 2\s500\s€/);
  assert.match(etudes.refus(w, { id: 'tactique', payeur: 'club' }), /attend votre réponse/);
  w = relire(w);
  /* double clic : la seconde réponse ne débite rien */
  const suite = { type: 'etude', id: 'B', clubId: w.moi };
  suites.repondre(w, suite, 'accepter');
  suites.repondre(w, suite, 'accepter');
  assert.throws(() => etudes.trancher(w, 'accepter'), /plus valable/);
  assert.deepEqual(etat(w), { ...avant, solde: avant.solde - 250_000, caisse: avant.caisse - 250_000 });
  assert.equal(w.carriere.etudes.enCours.length, 1);
  assert.equal(w.messages.find((x) => x.decision?.suite?.type === 'etude').decision.reponse, 'accepter');
  assert.equal(etudes.aRembourser(w), 250_000, 'on ne rend que ce que le club a payé');
});

test('contre prolongation : une année de plus, au même salaire, et rien à payer', () => {
  const w = neuf(),
    avant = etat(w),
    salaire = w.poste.contrat.salaire,
    d = demander(w, 60);
  assert.deepEqual(d.offre, { type: 'prolongation', club: B_COUT, moi: 0, finContrat: '2029-06-30' });
  assert.deepEqual(etat(w), avant);
  etudes.trancher(w, 'accepter');
  assert.deepEqual(etat(w), { solde: avant.solde, caisse: avant.caisse - B_COUT, fin: '2029-06-30' });
  assert.equal(w.poste.contrat.salaire, salaire);
  /* un contrat déjà très long n'intéresse pas le club : il ne paie que la moitié */
  const long = neuf();
  long.poste.contrat.fin = '2030-06-30';
  assert.equal(demander(long, 60).offre.type, 'partiel');
  /* un contrat qui finit avant l'examen : même un club convaincu demande une année */
  const court = neuf();
  court.poste.contrat.fin = '2026-12-01';
  assert.equal(demander(court, 80).offre.type, 'prolongation');
});

test('refus motivé, puis paiement personnel ; un refus du manager ne coûte rien non plus', () => {
  const w = neuf(),
    avant = etat(w),
    d = demander(w, 30);
  assert.equal(d.etat, 'refus');
  assert.match(d.motif, /équipe/);
  assert.deepEqual(etat(w), avant);
  assert.match(w.messages[0].corps.join(' '), /payer cette formation vous-même : 5\s000\s€/);
  etudes.inscrire(w, { id: 'B' });
  assert.equal(w.carriere.compte.solde, avant.solde - B_COUT);
  assert.equal(etudes.aRembourser(w), 0);
  const non = neuf(),
    depart = etat(non);
  demander(non, 50);
  etudes.trancher(non, 'refuser');
  assert.deepEqual(etat(non), depart);
  assert.equal(non.carriere.etudes.enCours.length, 0);
  assert.match(etudes.refus(non, { id: 'B', payeur: 'club' }), /Revenez dans/);
});

test('fonds insuffisants, emploi du temps plein, club à sec : l’accord attend, sans aucun débit', () => {
  const w = neuf();
  demander(w, 50);
  const suite = { type: 'etude', id: 'B', clubId: w.moi },
    argent = w.carriere.compte.solde;
  w.carriere.compte.solde = 100_000;
  const avant = etat(w);
  assert.throws(() => suites.repondre(w, suite, 'accepter'), /manque 1\s500\s€/);
  assert.deepEqual(etat(w), avant);
  assert.equal(w.carriere.etudes.demande.etat, 'condition', 'la question reste ouverte');
  w.carriere.compte.solde = argent;
  etudes.inscrire(w, { id: 'tactique' });
  assert.match(etudes.refusAccepter(w), /emploi du temps/);
  w.carriere.etudes.enCours = [];
  const { caisse } = club(w).fin;
  club(w).fin.caisse = 0;
  assert.match(etudes.refusAccepter(w), /plus l’argent/);
  club(w).fin.caisse = caisse;
  assert.equal(etudes.refusAccepter(w), null);
  /* peu d'argent disponible : la moitié au plus ; presque rien : refus */
  for (const [fois, attendu] of [
    [3, 'partiel'],
    [1, undefined],
  ]) {
    const p = neuf();
    noter(p, 80);
    const f = club(p).fin;
    f.caisse -= Math.round((capacite(p, club(p)) - B_COUT * fois) / 0.8);
    assert.equal(etudes.avisDuClub(p, 'B').offre?.type, attendu, `${fois} fois le prix`);
  }
});

test('expiration, contrat renouvelé et changement de club : la proposition s’éteint sans débit', () => {
  const w = neuf(),
    avant = etat(w);
  demander(w, 50);
  w.date = '2026-07-19';
  etudes.jour(w);
  assert.equal(w.carriere.etudes.demande.etat, 'expire');
  assert.equal(w.messages.find((x) => x.decision?.suite?.type === 'etude').decision.reponse, 'expire');
  assert.deepEqual(etat(w), avant);
  const renouvele = neuf();
  demander(renouvele, 60);
  renouvele.poste.contrat.fin = '2030-06-30';
  assert.match(etudes.refusAccepter(renouvele), /contrat a changé/);
  etudes.jour(renouvele);
  assert.equal(renouvele.carriere.etudes.demande.etat, 'caduc');
  assert.equal(etudes.refus(renouvele, { id: 'B', payeur: 'club' }), null, 'on peut redemander aussitôt');
  const parti = neuf();
  demander(parti, 50);
  const { solde } = parti.carriere.compte;
  B.demissionner(parti);
  assert.equal(parti.carriere.etudes.demande.etat, 'caduc');
  assert.ok(!parti.carriere.compte.operations.some((o) => o.type === 'formation'));
  assert.ok(parti.carriere.compte.solde >= solde - compte.previsions(parti).vie * 100);
  suites.repondre(parti, { type: 'etude', id: 'B', clubId: MARSEILLE }, 'accepter');
  assert.equal(parti.carriere.etudes.enCours.length, 0);
});

test('embauche pendant les études : la formation payée par soi-même continue, sans seconde facture', () => {
  let w = new Monde({ ...commun, graine: 509, date: '2026-07-01', personne: JERRY });
  etudes.inscrire(w, { id: 'B' });
  const [x] = w.carriere.etudes.enCours,
    c = [...w.clubs.values()].find((y) => y.ligue && !M.eligibilite.refus(w, y));
  B.separer(w, c, 'un essai');
  c.interim.jusque = '2026-08-01';
  const d = M.emplois.offrir(w, c, 'Essai.', 'approche');
  M.emplois.signer(w, d.id);
  w = relire(w);
  assert.equal(w.moi, c.id);
  assert.deepEqual(w.carriere.etudes.enCours, [x]);
  for (let k = 0; k < 5; k++) passerUnJour(w);
  assert.equal(w.carriere.compte.operations.filter((o) => o.type === 'formation').length, 1);
  assert.equal(etudes.aRembourser(w), 0);
});

test('réputation, résultats et hasard : la même graine répond pareil, une meilleure réputation ne nuit jamais', () => {
  const ordre = ['partiel', 'prolongation', 'integral'],
    vues = new Set();
  for (let g = 1; g <= 40; g++) {
    const w = neuf(g),
      lire = (rep, bilan) => {
        for (const j of Object.values(w.carriere.reputation.monde ?? w.carriere.reputation))
          if (j && typeof j.v === 'number') j.v = rep;
        club(w).siege.confiance = 55;
        club(w).bilan = bilan;
        const a = etudes.avisDuClub(w, 'B');
        assert.deepEqual(etudes.avisDuClub(w, 'B'), a);
        vues.add(a.offre?.type ?? 'refus');
        return [a.note, ordre.indexOf(a.offre?.type)];
      },
      [bas, r1] = lire(10, { rang: 12, attendu: 4 }),
      [milieu, r2] = lire(50, { rang: 5, attendu: 5 }),
      [haut, r3] = lire(90, { rang: 1, attendu: 6 });
    assert.ok(bas < milieu && milieu < haut, `${g} : ${bas} ${milieu} ${haut}`);
    assert.ok(r1 <= r2 && r2 <= r3);
  }
  assert.deepEqual([...vues].sort(), ['integral', 'partiel', 'prolongation', 'refus']);
});
