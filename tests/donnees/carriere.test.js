/** Carrières, sur une petite base inventée de deux clubs : aucune dépendance aux données réelles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BaseDonnees } from '../../src/donnees/services/chargementDonnees.js';
import { estimerAttributs } from '../../src/donnees/services/calculNiveau.js';
import { preparerMatch, statistiquesDuMatch } from '../../src/donnees/adaptateurs/adaptateurMoteur.js';
import {
  ageDansCarriere,
  avancerDate,
  creerCarriere,
  effectifCarriere,
  enregistrerMatch,
  faireProgresser,
  migrer,
  prendreRetraite,
  terminerPret,
  transferer,
  valeurDansCarriere,
} from '../../src/donnees/services/carriere.js';
import { StockageMemoire } from '../../src/donnees/services/stockage.js';
import { Match } from '../../src/moteur/match.js';

const POSTES = [
  'GK',
  'RB',
  'CB',
  'CB',
  'LB',
  'DM',
  'CM',
  'RW',
  'AM',
  'LW',
  'ST',
  'GK',
  'CB',
  'LB',
  'CM',
  'DM',
  'AM',
  'RW',
  'ST',
  'CB',
  'RB',
];
const L = 'L00001',
  CLUBS = ['C000001', 'C000002'];
function fichiers() {
  const joueurs = [],
    est = {},
    contrats = [];
  for (const [c, club] of CLUBS.entries())
    for (const [i, poste] of POSTES.entries()) {
      const n = c * 100 + i + 1,
        /* identifiants hors de la base réelle, pour ne pas recevoir ses notes de référence */
        id = `P${String(9e7 + n).padStart(8, '0')}`,
        contrat = `CT${String(n).padStart(8, '0')}`;
      joueurs.push({
        id,
        clubActuelId: club,
        clubProprietaireId: club,
        enPret: false,
        contratActuelId: contrat,
        identite: { nomUsuel: `Joueur ${n}`, dateNaissance: `${2008 - (i % 16)}-02-28`, nationalites: ['FRA'] },
        profilSportif: { numero: i + 1, postePrincipal: poste },
      });
      contrats.push({ id: contrat, joueurId: id, clubId: club, type: 'professionnel', dateExpiration: '2028-06-30' });
      est[id] = {
        notes: estimerAttributs({ id, niveau: 74 - (i > 10 ? 5 : 0), poste, age: 25 }),
        personnalite: Array(12).fill(60),
        profil: {
          niveauGeneral: 74 - (i > 10 ? 5 : 0),
          potentiel: 80,
          developpement: 'regulier',
          ageRetraite: 35,
          statutEffectif: 'titulaire',
        },
        valeur: 100,
        salaire: 500,
      };
    }
  return {
    'manifeste.json': {
      versionSchema: 1,
      versionDonnees: 'essai',
      dateReference: '2026-12-26',
      saison: '2026-2027',
      provenances: {},
      fichiers: {},
    },
    'championnats.json': [{ id: L, nomOfficiel: 'Essai', nomCourt: 'Essai', pays: 'FRA' }],
    'saisons/2026-2027.json': [{ championnatId: L, saison: '2026-2027', clubs: CLUBS }],
    'clubs.json': CLUBS.map((id, i) => ({
      id,
      identite: { nomCourt: `Club ${i + 1}`, abreviation: `CL${i + 1}`, pays: 'FRA' },
      championnatActuelId: L,
      division: 1,
    })),
    'estimations/clubs.json': Object.fromEntries(CLUBS.map((id) => [id, { financesSimulees: { tresorerie: 5e9 } }])),
    [`joueurs/${L}.json`]: joueurs,
    [`estimations/joueurs/${L}.json`]: est,
    [`contrats/${L}.json`]: contrats,
  };
}
const F = fichiers();
const ouvrir = () => new BaseDonnees(async (c) => JSON.parse(JSON.stringify(F[c]))).ouvrir();
const nouvelle = async (nom = 'A', graine = 1) => creerCarriere(await ouvrir(), { nom, graine });

