import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/* Le stockage du navigateur est remplacé par une mémoire, avant de charger les fichiers testés. */
globalThis.localStorage = Object.defineProperties(
  {},
  {
    getItem: { value: (k) => localStorage[k] ?? null },
    setItem: { value: (k, v) => void (localStorage[k] = String(v)) },
    removeItem: { value: (k) => void delete localStorage[k] },
  },
);
const vider = () => Object.keys(localStorage).forEach((k) => delete localStorage[k]);
const { h, brut } = await import('../src/interface/noyau/html.js');
const F = await import('../src/interface/noyau/format.js');
const S = await import('../src/interface/noyau/sauvegardes.js');
const { lire, ecrireAdresse } = await import('../src/interface/noyau/routeur.js');
const { FORMATIONS } = await import('../src/interface/tactique/formations.js');
const C = await import('../src/interface/tactique/composition.js');
const { SourceApercu, MON_CLUB, SCENARIOS } = await import('../src/apercu/monde.js');
const { cataloguer } = await import('../src/interface/sources/base.js');
const { ouvrirBase } = await import('../src/donnees/services/lecteurNode.js');
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const { compteRendu } = await import('../src/interface/match/adaptateur.js');
const { Match } = await import('../src/moteur/match.js');

const manager = {
  nom: 'Alex Test',
  nationalite: 'FRA',
  age: 30,
  profil: 'joueur',
  avatar: { coupe: 'courte', tenue: 'col' },
};
const base = await ouvrirBase(),
  raccord = { base, catalogue: await cataloguer(base) };
const monde = await SourceApercu.ouvrir('saison', raccord);

test('le HTML venu d’une donnée est neutralisé', () => {
  assert.equal(String(h`<b title="${'"x"'}">${'<img onerror=1>'}</b>`).includes('<img'), false);
  assert.equal(String(h`${brut('<i></i>')}`), '<i></i>');
  assert.equal(String(h`${null}${false}${undefined}`), '');
});

