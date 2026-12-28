/** Carrière du manager vue par l'interface : création datée, avance sans club, dossiers en euros, reprise identique. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { cataloguer } = await import('../src/interface/sources/base.js');
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const S = await import('../src/interface/noyau/sauvegardes.js');
const { valider } = await import('../src/interface/noyau/preferences.js');
const { partie, SITUATIONS } = await import('../outils/managerControle.js');
const { preparer } = await import('../outils/saisonControle.js');
const { argent } = await import('../src/interface/noyau/format.js');

const manager = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'ANG', nationalite: 'HAI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'C', age: 36 },
  },
  sauvegarde = (plus = {}) => ({
    ...{ id: 'essai', date: '2026-07-01', saison: '2026-2027', manager, clubId: null, tempsJeu: 0, donnees: {} },
    ...plus,
  });
let raccord;
before(async () => {
  const base = await ouvrirBase();
  raccord = {
    base,
    catalogue: await cataloguer(base),
    profils: JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8')),
  };
});

test('création : l’âge vient de la date de naissance, 18 ans le jour même', () => {
  const e = (naissance) => S.erreursManager({ ...manager, naissance }).naissance;
  assert.equal(e('2008-07-01'), undefined);
  assert.ok(e('2008-07-02'));
  assert.ok(e('') && e('1990-02-30') && e('1890-01-01'));
  /* un défi ou une ancienne partie n'a qu'un âge */
  const { naissance: _, ...ancien } = manager;
  assert.equal(S.erreursManager(ancien).age, undefined);
});

test('thème : clair par défaut, une valeur inconnue est refusée', () => {
  assert.equal(valider(null).theme, 'clair');
  assert.equal(valider({ theme: 'sombre' }).theme, 'sombre');
  assert.equal(valider({ theme: 'violet' }).theme, 'clair');
});

test('sans club : l’avance s’arrête à la première nouvelle, et la partie relue donne le même écran', async () => {
  const s = await SourceCarriere.ouvrir(sauvegarde(), raccord);
  await s.preparer({ page: 'emplois' });
  assert.equal(s.pro.compte.solde, 20000);
  assert.equal(s.manager.age, 36);
  assert.equal(s.pro.personne.pays, 'ANG', 'le code de pays de l’interface revient intact');
  await s.agir('avancer', { longtemps: true });
  const [d] = s.dossiers;
  assert.equal(d.etape, 'entretien');
  assert.ok(s.date <= '2026-08-20', s.date);
  assert.equal(d.date, s.monde.carriere.emplois[0].date);
  assert.ok(d.club.budget < 1e8, 'des euros, pas des centimes');
  assert.ok(d.questions.every((q) => q.options.length >= 2));
  assert.doesNotMatch(JSON.stringify([s.pro, s.dossiers, s.opportunites]), /potentiel|NaN/i);
  assert.match(argent(s.pro.compte.solde), /18\s000\s€/);

  const chances = ['Bonnes', 'Moyennes', 'Faibles'],
    /* bancs fermés par le diplôme en dernier, consultables mais sans candidature */
    rangs = s.opportunites.map((o) => (o.acces.refus ? 3 : chances.indexOf(o.chances)));
  const ferme = s.opportunites.find((o) => o.acces.refus);
  if (ferme) assert.equal(s.refus('postuler', { clubId: ferme.clubId }), ferme.acces.refus);
  assert.deepEqual(
    rangs,
    [...rangs].sort((a, b) => a - b),
    'les postes à portée d’abord',
  );

  /* deux inscriptions au même module : une seule est payée */
  await s.agir('inscrire', { id: 'tactique', payeur: 'manager' });
  assert.ok(s.refus('inscrire', { id: 'tactique', payeur: 'manager' }));
  assert.equal(s.pro.compte.solde, 13000);

  const r = await SourceCarriere.ouvrir(
    sauvegarde({ date: s.date, donnees: { monde: JSON.parse(JSON.stringify(s.monde.enregistrer())) } }),
    raccord,
  );
  await r.preparer({ page: 'emplois' });
  assert.deepEqual(JSON.parse(JSON.stringify(r.dossiers)), JSON.parse(JSON.stringify(s.dossiers)));
  assert.deepEqual(JSON.parse(JSON.stringify(r.pro)), JSON.parse(JSON.stringify(s.pro)));
});

test('parties d’essai : chacune s’importe et montre l’événement annoncé', { timeout: 120000 }, async () => {
  const commun = await preparer(),
    ouvrir = async (nom) => {
      const lue = S.analyser(JSON.stringify(await partie(commun, nom))),
        s = await SourceCarriere.ouvrir(lue, raccord);
      await s.preparer({ page: 'emplois' });
      return s;
    };
  assert.equal(Object.keys(SITUATIONS).length, 5);
  const etude = (await ouvrir('formation-partielle')).pro.formations.demande;
  assert.deepEqual([etude.offre.club, etude.offre.moi, etude.refus], [2500, 2500, null]);
  const deux = await ouvrir('deux-offres'),
    [a, b] = deux.dossiers.filter((d) => d.etape === 'offre').sort((x, y) => x.offre.salaire - y.offre.salaire);
  assert.ok(b.offre.salaire > a.offre.salaire * 1.2);
  const repere = (d) => deux.comparaison.find((x) => x.id === d.id).repere;
  assert.ok(repere(a) > repere(b), 'le meilleur salaire n’est pas la meilleure offre');
  const fin = await ouvrir('ultimatum');
  assert.ok(fin.monClub && fin.monde.clubs.get(fin.monde.moi).siege.sursis);
  const seul = await ouvrir('sans-argent');
  assert.equal(seul.monClub, null);
  assert.equal(seul.pro.compte.solde, 500);
  const riche = await ouvrir('budget-30-millions');
  assert.doesNotMatch(
    JSON.stringify(riche.avisBudget({ usage: 'transferts', raison: 'renfort', montant: 30e6 })),
    /hors de portée/,
  );
});
