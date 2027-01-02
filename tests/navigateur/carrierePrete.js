/** Écrit une sauvegarde de novembre où la direction convoque le manager. Sert aux parcours. */
import { CLUB, passerUnJour, preparer } from '../../outils/saisonControle.js';
import { Monde } from '../../src/carriere/monde.js';
import { inviter } from '../../src/carriere/presse/entretien.js';

const m = new Monde({ ...(await preparer()), graine: 509, date: '2026-07-01', moi: CLUB });
while (m.date < '2026-11-24') passerUnJour(m);
/* une crise fabriquée pour le seul parcours */
const { siege } = m.clubs.get(CLUB);
Object.assign(siege, { confiance: 20, alerte: '2026-10-20' });
for (let k = 0; k < 9 && !m.messages.some((x) => x.decision?.reunion); k++) {
  siege.confiance = 20;
  passerUnJour(m);
}
if (!m.messages.some((x) => x.decision?.reunion)) throw new Error('La direction n’a pas convoqué le manager.');
/* et un journaliste attend toujours sa réponse */
inviter(m, { genre: 'point' });
process.stdout.write(
  JSON.stringify({
    ...{ format: 'fm509-carriere', version: 4, id: 'essai-carriere', nom: 'Carrière de Alex Test' },
    manager: { nom: 'Alex Test', nationalite: 'FRA', age: 40 },
    ...{ clubId: CLUB, clubNom: 'Barcelona', date: m.date, saison: '2026-2027', creeLe: 1, sauveLe: 2, tempsJeu: 1 },
    donnees: { monde: m.enregistrer() },
  }),
);
