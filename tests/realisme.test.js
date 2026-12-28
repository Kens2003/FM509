/** Marché, trésorerie, entraîneurs, Europe et premier jour : les règles du monde réaliste. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { postesJouables } from '../src/donnees/configuration/postesProches.js';
import { Monde } from '../src/carriere/monde.js';
import * as N from '../src/carriere/negociations.js';
import * as F from '../src/carriere/finances.js';
import * as rivalites from '../src/carriere/rivalites.js';
import * as affinites from '../src/carriere/affinites.js';
import * as climat from '../src/carriere/climat.js';
import * as europe from '../src/carriere/europe.js';
import * as courrier from '../src/carriere/courrier.js';
import { chaines, rivauxPour } from '../src/carriere/mercato.js';
import { ranger } from '../src/carriere/menage.js';
import { refusReglement, jour as surveiller } from '../src/carriere/reglement.js';
import { ordreParPays } from '../src/carriere/saisons.js';
import { composerChapeaux, tirerPhase } from '../src/competitions/tirage.js';
import { PRIMES_UEFA, primeDuRang } from '../src/competitions/primes.js';
import { generateur } from '../src/donnees/services/hasard.js';

const base = await ouvrirBase(),
  contrats = new Map();
for (const l of base.editions.keys()) {
  await base.chargerChampionnat(l);
  for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
}
const MOI = 'C000048',
  REAL = 'C000060',
  CITY = 'C000015',
  M = 1e8,
  monde = (plus = {}) => new Monde({ base, contrats, graine: 7, date: '2026-07-01', moi: MOI, ...plus }),
  relire = (m) => monde({ etat: JSON.parse(JSON.stringify(m.enregistrer())), date: m.date }),
  fin = (m, id) => m.clubs.get(id).fin,
  dossier = (m, id) => m.dossiers.find((o) => o.id === id),
  parNom = (m, re) => [...m.joueurs.values()].find((j) => re.test(j.nom) && !j.fictif),
  cible = (m) => [...m.joueurs.values()].find((j) => j.clubId && j.clubId !== MOI && !j.pret && j.moy === 80),
  /* huit semaines du marché d'été, partagées par les tests qui ne font que lire */
  ete = monde();
while (ete.date < '2026-08-26') {
  if (ete.matchDuJour) ete.simuler(ete.matchDuJour);
  ete.jour();
}

test('postes proches : les créateurs jouent aussi au milieu et sur les côtés, sans toucher aux gardiens', () => {
  const m = monde(),
    postes = (re) => {
      const j = parNom(m, re);
      return [j.poste, ...j.secondaires];
    };
  assert.ok(postes(/^Dani Olmo/).includes('CM'));
  for (const p of ['AM', 'CM', 'RM', 'RW']) assert.ok(postes(/Arda G/).includes(p), `Güler ${p}`);
  const meneurs = [...m.joueurs.values()].filter((j) => j.poste === 'AM' && !j.fictif);
  assert.ok(meneurs.filter((j) => j.secondaires.includes('CM')).length > meneurs.length * 0.7);
  assert.deepEqual(postesJouables('X', 'GK', [], Array(29).fill(70)), []);
});

test('échéancier : 24 M€ en trois fois, montants libres, et la somme tombe toujours juste', () => {
  assert.deepEqual(F.echeancier(24 * M, 3), [8 * M, 8 * M, 8 * M]);
  assert.deepEqual(F.echeancier(24 * M, 3, [12 * M, 6 * M, 6 * M]), [12 * M, 6 * M, 6 * M]);
  assert.throws(() => F.echeancier(24 * M, 3, [12 * M, 6 * M, 5 * M]), /égale/);
  for (const v of [1, 100, 1_000_000_01, 77_777_777_77])
    for (const n of [1, 2, 3]) {
      assert.equal(
        F.echeancier(v, n).reduce((a, b) => a + b, 0),
        v,
      );
    }
  assert.equal(F.anniversaire('2028-02-29', 1), '2029-02-28');
});

