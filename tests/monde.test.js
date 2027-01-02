/**
 * Une seule saison complète, graine fixe, avec tout ce qu'un club peut vivre : marchés, coupes, Europe, barrages et
 * passage à la saison suivante. Le même contrôle se lit en clair avec `npm run saison`.
 */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, jouerSaison, passerUnJour, preparer, raconter } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import { saisonFinie } from '../src/carriere/saisons.js';
import * as N from '../src/carriere/negociations.js';
import { fourchette, interetConnu, refusSuivi, renseignement, suivre } from '../src/carriere/recruteur.js';
import { musee } from '../src/carriere/competitions.js';
import { signature } from '../src/tactique/signature.js';
import { CLES_ATTRIBUTS } from '../src/donnees/configuration/attributs.js';
import { payer, creerFinances, cloturerMois, reserver, disponible } from '../src/carriere/finances.js';
import { espacer, exceptions } from '../src/competitions/espacement.js';

let donnees, r;
before(
  async () => {
    donnees = await preparer();
    r = jouerSaison(donnees);
  },
  { timeout: 90_000 },
);

test('toutes les compétitions vont à leur terme', () => {
  const { archive } = r.faits.passage;
  assert.equal(r.resume.parType.championnats, 3758);
  assert.ok(r.resume.joues.every((m) => m.score));
  for (const e of archive.epreuves) assert.ok(e.vainqueur && e.vainqueur !== e.finaliste, e.nom);
  for (const id of ['UCL', 'UEL', 'UECL']) assert.equal(archive.europe[id].length, 36);
  assert.ok(r.resume.butsParMatch > 2 && r.resume.butsParMatch < 3.4, `${r.resume.butsParMatch}`);
  /* un match à élimination a toujours un vainqueur, et les tirs au but restent à part du score */
  for (const m of r.resume.joues) if (m.tab) assert.notEqual(m.tab[0], m.tab[1], m.id);
});
test('repos : jamais moins de 60 heures sur cette saison', () => {
  assert.deepEqual(r.resume.repos60, []);
  assert.ok(r.resume.repos72.length < r.resume.matchs * 0.02);
});
test('la dernière journée d’un championnat se joue partout au même moment', () => {
  for (const [ligue, l] of Map.groupBy(
    r.resume.joues.filter((m) => m.comp[0] === 'L'),
    (m) => m.comp,
  )) {
    const der = Math.max(...l.map((m) => m.journee));
    assert.equal(new Set(l.filter((m) => m.journee === der).map((m) => m.date + m.heure)).size, 1, ligue);
  }
});
test('arrivée payée, et seconde validation sans effet', () => {
  assert.equal(r.faits.achat.accord, true);
  assert.ok(r.faits.achat.montant > 0);
  assert.ok(r.faits.double.refus);
  assert.equal(r.faits.double.exemplaires, 1);
});
test('budget insuffisant, marché fermé et refus du joueur', () => {
  assert.match(r.faits.budget.refus, /budget/);
  assert.deepEqual(r.faits.ferme.refus, ['Le marché est fermé : l’arrivée est impossible à cette date.']);
  assert.equal(r.faits.refus.reponse, 'non');
});
test('jeune prêté puis rendu, arrivée future à la date prévue, joueur libre', () => {
  assert.equal(r.faits.pret.revenu, true);
  assert.equal(r.faits.futur.accord, true);
  assert.equal(r.faits.futur.arrivee, '2027-07-01');
  assert.equal(r.faits.futur.chezNousAvant, false);
  assert.equal(r.faits.futur.arrive, true);
  assert.equal(r.faits.libre.accord, true);
});
test('passage de saison : une seule fois, divisions complètes, archive gardée', () => {
  const { archive, encore, annee } = r.faits.passage;
  assert.equal(encore, null);
  assert.equal(annee, 2027);
  assert.equal(r.m.archives.length, 1);
  const l = Object.values(r.m.divisions).flat();
  assert.equal(new Set(l).size, l.length);
  for (const [id, clubs] of Object.entries(r.m.divisions)) {
    assert.equal(clubs.length, donnees.base.editions.get(id).clubs.length);
    for (const c of archive.mouvements.descendent[id]) assert.ok(!clubs.includes(c));
    for (const c of archive.mouvements.montent[id]) assert.ok(clubs.includes(c));
  }
  assert.ok(Object.keys(archive.joueurs).length > 3000);
  assert.ok(r.m.saison.matchs.every((x) => x.date > '2027-07-01' && !x.score));
  for (const c of l) assert.ok(r.m.effectif(c).length >= 20, c);
});
test('les comptes se rapprochent tous les mois et la sauvegarde se relit', () => {
  assert.equal(r.budget.mois.length, 12);
  assert.ok(r.budget.mois.every((x) => Number.isSafeInteger(x.tresorerie)));
  assert.equal(r.faits.relecture.identique, true);
  assert.match(raconter(r), /graine 509/);
});

