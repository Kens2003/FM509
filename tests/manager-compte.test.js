/** Carrière du manager : argent, études, compétences, réputation, demandes à la direction, sauvegardes. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { mesurerDemandes, REPUTATIONS } from '../outils/managerControle.js';
import * as B from '../src/carriere/banc.js';
import * as D from '../src/carriere/direction.js';
import * as M from '../src/carriere/manager/index.js';
import * as K from '../src/carriere/manager/reglages.js';
import { Monde } from '../src/carriere/monde.js';
import { avisDuJoueur, salaireAttendu, statutPour } from '../src/carriere/marche.js';

export const JERRY = {
  ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
  ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant', personnalite: 'calme' },
  ...{ philosophie: 'offensive', formation: '4-3-3', diplome: 'aucun' },
};
const MARSEILLE = 'C000096';
let commun, employe, libre, vieille;
const monde = (x) => new Monde({ ...commun, graine: 509, date: '2026-07-01', ...x }),
  ecrire = (w) => JSON.stringify(w.enregistrer()),
  relire = (w) => new Monde({ ...commun, etat: JSON.parse(ecrire(w)) }),
  euros = (n) => n * 100;
before(async () => {
  commun = await preparer();
  employe = monde({ moi: MARSEILLE, personne: { ...JERRY, profil: 'confirme' } });
  libre = monde({ personne: JERRY });
  vieille = monde({ moi: CLUB });
});
/** Fait passer les mois du seul compte, sans jouer les matchs : le calendrier n'est pas en cause ici. */
const auPremier = (w, date) => {
  w.date = date;
  M.compte.cloturer(w, (mois, part) => M.agent.facturer(w, mois, part));
};

test('identité : accents, âge au jour près, compétences et réputation de débutant', () => {
  const w = relire(libre),
    { personne } = w.carriere;
  assert.equal(personne.complet, 'Jerry Compère');
  assert.equal(personne.ville, 'Jacmel');
  assert.match(personne.id, /^MGR-/);
  w.date = '2027-03-11';
  assert.equal(M.personne.ageDuManager(w), 36);
  w.date = '2027-03-12';
  assert.equal(M.personne.ageDuManager(w), 37);
  assert.ok(Object.keys(K.COMPETENCES).length === 10);
  assert.ok(M.personne.competence(w, 'pression') > M.personne.competence(w, 'tactique'), 'la personnalité compte');
  assert.ok(M.reputation.lire(w, 'mondiale') < 5);
  /* un grand passé donne un nom, pas un savoir-faire d'entraîneur */
  const l = monde({ personne: { ...JERRY, profil: 'legende' } });
  assert.ok(M.reputation.lire(l, 'joueurs') > 70 && M.reputation.lire(l, 'sportive') < 40);
});

test('mois type : 6 000 € nets, 2 000 € de vie, 1 000 € d’agent, soit 3 000 € de plus ; sans salaire, quatre mois', () => {
  const w = relire(employe),
    c = w.carriere.compte;
  c.solde = c.cloture = euros(12_000);
  w.poste.contrat.salaire = w.poste.contrat.reference = Math.round((euros(6_000) * 12) / (1 - K.TAUX_PRELEVEMENT));
  w.carriere.agent = { profil: 'national', depuis: '2026-01-01', fin: '2028-01-01', cout: euros(1_000) };
  const p = M.compte.previsions(w);
  assert.ok(Math.abs(p.net - euros(6_000)) <= 1 && Math.abs(p.variation - euros(3_000)) <= 1);
  auPremier(w, '2026-08-01');
  assert.ok(Math.abs(c.solde - euros(15_000)) <= 1, `${c.solde}`);
  assert.deepEqual([c.mois[0].vie, c.mois[0].agent], [-euros(2_000), -euros(1_000)]);
  /* rouvrir la page ou recharger ne paie jamais deux fois */
  auPremier(w, '2026-08-01');
  const r = relire(w);
  auPremier(r, '2026-08-01');
  assert.equal(r.carriere.compte.solde, c.solde);
  const x = relire(libre);
  x.carriere.compte.solde = euros(12_000);
  x.carriere.agent = { profil: 'national', depuis: '2026-01-01', fin: '2028-01-01', cout: euros(1_000) };
  assert.equal(M.compte.autonomie(x), 4);
});

