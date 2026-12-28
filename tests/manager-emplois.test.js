/** Carrière du manager : premier parcours complet, entretiens, négociation, départs, défi, pause, retour au travail. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { passerUnJour, preparer } from '../outils/saisonControle.js';
import * as B from '../src/carriere/banc.js';
import { lancerDefi } from '../src/carriere/defis.js';
import * as D from '../src/carriere/direction.js';
import * as M from '../src/carriere/manager/index.js';
import * as K from '../src/carriere/manager/reglages.js';
import { Monde } from '../src/carriere/monde.js';
import * as suites from '../src/carriere/suites.js';

const JERRY = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'aucun' },
  },
  MARSEILLE = 'C000096',
  E = M.emplois;
let commun, employe, libre;
const relire = (w) => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) }),
  ecrire = (w) => JSON.stringify(w.enregistrer()),
  avancer = (w, n) => {
    for (let k = 0; k < n; k++) passerUnJour(w);
  },
  clubs = (w) => [...w.clubs.values()].filter((c) => c.ligue && c.id !== w.moi && !c.interim),
  /** Un poste vacant, au niveau voulu, ouvert au diplôme du manager, qui attend assez longtemps. */
  vacant = (w, niveau, sauf = []) => {
    const c = clubs(w)
      .filter((x) => !sauf.includes(x.id) && !M.eligibilite.refus(w, x))
      .sort((a, b) => Math.abs(a.niveau - niveau) - Math.abs(b.niveau - niveau) || (a.id < b.id ? -1 : 1))[0];
    B.separer(w, c, 'un essai');
    c.interim.jusque = '2027-03-01';
    for (const d of E.ouverts(w)) if (d.clubId === c.id) E.decliner(w, d.id);
    return c;
  },
  PRUDENT = {
    objectif: 'maintien',
    delai: 'un',
    moyens: 'effectif',
    jeunes: 'equilibre',
    style: 'culture',
    staff: 'garder',
  },
  passer = (w, d, reponses = PRUDENT) => {
    for (const [q, r] of Object.entries(reponses)) E.repondre(w, d.id, q, r);
    E.conclure(w, d.id);
  },
  proposer = (w, c, x = {}) => E.offrir(w, c, 'Essai.', 'approche', x);
before(async () => {
  commun = await preparer();
  employe = new Monde({
    ...commun,
    graine: 509,
    date: '2026-07-01',
    moi: MARSEILLE,
    personne: { ...JERRY, profil: 'confirme', diplome: 'PRO' },
  });
  libre = new Monde({ ...commun, graine: 509, date: '2026-07-01', personne: { ...JERRY, diplome: 'C' } });
});

test('premier parcours : sans club, contrat modeste, premier mois, demande, formation, sauvegarde et reprise', () => {
  let w = relire(libre);
  const depart = w.carriere.compte.solde,
    c = vacant(w, 67);
  assert.equal(w.moi, null);
  /* le club répond, reçoit, réfléchit, puis écrit ou refuse ; on recommence ailleurs si besoin */
  const vus = [c.id];
  B.postuler(w, c.id);
  for (let k = 0; k < 60 && !w.moi; k++) {
    passerUnJour(w);
    for (const d of E.ouverts(w)) {
      if (d.etape === 'entretien') passer(w, d);
      else if (d.etape === 'offre') {
        w = relire(w);
        E.signer(w, d.id);
        break;
      }
    }
    if (!w.moi && !E.ouverts(w).length && !w.poste.candidatures.some((x) => !x.reponse) && vus.length < 6) {
      const autre = vacant(w, 67, vus);
      vus.push(autre.id);
      B.postuler(w, autre.id);
    }
  }
  assert.ok(w.moi, 'aucun contrat');
  assert.ok(w.clubs.get(w.moi).niveau < 74, 'un club modeste');
  const k = w.poste.contrat,
    signe = w.date;
  assert.equal(k.debut, signe);
  assert.equal(w.carriere.mandats.length, 1);
  const suivant = `${signe.slice(0, 5)}${String(+signe.slice(5, 7) + 1).padStart(2, '0')}-02`;
  while (w.date < suivant) passerUnJour(w);
  const paie = w.carriere.compte.operations.find((o) => o.type === 'salaire');
  assert.ok(paie?.brut > 0 && paie.montant < paie.brut && paie.clubId === w.moi);
  D.demander(w, { usage: 'transferts', raison: 'renfort', montant: 50_000_00 });
  w = relire(w);
  avancer(w, 5);
  assert.notEqual(w.demandes[0].etat, 'attente');
  const avant = w.carriere.compte.solde;
  M.etudes.inscrire(w, { id: 'B' });
  assert.equal(avant - w.carriere.compte.solde, K.DIPLOMES.B.cout);
  const fixe = ecrire(w),
    r = relire(w);
  assert.equal(ecrire(r), fixe);
  avancer(r, 3);
  avancer(w, 3);
  assert.equal(ecrire(r), ecrire(w), 'la partie reprise suit exactement la même route');
  assert.ok(r.carriere.compte.solde !== depart);
  assert.equal(r.incidents.length, 0);
});

