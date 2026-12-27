/** Interviews : faits vérifiables, enchaînement, réponses, mémoire, conséquences mesurées et sauvegarde. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB, passerUnJour, preparer } from '../outils/saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as P from '../src/carriere/presse/entretien.js';
import { mesurer, NOMS_TONS } from '../src/carriere/presse/consequences.js';
import { relever } from '../src/carriere/presse/faits.js';
import { attentes } from '../src/carriere/attentes.js';
import { JOURNALISTES } from '../src/carriere/presse/journalistes.js';

let commun, m;
const { QUESTIONS, PAR_SUJET, PAR_TON, PAR_REGISTRE, REPONSES } = P.bibliotheque;
before(async () => {
  commun = await preparer();
  m = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: CLUB });
  while (m.date < '2026-10-20') passerUnJour(m);
});
const copie = () => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(m.enregistrer())) });
const jouer = (w, id, choisir = () => 0) => {
  P.decider(w, { id, choix: 'participer' });
  for (let k = 0; P.vue(w, id).question; k++) {
    const { etape, options } = P.vue(w, id).question;
    P.decider(w, { id, choix: 'repondre', etape, reponse: options[choisir(options, k)].id });
  }
  return P.vue(w, id);
};
const invitation = (w, faits) => P.inviter(w, { genre: 'point', faits });
const dernierMatch = (w) =>
  w.saison.matchs
    .filter((x) => x.score && [x.dom, x.ext].includes(w.moi))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];

test('bibliothèque : vaste, sans doublon, et chaque question a des réponses de tons variés', () => {
  const c = P.compter();
  assert.ok(c.questions >= 750 && c.formulations >= 1150 && c.combinaisons > 5000 && c.reponses >= 500);
  assert.equal(PAR_TON.size, NOMS_TONS.length);
  assert.equal([...PAR_SUJET.values(), ...PAR_TON.values()].flat().length, QUESTIONS.size, 'deux questions identiques');
  assert.equal([...PAR_REGISTRE.values()].flat().length, REPONSES.size, 'deux réponses identiques');
  for (const q of QUESTIONS.values()) {
    const sures = (PAR_REGISTRE.get(q.cle) ?? []).filter((r) => r.trous.every((t) => q.trous.includes(t)));
    assert.ok(new Set(sures.map((r) => r.ton)).size >= 4, `${q.sujet} : ${q.cle} manque de réponses`);
  }
  for (const r of REPONSES.values()) assert.ok(NOMS_TONS.includes(r.ton), r.ton);
  for (const x of [...QUESTIONS.values(), ...REPONSES.values()])
    assert.doesNotMatch(x.texte, /moral\b|cohésion|potentiel|promouvoir/i);
  assert.equal(new Set(JOURNALISTES.map((j) => j.profil)).size, 9);
});

test('les sujets demandés existent tous', () => {
  for (const s of [
    ...['avantMatch', 'victoireLarge', 'serieDefaites', 'recrue', 'blessureGrave', 'buteurForme', 'joueurMecontent'],
    ...['sursis', 'avantFinale', 'titreChampion', 'rappelAmbitionMal', 'rappelSoutienNon', 'rappelCritique'],
  ])
    assert.ok(PAR_SUJET.get(s)?.length, s);
});

test('après un match : les faits viennent du compte rendu, jamais de l’imagination', () => {
  let vus = 0;
  for (const x of m.saison.matchs.filter((y) => y.score && [y.dom, y.ext].includes(m.moi))) {
    const camp = x.dom === m.moi ? 0 : 1,
      [a, b] = camp ? [x.score[1], x.score[0]] : x.score,
      cr = m.saison.compteRendu(
        x,
        () => ({ nom: '' }),
        () => '',
      ),
      f = relever(m, { genre: 'apres', x });
    assert.equal(f[0].v.adv ?? (camp ? x.dom : x.ext), camp ? x.dom : x.ext);
    const a_ = (s) => f.find((y) => y.s === s);
    assert.equal(Boolean(a_('victoire')), a > b);
    assert.equal(Boolean(a_('defaite')), a < b);
    assert.equal(Boolean(a_('victoireLarge')), a - b >= 3);
    for (const y of f.filter((z) => z.s === 'triple'))
      assert.ok(cr.buts.filter((g) => g.id === y.v.j && !g.csc).length >= 3);
    for (const y of f.filter((z) => z.s === 'rougeNous'))
      assert.ok(cr.equipes[camp].joueurs.find((p) => p.id === y.v.j).rouge);
    for (const y of f) if (y.v.j) assert.ok(m.joueurs.has(y.v.j));
    vus++;
  }
  assert.ok(vus > 8);
});

test('le contexte change les questions : blessure, transfert, titre, menace', () => {
  const w = copie(),
    noms = () => new Set(relever(w).map((f) => f.s));
  const avant = noms(),
    [j, k] = w.effectif(w.moi).filter((x) => !x.blessure && !x.pret);
  assert.ok(!avant.has('sursis'));
  j.blessure = { type: 'Genou', gravite: 80, debut: w.date, retourMin: '2027-03-01', retourMax: '2027-04-01' };
  w.transferts.push({
    ...{ id: 'essai', joueurId: k.id, de: 'C000001', vers: w.moi, date: w.date, montant: 9_000_000_000 },
    type: 'Transfert',
  });
  w.clubs.get(w.moi).siege = { confiance: 25, sursis: { points: 6 } };
  const apres = noms();
  for (const s of ['blessureGrave', 'recrue', 'recrueRecord', 'sursis']) assert.ok(apres.has(s), s);
  const e = invitation(
    w,
    relever(w).filter((f) => f.s === 'blessureGrave'),
  );
  P.decider(w, { id: e.id, choix: 'participer' });
  assert.match(P.vue(w, e.id).question.texte, new RegExp(j.nom));
});

test('participer : cinq à dix questions, quatre ou cinq réponses différentes, aucune répétition', () => {
  const w = copie(),
    x = dernierMatch(w);
  const l = [];
  for (let n = 0; n < 12; n++) {
    const e = P.inviter(w, { genre: 'apres', x });
    P.decider(w, { id: e.id, choix: 'participer' });
    let k = 0;
    while (P.vue(w, e.id).question) {
      const q = P.vue(w, e.id).question;
      assert.ok(q.options.length === 4 || q.options.length === 5, q.texte);
      assert.equal(new Set(q.options.map((o) => o.texte)).size, q.options.length);
      for (const t of [q.texte, ...q.options.map((o) => o.texte)]) assert.doesNotMatch(t, /[{}|[\]]|undefined|NaN/);
      P.decider(w, { id: e.id, choix: 'repondre', etape: q.etape, reponse: q.options[(n + k++) % 4].id });
    }
    const v = P.vue(w, e.id);
    assert.equal(v.statut, 'fini');
    assert.ok(v.passe.length >= 5 && v.passe.length <= 10);
    assert.equal(new Set(v.passe.map((y) => y.question)).size, v.passe.length);
    l.push(v.passe[0].question);
  }
  assert.ok(new Set(l).size >= 4, 'la première question se répète trop');
  assert.ok(w.articles.some((a) => a.categorie === 'Conférence' && a.resume.startsWith('«')));
});

test('la réponse donnée change la suite', () => {
  const suites = new Set();
  for (const i of [0, 1, 2, 3]) {
    const w = copie(),
      e = P.inviter(w, { genre: 'apres', x: dernierMatch(w) });
    suites.add(
      jouer(w, e.id, (_, k) => (k ? 0 : i))
        .passe.slice(1)
        .map((x) => x.question)
        .join(),
    );
  }
  assert.ok(suites.size >= 2);
});

test('refuser, déléguer, partir, éluder : possible et sans drame ; une invitation ne périme jamais', () => {
  for (const choix of ['refuser', 'deleguer', 'quitter', 'attendre']) {
    const w = copie(),
      e = P.inviter(w, { genre: 'point' }),
      avant = { ...w.presse };
    assert.equal(w.messages[0].lien, `presse/${e.id}`);
    assert.ok(!w.messages[0].decision?.bloquante);
    if (choix === 'quitter') {
      P.decider(w, { id: e.id, choix: 'participer' });
      P.decider(w, { id: e.id, choix: 'eluder', etape: 0 });
      assert.match(P.vue(w, e.id).passe[0].reponse, /ne pas répondre/);
    }
    if (choix !== 'attendre') P.decider(w, { id: e.id, choix });
    const d = w.date;
    for (let k = 0; k < 6; k++) {
      if (w.matchDuJour) w.simuler(w.matchDuJour);
      w.jour();
    }
    assert.notEqual(w.date, d);
    assert.equal(
      P.vue(w, e.id).statut,
      { refuser: 'refuse', deleguer: 'delegue', quitter: 'quitte', attendre: 'invite' }[choix],
    );
    if (choix === 'attendre') {
      assert.equal(attentes(w).find((x) => x.type === 'presse')?.id, e.id, 'elle retient le calendrier');
      P.decider(w, { id: e.id, choix: 'refuser' });
    }
    assert.ok(Math.abs(w.presse.medias - avant.medias) < 6);
    assert.ok(P.refus(w, { id: e.id, choix: 'participer' }));
  }
});

test('un double clic ne compte pas deux fois', () => {
  const w = copie(),
    e = P.inviter(w, { genre: 'point' });
  P.decider(w, { id: e.id, choix: 'participer' });
  const { etape, options } = P.vue(w, e.id).question,
    x = { id: e.id, choix: 'repondre', etape, reponse: options[0].id };
  P.decider(w, x);
  assert.throws(() => P.decider(w, x), /déjà reçu/);
  assert.equal(P.vue(w, e.id).passe.length, 1);
});

test('conséquences : mesurées, plafonnées, liées au ton et au sujet', () => {
  const p = (ton, x = {}) => mesurer({ ton, registre: 'soutenir', signe: 0, profil: 'neutre', ...x });
  assert.ok(p('soutien').joueur > 2 && p('critique').joueur < -2);
  assert.ok(p('evasif').medias < 0);
  assert.ok(p('critique', { registre: 'direction' }).direction < p('critique').direction);
  assert.ok(p('evasif', { profil: 'provocateur' }).medias < p('evasif', { profil: 'bienveillant' }).medias);
  /* même le pire entretien ne renverse rien à lui seul */
  const w = copie(),
    c = w.clubs.get(w.moi);
  c.siege = { confiance: 60, conflit: 0 };
  const e = P.inviter(w, { genre: 'point' });
  jouer(w, e.id, (o) => {
    const i = o.findIndex((x) => ['critique', 'pique'].includes(REPONSES.get(x.id).ton));
    return Math.max(0, i);
  });
  assert.ok(c.siege.confiance >= 57);
  assert.equal(w.moi, CLUB);
});