test('une carrière part de la date de référence, et le temps fait vieillir ses joueurs', async () => {
  const c = await nouvelle();
  assert.equal(c.dateJeu, '2026-12-26');
  assert.equal(ageDansCarriere(c, 'P90000001'), 18);
  avancerDate(c, 64);
  assert.equal(c.dateJeu, '2027-02-28');
  assert.equal(ageDansCarriere(c, 'P90000001'), 19);
  avancerDate(c, 365 * 10);
  assert.ok(ageDansCarriere(c, 'P90000001') >= 28);
  assert.equal(c.saison, '2036-2037');
});
test('transfert, prêt, retour et retraite : un joueur n’est jamais dupliqué', async () => {
  const c = await nouvelle(),
    [a, b] = CLUBS,
    id = 'P90000010',
    total = () => effectifCarriere(c, a).length + effectifCarriere(c, b).length;
  transferer(c, { joueurId: id, versClubId: b, type: 'pret', finPret: '2027-06-30' });
  assert.equal(c.joueurs[id].clubProprietaireId, a);
  assert.equal(c.joueurs[id].clubActuelId, b);
  assert.equal(total(), 42);
  assert.throws(() => transferer(c, { joueurId: id, versClubId: a, type: 'pret' }), /prêt/);
  avancerDate(c, 190);
  assert.equal(c.joueurs[id].clubActuelId, a, 'le prêt se termine seul');
  assert.equal(c.joueurs[id].enPret, false);
  const t = transferer(c, { joueurId: id, versClubId: b, montant: 1250000050 });
  assert.equal(c.transferts.at(-1).montant, 1250000050);
  assert.match(t.id, /^TR5\d{7}$/, 'les identifiants de carrière ont leur propre plage');
  assert.equal(c.joueurs[id].clubProprietaireId, b);
  assert.throws(() => transferer(c, { joueurId: id, versClubId: a, montant: 0.5 }), /centimes/);
  assert.throws(() => transferer(c, { joueurId: id, versClubId: 'C999999' }), /absent/);
  assert.throws(() => terminerPret(c, id), /prêt/);
  assert.equal(total(), 42);
  prendreRetraite(c, id);
  assert.equal(total(), 41);
  assert.throws(() => transferer(c, { joueurId: id, versClubId: a }), /retraite/);
});
test('deux carrières et la base restent indépendantes', async () => {
  const base = await ouvrir(),
    a = await creerCarriere(base, { nom: 'A', graine: 1 }),
    b = await creerCarriere(base, { nom: 'B', graine: 2 }),
    id = 'P90000010',
    avant = JSON.stringify([b, (await base.joueur(id)) ?? base.index.parId.get(id)]);
  transferer(a, { joueurId: id, versClubId: CLUBS[1] });
  faireProgresser(a, id);
  a.clubs[CLUBS[0]].finances.tresorerie = 0;
  assert.equal(JSON.stringify([b, base.index.parId.get(id)]), avant);
  assert.throws(() => {
    base.index.parId.get(id).clubActuelId = 'x';
  }, TypeError);
});
test('progression reproductible, valeur recalculée', async () => {
  const [a, b] = await Promise.all([nouvelle('A', 7), nouvelle('A', 7)]),
    id = 'P90000001';
  const v = valeurDansCarriere(a, id);
  faireProgresser(a, id, { duree: 3 });
  faireProgresser(b, id, { duree: 3 });
  assert.deepEqual(a.joueurs[id].notes, b.joueurs[id].notes);
  assert.ok(a.joueurs[id].niveau > 74 && valeurDansCarriere(a, id) > v);
});
test('sauvegarde : aller-retour, plusieurs emplacements, migration, version trop récente', async () => {
  const s = new StockageMemoire(),
    a = await nouvelle('A', 1),
    b = await nouvelle('B', 2);
  await s.ecrire(a);
  await s.ecrire(b);
  assert.equal((await s.lister()).length, 2);
  const copie = await s.lire(a.id);
  assert.deepEqual(copie, a);
  copie.nom = 'changé';
  assert.equal((await s.lire(a.id)).nom, 'A');
  await s.supprimer(a.id);
  assert.equal(await s.lire(a.id), null);
  assert.equal((await s.lire(b.id)).nom, 'B');

  const ancienne = { versionSauvegarde: 1, x: 1 },
    r = migrer(ancienne, { 1: (o) => ({ ...o, y: o.x + 1 }), 2: (o) => ({ ...o, z: 0 }) }, 3);
  assert.deepEqual(r, { versionSauvegarde: 3, x: 1, y: 2, z: 0 });
  assert.equal(ancienne.versionSauvegarde, 1, 'l’original est intact');
  assert.throws(() => migrer({ versionSauvegarde: 99 }), /plus récente/);
  assert.throws(() => migrer({ versionSauvegarde: 1 }, {}, 2), /Aucune migration/);
});
test('un match simulé remplit les statistiques de la carrière, sans toucher aux réelles', async () => {
  const c = await nouvelle(),
    equipe = (id) => ({ club: c.clubs[id], joueurs: effectifCarriere(c, id) }),
    m = new Match(5, preparerMatch(equipe(CLUBS[0]), equipe(CLUBS[1])));
  while (m.phase !== 'end') m.step();
  const lignes = statistiquesDuMatch(m);
  enregistrerMatch(c, { competition: 'championnat', clubs: CLUBS, score: [...m.score], lignes });
  const toutes = Object.values(c.statistiques).flat();
  assert.ok(toutes.length >= 22);
  assert.ok(toutes.every((l) => l.origine === 'simulee' && c.joueurs[l.joueurId]));
  /* un but contre son camp n'est crédité à personne */
  assert.ok(toutes.reduce((s, l) => s + l.buts, 0) <= m.score[0] + m.score[1]);
  assert.equal(c.resultats.length, 1);
});
