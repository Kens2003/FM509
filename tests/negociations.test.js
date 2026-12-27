/** Offres, contre-offres, clauses et budget salarial : ce qui est promis, dû et payé. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { Monde } from '../src/carriere/monde.js';
import * as N from '../src/carriere/negociations.js';
import * as B from '../src/carriere/budgets.js';
import * as C from '../src/carriere/clauses.js';
import { valeurDe } from '../src/carriere/joueurs.js';
import { prixDemande, prixDeVente } from '../src/carriere/marche.js';

const base = await ouvrirBase(),
  contrats = new Map();
for (const l of base.editions.keys()) {
  await base.chargerChampionnat(l);
  for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
}
const MOI = 'C000048',
  monde = (plus = {}) => new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: MOI, ...plus }),
  relire = (m) => monde({ etat: JSON.parse(JSON.stringify(m.enregistrer())), date: m.date }),
  demain = (m) => {
    m.date = new Date(Date.parse(m.date) + 864e5).toISOString().slice(0, 10);
    N.jour(m);
  },
  dossier = (m, id) => m.dossiers.find((o) => o.id === id),
  caisse = (m, id) => m.clubs.get(id).fin.caisse;
const cibles = (m, n) =>
  [...m.joueurs.values()]
    .filter(
      (j) => j.clubId && j.clubId !== MOI && !j.fictif && !j.pret && j.moy >= 80 && j.moy <= 83 && j.poste !== 'GK',
    )
    .slice(0, n);
/** Suit une discussion : à chaque réponse, on comble une partie de l'écart. */
function discuter(m, id, pas = 0.5) {
  const o = dossier(m, id);
  for (let d = 0; d < 40 && N.actif(o) && o.statut !== 'acceptee'; d++) {
    demain(m);
    if (o.statut === 'contre')
      N.repondre(m, { id, choix: 'modifier', montant: Math.round(o.montant + (o.contre - o.montant) * pas) });
  }
  return o;
}

test('valeur, prix demandé et prix final sont trois choses différentes', () => {
  const m = monde(),
    l = cibles(m, 60),
    ecarts = l.map((j) => prixDeVente(m, j) / valeurDe(j, m.date));
  assert.ok(Math.max(...ecarts) - Math.min(...ecarts) > 0.2, 'le prix dépend du club et du contrat');
  assert.ok(l.every((j) => prixDemande(m, j) >= prixDeVente(m, j) * 0.9));
});

test('une discussion dure plusieurs tours, peut aboutir ou échouer', () => {
  const m = monde(),
    fins = new Set();
  let tours = 0;
  for (const j of cibles(m, 14)) {
    let id;
    try {
      id = N.offrir(m, { joueurId: j.id, montant: Math.round(valeurDe(j, m.date) * 0.8) });
    } catch {
      continue;
    }
    const o = discuter(m, id, fins.has('acceptee') ? 0.05 : 0.6);
    fins.add(o.statut);
    tours = Math.max(tours, o.tour);
    if (o.statut === 'acceptee') N.repondre(m, { id, choix: 'retirer' });
  }
  assert.ok(fins.has('acceptee') && fins.has('refusee'), [...fins].join());
  assert.ok(tours >= 3, 'plusieurs échanges');
});

test('mettre en pause rend l’argent réservé, reprendre le réserve de nouveau', () => {
  const m = monde(),
    f = m.clubs.get(MOI).fin,
    j = cibles(m, 1)[0],
    avant = f.engage,
    id = N.offrir(m, { joueurId: j.id, montant: valeurDe(j, m.date) }),
    reserve = f.engage;
  assert.ok(reserve > avant);
  N.repondre(m, { id, choix: 'suspendre' });
  assert.equal(f.engage, avant);
  const relu = relire(m);
  assert.equal(dossier(relu, id).statut, 'suspendue');
  N.repondre(relu, { id, choix: 'reprendre' });
  assert.equal(relu.clubs.get(MOI).fin.engage, reserve);
  N.repondre(relu, { id, choix: 'retirer' });
  assert.equal(relu.clubs.get(MOI).fin.engage, avant);
});

test('une offre reçue se négocie : prix, bonus et part à la revente', () => {
  const m = monde(),
    j = m.effectif(MOI).find((x) => x.moy >= 80 && x.poste !== 'GK' && !x.pret),
    id = m.recevoirOffre(j, m.clubs.get('C000015'), Math.round(prixDemande(m, j) * 0.8)),
    o = dossier(m, id),
    depart = o.montant;
  N.repondre(m, {
    ...{ id, choix: 'modifier', montant: Math.round(o.montant * 1.12), revente: 10 },
    clauses: { matchs: 2e8 },
  });
  for (let d = 0; d < 20 && o.statut === 'contre'; d++) demain(m);
  assert.notEqual(o.statut, 'contre', 'le club a répondu');
  assert.ok(o.montant >= depart, 'il ne baisse pas son offre');
  assert.ok(o.historique.length >= 3);
});