test('mémoire : une ambition affichée et un soutien reviennent plus tard dans les questions', () => {
  const w = copie(),
    j = w.effectif(w.moi).find((x) => x.poste === 'ST');
  w.presse.memoire = [
    { date: '2026-08-20', quoi: 'critique', j: j.id },
    { date: '2026-08-20', quoi: 'ambition' },
  ];
  const f = relever(w).filter((x) => x.s.startsWith('rappel'));
  assert.ok(f.some((x) => x.s === 'rappelCritique' && x.v.j === j.id && x.v.quand === '2026-08-20'));
  const e = invitation(w, [f.find((x) => x.s === 'rappelCritique'), { s: 'vestiaire', p: 1, v: {} }]);
  P.decider(w, { id: e.id, choix: 'participer' });
  assert.match(P.vue(w, e.id).question.texte, new RegExp(`${j.nom}|20 août`));
});

test('sauvegarde : l’entretien reprend au même mot, reste léger, et une ancienne carrière s’ouvre', () => {
  const w = copie(),
    e = P.inviter(w, { genre: 'point' });
  P.decider(w, { id: e.id, choix: 'participer' });
  const { etape, options } = P.vue(w, e.id).question;
  P.decider(w, { id: e.id, choix: 'repondre', etape, reponse: options[1].id });
  const etat = JSON.parse(JSON.stringify(w.enregistrer())),
    r = new Monde({ ...commun, etat });
  assert.deepEqual(P.vue(r, e.id), P.vue(w, e.id));
  assert.ok(JSON.stringify(etat.presse).length < 30_000);
  delete etat.presse;
  const vieux = new Monde({ ...commun, etat });
  assert.deepEqual(vieux.presse.entretiens, []);
  assert.ok(P.inviter(vieux, { genre: 'point' }));
});