test('salaire : douze mois font une année au centime près, bissextile comprise, et un mois partiel se paie au jour', () => {
  for (const [debut, fin] of [
    ['2027-07-01', '2028-07-01'],
    ['2026-07-01', '2027-07-01'],
  ]) {
    const w = relire(employe),
      k = w.poste.contrat;
    Object.assign(k, { salaire: 1_234_567_89, reference: 1_234_567_89, payeJusque: debut, reste: 0 });
    w.date = fin;
    M.compte.solder(w);
    const brut = w.carriere.compte.operations.reduce((s, o) => s + (o.brut ?? 0), 0);
    assert.equal(brut, 1_234_567_89, `${debut} : année`);
    assert.equal(w.carriere.mandats[0].brut, brut);
  }
  const w = relire(employe);
  Object.assign(w.poste.contrat, { salaire: 1200_00 * 12, reference: 1200_00 * 12, payeJusque: '2028-02-15' });
  w.date = '2028-03-01';
  M.compte.regler(w);
  assert.equal(w.carriere.compte.operations[0].brut, Math.floor((1200_00 * 15) / 29), 'février 2028 a 29 jours');
});

test('rapprochement : le solde suit toujours le journal, et une dépense ne passe jamais sous zéro', () => {
  const w = relire(libre),
    c = w.carriere.compte;
  assert.throws(() => M.compte.operer(w, { id: 'x', type: 'vie', montant: -c.solde - 1 }), /solde/);
  assert.ok(M.compte.operer(w, { id: 'x', type: 'divers', montant: 500 }));
  assert.equal(M.compte.operer(w, { id: 'x', type: 'divers', montant: 500 }), false, 'même identifiant');
  M.compte.changerTrain(w, 'prestige');
  auPremier(w, '2026-08-01');
  assert.equal(c.solde, 20_000 * 100 + 500 - 15_000 * 100, 'un mois entier de prestige, payé');
  auPremier(w, '2026-09-01');
  assert.equal(c.solde, 0);
  assert.ok(c.mois[1].reduit, 'les dépenses se réduisent à ce qui reste');
  auPremier(w, '2026-10-01');
  assert.equal(c.solde, 0, 'ni dette, ni argent offert');
  assert.equal(w.incidents.length, 0);
  /* un solde changé hors du journal est signalé */
  c.solde += 7;
  auPremier(w, '2026-11-01');
  assert.equal(w.incidents.at(-1).type, 'compte personnel');
});

test('renvoi, démission, prime : une seule fois, et la même somme des deux côtés', () => {
  const w = relire(employe),
    c = w.clubs.get(MARSEILLE),
    k = w.poste.contrat;
  w.date = '2026-10-16';
  for (let i = 0; i < 2; i++)
    B.repondreProlongation(w, { decision: { prolongation: { salaire: k.salaire, ans: 0 } } }, 'accepter');
  const du = M.contrat.indemnite(w, k),
    avant = c.fin.caisse,
    y = w.carriere.mandats[0];
  assert.ok(du > 0);
  c.siege.sursis = { points: 40, matchs: 1, depuis: '2026-07-01' };
  c.siege.v = 5;
  const paye = M.partir(w, 'licencie');
  assert.equal(paye, du);
  assert.equal(avant - c.fin.caisse, du);
  assert.equal(w.carriere.compte.operations.filter((o) => o.type === 'indemnite').length, 1);
  assert.equal(y.sortie, 'licencie');
  const v = relire(employe),
    caisse = v.clubs.get(MARSEILLE).fin.caisse;
  v.date = '2026-10-16';
  v.poste.contrat.preavis = 30;
  B.demissionner(v);
  const ops = v.carriere.compte.operations;
  assert.ok(!ops.some((o) => o.type === 'indemnite'), 'aucune indemnité pour une démission');
  const retenu = -ops.find((o) => o.type === 'preavis').montant;
  assert.equal(v.clubs.get(MARSEILLE).fin.caisse - caisse, retenu);
  assert.ok(
    ops.some((o) => o.type === 'salaire'),
    'les jours travaillés sont payés',
  );
});