test('paiement étalé : mêmes dates des deux côtés, budget rendu une seule fois, rien n’est repayé après reprise', () => {
  const m = monde(),
    [a, v] = [fin(m, MOI), fin(m, REAL)],
    avant = { a: a.caisse, ab: a.budget, v: v.caisse, vb: v.budget };
  F.payer(a, v, 24 * M, '2026-07-01', 3, [12 * M, 6 * M, 6 * M]);
  assert.equal(avant.a - a.caisse, 12 * M);
  assert.equal(avant.ab - a.budget, 24 * M);
  assert.equal(v.caisse - avant.v, 12 * M);
  assert.equal(v.budget - avant.vb, 9 * M);
  assert.deepEqual(
    a.echeances.map(([d, x]) => [d, -x]),
    v.echeances.map(([d, x]) => [d, x]),
  );
  assert.equal(F.engagements(a).aPayer, 12 * M);
  const m2 = relire(m),
    [a2, v2] = [fin(m2, MOI), fin(m2, REAL)];
  for (const f of [a2, v2]) for (let k = 0; k < 2; k++) F.echeancesDuJour(f, '2027-07-01');
  assert.equal(avant.a - a2.caisse, 18 * M);
  assert.equal(avant.ab - a2.budget, 24 * M, 'le budget était déjà engagé en entier');
  assert.equal(v2.budget - avant.vb, 13.5 * M);
});

test('deux accords le même jour : chaque offre réserve sa part, un refus libère la sienne', () => {
  const m = monde(),
    f = fin(m, MOI),
    [j, k] = [...m.joueurs.values()].filter((x) => x.clubId && x.clubId !== MOI && !x.pret && x.moy === 80),
    libre = F.disponible(f),
    a = N.offrir(m, { joueurId: j.id, montant: Math.round(libre * 0.6) });
  assert.throws(() => N.offrir(m, { joueurId: k.id, montant: Math.round(libre * 0.6) }));
  const b = N.offrir(m, { joueurId: k.id, montant: Math.round(libre * 0.3) });
  assert.equal(f.engage, Math.round(libre * 0.6) + Math.round(libre * 0.3));
  N.repondre(m, { id: a, choix: 'retirer' });
  assert.equal(f.engage, Math.round(libre * 0.3));
  assert.equal(dossier(m, b).statut, 'attente');
});

test('réponse le lendemain ; le dernier jour, à l’heure puis à la demi-heure', () => {
  const m = monde(),
    o = dossier(m, N.offrir(m, { joueurId: cible(m).id, montant: M }));
  assert.equal(o.reponseLe, '2026-07-02');
  assert.equal(N.heureSuivante('10:00'), '11:00');
  assert.equal(N.heureSuivante('18:00'), '18:30');
  assert.equal(N.heureSuivante('23:00'), null);
  const d = relire(ete);
  while (!N.dernierJour(d)) {
    if (d.matchDuJour) d.simuler(d.matchDuJour);
    d.jour();
  }
  const x = [...d.joueurs.values()].find(
      (j) => j.moy === 79 && j.clubId && j.clubId !== MOI && !j.pret && !N.refusOffre(d, j.id),
    ),
    p = dossier(d, N.offrir(d, { joueurId: x.id, montant: M }));
  assert.equal(p.reponseA, '10:00');
  assert.ok(N.avancerHeure(d));
  assert.notEqual(p.statut, 'attente');
  let n = 1;
  while (N.avancerHeure(d)) n++;
  assert.equal(n, 19);
  assert.equal(relire(d).heure, '23:00');
});

test('enchères : le club relancé passe devant ou abandonne, sans dépasser ses moyens', () => {
  const m = monde(),
    j = parNom(m, /^Jules Kound/),
    deux = rivauxPour(m, j, [], generateur(1), { minimum: 0, n: 40 }).slice(0, 2);
  assert.equal(deux.length, 2);
  const [a, b] = deux.map(({ club }, k) => dossier(m, m.recevoirOffre(j, club, (50 + 5 * k) * M)) ?? m.dossiers[0]);
  assert.equal(rivalites.mieuxPlace(m, a), b);
  assert.equal(rivalites.mieuxPlace(m, b), null);
  a.max = 60 * M;
  a.encheres = 1;
  const v = rivalites.surenchere(m, a, b.montant);
  assert.ok(v > b.montant && v <= 60 * M * 1.03 + 1, `${v / M}`);
  a.max = 52 * M;
  assert.equal(rivalites.surenchere(m, a, b.montant), null);
});

