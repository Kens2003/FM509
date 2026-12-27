/** Vraie carrière branchée sur la base de données : tout est traduit, rien n'est inventé ni modifié. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { cataloguer } = await import('../src/interface/sources/base.js');
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const R = await import('../src/interface/sources/raccordement.js');
const { POSTES } = await import('../src/interface/tactique/formations.js');

const PSG = 'C000100',
  sauvegarde = (clubId) => ({
    id: 'essai',
    date: '2026-07-01',
    saison: '2026-2027',
    manager: { nom: 'Alex Test', age: 30, nationalite: 'FRA' },
    clubId,
    tempsJeu: 0,
    donnees: {},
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
const carriere = (clubId = PSG) => SourceCarriere.ouvrir(sauvegarde(clubId), raccord);

test('cinq pays, dix championnats et des clubs complets', () => {
  const { pays, competitions, clubs } = raccord.catalogue;
  assert.deepEqual(pays.map((p) => p.id).sort(), ['ALL', 'ANG', 'ESP', 'FRA', 'ITA']);
  assert.equal(competitions.length, 10);
  for (const c of competitions) {
    assert.ok(c.zones.length, c.nom);
    assert.ok(
      c.zones.every(([a, b]) => a <= b && b <= c.clubs.length),
      c.nom,
    );
    for (const id of c.clubs) assert.equal(clubs.find((x) => x.id === id)?.comp, c.id);
  }
  for (const c of clubs) assert.ok(c.nom && c.code && /^#[0-9a-f]{6}$/i.test(c.tenue.principale), c.id);
});

test('l’effectif, les salaires annuels et les âges viennent de la base', async () => {
  const s = await carriere();
  await s.preparer({ page: 'effectif' });
  const l = s.effectif();
  assert.equal(l.length, (await raccord.base.effectif(PSG)).length);
  assert.ok(
    l.every((x) => !('potentiel' in x)),
    'le potentiel reste caché',
  );
  const j = l.find((x) => x.nom === 'Fabián Ruiz'),
    source = await raccord.base.joueur(j.id),
    contrat = await raccord.base.contrat(source);
  assert.equal(j.contrat.salaire, Math.round((contrat.salaireHebdoEstime * 52) / 100));
  assert.ok(j.valeur > 1e6);
  assert.equal(j.age, 30);
  assert.equal(j.attributs.technique.Finition, source.caracteristiques.techniques.finition);
  assert.ok(Object.isFrozen(source), 'la base reste en lecture seule');
});

test('tous les joueurs sont lisibles, sans moral, cohésion ni fait inventé', async () => {
  const s = await carriere();
  assert.equal(new Set(s.joueurs.map((j) => j.id)).size, s.joueurs.length, 'aucun joueur en double');
  assert.equal(
    s.joueurs.filter((j) => s.monde.fiches.has(j.id)).length,
    raccord.base.manifeste.compteurs.joueursDansLesDixChampionnats,
  );
  for (const j of s.joueurs) {
    assert.ok(j.nom && s.club(j.clubId) && POSTES[j.poste], j.id);
    assert.ok(
      j.autresPostes.every((p) => POSTES[p] && p !== j.poste),
      j.id,
    );
    assert.ok(j.condition >= 0 && j.condition <= 100);
    assert.ok(j.age === null || (j.age >= 14 && j.age < 50), `${j.id} ${j.age}`);
    assert.equal(Boolean(j.attributs.gardien), j.poste === 'G');
    for (const g of Object.values(j.attributs))
      for (const v of Object.values(g)) assert.ok(v === null || (v >= 0 && v <= 100), j.id);
  }
  /* les noms de champs, pas les noms de famille : « Morales » est un joueur */
  const champs = new Set(
    s.joueurs.flatMap((j) => [...Object.keys(j), ...Object.values(j.attributs).flatMap(Object.keys)]),
  );
  assert.ok(![...champs].some((k) => /moral|coh[ée]sion|personnalit/i.test(k)), [...champs].join(' '));
});