test('une carrière rechargée prend exactement les mêmes décisions', () => {
  const a = r.m,
    b = new Monde({ ...donnees, etat: JSON.parse(JSON.stringify(a.enregistrer())) });
  for (let k = 0; k < 6; k++) {
    passerUnJour(a);
    passerUnJour(b);
  }
  const x = a.enregistrer(),
    y = b.enregistrer();
  for (const k of Object.keys(x)) assert.ok(JSON.stringify(x[k]) === JSON.stringify(y[k]), k);
  assert.equal(saisonFinie(a), false);
});
test('phase finale : une équipe qualifiée garde son groupe réuni jusqu’au tour suivant', () => {
  const { m } = r,
    l = Object.values(m.sel.editions).filter((e) => e.dates && e.etat === 'cours' && e.tour);
  assert.ok(l.length > 0, 'un tournoi se joue début juillet');
  for (const e of l)
    for (const x of m.sel.saison.matchs.filter((y) => y.comp === e.id && !y.score))
      for (const c of [x.dom, x.ext]) assert.equal(m.sel.appels[c]?.comp, e.id, `${c} dans ${e.nom}`);
});
test('vendre un titulaire libère sa place et ne transmet pas ses buts', () => {
  const m = r.m,
    avant = m.archives[0].joueurs,
    j = m
      .effectif(CLUB)
      .filter((x) => avant[x.id] && !x.pret && x.poste !== 'GK')
      .sort((x, y) => y.moy - x.moy)[0],
    de = structuredClone(avant[j.id]),
    acheteur = [...m.clubs.values()].find(
      (c) => c.ligue && c.id !== CLUB && disponible(c.fin) > 2e9 && m.effectif(c.id).length < 30,
    );
  j.recrute = null;
  const op = { id: 'vente-test', type: 'achat', joueurId: j.id, de: CLUB, vers: acheteur.id, montant: 1e9 };
  assert.deepEqual(m.appliquer({ ...op, salaire: 1e8, duree: 3 }), []);
  assert.deepEqual(m.appliquer({ ...op, salaire: 1e8, duree: 3 }), ['deja']);
  assert.ok(!m.effectif(CLUB).includes(j) && m.effectif(acheteur.id).includes(j));
  assert.deepEqual(m.archives[0].joueurs[j.id], de, 'ses statistiques restent attachées à l’ancien club');
  assert.throws(() => N.contracter(m, { joueurId: j.id, salaire: 1, duree: 1 }), /pas dans votre club/);
});