test('dates, montants et salaires', () => {
  assert.equal(F.date('2026-12-19', 'courte'), '19 déc.');
  assert.equal(F.date('2027-05-01'), '1er mai 2027');
  assert.equal(F.ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.match(F.salaire(1100000), /1,1\sM€ par an/);
  assert.equal(F.euros(null), F.ABSENT);
});

test('les adresses se lisent et s’écrivent sans perte', () => {
  const a = { espace: 'apercu', page: 'joueur', id: 'j12', sous: null, q: { onglet: 'stats' } };
  assert.deepEqual(lire(ecrireAdresse(a)), a);
  assert.equal(lire('').page, 'menu');
  assert.equal(lire('#/carriere').page, 'quartier');
  assert.equal(lire('#/apercu/joueur/%E0%A4%A').id, '%E0%A4%A');
});

test('le manager a au moins 18 ans', () => {
  for (const age of [17, 0, -4, 18.5, '', 'abc', 81]) assert.ok(S.erreursManager({ ...manager, age }).age, String(age));
  for (const age of [18, '18', 80]) assert.equal(S.erreursManager({ ...manager, age }).age, undefined);
  assert.throws(() => S.creer({ manager: { ...manager, age: 17 } }), S.ErreurSauvegarde);
});

test('sauvegarder, renommer, dupliquer, exporter, importer, supprimer', () => {
  vider();
  const s = S.creer({ manager });
  assert.equal(s.saison, '2026-2027');
  S.renommer(s.id, 'Ma partie');
  const copie = S.dupliquer(s.id);
  assert.notEqual(copie.id, s.id);
  const texte = S.contenuBrut(s.id),
    importee = S.importer(texte);
  assert.equal(importee.nom, 'Ma partie');
  assert.notEqual(importee.id, s.id);
  assert.equal(S.contenuBrut(s.id), texte, 'l’originale reste intacte');
  assert.equal(S.lister().length, 3);
  S.supprimer(copie.id);
  assert.equal(S.lister().length, 2);
});

test('une sauvegarde abîmée ou trop récente est refusée sans être effacée', () => {
  vider();
  const s = S.creer({ manager });
  for (const x of [
    '',
    '{',
    '[]',
    'null',
    JSON.stringify({ ...s, format: 'autre' }),
    JSON.stringify({ ...s, date: 'x' }),
  ])
    assert.throws(() => S.importer(x), S.ErreurSauvegarde);
  const cle = Object.keys(localStorage).find((k) => k.includes(s.id)),
    futur = JSON.stringify({ ...s, version: S.VERSION + 1 });
  localStorage.setItem(cle, futur);
  assert.match(S.lister()[0].erreur, /plus récente/);
  assert.equal(localStorage.getItem(cle), futur);
});

test('une sauvegarde de la version 1 s’ouvre toujours', () => {
  const { donnees, ...s } = JSON.parse(S.contenuBrut(S.creer({ manager }).id));
  const v1 = { ...s, version: 1, donnees: { ...donnees, tactiques: [{ id: 'a' }], compo: null } },
    lue = S.analyser(JSON.stringify(v1));
  assert.equal(lue.version, S.VERSION);
  assert.equal(lue.donnees.saison, null);
  assert.deepEqual(lue.donnees.tactiques, [{ id: 'a' }]);
});

test('une carrière sans base de clubs n’affiche rien d’inventé', () => {
  const c = new SourceCarriere(S.creer({ manager }));
  for (const k of ['clubs', 'joueurs', 'matchs', 'competitions', 'messages', 'transferts', 'staff'])
    assert.equal(c[k].length, 0, k);
  assert.equal(c.finances, null);
  assert.equal(c.monClub, null);
});

test('chaque formation a onze places et un gardien', () => {
  assert.ok(Object.keys(FORMATIONS).length >= 12);
  for (const [nom, f] of Object.entries(FORMATIONS)) {
    assert.equal(f.postes.length, 11, nom);
    assert.equal(f.postes.filter((p) => p.poste === 'G').length, 1, nom);
  }
});

test('aucun déplacement ne perd ni ne double un joueur', () => {
  const joueurs = monde.effectif(),
    de = (id) => monde.joueur(id),
    attendu = joueurs.map((j) => j.id).sort();
  let c = C.completer(
    C.normaliser(null, joueurs),
    de,
    () => true,
    () => 0,
  );
  const integre = () => assert.deepEqual([...c.xi.filter(Boolean), ...c.banc].sort(), attendu);
  integre();
  let g = 7;
  const n = (m) => (g = (g * 16807) % 2147483647) % m;
  for (let k = 0; k < 600; k++) {
    const p = () => (n(2) ? { zone: 'xi', i: n(13) - 1 } : { zone: 'banc', i: n(c.banc.length + 2) });
    c = C.deplacer(c, p(), p());
    if (k % 40 === 0) c = C.changerFormation(c, Object.keys(FORMATIONS)[n(Object.keys(FORMATIONS).length)], de);
    integre();
  }
  assert.equal(C.normaliser({ ...c, xi: Array(11).fill(joueurs[0].id) }, joueurs).xi.filter(Boolean).length, 1);
});

test('le monde de l’aperçu est cohérent', () => {
  assert.equal(new Set(monde.joueurs.map((j) => j.id)).size, monde.joueurs.length, 'identifiants uniques');
  for (const m of monde.matchs) {
    if (m.score && !m.tab) assert.ok(m.date <= monde.date, 'aucun résultat futur');
    assert.notEqual(m.dom, m.ext);
  }
  const occupes = new Set();
  for (const m of monde.matchs)
    for (const c of [m.dom, m.ext]) {
      const k = `${c} ${m.date}`;
      assert.ok(!occupes.has(k), `deux rencontres le même jour : ${k}`);
      occupes.add(k);
    }
  for (const l of monde.classement('L00003')) {
    assert.equal(l.pts, 3 * l.v + l.n);
    assert.equal(l.mj, l.v + l.n + l.d);
    assert.equal(l.diff, l.bp - l.bc);
  }
  assert.ok(
    monde.joueurs.every((j) =>
      Object.values(j.attributs).every((g) => Object.values(g).every((v) => v === null || (v >= 0 && v <= 100))),
    ),
  );
  assert.ok(monde.finances.tresorerie > 0);
});

test('l’aperçu se passe à Barcelona, avec les vrais clubs et les vrais effectifs', async () => {
  assert.equal(base.club(MON_CLUB).identite.nomOfficiel, 'Futbol Club Barcelona');
  for (const scenario of Object.keys(SCENARIOS)) {
    const s = await SourceApercu.ouvrir(scenario, raccord);
    assert.equal(s.clubId, scenario === 'sansclub' ? null : MON_CLUB, scenario);
    assert.deepEqual(
      s.clubs.map((c) => c.id),
      raccord.catalogue.clubs.map((c) => c.id),
    );
    const reels = (await base.effectif(MON_CLUB)).map((j) => j.identite.nomUsuel).sort();
    assert.deepEqual(
      s
        .effectif(MON_CLUB)
        .map((j) => j.nom)
        .sort(),
      reels,
    );
    /* tout ce que les écrans citent existe */
    for (const o of s.offres) assert.ok(s.joueur(o.joueurId) && s.club(o.clubId), o.id);
    for (const t of s.transferts) assert.ok(s.joueur(t.joueurId) && s.club(t.de) && s.club(t.vers), t.id);
    const textes = JSON.stringify([s.articles, s.messages, s.conseils]);
    for (const [, type, id] of textes.matchAll(/\[\[([cjkm]):([^\]|]+)/g))
      assert.ok({ c: s.club, j: s.joueur, k: s.competition, m: s.match }[type].call(s, id), `${type}:${id}`);
    assert.doesNotMatch(textes, /undefined|NaN|null inconnu/);
  }
});

test('un transfert dans l’aperçu change le joueur de club, sans toucher à la base', async () => {
  const s = await SourceApercu.ouvrir('saison', raccord),
    o = s.offres.find((x) => x.id === 'o1'),
    avant = s.effectif().length;
  await s.agir('repondreOffre', { id: 'o1', choix: 'accepter' });
  assert.equal(s.effectif().length, avant - 1);
  assert.ok(s.effectif(o.clubId).some((j) => j.id === o.joueurId));
  assert.ok(s.fichesDuClub(o.clubId).some((j) => j.id === o.joueurId));
  assert.equal((await base.joueur(o.joueurId)).clubActuelId, MON_CLUB);
});

test('le temps de l’aperçu avance sans dépasser une rencontre à jouer', async () => {
  const s = await SourceApercu.ouvrir('debut', raccord),
    m = s.prochains(s.clubId, 1)[0];
  for (let k = 0; k < 60 && s.date < m.date; k++) {
    const avant = s.date;
    await s.agir('avancer');
    assert.ok(s.date > avant && s.date <= m.date);
  }
  assert.equal(s.date, m.date);
  assert.equal(m.score, null);
});

test('un match de l’aperçu passe par le vrai moteur, sans le modifier', () => {
  const r = monde.prochains(monde.clubId, 1)[0],
    equipes = monde.equipesDuMatch(r, monde.compo);
  assert.deepEqual(
    equipes.map((e) => e.name),
    [r.dom, r.ext].map((id) => monde.club(id).nom),
  );
  const m = new Match(99, equipes);
  for (let k = 0; m.phase !== 'end'; k++) {
    m.step();
    assert.ok(k < 60000);
  }
  const cr = compteRendu(m, equipes);
  assert.deepEqual(cr.score, m.score);
  assert.equal(cr.buts.length, m.score[0] + m.score[1]);
  assert.equal(cr.buts.filter((b) => b.camp === 0).length, m.score[0]);
});

test('le moral et la cohésion n’apparaissent nulle part', () => {
  const fichiers = (d) =>
    readdirSync(new URL(d, import.meta.url), { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? fichiers(`${d}${f.name}/`) : [`${d}${f.name}`],
    );
  for (const f of [...fichiers('../src/interface/'), ...fichiers('../src/apercu/')])
    assert.doesNotMatch(
      readFileSync(new URL(f, import.meta.url), 'utf8'),
      /\bmoral\b|coh[ée]sion|envoyer un message|promouvoir/i,
      f,
    );
});

test('l’interface et l’aperçu ne modifient ni le moteur ni les équipes', () => {
  const moteur = readdirSync(new URL('../src/moteur/', import.meta.url));
  for (const f of moteur)
    assert.doesNotMatch(
      readFileSync(new URL(`../src/moteur/${f}`, import.meta.url), 'utf8'),
      /\b(window|document)\./,
      f,
    );
});
