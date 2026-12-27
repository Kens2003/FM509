/** Écrit une sauvegarde prise la veille de la cérémonie du Ballon d'or, après une vraie saison. Sert aux parcours. */
import { CLUB, passerUnJour, preparer } from '../../outils/saisonControle.js';
import { Monde } from '../../src/carriere/monde.js';
import { changerDeSaison, saisonFinie } from '../../src/carriere/saisons.js';

const m = new Monde({ ...(await preparer()), graine: 509, date: '2026-07-01', moi: CLUB });
while (!saisonFinie(m) || m.date < '2027-07-01') passerUnJour(m);
changerDeSaison(m);
while (m.date < '2027-10-24') passerUnJour(m);
const [r] = m.recompenses;
if (r.etat !== 'nommes') throw new Error(`État inattendu : ${r.etat}`);
/* une édition plus ancienne, fabriquée pour le seul parcours */
m.recompenses.unshift({
  ...structuredClone(r),
  ...{ annee: 2025, saison: '2025-2026', etat: 'archive', etape: 14 },
  classement: r.nommes.map((n, i) => ({ id: n.id, position: i + 1, points: 900 - i * 30, premieres: i ? 0 : 100 })),
});
process.stdout.write(
  JSON.stringify({
    ...{ format: 'fm509-carriere', version: 3, id: 'essai-prix', nom: 'Carrière de Alex Test' },
    manager: { nom: 'Alex Test', nationalite: 'FRA', age: 40 },
    ...{ clubId: CLUB, clubNom: 'Barcelona', date: m.date, saison: '2027-2028', creeLe: 1, sauveLe: 2, tempsJeu: 1 },
    donnees: { monde: m.enregistrer() },
  }),
);
