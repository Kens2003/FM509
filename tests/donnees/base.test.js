/** Contrôles de la base publiée : ce que le jeu lit vraiment. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Match } from '../../src/moteur/match.js';
import { FRANCE } from '../../src/donnees/equipes/france.js';
import { BRESIL } from '../../src/donnees/equipes/bresil.js';
import { composer, ecartCouleur, preparerMatch } from '../../src/donnees/adaptateurs/adaptateurMoteur.js';
import { creerCarriere } from '../../src/donnees/services/carriere.js';
import { normaliser } from '../../src/donnees/services/gestionIdentifiants.js';
import { ouvrirBase } from '../../src/donnees/services/lecteurNode.js';
import { trouverClub } from '../../src/donnees/services/rechercheClubs.js';
import { DOSSIER_BASE, construire, differences, relire } from '../../outils/base/fichiers.js';
import { PublicationRefusee, publier } from '../../outils/base/publier.js';
import { CHAMPIONNATS } from '../../outils/importation/championnats.js';
import { REGLEMENTS } from '../../outils/importation/reglements.js';
import { lireRegistres } from '../../outils/importation/registres.js';
import { estimerBase } from '../../outils/notation/estimer.js';
import { controler } from '../../outils/validation/controler.js';

const brute = await relire(),
  base = await ouvrirBase();
for (const l of base.editions.keys()) await base.chargerChampionnat(l);
const cote = async (club) => ({ club, joueurs: await base.effectif(club.id) });

test('base : aucun identifiant en double, aucune référence cassée, aucune note invalide', () => {
  const { erreurs } = controler(brute);
  assert.deepEqual(erreurs, []);
});

test('base : les dix championnats sont complets, un club n’est inscrit qu’une fois', () => {
  assert.equal(base.editions.size, 10);
  for (const c of CHAMPIONNATS) {
    const e = base.editions.get(c.id);
    assert.equal(e.saison, '2026-2027');
    assert.equal(e.clubs.length, e.nombreEquipes, c.id);
    assert.equal(e.nombreJournees, 2 * (e.nombreEquipes - 1));
  }
  const tous = [...base.editions.values()].flatMap((e) => e.clubs);
  assert.equal(new Set(tous).size, tous.length);
  assert.equal(tous.length, base.clubs.size);
  assert.deepEqual(Object.keys(REGLEMENTS).sort(), [...base.editions.keys()].sort());
});

test('base : homonymes distincts, accents conservés, recherche sans accents', async () => {
  const noms = new Map();
  for (const j of brute.joueurs) {
    const n = normaliser(j.identite.nomUsuel);
    noms.set(n, [...(noms.get(n) ?? []), j]);
  }
  const homonymes = [...noms.values()].filter((l) => l.length > 1);
  assert.ok(homonymes.length > 0);
  for (const l of homonymes) assert.equal(new Set(l.map((j) => j.id)).size, l.length);
  assert.ok(brute.joueurs.filter((j) => /[^\x00-\x7F]/.test(j.identite.nomUsuel)).length > 500);
  const [m] = await base.rechercher('mbappe');
  assert.equal(m.nom, 'Kylian Mbappé');
  assert.equal(base.index.rechercher('kylian mbap')[0].id, m.id);
});

test('base : contrat connu ou explicitement inconnu, prêts cohérents', async () => {
  const dedans = [...base.index.parId.values()];
  for (const j of dedans.filter((x) => x.contratActuelId === null)) assert.equal(await base.contrat(j), null);
  const pretes = dedans.filter((j) => j.enPret);
  assert.ok(pretes.length > 50);
  for (const j of pretes) assert.notEqual(j.clubActuelId, j.clubProprietaireId, j.id);
  for (const j of dedans)
    assert.equal(base.index.duClub(j.clubActuelId).filter((x) => x.id === j.id).length, 1, `${j.id} compté une fois`);
});

test('base : une estimation n’est jamais présentée comme un fait', async () => {
  for (const j of brute.joueurs) {
    assert.ok(!('caracteristiques' in j) && !('personnaliteSimulee' in j));
    assert.equal(j.valeur?.estimeeMoteur, undefined);
  }
  for (const c of brute.contrats) assert.equal(c.salaireHebdoEstime, undefined);
  const [j] = await base.effectif(trouverClub(base, 'Paris Saint-Germain').id);
  assert.equal(base.provenance(j, 'valeur.marchande').statut, 'unknown');
  assert.equal(base.provenance(j, 'identite.nomUsuel').statut, 'verified');
});

test('base : fiches figées, historiques lus à la demande', async () => {
  const [{ id }] = await base.rechercher('mbappe'),
    j = await base.joueur(id);
  assert.throws(() => {
    j.identite.nomUsuel = 'X';
  }, TypeError);
  assert.throws(() => j.identite.nationalites.push('XXX'), TypeError);
  const neuve = await ouvrirBase();
  assert.equal(neuve.cache.size, 5, 'au démarrage : manifeste, championnats, saison, clubs et leurs estimations');
  assert.ok((await neuve.historique(id)).clubs.length >= 3);
  assert.equal(neuve.championnatsCharges.size, 0);
  const stats = await neuve.statistiques(id);
  assert.ok(stats.length > 5 && stats.every((s) => s.origine === 'reelle'));
});

test('recherche d’un club : identifiant, nom, abréviation, erreur claire', () => {
  const psg = trouverClub(base, 'paris saint-germain');
  assert.equal(trouverClub(base, psg.id), psg);
  assert.throws(() => trouverClub(base, 'Club qui n’existe pas'), /introuvable/);
});

test('moteur : chaque club aligne un onze cohérent et un banc', async () => {
  for (const c of base.clubs.values()) {
    const { onze, banc } = composer(await base.effectif(c.id)),
      ids = [...onze.map((x) => x.joueur), ...banc].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, c.identite.nomCourt);
    assert.equal(onze.filter((x) => x.joueur.poste === 'GK').length, 1);
    assert.equal(onze[0].joueur.poste, 'GK');
    assert.ok(banc.length >= 3, `${c.identite.nomCourt} : banc de ${banc.length}`);
  }
});

test('moteur : deux clubs importés vont au bout du match, à l’identique pour une même graine', async () => {
  const jouer = async (graine, a, b) => {
    const equipes = preparerMatch(await cote(trouverClub(base, a)), await cote(trouverClub(base, b))),
      m = new Match(graine, equipes);
    assert.ok(ecartCouleur(equipes[0].couleurs.maillot, equipes[1].couleurs.maillot) > 100);
    for (let pas = 0; m.phase !== 'end'; m.step()) assert.ok(++pas < 60000, 'le match doit se terminer');
    return JSON.stringify([m.score, m.goals, m.T.map((T) => T.s)]);
  };
  const un = await jouer(11, 'Paris Saint-Germain', 'Marseille');
  assert.equal(un, await jouer(11, 'Paris Saint-Germain', 'Marseille'));
  assert.notEqual(
    un,
    await jouer(12, 'Paris Saint-Germain', 'Marseille'),
    'le résultat dépend du match, pas des clubs',
  );
});

test('moteur : la France et le Brésil d’origine restent inchangés, même face à un club', async () => {
  const avant = structuredClone([FRANCE, BRESIL]);
  assert.deepEqual(preparerMatch({ origine: FRANCE }, { origine: BRESIL }), [FRANCE, BRESIL]);
  const [f, c] = preparerMatch({ origine: FRANCE }, await cote(trouverClub(base, 'Chelsea')));
  assert.equal(f, FRANCE);
  assert.ok(ecartCouleur(c.couleurs.maillot, FRANCE.couleurs.maillot) > 100);
  const m = new Match(5, [f, c]);
  for (let i = 0; i < 500; i++) m.step();
  assert.deepEqual([FRANCE, BRESIL], avant);
});

test('carrière : une nouvelle carrière sur la vraie base ne la modifie pas', async () => {
  const avant = JSON.stringify(base.index.duChampionnat('L00006')),
    c = await creerCarriere(base, { nom: 'Essai', graine: 4, championnats: ['L00006'] });
  for (const j of Object.values(c.joueurs)) j.notes[0] = 1;
  assert.equal(JSON.stringify(base.index.duChampionnat('L00006')), avant);
  assert.equal(c.versionDonnees, base.manifeste.versionDonnees);
});

test('notation : recalculer donne exactement les notes publiées', async () => {
  const fichiers = construire(brute, estimerBase(brute), await lireRegistres(DOSSIER_BASE)),
    d = await differences(fichiers);
  assert.deepEqual(d, { ajoutes: [], modifies: [], retires: [] }, 'lancer npm run data:ratings');
});

test('publication : une base abîmée ou amputée est refusée, l’ancienne reste en place', async () => {
  const dossier = join(await mkdtemp(join(tmpdir(), 'base-')), 'base'),
    registres = await lireRegistres(DOSSIER_BASE),
    muet = { dossier, dire() {} };
  try {
    await publier(brute, brute.estimations, registres, muet);
    const amputee = { ...brute, joueurs: brute.joueurs.filter((j) => j._fichier !== 'L00005') };
    await assert.rejects(publier(amputee, brute.estimations, registres, muet), PublicationRefusee);
    const double = { ...brute, stades: [...brute.stades, brute.stades[0]] };
    await assert.rejects(publier(double, brute.estimations, registres, { ...muet, forcer: true }), /en double/);
    const encore = await publier(brute, brute.estimations, registres, muet);
    assert.equal(encore.remplacee, false);
  } finally {
    await rm(join(dossier, '..'), { recursive: true, force: true });
  }
});
