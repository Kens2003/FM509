/** Premier jour, match test, nouvelles et zones : ce que l'interface calcule avant de dessiner. */
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.addEventListener ??= () => {};
globalThis.location ??= { hash: '' };
const { ETAPES, reponseVendeur } = await import('../src/interface/accueil/tutoriel.js'),
  { candidats, manques, recommander } = await import('../src/interface/tactique/recommandation.js'),
  { zoneDe, badgeZone } = await import('../src/interface/composants/zones.js'),
  { aMontrer } = await import('../src/interface/evenements.js'),
  { calendrier } = await import('../src/interface/composants/paiement.js');

const joueur = (id, poste, moy, autres = []) => ({ id, nom: id, poste, moy, postes: autres, secondaires: autres });
const POSTES = ['G', 'DD', 'DC', 'DC', 'DG', 'MDC', 'MC', 'MC', 'AD', 'AG', 'BU'],
  groupe = [...POSTES.map((p, i) => joueur(`a${i}`, p, 84)), ...POSTES.map((p, i) => joueur(`b${i}`, p, 74))];

test('briefing : trois candidats au plus, jamais de remplissage, et un onze complet', () => {
  assert.equal(candidats(groupe, 'G').length, 2, 'deux gardiens seulement : on en montre deux');
  assert.equal(candidats(groupe, 'DC').length, 3);
  const r = recommander(groupe);
  assert.equal(new Set(r.xi).size, 11);
  assert.ok(r.raisons.length > 0);
  assert.equal(recommander(groupe.slice(0, 9)), null);
  assert.ok(manques(groupe.slice(0, 11), '4-3-3').length > 0);
});

test('tutoriel : sept étapes, et une négociation d’essai qui peut aboutir', () => {
  assert.equal(ETAPES.length, 7);
  assert.equal(new Set(ETAPES.map((e) => e.id)).size, 7);
  const valeur = 20e6;
  assert.equal(reponseVendeur({ valeur, offre: 10e6 }).oui, false);
  const r = reponseVendeur({ valeur, offre: 20e6 });
  assert.equal(r.oui, false);
  assert.equal(reponseVendeur({ valeur, offre: r.demande }).oui, true, 'payer la demande suffit');
  const x = reponseVendeur({ valeur, offre: 20e6, versements: 3 });
  assert.ok(x.demande > r.demande, 'attendre son argent a un prix');
  assert.equal(reponseVendeur({ valeur, offre: x.demande, versements: 3 }).oui, true);
});

test('offre : 24 M€ en trois paiements, aux deux anniversaires', () => {
  assert.deepEqual(calendrier('2026-08-31', { montant: 24e6, versements: 3 }), [
    { date: '2026-08-31', montant: 8e6 },
    { date: '2027-08-31', montant: 8e6 },
    { date: '2028-08-31', montant: 8e6 },
  ]);
  assert.deepEqual(
    calendrier('2026-08-31', { montant: 24e6, versements: 3, tranches: [12e6, 6e6, 6e6] }).map((x) => x.montant),
    [12e6, 6e6, 6e6],
  );
});

test('zones : un sigle en plus de la couleur, tour préliminaire et place provisoire distingués', () => {
  const comp = { type: 'championnat', niveau: 1, zones: [[18, 20, 'Relégation']] },
    s = {
      placesEurope: new Map([
        ['a', { comp: 'UCL', acces: 'direct', provisoire: false, raison: null }],
        ['b', { comp: 'UECL', acces: 'tour', provisoire: true, raison: 'Barrage d’accès' }],
      ]),
    };
  assert.equal(zoneDe(s, comp, { clubId: 'a', mj: 0, place: 1 }), null, 'rien avant le premier match');
  assert.equal(zoneDe(s, comp, { clubId: 'a', mj: 5, place: 1 }).sigle, 'LDC');
  const b = zoneDe(s, comp, { clubId: 'b', mj: 5, place: 8 });
  assert.ok(b.tour && b.provisoire);
  assert.match(String(badgeZone(b)), /LC.*provisoire|provisoire.*LC/s);
  assert.equal(zoneDe(s, comp, { clubId: 'z', mj: 5, place: 19 }).sigle, 'R');
});

test('nouvelles des compétitions : regroupées, et jamais mêlées aux décisions urgentes', () => {
  const x = (id, niveau, type = 'match') => ({
      ...{ id, date: '2027-05-20', lu: false, type, objet: id, corps: [''], evenement: { genre: 'club', niveau } },
      nouvelle: niveau === 'lecture' ? { comp: 'UCL', matchs: [], fort: true } : undefined,
    }),
    r = aMontrer(
      [
        x('a', 'lecture'),
        { ...x('b', 'bloquant', 'club'), decision: { bloquante: true, reponse: null } },
        x('c', 'lecture'),
      ],
      '2027-05-20',
    );
  assert.deepEqual(aMontrer([x('a', 'lecture')], '2027-05-20', { decision: true }), {
    ...{ fenetres: [], lectures: [], cartes: [], vus: [] },
  });
  assert.deepEqual(r.lectures.map((m) => m.id).sort(), ['a', 'c']);
  assert.deepEqual(
    r.fenetres.map((m) => m.id),
    ['b'],
  );
});
