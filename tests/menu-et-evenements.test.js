/** Échanges avec un joueur, consignes individuelles, remplacements prévus et grands événements. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as echanges from '../src/carriere/echanges.js';
import { relationAvec } from '../src/carriere/presse/relations.js';
import * as vie from '../src/carriere/vie.js';
import { CONSIGNES_JOUEUR, avecConsigne, consignesPour } from '../src/tactique/individuelles.js';
import { TRAITS } from '../src/tactique/traits.js';
import { creerMatch } from '../src/interface/match/adaptateur.js';
import { normaliser, vierge } from '../src/interface/tactique/composition.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { aMontrer } = await import('../src/interface/evenements.js');
const { SourceCarriere } = await import('../src/interface/sources/carriere.js');
const { cataloguer } = await import('../src/interface/sources/base.js');
const { compoCourante, compositionRapide } = await import('../src/interface/pages/tactique.js');
const { actionsJoueur } = await import('../src/interface/composants/menuJoueur.js');

let commun, m;
before(async () => {
  commun = await preparer();
  m = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: CLUB });
  while (m.date < '2026-10-01') passerUnJour(m);
});
const copie = (w = m) => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) });

test('parler à un joueur : la réaction suit ses notes, avec un délai qui survit à la sauvegarde', async () => {
  const { notesRecentes } = await import('../src/carriere/presse/faits.js');
  const w = copie(),
    joueurs = w.effectif(CLUB).filter((j) => notesRecentes(w, j.id, 4).length >= 3),
    moy = (j) => {
      const l = notesRecentes(w, j.id, 4);
      return l.reduce((s, x) => s + x, 0) / l.length;
    },
    tri = joueurs.sort((a, b) => moy(b) - moy(a)),
    [bon, mauvais] = [tri[0], tri.at(-1)];
  assert.ok(moy(bon) > 6.4);
  const critique = copie(),
    felicite = copie();
  echanges.parler(critique, bon.id, 'critiquer');
  echanges.parler(felicite, bon.id, 'feliciter');
  assert.notDeepEqual(critique.presse, felicite.presse);
  assert.match(echanges.refusEchange(felicite, bon.id), /Attendez 12 jours/);
  assert.throws(() => echanges.parler(felicite, bon.id, 'feliciter'), /récemment/);
  assert.match(echanges.refusEchange(copie(felicite), bon.id), /Attendez/, 'le délai est sauvegardé');
  assert.equal(echanges.refusEchange(felicite, mauvais.id), null);
  assert.ok(relationAvec(felicite, bon.id) > relationAvec(critique, bon.id));
  assert.throws(() => echanges.parler(copie(), bon.id, 'inconnu'), /n’existe pas/);
  /* une promesse de temps de jeu sera rappelée : une seule par joueur */
  const p = copie();
  echanges.parler(p, mauvais.id, 'promettre');
  assert.equal(p.presse.memoire.filter((x) => x.quoi === 'tempsDeJeu' && x.j === mauvais.id).length, 1);
  const autre = [...w.joueurs.values()].find((j) => j.clubId && j.clubId !== CLUB);
  assert.match(echanges.refusEchange(w, autre.id), /pas dans votre club/);
});

test('les consignes individuelles n’utilisent que des caractéristiques connues et changent le joueur', () => {
  for (const [id, [, , traits]] of Object.entries(CONSIGNES_JOUEUR))
    for (const t of Object.keys(traits)) assert.ok(TRAITS[t], `${id} : ${t}`);
  let proposees = 0;
  for (const j of m.effectif(CLUB)) {
    const l = consignesPour({ notes: j.notes, poste: j.poste, id: j.id, annee: +j.naissance.slice(0, 4) });
    proposees += l.length;
    if (j.poste === 'GK') assert.ok(l.every((x) => x.id.startsWith('relance')));
    else assert.ok(l.every((x) => !x.id.startsWith('relance')));
  }
  assert.ok(proposees > 60);
  assert.equal(avecConsigne(null, 'inconnue'), null);
});