test('études : prérequis, capacité, progression à la fin seulement, rendement décroissant', () => {
  const w = relire(libre),
    e = M.etudes;
  w.carriere.compte.solde = w.carriere.compte.cloture = euros(100_000);
  assert.match(e.refus(w, { id: 'B' }), /diplôme c/i);
  e.inscrire(w, { id: 'C' });
  assert.equal(w.carriere.compte.solde, euros(98_500));
  assert.throws(() => e.inscrire(w, { id: 'C' }), /déjà/);
  e.inscrire(w, { id: 'tactique' });
  assert.match(e.refus(w, { id: 'psychologie' }), /emploi du temps/);
  const avant = M.personne.competence(w, 'tactique');
  w.date = '2026-08-31';
  e.jour(w);
  assert.equal(M.personne.competence(w, 'tactique'), avant);
  w.date = '2026-09-01';
  e.jour(w);
  const gain = M.personne.competence(w, 'tactique') - avant;
  assert.ok(gain > 0);
  assert.match(e.refus(w, { id: 'tactique' }), /de nouveau utile/);
  w.date = '2026-10-01';
  e.jour(w);
  assert.equal(w.carriere.personne.diplome, 'C');
  assert.equal(relire(w).carriere.personne.diplome, 'C');
  /* la même formation apporte moins à qui sait déjà */
  w.carriere.competences.tactique.v = 85;
  M.personne.apprendre(w, K.MODULES.tactique.gains);
  assert.ok(w.carriere.competences.tactique.v - 85 < gain / 2);
});

test('études payées par le club : rien pour le manager, et une part à rendre s’il part', () => {
  const w = relire(employe),
    c = w.clubs.get(MARSEILLE);
  c.siege.confiance = 100;
  const caisse = c.fin.caisse,
    solde = w.carriere.compte.solde;
  M.etudes.inscrire(w, { id: 'negociation', payeur: 'club' });
  assert.throws(() => M.etudes.inscrire(w, { id: 'tactique', payeur: 'club' }), /étudie déjà/);
  w.date = '2026-07-04';
  M.etudes.jour(w);
  assert.equal(w.carriere.etudes.demande.etat, 'accorde');
  assert.equal(caisse - c.fin.caisse, K.MODULES.negociation.cout);
  assert.equal(w.carriere.compte.solde, solde);
  assert.equal(M.etudes.aRembourser(w), K.MODULES.negociation.cout);
  B.demissionner(w);
  assert.ok(w.carriere.compte.operations.some((o) => o.id.startsWith('rembourse')));
});

test('compétences : répéter une action ne rapporte presque rien', () => {
  const w = relire(libre),
    avant = M.personne.competence(w, 'communication');
  for (let i = 0; i < 500; i++) M.personne.gagner(w, 'communication', 0.3);
  const gain = M.personne.competence(w, 'communication') - avant;
  assert.ok(gain > 0 && gain <= K.EXPERIENCE_MOIS, `${gain}`);
});

test('réputation : un fait compte une fois, reste borné, s’explique ; vieillir n’efface pas le palmarès', () => {
  const w = relire(employe),
    r = M.reputation,
    x = { cle: 't', motif: 'Titre', effets: { sportive: 90, nationale: 6 }, pays: 'FRA', durable: true },
    avant = r.lire(w, 'sportive');
  assert.ok(r.fait(w, x));
  assert.equal(r.fait(w, x), false);
  const haut = r.lire(w, 'sportive');
  assert.ok(haut > avant && haut - avant <= K.EFFET_MAX);
  assert.equal(r.recents(w)[0].motif, 'Titre');
  for (let i = 0; i < 240; i++) r.vieillir(w);
  assert.ok(r.lire(w, 'sportive') < haut && r.lire(w, 'sportive') > avant);
  /* changer de pays : la renommée nationale ne suit pas, la mondiale oui */
  assert.ok(r.lire(w, 'nationale', 'ITA') < r.lire(w, 'nationale', 'FRA'));
  assert.equal(r.etiquettes(w).length, 0, 'aucune étiquette sans plusieurs faits');
  const [y] = w.carriere.mandats;
  y.saisons.push({ jeunes: 2500 }, { jeunes: 2100 });
  assert.deepEqual(
    r.etiquettes(w).map((e) => e.id),
    ['formateur'],
  );
  assert.match(r.etiquettes(w)[0].raison, /2 saisons/);
});