test('entretien : conséquences visibles, contradictions refusées, même issue après rechargement', () => {
  const w = relire(employe),
    c = vacant(w, 76),
    d = E.inviter(w, c, 'approche', { plus: 12 }),
    vue = E.vueEntretien(w, d);
  assert.equal(vue.length, 6);
  for (const q of vue) for (const o of q.options) assert.ok(o.nom && o.detail && o.accueil);
  E.repondre(w, d.id, 'objectif', 'maintien');
  assert.throws(() => E.repondre(w, d.id, 'delai', 'trois'), /maintien/i);
  assert.throws(() => E.conclure(w, d.id), /Il reste/);
  /* fermer au milieu de l'entretien et revenir */
  const r = relire(w);
  assert.equal(E.trouver(r, d.id).reponses.objectif, 'maintien');
  for (const x of [w, r]) {
    passer(x, E.trouver(x, d.id));
    avancer(x, 2);
  }
  assert.deepEqual(E.trouver(r, d.id), E.trouver(w, d.id));
  assert.notEqual(E.trouver(w, d.id).etape, 'reflexion');
});

test('embauche : la réputation ouvre des portes, aucune n’est garantie', () => {
  const w = relire(employe),
    l = clubs(w).slice(0, 60),
    note = (v) => {
      for (const k of ['sportive', 'dirigeants', 'mondiale']) w.carriere.reputation[k].v = v;
      w.carriere.reputation.nationale = Object.fromEntries(
        ['FRA', 'ENG', 'ESP', 'ITA', 'GER'].map((p) => [p, { v, socle: v }]),
      );
      return l.map((c) => E.evaluer(w, c).note);
    },
    bas = note(20),
    haut = note(85);
  assert.ok(haut.every((n, i) => n > bas[i]));
  assert.ok(Math.max(...haut.map(E.probabilite)) < 1 && Math.min(...bas.map(E.probabilite)) > 0);
  /* un salaire habituel trop haut ferme une porte ; accepter moins la rouvre */
  const petit = [...l].sort((a, b) => a.fin.revenus - b.fin.revenus)[0];
  w.poste.contrat.salaire = E.baseDe(w, petit) * 6;
  assert.ok(E.evaluer(w, petit).raisons.some((x) => /dépasse ses moyens/.test(x.texte)));
  assert.ok(E.evaluer(w, petit, { baisse: true }).note > E.evaluer(w, petit).note + 15);
});