test('une carrière neuve ne montre aucun résultat futur', async () => {
  const s = await carriere();
  await s.preparer({ page: 'joueur', id: 'P00003084' });
  assert.ok(s.classement('L00005').every((x) => x.mj === 0 && x.pts === 0));
  assert.ok(s.matchs.length > 3900 && s.matchs.every((m) => !m.score && m.cr === null && m.date > s.date));
  assert.ok(s.saisonsJoueur('P00003084').length > 5);
  assert.ok(s.saisonsJoueur('P00003084').every((x) => x.saison < '2026-2027'));
  assert.ok(s.transferts.length && s.transferts.every((t) => t.date <= s.date));
  assert.ok(s.palmares.length && s.palmares.every((p) => p.saison < '2026-2027'));
  assert.ok(s.monClub.titres(s.date).every((t) => t.saisons.every((x) => x < '2026')));
  assert.equal(s.monClub.entraineur, 'Alex Test');
  assert.ok(s.finances.transferts.initial > 0);
});

test('un club inconnu de la base n’empêche pas d’ouvrir la carrière', async () => {
  const s = await carriere('C999999');
  await s.preparer({ page: 'effectif' });
  assert.equal(s.monClub, null);
  assert.equal(s.sauvegarde.clubId, 'C999999', 'la sauvegarde garde son club');
  await s.preparer({ page: 'joueur', id: 'P99999999' });
  assert.equal(s.joueur('P99999999'), null);
});

test('un fait inconnu reste inconnu', () => {
  assert.equal(R.enEuros(null), null);
  assert.equal(R.codePays(undefined), null);
  assert.equal(R.codePays('ENG'), 'ANG');
  assert.deepEqual(R.saisons([{ saison: '2024-2025', clubId: 'x', matchs: 3, buts: null }], '2026-2027')[0].buts, null);
});

/* ---------- « Continuer » ---------- */
const cr = (a, b) => ({
  score: [a, b],
  homme: null,
  buts: [],
  faits: [],
  equipes: [0, 1].map(() => ({
    nom: '',
    stats: { possession: 50, tirs: 5, cadres: 2, passes: 200, reussies: 160 },
    joueurs: [],
  })),
});
/** Répond à tout ce qui retient le calendrier : la presse à l'adjoint, les offres refusées. */
async function trancher(s) {
  for (let a = s.arret, k = 0; a && k < 20; a = s.arret, k++) {
    if (a.type === 'presse') await s.agir('presse', { id: a.id, choix: 'deleguer' });
    else if (a.type === 'offre') await s.agir('repondreOffre', { id: a.id, choix: 'refuser' });
    else if (a.type === 'decision')
      await s.agir('message', { id: a.id, reponse: s.messages.find((x) => x.id === a.id).decision.options.at(-1).id });
    else return;
  }
}
/** Va jusqu'à notre prochain match dans une compétition ; les autres sont gagnés en chemin. */
async function jusquAuMatch(s, comp = 'L00005') {
  for (let k = 0; k < 90; k++) {
    await trancher(s);
    if (s.arret?.type !== 'match') await s.agir('avancer');
    else if (s.match(s.arret.id).comp === comp) return s.match(s.arret.id);
    else await s.agir('resultat', { id: s.arret.id, cr: cr(1, 0) });
  }
  throw new Error('Aucun match trouvé.');
}