/* ---------- La demande à la direction ---------- */
/** 30 M€ demandés par le même club, aux mêmes graines ; seule la réputation change (`outils/managerControle.js`). */
const demandes = (capacite) => {
  const r = mesurerDemandes(relire(employe), capacite);
  for (const x of Object.values(r)) assert.equal(x.anomalies, 0, 'budget exact, trésorerie intacte, raison dite');
  return r;
};
test('demande de 30 M€ : la réputation aide à tous les niveaux, sans jamais garantir la réponse', () => {
  const r = demandes(30e8),
    oui = (x) => x.accorde + x.partiel;
  for (let i = 1; i < REPUTATIONS.length; i++)
    assert.ok(oui(r[REPUTATIONS[i]]) >= oui(r[REPUTATIONS[i - 1]]), `${REPUTATIONS[i]}`);
  assert.ok(oui(r[90]) > oui(r[15]) + 50);
  assert.ok(r[100].refuse > 0, 'un refus reste possible');
  assert.ok(oui(r[15]) > 0, 'un inconnu peut convaincre');
  for (const k of ['condition', 'report'])
    assert.ok(
      REPUTATIONS.some((x) => r[x][k]),
      k,
    );
  /* de 15 à 90 : quinze points, au plus */
  const note = (x) => D.noteDe({ finances: 50, resultats: 50, relation: 50, besoin: 50, passe: 50, reputation: x });
  assert.equal(Math.round(note(90) - note(15)), 15);
});
test('demande de 30 M€ quand le club ne peut dégager que 8 M€ : jamais plus, même à 100 de réputation', () => {
  const r = demandes(8e8);
  for (const x of REPUTATIONS) {
    assert.equal(r[x].accorde, 0);
    assert.ok(r[x].max <= 8e8 + 1, `${r[x].max}`);
  }
});
test('demande : avis avant l’envoi, même réponse après rechargement, et un refus ne se rejoue pas', () => {
  const w = relire(employe),
    x = { usage: 'transferts', raison: 'renfort', montant: 30e8 };
  w.date = '2026-07-20';
  const a = D.avis(w, x);
  assert.ok(a.tendance && a.pour.length + a.contre.length > 0 && a.autres.length);
  assert.ok(!/\d+ ?%/.test(JSON.stringify(a)), 'aucune fausse précision');
  assert.deepEqual(D.avis(w, x), a, 'regarder ne change rien');
  D.demander(w, x);
  const r = relire(w);
  for (const y of [w, r]) {
    y.date = y.demandes[0].reponseLe;
    D.jour(y);
  }
  assert.deepEqual(r.demandes, w.demandes);
  Object.assign(w.demandes[0], { etat: 'refuse', bilan: null });
  w.date = '2026-09-20';
  assert.match(D.refus(w, x), /déjà refusé/);
  assert.equal(D.refus(w, { ...x, raison: 'titre' }), null);
  assert.equal(D.refus(w, { ...x, montant: 10e8 }), null, 'nettement moins : la discussion se rouvre');
});
test('condition : vendre d’abord, puis toucher la somme une seule fois', () => {
  const w = relire(employe),
    f = w.clubs.get(MARSEILLE).fin;
  w.demandes = [
    {
      ...{
        id: 'd1',
        date: w.date,
        usage: 'transferts',
        raison: 'renfort',
        montant: 10e8,
        minimum: 0,
        etat: 'condition',
      },
      condition: { type: 'vente', valeur: 5e8, echeance: '2026-09-29', montant: 6e8, limite: '2026-07-11' },
    },
  ];
  D.repondre(w, { id: 'd1' }, 'accepter');
  assert.equal(w.demandes[0].etat, 'engage');
  const { budget } = f;
  D.jour(w);
  assert.equal(f.budget, budget);
  f.encaisse += 5e8;
  f.caisse += 40e8;
  M.engagements.jour(w);
  D.jour(w);
  D.jour(w);
  assert.equal(f.budget, budget + 6e8);
  assert.equal(w.carriere.engagements[0].etat, 'tenu');
});