test('négociation : accord mesuré, pas de seconde chance identique, budget finançable, rupture possible', () => {
  const w = relire(employe),
    c = vacant(w, 78),
    d = proposer(w, c),
    base = d.offre;
  assert.throws(() => E.negocier(w, d.id, {}), /déjà sur la table/);
  const r = E.negocier(w, d.id, { salaire: Math.round(base.salaire * 1.03) });
  assert.equal(r.issue, 'accord');
  const fou = { budget: c.fin.caisse * 3 },
    x = E.negocier(w, d.id, fou);
  assert.equal(x.issue, 'refus');
  assert.match(x.motif, /pas cet argent/);
  assert.throws(() => E.negocier(w, d.id, fou), /déjà répondu/);
  assert.throws(() => E.negocier(w, d.id, { salaire: -1 }), /valable/);
  assert.ok(E.trouver(w, d.id).offre.budget <= M.contrat.capacite(w, c));
  const y = relire(employe),
    c2 = vacant(y, 78),
    e = proposer(y, c2);
  E.negocier(y, e.id, { salaire: base.salaire * 5 });
  const fin = E.negocier(y, e.id, { salaire: base.salaire * 6 });
  assert.equal(fin.issue, 'rupture');
  assert.equal(E.trouver(y, e.id).etape, 'clos');
  /* le message du courrier se ferme avec le dossier */
  assert.ok(y.messages.filter((m) => m.decision?.dossier === e.id).every((m) => m.decision.reponse));
  /* un agent élargit la marge, sans jamais signer */
  const a = relire(employe),
    f = proposer(a, vacant(a, 78)),
    avant = E.tolerance(a, f);
  a.carriere.agent = { profil: 'national', depuis: a.date, fin: '2028-01-01', cout: 100_000 };
  assert.ok(E.tolerance(a, f) > avant);
  assert.equal(E.negocier(a, f.id, E.conseilAgent(a, f.id)).issue, 'accord');
  assert.equal(a.moi, MARSEILLE);
});

test('comparer : le plus gros salaire n’est pas toujours la meilleure offre', () => {
  const termes = (ans, millions, garde) => ({
      ...{ ans, salaire: millions * 1e8, primes: { europe: 0, titre: millions * 2e7 }, indemniteMois: garde },
      pouvoirs: { recrutement: true, ventes: true, staff: garde > 6, infrastructures: false, tactique: true },
    }),
    [a, b] = E.classer([
      { id: 'milan', ...E.mesurer(termes(4, 3, 12), { risque: 15, projet: 75 }) },
      { id: 'united', ...E.mesurer(termes(2, 9, 4), { risque: 75, projet: 70 }) },
    ]);
  assert.equal(a.id, 'milan');
  assert.ok(b.plancher > a.plancher && b.maximum > a.maximum, 'l’autre paie pourtant bien plus');
  assert.ok(a.securite > b.securite);
});

test('deux offres concurrentes : le salaire change un choix, signer ferme l’autre et l’ancien club ne répond plus', () => {
  const w = relire(employe),
    c1 = vacant(w, 77),
    c2 = vacant(w, 80, [c1.id]),
    d1 = proposer(w, c1),
    d2 = proposer(w, c2);
  const t = E.comparer(w);
  assert.equal(t.length, 3, 'les deux offres et le contrat actuel');
  for (const x of t) assert.ok(x.plancher > 0 && x.maximum >= x.plancher && x.repere > 0);
  const passe = w.moi,
    messages = w.messages.length;
  E.signer(w, d2.id);
  assert.equal(w.moi, c2.id);
  assert.equal(E.trouver(w, d1.id).issue, 'retire');
  assert.equal(E.trouver(w, d2.id).issue, 'signe');
  assert.equal(w.poste.contrat.salaire, d2.offre.salaire);
  assert.equal(w.carriere.mandats.length, 2);
  assert.equal(w.carriere.mandats[0].sortie, 'parti');
  assert.throws(() => E.signer(w, d1.id));
  assert.throws(() => E.negocier(w, d1.id, { ans: 3 }));
  /* l'ancien club a son intérimaire, et plus rien n'y dépend de nous */
  assert.ok(w.clubs.get(passe).interim && w.clubs.get(passe).coach.id !== 'moi');
  assert.ok(w.messages.length >= messages);
  assert.equal(D.refus(w), null, 'les demandes repartent de zéro');
  avancer(w, 1);
  assert.equal(w.demandes.length, 0);
});