test('« Continuer » joue les autres matchs et s’arrête au match du club', async () => {
  const s = await carriere(),
    m = await jusquAuMatch(s);
  assert.equal(m.date, s.date);
  assert.ok(m.dom === PSG || m.ext === PSG);
  assert.equal(m.score, null, 'notre match n’est jamais joué à notre place');
  assert.ok(s.matchs.every((x) => Boolean(x.score) === x.date < s.date));
  await assert.rejects(s.agir('avancer'), /match vous attend/);
  await assert.rejects(s.agir('resultat', { id: s.prochains(PSG, 2)[1].id, cr: cr(1, 0) }), /aujourd/);
  await assert.rejects(s.agir('resultat', { id: 'L00001-1-1', cr: cr(1, 0) }), /pas la vôtre/);
  await s.agir('resultat', { id: m.id, cr: cr(2, 1) });
  await s.agir('resultat', { id: m.id, cr: cr(0, 9) });
  assert.deepEqual(m.score, [2, 1], 'un résultat ne s’enregistre qu’une fois');
  await trancher(s);
  /* deux demandes en même temps n'avancent qu'une fois */
  const [a, b] = await Promise.all([s.agir('avancer'), s.agir('avancer')]);
  assert.equal(a, b);
  const j1 = s.matchs.filter((x) => x.comp === 'L00005' && x.journee === 1);
  for (let k = 0; k < 12 && s.arret?.type !== 'match' && !j1.every((x) => x.score); k++) {
    await trancher(s);
    if (!s.arret) await s.agir('avancer');
  }
  assert.ok(j1.every((x) => x.score));
  const cl = s.classement('L00005');
  assert.ok(cl.every((x) => x.mj === 1));
  assert.equal(
    cl.reduce((t, x) => t + x.bp, 0),
    j1.reduce((t, x) => t + x.score[0] + x.score[1], 0),
  );
  /* buteurs et classement racontent la même saison */
  const autres = j1.filter((x) => x !== m);
  const buts = s.meilleurs('buts', { comp: 'L00005', n: 999 }).reduce((t, x) => t + x.v, 0);
  assert.equal(
    buts,
    autres.reduce((t, x) => t + x.score[0] + x.score[1], 0),
  );
  assert.ok(autres.every((x) => x.cr.equipes.every((e) => e.joueurs.every((p) => p.nom !== 'Joueur inconnu'))));
});

test('la progression se sauvegarde et se rouvre à l’identique', async () => {
  const s = await carriere(),
    m = await jusquAuMatch(s);
  await s.agir('resultat', { id: m.id, cr: cr(3, 3) });
  await trancher(s);
  await s.agir('avancer');
  await trancher(s);
  s.sauvegarder();
  const relue = await SourceCarriere.ouvrir(JSON.parse(JSON.stringify(s.sauvegarde)), raccord);
  assert.equal(relue.date, s.date);
  const tout = (x) =>
    x.matchs.map(({ id, date, heure, dom, ext, score, cr: c }) => ({ id, date, heure, dom, ext, score, c }));
  assert.deepEqual(tout(relue), JSON.parse(JSON.stringify(tout(s))));
  assert.deepEqual(relue.classement('L00005'), s.classement('L00005'));
  await Promise.all([relue.agir('avancer'), s.agir('avancer')]);
  assert.equal(relue.date, s.date, 'la suite est la même');
  assert.deepEqual(relue.classement('L00001'), s.classement('L00001'));
  const abimee = structuredClone(s.sauvegarde);
  abimee.donnees.monde.saison.championnats.L00005.rencontres = 'zz';
  await assert.rejects(SourceCarriere.ouvrir(abimee, raccord), /endommagé/);
});

test('une carrière d’avant les coupes garde ses résultats et rejoint sa date', async () => {
  const neuve = await carriere(),
    m = await jusquAuMatch(neuve);
  await neuve.agir('resultat', { id: m.id, cr: cr(4, 2) });
  /* forme de la version 2 : une saison de championnats, sans monde */
  const { monde, ...reste } = neuve.sauvegarde.donnees,
    { autres, ...saison } = monde.saison;
  assert.ok(autres.length);
  const s = await SourceCarriere.ouvrir({ ...neuve.sauvegarde, donnees: { ...reste, saison } }, raccord);
  assert.equal(s.date, neuve.date);
  assert.deepEqual(s.match(m.id).score, [4, 2]);
  const deja = neuve.matchs.filter((x) => x.comp[0] === 'L' && x.score);
  for (const x of deja) assert.deepEqual(s.match(x.id).score, x.score, x.id);
  assert.ok(s.competition('UCL') && s.competition('K-FRA'), 'les coupes sont ajoutées');
  s.sauvegarder();
  assert.ok(s.sauvegarde.donnees.monde && !s.sauvegarde.donnees.saison);
});