/* ---------- Le nom et les joueurs ---------- */
test('recrue : un grand nom ouvre une discussion refusée à un inconnu, sans jamais forcer un joueur', () => {
  const w = relire(employe),
    dire = (j, v) => {
      for (const k of ['joueurs', 'mondiale', 'sportive']) w.carriere.reputation[k].v = v;
      return avisDuJoueur(w, j, w.moi, { statut: statutPour(w, j, w.moi), salaire: salaireAttendu(w, j, w.moi) });
    },
    l = [...w.joueurs.values()].filter((j) => j.clubId && j.clubId !== w.moi && !j.fictif && !j.pret && j.moy >= 78),
    vus = l.map((j) => [dire(j, 5).reponse, dire(j, 95).reponse]);
  assert.ok(
    vus.some(([a, b]) => a === 'non' && b !== 'non'),
    'le nom ouvre au moins une porte',
  );
  assert.ok(
    vus.some(([, b]) => b === 'non'),
    'et n’en force pas d’autres',
  );
  assert.ok(
    vus.every(([a, b]) => !(a !== 'non' && b === 'non')),
    'un nom ne nuit jamais',
  );
});

/* ---------- Sauvegardes ---------- */
/** Une sauvegarde telle qu'elle existait avant cette version. */
const avantV1 = (w) => {
  const etat = JSON.parse(ecrire(w));
  delete etat.carriere;
  const { clubId, debut, fin, salaire } = etat.poste.contrat;
  etat.poste.contrat = { clubId, debut, fin, salaire };
  return etat;
};
test('ancienne sauvegarde : club, contrat, parcours et réputation gardés, aucun salaire rétroactif', () => {
  const source = relire(vieille);
  for (let k = 0; k < 40; k++) passerUnJour(source);
  source.poste.historique.push({
    clubId: MARSEILLE,
    debut: '2024-07-01',
    fin: '2026-05-01',
    motif: 'licencie',
    v: 9,
    n: 1,
    d: 9,
  });
  const etat = avantV1(source),
    copie = JSON.stringify(etat),
    w = new Monde({ ...commun, etat });
  assert.equal(JSON.stringify(etat), copie, 'l’original n’est pas modifié');
  assert.equal(w.moi, CLUB);
  assert.equal(w.clubs.get(CLUB).coach.grade, source.clubs.get(CLUB).coach.grade);
  assert.deepEqual(w.poste.historique, etat.poste.historique);
  for (const k of ['clubId', 'debut', 'fin', 'salaire']) assert.equal(w.poste.contrat[k], etat.poste.contrat[k]);
  assert.ok(Math.abs(B.reputation(w) - B.reputationDeDepart(w)) <= 1);
  assert.equal(w.carriere.compte.solde, 0);
  assert.equal(w.poste.contrat.payeJusque, w.date);
  assert.ok(Object.keys(K.COMPETENCES).every((k) => M.personne.competence(w, k) === K.NEUTRE));
  assert.ok(M.contrat.peut(w, 'recrutement') && M.contrat.peut(w, 'ventes'), 'tous les droits d’avant');
  /* ouvrir dix fois ne change rien */
  let r = w;
  const fixe = ecrire(w);
  for (let k = 0; k < 10; k++) r = relire(r);
  assert.equal(ecrire(r), fixe);
});
test('sauvegarde illisible ou trop récente : l’ouverture s’arrête, l’original reste intact', () => {
  for (const abimer of [
    (e) => (e.carriere.compte.solde = -5),
    (e) => (e.carriere.compte = null),
    (e) => (e.carriere.version = 99),
  ]) {
    const etat = JSON.parse(ecrire(employe));
    abimer(etat);
    const copie = JSON.stringify(etat);
    assert.throws(() => new Monde({ ...commun, etat }), /endommagée|plus récente/);
    assert.equal(JSON.stringify(etat), copie);
  }
});
test('deux carrières ouvertes ensemble restent indépendantes', () => {
  const a = relire(libre),
    b = relire(libre),
    fixe = ecrire(b);
  M.etudes.inscrire(a, { id: 'C' });
  M.agent.engager(a, 'local');
  M.reputation.fait(a, { cle: 'z', motif: 'x', effets: { mondiale: 4 } });
  assert.equal(ecrire(b), fixe);
});
test('le potentiel d’un joueur n’apparaît nulle part dans la carrière du manager', () => {
  assert.ok(!/potentiel/i.test(JSON.stringify([employe.carriere, libre.carriere])));
});
