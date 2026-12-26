/** Règles de calcul : âge, notes, potentiel, valeurs, identifiants. Aucune donnée réelle n'est nécessaire. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLES_ATTRIBUTS, ATTRIBUTS, PERSONNALITE } from '../../src/donnees/configuration/attributs.js';
import { CODES_POSTES } from '../../src/donnees/configuration/postes.js';
import { PROFILS } from '../../src/donnees/configuration/notation.js';
import {
  ageEstime,
  ajouterJours,
  calculerAge,
  lireDate,
  prochainAnniversaire,
  saisonDe,
} from '../../src/donnees/services/calculAge.js';
import {
  estimerAttributs,
  estimerNiveau,
  niveauAuPoste,
  niveauxParPoste,
} from '../../src/donnees/services/calculNiveau.js';
import { estimerPotentiel, faireEvoluer, probabiliteRetraite } from '../../src/donnees/services/calculPotentiel.js';
import { dureeRestante, enCentimes, estimerSalaire, estimerValeur } from '../../src/donnees/services/calculValeur.js';
import {
  Registre,
  SEUIL_FUSION,
  estId,
  normaliser,
  rapprocher,
} from '../../src/donnees/services/gestionIdentifiants.js';
import { generateur } from '../../src/donnees/services/hasard.js';

test('âge : avant, le jour et après l’anniversaire', () => {
  assert.equal(calculerAge('2000-06-15', '2026-06-14'), 25);
  assert.equal(calculerAge('2000-06-15', '2026-06-15'), 26);
  assert.equal(calculerAge('2000-06-15', '2027-01-01'), 26);
  assert.equal(calculerAge('2000-06-15', '2000-06-15'), 0);
});
test('âge : né le 29 février, il vieillit le 1er mars les années ordinaires', () => {
  assert.equal(calculerAge('2004-02-29', '2027-02-28'), 22);
  assert.equal(calculerAge('2004-02-29', '2027-03-01'), 23);
  assert.equal(calculerAge('2004-02-29', '2028-02-28'), 23);
  assert.equal(calculerAge('2004-02-29', '2028-02-29'), 24);
  assert.equal(prochainAnniversaire('2004-02-29', '2027-01-01'), '2027-03-01');
});
test('âge : dates absentes, partielles, impossibles ou futures', () => {
  for (const d of [null, undefined, '', '2000', '2000-06', '2001-02-29', '15/06/2000', '2000-13-01'])
    assert.equal(calculerAge(d, '2026-12-26'), null, String(d));
  assert.equal(calculerAge('2030-01-01', '2026-12-26'), null);
  assert.equal(lireDate('2001-02-29'), null);
  const e = ageEstime('2000', '2026-12-26');
  assert.equal(e.exact, false);
  assert.ok(e.age === 25 || e.age === 26);
});
test('calendrier : changement d’année, de saison et années bissextiles', () => {
  assert.equal(ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.equal(ajouterJours('2028-02-28', 1), '2028-02-29');
  assert.equal(ajouterJours('2027-02-28', 1), '2027-03-01');
  assert.equal(saisonDe('2026-12-26'), '2026-2027');
  assert.equal(saisonDe('2027-06-30'), '2026-2027');
  assert.equal(saisonDe('2027-07-01'), '2027-2028');
});

test('attributs : 58 caractéristiques, 12 traits, un profil valide pour chacun des 15 postes', () => {
  assert.equal(CLES_ATTRIBUTS.length, 58);
  assert.equal(new Set(CLES_ATTRIBUTS).size, 58);
  assert.deepEqual(
    Object.values(ATTRIBUTS)
      .map((f) => Object.keys(f).length)
      .reduce((a, b) => a + b),
    58,
  );
  assert.equal(Object.keys(PERSONNALITE).length, 12);
  assert.equal(CODES_POSTES.length, 15);
  for (const p of CODES_POSTES) {
    const l = [...PROFILS[p].cle, ...PROFILS[p].importante, ...PROFILS[p].utile, ...Object.keys(PROFILS[p].ecarts)];
    for (const c of l) assert.ok(CLES_ATTRIBUTS.includes(c), `${p} : ${c}`);
    const poids = [...PROFILS[p].cle, ...PROFILS[p].importante, ...PROFILS[p].utile];
    assert.equal(new Set(poids).size, poids.length, `${p} compte deux fois un attribut`);
  }
});
test('notes : bornées, reproductibles, et fidèles au niveau demandé à chaque poste', () => {
  for (const poste of CODES_POSTES)
    for (const niveau of [45, 66, 80, 93]) {
      const x = { id: `P${poste}${niveau}`, niveau, poste, age: 25, tailleCm: 182 },
        n = estimerAttributs(x);
      assert.deepEqual(n, estimerAttributs(x));
      assert.ok(n.every((v) => Number.isInteger(v) && v >= 1 && v <= 99));
      assert.ok(Math.abs(niveauAuPoste(n, poste) - niveau) <= 1, `${poste} ${niveau} → ${niveauAuPoste(n, poste)}`);
      assert.equal(niveauxParPoste(n, poste, [])[poste], niveauAuPoste(n, poste));
    }
});
test('notes : les attributs suivent le poste', () => {
  const moyenne = (poste, cle) => {
    let s = 0;
    for (let i = 0; i < 40; i++)
      s += estimerAttributs({ id: `x${i}`, niveau: 78, poste, age: 26 })[CLES_ATTRIBUTS.indexOf(cle)];
    return s / 40;
  };
  assert.ok(moyenne('ST', 'finition') > moyenne('CB', 'finition') + 20);
  assert.ok(moyenne('CB', 'marquage') > moyenne('LW', 'marquage') + 20);
  assert.ok(moyenne('GK', 'reflexes') > 70 && moyenne('CM', 'reflexes') < 25);
  assert.ok(moyenne('RW', 'vitesse') > moyenne('DM', 'vitesse') + 8);
});
test('niveau : une statistique inconnue n’est pas un zéro', () => {
  const x = {
    poste: 'ST',
    age: 25,
    niveauClub: 75,
    presence: 0.8,
    matchsObserves: 40,
    niveauSelection: null,
    selections: 0,
    niveauParcours: null,
    matchsParcours: 0,
    buts: null,
    matchsButs: 0,
    notorieteReduite: null,
  };
  const inconnu = estimerNiveau(x),
    zero = estimerNiveau({ ...x, buts: 0, matchsButs: 40 }),
    fort = estimerNiveau({ ...x, buts: 30, matchsButs: 40 });
  assert.ok(zero.niveau < inconnu.niveau && inconnu.niveau < fort.niveau);
  assert.ok(!('buts' in inconnu.effets));
  assert.equal(estimerNiveau({ ...x, niveauClub: null }).niveau, null);
  assert.ok(estimerNiveau({ ...x, presence: 0.95 }).niveau > estimerNiveau({ ...x, presence: 0.1 }).niveau);
});

test('potentiel : jamais sous le niveau, marge décroissante avec l’âge', () => {
  const marge = (age) => {
    let s = 0;
    for (let i = 0; i < 200; i++) {
      const p = estimerPotentiel({ id: `P${i}`, niveau: 68, age, poste: 'CM' });
      assert.ok(
        68 <= p.potentielMin && p.potentielMin <= p.potentiel && p.potentiel <= p.potentielMax && p.potentielMax <= 97,
      );
      assert.ok(p.ageRetraite > age);
      s += p.potentiel - 68;
    }
    return s / 200;
  };
  const [a, b, c, d] = [17, 21, 25, 32].map(marge);
  assert.ok(a > b && b > c && c > d && d < 1, `${a} ${b} ${c} ${d}`);
});
test('vieillissement : un jeune progresse, un vétéran décline, le mental résiste mieux que la vitesse', () => {
  const evoluer = (age, niveau, potentiel) => {
    const avant = estimerAttributs({ id: 'P1', niveau, poste: 'LW', age });
    return [
      avant,
      faireEvoluer(avant, {
        age,
        poste: 'LW',
        niveau,
        potentiel,
        developpement: 'regulier',
        duree: 3,
        R: generateur('t'),
      }),
    ];
  };
  const q = (n) => niveauAuPoste(n, 'LW'),
    [j0, j1] = evoluer(18, 66, 82),
    [v0, v1] = evoluer(34, 78, 78),
    i = (c) => CLES_ATTRIBUTS.indexOf(c);
  assert.ok(q(j1) > q(j0) + 3);
  assert.ok(q(v1) < q(v0) - 2);
  assert.ok(v0[i('vitesse')] - v1[i('vitesse')] > v0[i('vision')] - v1[i('vision')]);
  assert.equal(probabiliteRetraite(24, 35), 0);
  assert.ok(probabiliteRetraite(38, 35) > probabiliteRetraite(33, 35));
  assert.ok(probabiliteRetraite(45, 35) < 1);
});

test('montants : centimes entiers, sans erreur d’arrondi', () => {
  assert.equal(enCentimes(0.1 + 0.2), 30);
  assert.equal(enCentimes(null), null);
  const v = (x) => estimerValeur({ niveau: 80, potentiel: 82, age: 24, poste: 'ST', ...x });
  assert.ok(Number.isSafeInteger(v({})));
  assert.ok(
    v({ age: 33 }) < v({}) &&
      v({ anneesContrat: 0.5 }) < v({ anneesContrat: 4 }) &&
      v({ niveau: 88, potentiel: 88 }) > v({}),
  );
  assert.equal(v({ niveau: null }), null);
  assert.ok(
    estimerSalaire({ niveau: 85, age: 27, championnatId: 'L00001' }) >
      estimerSalaire({ niveau: 85, age: 27, championnatId: 'L00006' }),
  );
});
test('contrat : la durée restante suit la date du jeu, sans jamais être négative', () => {
  assert.equal(dureeRestante({ dateExpiration: '2028-06-30' }, '2027-06-30'), 1);
  assert.equal(dureeRestante({ dateExpiration: '2028' }, '2027-06-30'), 1);
  assert.equal(dureeRestante({ dateExpiration: '2026-06-30' }, '2027-01-01'), 0);
  assert.equal(dureeRestante({ dateExpiration: null }, '2027-01-01'), null);
  assert.equal(dureeRestante(null, '2027-01-01'), null);
});

test('identifiants : permanents, uniques, indépendants du nom et de l’ordre', () => {
  const r = new Registre('joueur'),
    a = r.attribuer({ wikidata: 'Q1' }),
    b = r.attribuer({ wikidata: 'Q2' });
  assert.equal(a, 'P00000001');
  assert.ok(estId('joueur', a) && a !== b);
  const r2 = new Registre('joueur', JSON.parse(JSON.stringify(r.exporter())));
  assert.equal(r2.attribuer({ wikidata: 'Q2', wikipedia: 'Nouveau nom' }), b);
  assert.equal(r2.attribuer({ wikipedia: 'Nouveau nom' }), b);
  assert.equal(r2.attribuer({ wikidata: 'Q3' }), 'P00000003');
  assert.throws(() => r2.attribuer({ wikidata: 'Q1', wikipedia: 'Nouveau nom' }), /contradictoires/);
  assert.throws(() => r2.attribuer({ wikidata: null }), /clé externe/);
});
test('rapprochement : accents et homonymes', () => {
  assert.equal(normaliser('Højbjerg Müller-Šeško'), 'hojbjerg muller sesko');
  const a = { nom: 'Vitinha', dateNaissance: '2000-02-13' };
  assert.ok(rapprocher(a, { nom: 'Vitinha', dateNaissance: '2000-02-13' }) >= SEUIL_FUSION);
  assert.ok(
    rapprocher(a, { nom: 'Vitinha', dateNaissance: '2000-03-15' }) < SEUIL_FUSION,
    'deux homonymes restent distincts',
  );
  assert.ok(rapprocher({ nom: 'Vitinha' }, { nom: 'Vitinha', club: 'x' }) < SEUIL_FUSION, 'le nom seul ne suffit pas');
});
