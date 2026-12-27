/**
 * Bilan du marché sur une saison isolée, par championnat et par sens : `node outils/marche.js [graine]`.
 * Chaque opération est comptée une seule fois, d'après son identifiant ; les renouvellements des clubs extérieurs, qui
 * complètent l'Europe hors des cinq pays, sont comptés à part.
 */
import { CLUB, passerUnJour, preparer } from './saisonControle.js';
import { Monde } from '../src/carriere/monde.js';

const graine = Number(process.argv[2]) || 509,
  m = new Monde({ ...(await preparer()), graine, date: '2026-07-01', moi: CLUB }),
  refus = {};
while (m.date < '2027-02-03') {
  passerUnJour(m);
  if (['2026-10-15', '2027-02-02'].includes(m.date))
    for (const [k, n] of Object.entries(m.mercato?.compte ?? {})) refus[k] = (refus[k] ?? 0) + n;
}
const l = [...new Map(m.transferts.map((t) => [t.id, t])).values()].filter((t) => t.date <= '2027-02-03'),
  pays = (id) => (m.clubs.get(id)?.ligue ? m.paysDuClub(id) : null),
  premiere = (id) => (m.clubs.get(id)?.division === 1 ? pays(id) : null),
  genre = (t) => (/^Prêt/.test(t.type) ? 'prets' : t.montant ? 'achats' : 'libres'),
  mio = (l) => Math.round(l.reduce((s, t) => s + t.montant, 0) / 1e8),
  compter = (x) => {
    const g = Object.groupBy(x, genre),
      n = (k) => g[k]?.length ?? 0;
    return { achats: n('achats'), prets: n('prets'), libres: n('libres'), 'M€': mio(x) };
  },
  mouvements = l.filter((t) => /^(Transfert|Prêt|Libre)/.test(t.type) && (pays(t.de) || pays(t.vers)));
console.log(
  `Graine ${graine}, du 1er juillet 2026 au 2 février 2027. Types enregistrés : ${JSON.stringify(Object.fromEntries(Object.entries(Object.groupBy(l, (t) => t.type)).map(([k, v]) => [k, v.length])))}`,
);
const table = {};
for (const p of ['ENG', 'ESP', 'GER', 'ITA', 'FRA'])
  for (const [sens, a, b] of [
    ['arrivées', 'vers', 'de'],
    ['départs', 'de', 'vers'],
  ]) {
    const x = mouvements.filter((t) => premiere(t[a]) === p);
    table[`${p} ${sens}, même pays`] = compter(x.filter((t) => pays(t[b]) === p));
    table[`${p} ${sens}, 4 autres pays`] = compter(x.filter((t) => pays(t[b]) && pays(t[b]) !== p));
    table[`${p} ${sens}, ailleurs ou libre`] = compter(x.filter((t) => !pays(t[b])));
  }
console.table(table);
console.log('Dix championnats :', compter(mouvements));
const clubs = [...m.clubs.values()].filter((c) => c.ligue),
  parClub = clubs.map((c) => mouvements.filter((t) => t.de === c.id || t.vers === c.id).length).sort((a, b) => a - b),
  part = (k) => clubs.filter((c) => mouvements.some((t) => t[k] === c.id && genre(t) === 'achats')).length;
console.log(
  `Clubs : ${clubs.length}, dont ${part('vers')} acheteurs et ${part('de')} vendeurs ; ${parClub.filter(Boolean).length} actifs. Mouvements par club : médiane ${parClub[clubs.length >> 1]}, maximum ${parClub.at(-1)}.`,
);
console.log('Décisions et refus :', refus);