test('musée : une finale garde ses noms et son score quand les joueurs partent', () => {
  const m = r.m,
    avant = structuredClone(musee(m)[0]),
    ldc = avant.finales.find((f) => f.id === 'UCL');
  assert.ok(ldc.noms.every((n) => n && n !== 'Club inconnu'));
  if (!ldc.tab) assert.equal(ldc.buts.length, ldc.score[0] + ldc.score[1]);
  for (const [, nom] of ldc.buts) assert.ok(nom && nom !== 'Joueur inconnu');
  const change = [];
  for (const j of m.joueurs.values())
    if (ldc.buts.some(([, nom]) => nom === j.nom)) {
      change.push([j, j.clubId, j.nom]);
      Object.assign(j, { clubId: null, nom: 'Autre nom' });
    }
  assert.deepEqual(musee(m)[0].finales, avant.finales);
  for (const [j, clubId, nom] of change) Object.assign(j, { clubId, nom });
});
test('recruteurs : inconnu n’est pas un refus, et suivre un joueur resserre son prix', () => {
  const m = new Monde({ ...donnees, etat: JSON.parse(r.bilan) }),
    j = [...m.joueurs.values()].find(
      (x) =>
        x.clubId && x.clubId !== CLUB && !x.fictif && !x.liste && !x.retraite && !renseignement(m, x).vus && x.moy > 70,
    );
  assert.equal(interetConnu(m, j).etat, 'inconnu');
  const large = fourchette(m, j);
  suivre(m, j.id);
  m.suivis[j.id] = m.saison.matchs.map((x) => x.date).sort()[0];
  assert.equal(renseignement(m, j).niveau, 3);
  assert.notEqual(interetConnu(m, j).etat, 'inconnu');
  const fine = fourchette(m, j);
  assert.ok(large[0] <= fine[0] && fine[1] <= large[1], 'le nouvel intervalle tient dans l’ancien');
  assert.ok(fine[1] - fine[0] < (large[1] - large[0]) / 3);
  const relu = new Monde({ ...donnees, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
  assert.deepEqual(relu.suivis, m.suivis);
  const ancienne = JSON.parse(r.bilan);
  delete ancienne.suivis;
  assert.deepEqual(new Monde({ ...donnees, etat: ancienne }).suivis, {}, 'une ancienne sauvegarde s’ouvre sans suivi');
  suivre(m, j.id);
  assert.deepEqual(m.suivis, {});
  assert.match(refusSuivi(m, m.effectif(CLUB)[0].id), /déjà dans votre club/);
});
test('le rôle vient des qualités du joueur, sans jamais nommer une note', () => {
  const notes = (points) => CLES_ATTRIBUTS.map((k) => points[k] ?? 60),
    rapide = signature(notes({ vitesse: 92, finition: 93, acceleration: 90 }), 'ST'),
    pivot = signature(notes({ force: 92, tete: 90, controle: 84 }), 'ST');
  assert.notEqual(rapide.role, pivot.role);
  assert.ok(rapide.habitudes.includes('attaque la profondeur'));
  assert.ok(rapide.habitudes.includes('cherche la zone de finition'));
  assert.doesNotMatch(JSON.stringify(rapide), /\d/);
  assert.equal(signature(null, 'ST'), null);
});

test('le bilan s’ouvre en fin de saison et la suivante commence une seule fois', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const [{ SourceCarriere }, { cataloguer }] = await Promise.all([
      import('../src/interface/sources/carriere.js'),
      import('../src/interface/sources/base.js'),
    ]),
    sauvegarde = {
      ...{ id: 'essai', date: '2027-07-01', saison: '2026-2027', clubId: CLUB, tempsJeu: 0 },
      ...{ manager: { nom: 'Alex Test', age: 30, nationalite: 'FRA' }, donnees: { monde: JSON.parse(r.bilan) } },
    },
    s = await SourceCarriere.ouvrir(sauvegarde, { ...donnees, catalogue: await cataloguer(donnees.base) });
  /* une offre reçue ce jour-là passe avant le bilan */
  for (let a = s.arret; a.type === 'offre'; a = s.arret) await s.agir('repondreOffre', { id: a.id, choix: 'refuser' });
  assert.equal(s.arret.type, 'saison');
  assert.ok(s.joueur(s.bilanSaison.joueurId));
  assert.ok(s.palmares.some((p) => p.comp === 'UCL' && p.saison === '2026-2027'));
  assert.equal(s.classement('UCL').length, 36);
  await assert.rejects(s.agir('avancer'), /bilan/);
  await s.agir('saison');
  assert.equal(s.saison, '2027-2028');
  await assert.rejects(s.agir('saison'), /pas terminée/);
  const j = s.effectif().find((x) => s.saisonsJoueur(x.id)[0]?.matchs);
  assert.equal(s.saisonsJoueur(j.id)[0].saison, '2026-2027');
  assert.equal(s.statsJoueur(j.id), null, 'les compteurs repartent de zéro');
  assert.ok(s.evolution(j.id).saisons.length === 2);
  assert.equal(s.manager.carriere.length, 1);
});
test('réservation, paiement en plusieurs fois et mois clos deux fois', () => {
  const f = creerFinances('X', { revenus: 1e10, budgetTransferts: 5e9, budgetSalarial: 6e9, tresorerie: 3e9 }, 5e9);
  const b = f.budget;
  assert.ok(reserver(f, Math.floor(b * 0.8)));
  assert.equal(reserver(f, Math.floor(b * 0.8)), false, 'le même argent ne sert pas deux fois');
  const caisse = f.caisse;
  payer(f, null, 100_000_001, '2026-07-10', 3);
  assert.equal(f.echeances.length, 2);
  const reste = f.echeances.reduce((t, [, montant]) => t - montant, 0);
  assert.equal(caisse - f.caisse + reste, 100_000_001, 'aucun centime perdu');
  assert.equal(cloturerMois(f, '2026-07', 5e9, true), true);
  assert.equal(cloturerMois(f, '2026-07', 5e9, true), false);
});
test('repos : 59 heures déplacé, 60 accepté, 72 visé', () => {
  const cas = (heure) => {
    const l = [
      { id: 'a', comp: 'L1', dom: 'A', ext: 'B', date: '2026-09-09', heure: '21:00', fixe: true },
      { id: 'b', comp: 'L1', dom: 'C', ext: 'A', date: '2026-09-12', heure, fixe: false },
    ];
    return l;
  };
  assert.equal(exceptions(cas('08:00')).length, 1, '59 heures : exception');
  assert.equal(exceptions(cas('09:00')).length, 0, '60 heures : accepté');
  assert.equal(exceptions(cas('21:00'), 72).length, 0, '72 heures : objectif tenu');
  const l = cas('08:00');
  espacer(l, { deplacer: (m, date, heure) => Object.assign(m, { date, heure }) });
  assert.equal(exceptions(l, 72).length, 0);
});

test('Ballon d’or : la vraie saison donne trente nommés de postes variés, relus à l’identique', () => {
  const { m } = r,
    [prix] = m.recompenses,
    copie = new Monde({ ...donnees, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
  assert.equal(m.recompenses.length, 1);
  assert.equal(prix.saison, '2026-2027');
  assert.equal(prix.etat, 'prepare');
  assert.equal(new Set(prix.nommes.map((n) => n.id)).size, 30);
  assert.ok(prix.nommes.every((n) => !m.joueurs.get(n.id).fictif && n.faits.minutes >= 900 && n.merite > 0));
  assert.ok(new Set(prix.nommes.map((n) => n.poste)).size >= 7);
  assert.ok(prix.nommes.some((n) => ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB'].includes(n.poste)));
  /* chiffres contrôlés sur l'archive de la saison */
  for (const n of prix.nommes.slice(0, 5)) {
    const l = m.archives.at(-1).joueurs[n.id];
    assert.equal(
      l.reduce((s, x) => s + x[4], 0),
      n.faits.buts,
    );
    assert.equal(
      l.reduce((s, x) => s + x[3], 0),
      n.faits.minutes,
    );
  }
  assert.deepEqual(copie.recompenses, m.recompenses);
  /* les candidats attendent la fin des compétitions internationales de l'été, puis disparaissent */
  const { candidats, ...definitif } = prix;
  assert.ok(candidats.length >= 30);
  assert.ok(JSON.stringify(definitif).length < 50_000, 'une édition reste légère');
});
