/** Négociation lisible : statut de chaque clause, tours gardés tels quels, refus global, rupture, signature exacte. */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preparer } from '../outils/saisonControle.js';
import * as B from '../src/carriere/banc.js';
import * as M from '../src/carriere/manager/index.js';
import * as T from '../src/carriere/manager/tours.js';
import { Monde } from '../src/carriere/monde.js';

const JERRY = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'confirme' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'PRO' },
  },
  E = M.emplois;
let commun, sauve, clubId;
const relire = (w) => new Monde({ ...commun, etat: JSON.parse(JSON.stringify(w.enregistrer())) }),
  /** Le même monde et la même offre, à chaque test. */
  neuf = () => {
    const w = new Monde({ ...commun, etat: JSON.parse(sauve) });
    return { w, d: E.dossierDuClub(w, clubId), c: w.clubs.get(clubId) };
  },
  ligne = (d, id, n = -1) => T.comparer(d.tours.at(n), d.base).lignes.find((l) => l.id === id);
before(async () => {
  commun = await preparer();
  const w = new Monde({ ...commun, graine: 509, date: '2026-07-01', moi: 'C000096', personne: JERRY }),
    c = [...w.clubs.values()]
      .filter((x) => x.ligue && x.id !== w.moi)
      .sort((a, b) => Math.abs(a.niveau - 78) - Math.abs(b.niveau - 78) || (a.id < b.id ? -1 : 1))[0];
  B.separer(w, c, 'un essai');
  c.interim.jusque = '2027-03-01';
  E.offrir(w, c, 'Essai.', 'approche');
  clubId = c.id;
  sauve = JSON.stringify(w.enregistrer());
});

test('statuts : les quatre cas du tableau, l’initiative du club, zéro et l’absence', () => {
  const s = (avant, demande, reponse, refus) => T.statut({ avant, demande, reponse, refus });
  assert.equal(s(12, 18, 15), 'modifiee');
  assert.equal(s(2, 3, 3), 'acceptee');
  assert.equal(s(5000, 9000, 5000), 'refusee');
  assert.equal(s(30, 30, 30), 'inchangee');
  assert.equal(s(30, 30, 60), 'modifiee', 'le club change une clause que l’on n’a pas touchée');
  assert.equal(s(0, 0, 0), 'inchangee', 'zéro est une valeur');
  assert.equal(s(0, 1000, 0), 'refusee');
  assert.equal(s(1000, 0, 0), 'acceptee');
  assert.equal(s(0, 1000, null), 'absente', 'une réponse absente n’est pas zéro');
  assert.equal(s(0, 1000, null, true), 'refusee', 'refus dit en toutes lettres');
  assert.equal(s(false, true, false), 'refusee');
});

test('toutes les clauses négociables sont couvertes, sans champ oublié', () => {
  const { d } = neuf(),
    plates = (o) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? Object.keys(v) : [k]));
  /* `reference` sert au calcul, `prolongation` est fixée par le club */
  const attendues = plates(d.offre).filter((k) => !['reference', 'prolongation'].includes(k));
  assert.deepEqual(T.CLAUSES.map((c) => c.id).sort(), attendues.sort());
});

test('accord, puis contre-offre : chaque tour garde ses propres chiffres, même après rechargement', () => {
  let { w, d } = neuf();
  const initiale = structuredClone(d.base),
    un = Math.round((initiale.salaire * 1.03) / 1e5) * 1e5;
  assert.equal(E.negocier(w, d.id, { salaire: un }).issue, 'accord');
  assert.equal(ligne(d, 'salaire').statut, 'acceptee');
  assert.equal(ligne(d, 'preavis').statut, 'inchangee');
  const premier = structuredClone(d.tours[0]);
  w = relire(w);
  d = E.dossierDuClub(w, clubId);
  const max = E.tolerance(w, d);
  /* une demande que le club ne peut suivre qu'en partie */
  const deux = Math.round((initiale.salaire * (1 + (max * 1.6) / 90)) / 1e5) * 1e5,
    r = E.negocier(w, d.id, { salaire: deux });
  assert.equal(r.issue, 'contre');
  const s = ligne(d, 'salaire');
  assert.deepEqual([s.initiale, s.avant, s.demande], [initiale.salaire, un, deux]);
  assert.equal(s.statut, 'modifiee');
  assert.equal(s.ecart, d.offre.salaire - deux);
  assert.ok(s.ecart < 0);
  assert.deepEqual(d.tours[0], premier, 'le premier tour n’a pas bougé');
  assert.deepEqual(d.base, initiale, 'l’offre initiale non plus');
  d.offre.primes.titre += 1;
  assert.notEqual(d.tours[1].reponse.primes.titre, d.offre.primes.titre, 'copies indépendantes');
  d.offre.primes.titre -= 1;
  const { compte } = T.comparer(d.tours[1], d.base);
  assert.equal(
    Object.values(compte).reduce((a, b) => a + b),
    T.CLAUSES.length,
  );
  assert.deepEqual([d.tours[1].patience, d.tours[1].echeance, d.tours[1].date], [d.patience, d.echeance, w.date]);
  /* le courrier annonce l'offre à jour */
  const m = w.messages.find((x) => x.decision?.dossier === d.id);
  assert.equal(m.corps[1].includes(`${Math.round(d.offre.salaire / 1e5)} k€`), true, m.corps[1]);
});

