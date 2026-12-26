/** Importation : reprise, quota, cache, lecture des pages. Tout est simulé, aucun accès au réseau. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Client, DELAI_LIMITE, QuotaEpuise } from '../../outils/importation/reseau.js';
import {
  lireContrat,
  lireContratFrancais,
  lireDateAnglaise,
  lireEffectif,
  lirePalmaresClub,
  lirePersonne,
  lireStatistiques,
} from '../../outils/importation/lecteurs.js';
import { lireExport } from '../../outils/importation/wiki.js';
import { entier } from '../../outils/importation/wikitexte.js';
import { decouperNom, lireSelection } from '../../outils/importation/assembler.js';
import { codePays } from '../../outils/importation/pays.js';
import { niveauDivision } from '../../outils/notation/estimer.js';
import { NIVEAU_CHAMPIONNAT, NIVEAU_DIVISIONS } from '../../src/donnees/configuration/niveauxClubs.js';
import { CHAMPIONNATS } from '../../outils/importation/championnats.js';
import { REGLEMENTS } from '../../outils/importation/reglements.js';

const reponse = (status, corps, entetes = {}) => ({
  ok: status < 400,
  status,
  json: async () => corps,
  headers: { get: (k) => entetes[k] ?? null },
});
const client = (reponses, options) => {
  const pauses = [];
  let i = 0;
  const c = new Client('essai', {
    delai: 0,
    noter: async () => {},
    attendre: async (ms) => pauses.push(ms),
    fetch: async () => {
      const r = reponses[i++];
      if (r instanceof Error) throw r;
      return r;
    },
    ...options,
  });
  return { c, pauses, appels: () => i };
};
test('client : reprend après une limite de débit et une coupure, en respectant le délai demandé', async () => {
  const { c, pauses, appels } = client([
    reponse(429, null, { 'retry-after': '7' }),
    new Error('coupure'),
    reponse(200, { bon: 1 }),
  ]);
  assert.deepEqual(await c.json('u'), { bon: 1 });
  assert.equal(appels(), 3);
  assert.ok(pauses[0] >= 7000);
  assert.equal(pauses.at(-1), DELAI_LIMITE, 'le client ralentit après un refus');
});
test('client : abandonne proprement sur une erreur définitive ou un quota atteint', async () => {
  const a = client([reponse(404, null)]);
  await assert.rejects(a.c.json('u'), /404/);
  assert.equal(a.appels(), 1);
  const b = client([reponse(200, {}), reponse(200, {})], { quota: 1 });
  await b.c.json('u');
  await assert.rejects(b.c.json('u'), QuotaEpuise);
  assert.equal(b.appels(), 1);
});

test('lecture : nombres', () => {
  assert.equal(entier('14,500 (14,708)'), 14500);
  assert.equal(entier('14500 14,708'), 14500);
  assert.equal(entier('81 365'), 81365);
  assert.equal(entier('1.234.567'), 1234567);
  assert.equal(entier('9'), 9);
  assert.equal(entier('inconnu'), null);
});
test('export de Wikipédia : textes, redirections et caractères protégés', () => {
  const page = (titre, texte, plus = '') =>
    `<page><title>${titre}</title><id>1</id>${plus}<revision><id>42</id><timestamp>2026-12-01T00:00:00Z</timestamp><text bytes="9" xml:space="preserve">${texte}</text></revision></page>`;
  const [a, b] = lireExport(
    `<mediawiki>${page('Brighton &amp; Hove Albion', '&lt;ref name=&quot;x&quot;&gt; A&amp;nbsp;B')}${page('PSG', '#REDIRECT [[Paris]]', '<redirect title="Paris" />')}</mediawiki>`,
  );
  assert.deepEqual(
    [a.titre, a.texte, a.revision, a.redirection],
    ['Brighton & Hove Albion', '<ref name="x"> A&nbsp;B', 42, undefined],
  );
  assert.equal(b.redirection, 'Paris');
  assert.throws(() => lireExport('<!DOCTYPE html>'), /illisible/);
});
test('lecture : fiche d’un joueur', () => {
  const p = lirePersonne(`{{Infobox football biography
| name = Jean Essai
| birth_date = {{birth date and age|df=y|2001|2|3}}
| birth_place = [[Lyon]], France
| height = {{height|m=1.84}}
| position = [[Midfielder]]
| youthyears1 = 2010–2018 | youthclubs1 = [[Club A]]
| years1 = 2018–2022 | clubs1 = [[Club A]] | caps1 = 30 | goals1 = 4
| years2 = 2021 | clubs2 = → [[Club B]] (loan) | caps2 = 10 | goals2 = 0
| years3 = 2022– | clubs3 = [[Club C]] | caps3 = | goals3 =
| nationalyears1 = 2023– | nationalteam1 = [[France national football team|France]] | nationalcaps1 = 5 | nationalgoals1 = 1
}}`);
  assert.equal(p.naissance, '2001-02-03');
  assert.equal(p.taille, 184);
  assert.equal(p.clubs.length, 3);
  assert.equal(p.clubs[1].pret, true);
  assert.equal(p.clubs[1].buts, 0, 'zéro but constaté');
  assert.equal(p.clubs[2].buts, null, 'inconnu ne devient pas zéro');
  assert.equal(p.clubs[2].enCours, true);
  assert.equal(p.selections[0].matchs, 5);
});
test('lecture : effectif, numéros et prêts', () => {
  const { joueurs: l } = lireEffectif(`== Players ==
{{Fs start}}
{{Fs player|no=1|nat=FRA|pos=GK|name=[[Paul Gardien]]}}
{{Fs player|no=9|nat=BRA|pos=FW|name=[[Beto (footballer)|Beto]]|other=on loan from [[Club X]]}}
{{Fs end}}`);
  assert.equal(l.length, 2);
  assert.equal(l[0].numero, 1);
  assert.equal(l[1].poste, 'FW');
  assert.equal(l[1].pretDe[0].page, 'Club X');
});
test('lecture : échéance d’un contrat, écrite ou déduite de sa durée', () => {
  const an = (t) => {
    const c = lireContrat(t, 2026);
    return c && [c.annee, c.signature, !!c.duree];
  };
  assert.deepEqual(an('On 3 July 2025, he signed a contract until June 2029 with the club.'), [2029, 2025, false]);
  assert.deepEqual(an('On 3 July 2025, he signed a four-year contract with the club.'), [2029, 2025, true]);
  assert.deepEqual(
    an('In July 2023, he signed a contract until 2027.\n\nOn 2 August 2026, he agreed a five-year deal.'),
    [2031, 2026, true],
    'la prolongation la plus récente l’emporte',
  );
  assert.equal(an('In 2022, he signed a contract until June 2026.'), null, 'contrat déjà terminé');
  assert.equal(an('In 2025, he joined on a two-year loan deal until 2027.'), null, 'un prêt n’est pas un contrat');
  assert.equal(an('He is a footballer.'), null);
  const fr = lireContratFrancais('Le 5 juillet 2025, il signe un contrat de quatre ans avec le club.', 2026);
  assert.deepEqual([fr.annee, fr.signature, fr.duree], [2029, 2025, true]);
  assert.equal(lireContratFrancais("En juin 2026, il s'engage jusqu'en 2030.", 2026).annee, 2030);
});
test('lecture : palmarès sans les finales perdues', () => {
  assert.deepEqual(
    lirePalmaresClub(`== Honours ==
* '''[[Ligue 1]]'''
** '''Winners (2):''' 1990–91, 1999–2000
** Runners-up (1): 1988–89
* [[Coupe de France]]: 1955
`),
    { 'Ligue 1': ['1990-1991', '1999-2000'], 'Coupe de France': ['1955'] },
  );
});
test('lecture : dates, noms et sélections', () => {
  assert.equal(lireDateAnglaise('30 June 2027'), '2027-06-30');
  assert.deepEqual(decouperNom('Virgil van Dijk'), { prenom: 'Virgil', nom: 'van Dijk' });
  assert.deepEqual(decouperNom('Vitinha'), { prenom: null, nom: null });
  assert.deepEqual(lireSelection('France U21', 'France national under-21 football team'), {
    pays: 'FRA',
    categorie: 'U21',
  });
  assert.equal(lireSelection('Brazil', 'Brazil national football team').categorie, 'A');
  assert.equal(codePays('Germany'), 'GER');
  assert.deepEqual(lireStatistiques(''), []);
});

test('notation : les championnats homonymes ne se confondent pas', () => {
  assert.equal(niveauDivision('Serie A', 'ITA'), NIVEAU_CHAMPIONNAT.L00007);
  assert.ok(niveauDivision('Serie A', 'ECU') < 70);
  assert.ok(niveauDivision('Bundesliga', 'AUT') < niveauDivision('Bundesliga', 'GER'));
  assert.equal(niveauDivision('Championnat jamais vu', null), null);
  assert.ok(NIVEAU_DIVISIONS.every(([, n]) => n >= 40 && n <= 85));
});
test('règlements : chaque championnat a le sien, complet et cohérent', () => {
  for (const c of CHAMPIONNATS) {
    const r = REGLEMENTS[c.id];
    assert.ok(r.nombreEquipes >= 18 && r.departage[0] === 'points' && r.remplacements === 5, c.id);
    const zones = [r.promotions?.directes, r.promotions?.barrages, r.relegations.directes, r.relegations.barrages]
      .filter(Boolean)
      .flat();
    assert.equal(new Set(zones).size, zones.length, `${c.id} : une place dans deux zones`);
    assert.ok(Math.max(...zones) === r.nombreEquipes);
    for (const [a, b] of Object.values(r.transferts)) assert.ok(a < b);
    assert.equal(c.niveau === 1, !r.promotions && !!r.qualificationsEuropeennes);
  }
  /* ce qui monte d'une division correspond à ce qui descend de l'autre */
  for (const [haut, bas] of [
    ['L00001', 'L00002'],
    ['L00003', 'L00004'],
    ['L00005', 'L00006'],
    ['L00007', 'L00008'],
    ['L00009', 'L00010'],
  ]) {
    assert.equal(REGLEMENTS[haut].relegations.vers, bas);
    assert.equal(REGLEMENTS[bas].promotions.vers, haut);
  }
});