test('un bonus n’est payé qu’à sa condition, une seule fois, même après une sauvegarde', () => {
  let m = monde();
  const j = m.effectif(MOI).find((x) => x.poste !== 'GK' && !x.pret),
    VENDEUR = 'C000015';
  C.inscrire(m, { id: 'essai', joueurId: j.id, vers: MOI, bonus: { matchs: 5e8, buts: 3e8 }, revente: 20 }, VENDEUR);
  assert.equal(B.etatSalarial(m, MOI).aPayer, 8e8, 'promis, pas payé');
  const jouer = (buts = 0) => C.apresMatch(m, MOI, [{ id: j.id, minutes: 90, buts }]),
    depart = caisse(m, VENDEUR);
  for (let i = 0; i < 24; i++) jouer();
  assert.equal(caisse(m, VENDEUR), depart);
  m = relire(m);
  assert.equal(jouer().length, 1, 'le 25e match déclenche le bonus');
  assert.equal(caisse(m, VENDEUR), depart + 5e8);
  m = relire(m);
  for (let i = 0; i < 10; i++) jouer();
  assert.equal(caisse(m, VENDEUR), depart + 5e8, 'jamais deux fois');
  assert.equal(jouer(15).length, 1);
  C.departDuJoueur(m, j.id, MOI, 1e10);
  assert.equal(caisse(m, VENDEUR), depart + 8e8 + 2e9, 'puis 20 % de la revente');
  C.departDuJoueur(m, j.id, MOI, 1e10);
  assert.equal(caisse(m, VENDEUR), depart + 8e8 + 2e9);
});

test('les primes du joueur pèsent dans sa décision et sont versées par le club', () => {
  const m = monde(),
    j = m.effectif(MOI).find((x) => x.moy >= 82 && !x.pret && x.contrat),
    sec = { salaire: j.contrat.salaire, duree: 3, statut: j.contrat.statut };
  assert.ok(C.equivalent(j, { ...sec, primes: { signature: 9e8, buts: 1e7 } }) > C.equivalent(j, sec));
  j.contrat.prime = 1e6;
  j.contrat.primes = { buts: 2e6, passes: 1e6 };
  const avant = caisse(m, MOI);
  C.apresMatch(m, MOI, [{ id: j.id, minutes: 90, buts: 2, passes: 1 }]);
  assert.equal(caisse(m, MOI), avant - 6e6);
});

test('un joueur contre-propose puis se lasse', () => {
  const m = monde(),
    j = m.effectif(MOI).find((x) => x.moy >= 85 && !x.pret && !N.refusContrat(m, x.id));
  let r,
    n = 0;
  do r = N.contracter(m, { joueurId: j.id, salaire: Math.round(j.contrat.salaire * 0.7), duree: 3 });
  while (!r.accord && !r.refus && ++n < 10);
  assert.ok(r.refus, r.motif);
  assert.ok(n <= 5);
  assert.ok(N.refusContrat(m, j.id), 'il faut lui laisser du temps');
});

test('le budget salarial se lit saison par saison, se bascule et se demande', () => {
  const m = monde(),
    f = m.clubs.get(MOI).fin,
    e = B.etatSalarial(m, MOI);
  assert.equal(e.masse, m.masse(MOI));
  assert.equal(e.marge, e.autorise - e.masse - e.futurs);
  assert.ok(e.saisons[0].montant >= e.saisons[3].montant, 'les contrats finissent');
  const budget = f.budget,
    plafond = f.plafond,
    v = Math.floor(B.basculable(m) / 2);
  assert.ok(v > 0);
  B.basculer(m, v);
  assert.ok(f.plafond > plafond && f.budget < budget);
  assert.ok(B.refusBascule(m, 1e13), 'pas plus que le budget');
  assert.throws(() => B.basculer(m, -5));
  const r = B.demander(m, 1e9);
  assert.ok(r.accorde >= 0 && r.accorde <= 1e9 && r.motif);
  assert.ok(B.refusDemande(m, 1e9), 'une seule demande à la fois');
  const relu = relire(m);
  assert.equal(relu.clubs.get(MOI).fin.plafond, f.plafond);
  assert.ok(B.refusDemande(relu, 1e9));
});