test('renegocier : une vraie offre sert une fois, et pas chaque semaine', () => {
  const w = relire(employe),
    c = vacant(w, 82),
    d = proposer(w, c);
  assert.match(E.refusRenegocier(w, 'emp999'), /vraie proposition/);
  d.offre.salaire = w.poste.contrat.salaire * 2;
  w.clubs.get(MARSEILLE).siege.confiance = 90;
  const avant = w.poste.contrat.salaire,
    r = E.renegocier(w, d.id);
  assert.ok(r.accord && w.poste.contrat.salaire > avant);
  const e = proposer(w, vacant(w, 83, [c.id]));
  e.offre.salaire = w.poste.contrat.salaire * 2;
  assert.match(E.refusRenegocier(w, e.id), /déjà utilisé/);
});

test('promesses d’entretien : datées à la signature, tenues ou rompues sur les faits, caduques au départ', () => {
  const w = relire(employe),
    c = vacant(w, 76),
    d = E.inviter(w, c, 'approche', { plus: 200 });
  passer(w, d, { ...PRUDENT, objectif: 'rang', delai: 'deux', jeunes: 'priorite', style: 'offensif' });
  avancer(w, 2);
  assert.equal(d.etape, 'offre');
  assert.equal(w.carriere.engagements.length, 0, 'rien n’est promis avant de signer');
  E.signer(w, d.id);
  const l = w.carriere.engagements;
  assert.deepEqual(l.map((e) => e.type).sort(), ['jeunes', 'offensif', 'rang']);
  assert.equal(l.find((e) => e.type === 'rang').annee, w.annee + 1, 'deux saisons');
  const conf = c.siege.confiance,
    dirigeants = M.reputation.lire(w, 'dirigeants');
  M.engagements.jugerSaison(w, { annee: w.annee, jeunes: 3000, bp: 30, bc: 30, matchs: 30, rang: 12 });
  assert.equal(l.find((e) => e.type === 'jeunes').etat, 'tenu');
  assert.equal(l.find((e) => e.type === 'offensif').etat, 'rompu');
  assert.equal(l.find((e) => e.type === 'rang').etat, 'encours');
  assert.notEqual(c.siege.confiance, conf);
  assert.notEqual(M.reputation.lire(w, 'dirigeants'), dirigeants);
  M.engagements.jugerSaison(w, { annee: w.annee, jeunes: 3000, bp: 30, bc: 30, matchs: 30, rang: 12 });
  assert.equal(M.reputation.recents(w, 40).filter((x) => /Promesse/.test(x.motif)).length, 2, 'jugées une seule fois');
  B.demissionner(w);
  assert.equal(l.find((e) => e.type === 'rang').etat, 'caduc');
});

test('candidature restée sans suite et échéance oubliée : tout se ferme seul', () => {
  const w = relire(libre),
    c = vacant(w, 67),
    d = E.inviter(w, c, 'candidature');
  avancer(w, K.DELAIS_EMPLOI.entretien + 1);
  assert.equal(d.issue, 'perime');
  assert.throws(() => E.repondre(w, d.id, 'objectif', 'rang'), /terminé/);
  const e = proposer(w, vacant(w, 68, [c.id]));
  avancer(w, K.DELAIS_EMPLOI.offre + 1);
  assert.equal(e.etape, 'clos');
  assert.throws(() => E.signer(w, e.id));
  assert.ok(w.messages.filter((m) => m.decision?.dossier === e.id).every((m) => m.decision.reponse === 'expire'));
  /* le poste pourvu entre-temps */
  const f = proposer(w, vacant(w, 69, [c.id, e.clubId]));
  w.clubs.get(f.clubId).interim = null;
  E.jour(w);
  assert.equal(f.issue, 'pourvu');
});