test('refus global et rupture : rien n’est inventé, l’offre précédente reste signable après un refus', () => {
  const { w, d } = neuf(),
    avant = structuredClone(d.offre);
  /* un budget impossible est refusé en toutes lettres ; le reste n'a pas de réponse */
  E.negocier(w, d.id, { budget: w.clubs.get(clubId).fin.caisse * 3, ans: 4 });
  const t = T.comparer(d.tours[0], d.base);
  assert.equal(t.global, true);
  assert.equal(ligne(d, 'budget').statut, 'refusee');
  assert.equal(t.compte.absente, T.CLAUSES.length - 1);
  assert.equal(ligne(d, 'ans').reponse, null);
  assert.deepEqual(d.offre, avant);
  assert.equal(E.refusSigner(w, d.id), null);
  const r = E.negocier(w, d.id, { salaire: d.base.salaire * 9 });
  assert.equal(r.issue, 'rupture');
  assert.equal(d.tours[1].issue, 'rupture');
  assert.equal(d.tours[1].patience, 0);
  assert.match(E.refusSigner(w, d.id), /plus sur la table/);
  assert.equal(E.dossierDuClub(relire(w), clubId), null);
  assert.equal(E.trouver(relire(w), d.id).tours.length, 2, 'l’historique reste lisible');
});

test('signature : le contrat reprend exactement la dernière offre, budget compris, ou refuse en le disant', () => {
  const { w, d, c } = neuf(),
    budget = 1e8;
  /* un club qui peut vraiment promettre un million */
  c.fin.caisse += 30e8;
  assert.ok(M.contrat.capacite(w, c) > budget * 10);
  E.negocier(w, d.id, { budget, preavis: 60, primes: { titre: 0 } });
  const o = structuredClone(d.offre),
    libre = c.fin.budget,
    { caisse } = c.fin;
  c.fin.caisse = 0;
  assert.ok(o.budget > 0 && o.budget <= budget);
  assert.match(E.refusSigner(w, d.id), /n’a plus les/);
  c.fin.caisse = caisse;
  E.signer(w, d.id);
  const k = w.poste.contrat;
  assert.deepEqual(
    [k.salaire, k.primes, k.indemniteMois, k.preavis, k.pouvoirs],
    [o.salaire, o.primes, o.indemniteMois, o.preavis, o.pouvoirs],
  );
  assert.equal(k.fin, `${2026 + o.ans}-06-30`);
  assert.equal(w.clubs.get(clubId).fin.budget - libre, o.budget);
});

test('ancien historique : un tour sans chiffres reste lisible, sans rien reconstituer', () => {
  assert.equal(T.comparer({ date: '2026-07-01', cle: '{}', issue: 'contre', motif: 'Essai.' }), null);
});

test('renégociation avec sa direction : contrat d’avant, demande et réponse conservés, accord comme refus', () => {
  for (const [confiance, issues] of [
    [100, ['accord', 'contre']],
    [0, ['refus']],
  ]) {
    const { w, d } = neuf(),
      k = w.poste.contrat,
      avant = { salaire: k.salaire, fin: k.fin };
    d.offre.salaire = k.salaire * 3;
    w.clubs.get(w.moi).siege.confiance = confiance;
    E.renegocier(w, d.id);
    const [t] = relire(w).carriere.renegociations,
      l = Object.fromEntries(T.comparer(t, t.avant, T.CLAUSES_ACTUEL).lignes.map((x) => [x.id, x]));
    assert.ok(issues.includes(t.issue));
    assert.deepEqual(t.avant, avant);
    assert.equal(l.salaire.demande, avant.salaire * 3);
    assert.equal(l.salaire.reponse, k.salaire);
    /* l'année de plus vient du club : personne ne l'avait demandée */
    assert.equal(l.fin.statut, confiance ? 'modifiee' : 'inchangee');
    assert.equal(l.salaire.statut, confiance ? 'modifiee' : 'refusee');
  }
});