test('marché : beaucoup de clubs actifs, sans excès, avec réactions en chaîne et raisons des refus', () => {
  const l = ete.transferts.filter((t) => t.annee === 2026),
    achats = l.filter((t) => t.montant > 0 && t.type === 'Transfert'),
    clubs = new Set(l.flatMap((t) => [t.de, t.vers])),
    arrivees = Object.values(Object.groupBy(l, (t) => t.vers)).map((x) => x.length);
  assert.ok(achats.length > 90, `${achats.length} achats`);
  assert.ok(clubs.size > 110, `${clubs.size} clubs actifs`);
  assert.ok(Math.max(...arrivees) <= 12, `${Math.max(...arrivees)} arrivées dans un club`);
  assert.equal(new Set(l.map((t) => t.id)).size, l.length, 'chaque opération est comptée une fois');
  const c = chaines(ete);
  assert.ok(c.length > 0);
  for (const s of c) for (const [k, t] of s.entries()) if (k) assert.equal(t.vers, s[k - 1].de);
  for (const k of ['prix', 'interet', 'salaire']) assert.ok(ete.mercato.compte[k] > 0, k);
  for (const club of ete.clubs.values()) if (club.ligue) assert.ok(club.fin.budget - club.fin.engage > -1e10);
});

test('vente promise mais manquée : le directeur sportif montre le risque pour la caisse', () => {
  const m = monde(),
    j = m.effectif(MOI).find((x) => x.moy >= 80);
  m.recevoirOffre(j, m.clubs.get(REAL), 40 * M);
  const o = m.dossiers[0];
  Object.assign(o, { accord: true, echeance: '2026-07-01' });
  fin(m, MOI).caisse = 5 * M;
  fin(m, MOI).echeances.push(['2026-12-01', -20 * M, 'Achats de joueurs']);
  m.date = '2026-07-02';
  N.jour(m);
  const msg = m.messages.find((x) => /ne se fera pas/.test(x.objet));
  assert.match(msg.corps.join(' '), /président.*20 M€.*5 M€/i);
  assert.equal(o.statut, 'expiree');
});

test('règlement : prêts plafonnés, mineur protégé, club dans le rouge privé d’achats payants', () => {
  const m = monde(),
    /* un joueur du championnat anglais : tout départ est un transfert international */
    j = { ...[...m.joueurs.values()].find((x) => x.clubId === CITY && x.moy >= 80 && !x.pret) },
    op = { type: 'achat', joueurId: j.id, de: j.clubId, vers: MOI, montant: M };
  assert.deepEqual(refusReglement(m, op, j), []);
  assert.ok(refusReglement(m, op, { ...j, naissance: '2010-01-01' }).includes('mineur'));
  fin(m, MOI).caisse = -M;
  for (const d of ['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01']) {
    m.date = d;
    surveiller(m);
  }
  assert.ok(refusReglement(m, op, j).includes('interdit'));
  assert.ok(!refusReglement(m, { ...op, montant: 0 }, j).includes('interdit'));
  assert.ok(relire(m).clubs.get(MOI).surveillance.interdit);
});

test('entraîneurs : Simeone ne va ni au Real ni au Barça, Guardiola ne revient pas à City de sitôt', () => {
  const m = monde(),
    simeone = { id: 'E000047', grade: 'A+', pays: 'ESP' },
    pep = { id: 'X23483682', grade: 'A+', pays: 'ENG' };
  for (const id of [REAL, MOI]) assert.match(affinites.impossible(m, m.clubs.get(id), simeone), /jamais/);
  const guingamp = [...m.clubs.values()].find((c) => c.niveau < 70 && c.pays === 'FRA');
  assert.match(affinites.impossible(m, guingamp, simeone), /modeste/);
  m.date = '2027-12-10';
  assert.equal(affinites.repondre(m, m.clubs.get(CITY), pep).oui, false);
});

test('crise de vestiaire : elle retombe, reste bornée et se sauvegarde', () => {
  const m = monde(),
    c = m.clubs.get('C000016');
  c.doute = 0.5;
  const avant = climat.poids(c);
  climat.relancer(c);
  assert.ok(climat.poids(c) < avant && climat.poids(c) > 0);
  assert.equal(relire(m).clubs.get('C000016').doute, c.doute);
});