test('vendre un titulaire libère sa place, même après export et import', async () => {
  const { compoCourante, compositionRapide } = await import('../src/interface/pages/tactique.js');
  const s = await carriere();
  await s.agir('compo', compositionRapide(s, compoCourante(s)));
  const id = s.compo.xi[9],
    offre = s.monde.recevoirOffre(s.monde.joueurs.get(id), s.monde.clubs.get('C000015'), 9e9);
  assert.ok(offre, 'une offre réelle arrive');
  await s.agir('lire', {});
  assert.equal(s.refus('repondreOffre', { id: offre }), null);
  /* le joueur décide aussi : on le met sur la liste pour qu'il accepte de partir */
  await s.agir('liste', { joueurId: id });
  await s.agir('repondreOffre', { id: offre, choix: 'accepter' });
  if (s.joueur(id).clubId === PSG) return assert.match(s.offres[0].historique.at(-1).texte, /préfère rester/);
  assert.equal(s.compo.xi[9], null, 'la place est libre');
  assert.ok(!s.compo.banc.includes(id));
  const relue = await SourceCarriere.ouvrir(JSON.parse(JSON.stringify(s.sauvegarde)), raccord);
  assert.equal(relue.joueur(id).clubId, 'C000015');
  assert.equal(relue.compo.xi[9], null);
});

test('le potentiel et l’intérêt ne sortent jamais du métier', async () => {
  const s = await carriere(),
    texte = JSON.stringify([s.joueurs.slice(0, 200), s.offres, s.rapportsRecrutement, s.objectifs, s.messages]);
  assert.ok(!/potentiel|interet|developpement/.test(texte));
  assert.equal(s.rapportsRecrutement.length, 6);
});

test('sans club, le temps avance aussi', async () => {
  const s = await carriere(null);
  for (let k = 0; k < 8 && !s.matchs.some((m) => m.score); k++) await s.agir('avancer');
  assert.ok(s.date > '2026-07-01' && s.matchs.some((m) => m.score));
});

test('l’équipe envoyée au moteur est celle que l’on a composée', async () => {
  const { compoCourante, compositionRapide } = await import('../src/interface/pages/tactique.js');
  const s = await carriere(),
    m = await jusquAuMatch(s);
  assert.ok(
    compoCourante(s).xi.every((id) => s.joueur(id)),
    'un onze est proposé avant tout choix',
  );
  const trou = structuredClone(compoCourante(s));
  trou.xi[4] = null;
  await assert.rejects(async () => s.equipesDuMatch(m, trou), /incomplète/);
  const c = compositionRapide(s, compoCourante(s)),
    eq = s.equipesDuMatch(m, c),
    nous = m.dom === PSG ? 0 : 1;
  assert.deepEqual(eq[nous].xi.map((x) => x.ref).sort(), [...c.xi].sort());
  assert.equal(s.joueur(eq[nous].xi[0].ref).poste, 'G');
  for (const e of eq) {
    const feuille = [...e.xi, ...e.bench];
    assert.equal(e.bench.length, 12);
    assert.equal(new Set(feuille.map((x) => x.name)).size, 23);
    assert.equal(new Set(feuille.map((x) => x.num)).size, 23);
    assert.ok(feuille.some((x) => x.name === e.tireur));
    assert.ok(feuille.every((x) => x.a.filter((v) => typeof v === 'number').every((v) => v >= 0 && v <= 20)));
  }
});