test('presse : sans cinq questions possibles, personne n’est convoqué', () => {
  const w = copie(),
    j = w.effectif(w.moi)[0].id;
  assert.equal(invitation(w, [{ s: 'rappelSoutienOui', p: 9, v: { j } }]), null);
  assert.ok(
    invitation(w, [
      { s: 'rappelSoutienOui', p: 9, v: { j } },
      { s: 'vestiaire', p: 1, v: {} },
    ]),
  );
});

test('presse : chaque question s’écrit avec ses faits, et disparaît dès qu’il en manque un', () => {
  const w = copie(),
    [a, b] = [...w.clubs.keys()].filter((id) => id !== w.moi),
    tout = {
      ...{ j: w.effectif(w.moi)[0].id, adv: a, autre: b, prochain: a, coach: w.clubs.get(a).coach.id, n: 3, n2: 5 },
      ...{ score: '2-1', min: 88, comp: w.clubs.get(w.moi).ligue, place: '4e', placeAdv: '2e', montant: 4e9 },
      ...{ quand: '2026-08-20', forme: '4-3-3', ecart: 'deux points', prix: 'prix' },
    };
  for (const q of [...PAR_SUJET.values()].flat()) {
    const trous = q.trous.filter((t) => t !== 'club');
    assert.ok(P.connue(q, tout), q.texte);
    for (const t of trous) {
      const { [t]: _, ...reste } = tout;
      assert.ok(!P.connue(q, reste), `${q.texte} sans ${t}`);
    }
    const texte = P.ecrire(w, q, tout);
    assert.doesNotMatch(texte, /[{}|[\]…]|undefined|null|NaN/, texte);
    /* accords : jamais « de Arsenal » ni « à Le Havre » */
    assert.doesNotMatch(texte, / (de|que) [AEIOUÉ]| (à|de) Les? /, texte);
  }
});

test('presse : une blessure au match fait revenir la question le jour du retour', () => {
  const w = copie(),
    j = w.effectif(w.moi).find((x) => !x.blessure);
  j.blessure = { type: 'x', gravite: 50, debut: '2026-10-19', fin: '2026-12-01' };
  delete w.presse.blesses[j.id];
  P.jour(w);
  assert.equal(w.presse.blesses[j.id], '2026-10-19');
});