test('Europe : tirage possible même avec un pays très représenté, et primes décroissantes', () => {
  const clubs = Array.from({ length: 36 }, (_, i) => ({
    id: `c${i}`,
    pays: i < 9 ? 'ENG' : ['ESP', 'GER', 'ITA', 'FRA', 'POR', 'NED', 'BEL', 'TUR', 'GRE'][i % 9],
  }));
  const chapeaux = composerChapeaux(clubs, 9);
  assert.equal(new Set(chapeaux.flat().map((c) => c.id)).size, 36);
  for (const ch of chapeaux) {
    assert.equal(ch.length, 9);
    for (const x of ch) assert.ok(ch.filter((y) => y.pays === x.pays).length <= 3);
  }
  for (let g = 0; g < 4; g++) assert.ok(tirerPhase(chapeaux, 2, generateur(g)));
  /* vingt clubs d'un pays : aucun tirage sans derby national, la saison continue quand même */
  const trop = composerChapeaux(
      clubs.map((c, i) => ({ ...c, pays: i < 20 ? 'ENG' : c.pays })),
      9,
    ),
    paires = tirerPhase(trop, 2, generateur(1));
  assert.equal(new Set(paires.map(([a, b]) => [a.id, b.id].sort().join())).size, 144);
  for (const c of clubs) assert.equal(paires.filter((p) => p.some((x) => x.id === c.id)).length, 8);
  assert.ok(primeDuRang('UCL', 1) > primeDuRang('UCL', 20));
  assert.ok(PRIMES_UEFA.UCL.titre > PRIMES_UEFA.UECL.titre);
});

test('Europe : chaque place a une raison, les coupes en suspens restent provisoires, les clubs extérieurs vivent', () => {
  const { r, infos } = europe.attribuer(ete, ordreParPays(ete)),
    tous = Object.values(r).flat();
  assert.equal(new Set(tous).size, tous.length, 'un club ne joue qu’une coupe');
  assert.ok([...infos.values()].some((x) => x.provisoire));
  assert.ok([...infos.values()].some((x) => x.acces === 'tour'));
  const m = relire(ete),
    dehors = [...m.clubs.values()].filter((c) => !c.ligue && m.effectif(c.id).length > 15),
    photo = () => new Map(dehors.map((c) => [c.id, m.effectif(c.id).map((j) => j.id)]));
  assert.ok(dehors.length > 20);
  const avant = photo();
  europe.renouveler(m, true);
  const apres = photo();
  assert.ok(dehors.filter((c) => apres.get(c.id).join() !== avant.get(c.id).join()).length > dehors.length * 0.6);
  for (const c of dehors) assert.ok(m.effectif(c.id).length >= 18, c.nom);
});

test('courrier : une cible partie n’est plus présentée comme disponible, un joueur vendu ailleurs non plus', () => {
  const m = monde(),
    j = cible(m);
  j.liste = true;
  assert.equal(courrier.occasion(m, j).fait, 'liste');
  const cibles = [{ joueurId: j.id, clubId: j.clubId }];
  assert.deepEqual(courrier.perimees(m, cibles), []);
  j.clubId = REAL === j.clubId ? CITY : REAL;
  assert.deepEqual(courrier.perimees(m, cibles), [{ joueurId: j.id, clubId: j.clubId }]);
});

test('longue carrière : les vieilles lignes s’effacent, les nôtres et les records restent', () => {
  const m = relire(ete),
    ligne = (x) => ({ id: `T${Math.random()}`, date: '2020-07-01', annee: 2020, joueurId: cible(m).id, ...x }),
    vieux = [
      ligne({ de: REAL, vers: CITY, montant: M }),
      ligne({ de: REAL, vers: MOI, montant: M }),
      ligne({ de: REAL, vers: CITY, montant: 90 * M }),
    ];
  m.transferts.unshift(...vieux);
  ranger(m);
  assert.deepEqual(
    vieux.map((t) => m.transferts.includes(t)),
    [false, true, true],
  );
  const a = JSON.stringify(m.enregistrer());
  assert.equal(JSON.stringify(relire(m).enregistrer()), a);
});