test('au match : la consigne et le remplacement prévu arrivent vraiment sur le terrain', async () => {
  const raccord = { base: commun.base, catalogue: await cataloguer(commun.base), profils: commun.profils };
  const s = await SourceCarriere.ouvrir(
      {
        id: 'x',
        date: m.date,
        manager: { nom: 'Alex Test' },
        clubId: CLUB,
        tempsJeu: 0,
        donnees: { monde: m.enregistrer() },
      },
      raccord,
    ),
    x = s.prochains(CLUB, 1)[0],
    c = compositionRapide(s, compoCourante(s)),
    sort = c.xi[9],
    entre = c.banc.find(
      (id) => !['G'].includes(s.joueur(id).poste) && !s.joueur(id).blessure && !s.joueur(id).suspendu,
    ),
    [consigne] = s.consignesIndividuelles(c.xi[8]),
    plan = { ...c, individuelles: { [c.xi[8]]: consigne.id }, prevus: [{ sort, entre, min: 60 }] },
    nous = x.dom === CLUB ? 0 : 1;
  const [simple, avec] = [s.equipesDuMatch(x, c), s.equipesDuMatch(x, plan)],
    trait = (eq) => JSON.stringify(eq[nous].xi.find((p) => p.ref === c.xi[8]).tr);
  assert.notEqual(trait(simple), trait(avec), 'le joueur visé joue autrement');
  assert.deepEqual(avec[1 - nous].xi, simple[1 - nous].xi, 'l’adversaire ne change pas');
  const jouer = () => {
    const k = creerMatch(77, s.equipesDuMatch(x, plan));
    let minute = null;
    for (let n = 0; k.phase !== 'end' && n < 90000; n++) {
      k.step();
      if (minute === null && k.T[nous].ps.some((p) => p.tr.cle === entre)) minute = k.minute();
    }
    return [minute, k.T[nous].ps.some((p) => p.tr.cle === sort), k.score.join('-')];
  };
  const r = jouer();
  assert.ok(r[0] >= 60 && r[0] < 80, `entré à la ${r[0]}e`);
  assert.equal(r[1], false);
  assert.deepEqual(jouer(), r, 'même graine, même match');
  /* un joueur parti ou une vieille sauvegarde ne cassent rien */
  const { individuelles: _i, prevus: _p, ...ancienne } = plan;
  assert.deepEqual(normaliser(ancienne, s.effectif()).prevus, []);
  assert.deepEqual(
    normaliser(
      plan,
      s.effectif().filter((j) => j.id !== entre),
    ).prevus,
    [],
  );
  assert.deepEqual(vierge().individuelles, {});

  /* menu : six groupes pour les nôtres, raisons courtes, jamais de texte caché */
  const ctx = { s, id: null },
    groupes = actionsJoueur(ctx, s.joueur(sort), { basculerListe() {} }),
    noms = groupes.map((g) => g.nom);
  assert.deepEqual(noms, ['Profil', 'Sportif', 'Interactions', 'Contrat', 'Transfert', 'Suivi']);
  const e = groupes.flatMap((g) => g.entrees);
  assert.ok(e.length >= 20 && e.every((y) => y.raison || y.href || y.faire));
  assert.doesNotMatch(JSON.stringify(e), /message|promouvoir|potentiel|moral"/i);
  const enMatch = actionsJoueur(ctx, s.joueur(sort), { enMatch: true, basculerListe() {} });
  assert.match(enMatch[1].entrees[0].raison, /match est en cours/);
  const adverse = s.joueurs.find((j) => j.clubId && j.clubId !== CLUB),
    l = actionsJoueur(ctx, adverse, { basculerListe() {} }).flatMap((g) => g.entrees);
  assert.ok(l.some((y) => y.nom === 'Observer et suivre') && !l.some((y) => /onze|Féliciter/.test(y.nom)));
});

test('événements : trois niveaux, chacun une seule fois, et les anciens messages restent muets', () => {
  const d = '2026-10-01',
    msg = (id, niveau, plus = {}) => ({
      id,
      date: d,
      objet: id,
      corps: [''],
      evenement: { genre: 'offre', niveau },
      ...plus,
    }),
    decision = { options: [{ id: 'oui', nom: 'Oui' }], reponse: null },
    l = [
      { id: 'vieux', date: d, objet: '', corps: [''] },
      msg('i', 'info'),
      msg('c', 'choix', { decision }),
      msg('b', 'bloquant', { decision, date: '2026-08-01' }),
      msg('fini', 'choix', { decision: { ...decision, reponse: 'oui' } }),
      msg('passe', 'info', { date: '2026-08-01' }),
    ],
    r = aMontrer(l, d);
  assert.deepEqual(
    r.fenetres.map((x) => x.id),
    ['b', 'c'],
  );
  assert.deepEqual(
    r.cartes.map((x) => x.id),
    ['i'],
  );
  assert.ok(!r.vus.includes('vieux') && r.vus.length === 5);
  for (const x of l) if (r.vus.includes(x.id)) x.evenement.vu = true;
  assert.deepEqual(aMontrer(l, d), { fenetres: [], lectures: [], cartes: [], vus: [] });
});

test('un même fait n’est annoncé qu’une fois ; la carrière ne crie pas au loup', () => {
  const w = copie(),
    x = { type: 'club', de: 'Direction', objet: 'Essai', corps: [''], cle: 'essai' };
  assert.ok(vie.poster(w, x));
  assert.equal(vie.poster(w, x), null);
  assert.equal(vie.poster(copie(w), x), null, 'même après une sauvegarde');
  const grands = m.messages.filter((y) => y.evenement && y.evenement.niveau !== 'lecture'),
    nouvelles = m.messages.filter((y) => y.evenement?.niveau === 'lecture');
  assert.ok(nouvelles.length < 30, `${nouvelles.length} nouvelles des compétitions en trois mois`);
  assert.ok(grands.length < 25, `${grands.length} fenêtres en trois mois`);
  for (const y of grands) assert.ok(['info', 'choix', 'bloquant', 'lecture'].includes(y.evenement.niveau));
});