test('candidature publique : plus visible, mais la direction et la réputation peuvent en souffrir', () => {
  const w = relire(employe),
    c = vacant(w, 75),
    { confiance } = w.clubs.get(MARSEILLE).siege,
    n = w.articles.length;
  B.postuler(w, c.id, { publique: true });
  assert.ok(w.articles.length > n);
  assert.ok(w.clubs.get(MARSEILLE).siege.confiance < confiance);
});

test('défi : un départ est impossible, et le manager n’est ni payé ni sollicité avant de commencer', () => {
  const w = new Monde({ ...commun, graine: 7, date: '2026-07-01', personne: JERRY });
  lancerDefi(w, 'sommets');
  assert.ok(w.moi && w.defi.statut === 'encours');
  assert.equal(w.carriere.mandats.length, 1);
  assert.equal(w.poste.contrat.payeJusque, w.date);
  assert.throws(() => B.demissionner(w), /défi/);
  const d = proposer(w, vacant(w, 80));
  assert.match(E.refusSigner(w, d.id), /défi/);
});

test('sans club : pause sans proposition, puis retour au travail après rechargement', () => {
  let w = relire(employe);
  avancer(w, 10);
  B.demissionner(w);
  for (const d of E.ouverts(w)) E.decliner(w, d.id);
  M.libre.commencerPause(w, 3);
  assert.throws(() => B.postuler(w, vacant(w, 70).id), /pause/);
  const n = w.messages.filter((x) => x.decision?.poste).length;
  avancer(w, 60);
  assert.equal(w.messages.filter((x) => x.decision?.poste).length, n, 'personne ne dérange une pause');
  assert.equal(w.moi, null, 'aucune embauche forcée');
  w = relire(w);
  M.libre.finirPause(w);
  let d = null;
  for (let k = 0; k < 60 && !d; k++) {
    passerUnJour(w);
    d = E.ouverts(w).find((x) => x.etape === 'offre') ?? null;
  }
  assert.ok(d, 'le filet de sécurité reprend');
  w = relire(w);
  E.signer(w, d.id);
  assert.equal(w.carriere.mandats.length, 2);
  assert.ok(w.carriere.mandats[0].fin <= w.carriere.mandats[1].debut);
  assert.ok(w.poste.contrat.payeJusque === w.date);
});

test('sans club : activités limitées, carnet gardé, agent payé même au chômage puis parti s’il ne l’est plus', () => {
  const w = relire(libre),
    L = M.libre;
  avancer(w, 40);
  const x = w.saison.matchs.find((y) => !y.score && y.date >= w.date && !L.refusAssister(w, y.id));
  L.assister(w, x.id);
  assert.match(L.refusAssister(w, x.id), /recommencer/);
  L.parler(w, 'analyse');
  assert.throws(() => L.parler(w, 'analyse'), /recommencer/);
  const j = [...w.joueurs.values()].find((y) => y.clubId && !y.fictif);
  L.noter(w, j.id);
  M.agent.engager(w, 'local');
  const { fin } = w.carriere.agent;
  w.carriere.compte.train = 'econome';
  const solde = w.carriere.compte.solde;
  avancer(w, 25);
  assert.ok(w.carriere.compte.operations.some((o) => o.type === 'agent'));
  assert.ok(w.carriere.compte.solde < solde);
  assert.ok(fin > w.date);
  w.carriere.compte.cloture -= w.carriere.compte.solde;
  w.carriere.compte.solde = 0;
  avancer(w, 31);
  assert.equal(w.carriere.agent, null);
  assert.equal(w.carriere.compte.solde, 0);
  const d = proposer(w, vacant(w, 67));
  E.signer(w, d.id);
  assert.ok(w.suivis[j.id] || j.clubId === w.moi);
  assert.throws(() => L.parler(w, 'analyse'), /sans club/);
});

test('contrat : les limites signées s’appliquent vraiment', () => {
  const w = relire(employe),
    k = w.poste.contrat,
    j = w.effectif(w.moi).find((x) => x.contrat?.statut === 'pilier' || x.contrat?.statut === 'icone');
  assert.equal(M.contrat.refusAchat(w, 50e8), null, 'un contrat ordinaire donne tous les droits');
  k.pouvoirs = { recrutement: false, ventes: false, staff: false, infrastructures: false, tactique: false };
  assert.match(M.contrat.refusAchat(w, 50e8), /limite chaque achat/);
  assert.match(M.contrat.refusVente(w, j), /joueurs majeurs/);
});

test('club relégué hors du jeu : la carrière continue, l’indemnité est versée, d’autres clubs se manifestent', () => {
  const w = relire(employe);
  avancer(w, 3);
  const c = w.clubs.get(w.moi),
    ligue = c.ligue;
  Object.assign(c, { ligue: null, division: 3 });
  B.sortirDuJeu(w);
  assert.equal(w.moi, null);
  assert.equal(w.carriere.mandats[0].sortie, 'retrait');
  assert.ok(w.carriere.compte.operations.some((o) => o.type === 'indemnite'));
  c.ligue = ligue;
  c.division = 1;
  let ok = false;
  for (let k = 0; k < 60 && !ok; k++) {
    passerUnJour(w);
    ok = E.ouverts(w).length > 0;
  }
  assert.ok(ok);
});

test('formation payée contre une année de plus : la réponse passe par le courrier, une seule fois', () => {
  const w = relire(employe),
    fin = w.poste.contrat.fin;
  w.carriere.etudes.demande = {
    id: 'tactique',
    langue: null,
    date: w.date,
    clubId: w.moi,
    etat: 'condition',
    reponseLe: w.date,
  };
  suites.repondre(w, { type: 'etude', id: 'tactique', clubId: w.moi }, 'accepter');
  suites.repondre(w, { type: 'etude', id: 'tactique', clubId: w.moi }, 'accepter');
  assert.equal(w.poste.contrat.fin, `${+fin.slice(0, 4) + 1}-06-30`);
  assert.equal(w.carriere.etudes.enCours.length, 1);
});

test('sans club : un premier club modeste propose un entretien, puis une offre ferme si rien n’aboutit', () => {
  const w = relire(libre),
    secours = () => w.carriere.emplois.filter((d) => d.origine === 'secours');
  while (!secours().length) avancer(w, 1);
  assert.equal(secours()[0].etape, 'entretien');
  assert.ok(w.date <= '2026-08-20', w.date);
  E.decliner(w, secours()[0].id);
  while (secours().length < 2) avancer(w, 1);
  assert.equal(secours()[0].etape, 'offre');
  assert.ok(w.date <= '2026-09-25', w.date);
  /* un club modeste écoute un inconnu plus volontiers qu'un club de haut niveau */
  const notes = clubs(w).map((c) => [c.division, E.evaluer(w, c).note]);
  assert.ok(Math.max(...notes.filter(([d]) => d > 1).map(([, n]) => n)) >= K.SEUILS_CHANCES.moyennes);
  assert.ok(Math.max(...notes.filter(([d]) => d === 1).map(([, n]) => n)) < K.SEUILS_CHANCES.moyennes);
});

test('calendrier : notre finale, seul match du jour, désigne bien un vainqueur', () => {
  const w = relire(employe),
    rival = clubs(w).find((c) => c.pays === 'FRA').id;
  w.epreuves['B-ESSAI'] = {
    ...{ id: 'B-ESSAI', type: 'barrage', nom: 'Essai', pays: 'FRA', annee: w.annee, forme: 'duel' },
    ...{ clubs: [w.moi, rival], contre: rival, debut: '2026-07-10', retour: true, tour: -1, vainqueur: null },
  };
  w.tirages();
  const finale = w.saison.autres.filter((x) => x.comp === 'B-ESSAI').at(-1);
  assert.equal(w.saison.parDate.get(finale.date).length, 1);
  while (w.date <= finale.date) avancer(w, 1);
  assert.ok(finale.score);
  assert.ok([w.moi, rival].includes(w.epreuves['B-ESSAI'].vainqueur));
});
