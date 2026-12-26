/** `npm run data:validate` : contrôle la base publiée. Code de sortie 1 s'il y a au moins une erreur. */
import { DOSSIER_BASE, lister, relire } from '../base/fichiers.js';
import { options } from '../base/options.js';
import { controler } from './controler.js';

const o = options(),
  dossier = o.dossier ?? DOSSIER_BASE,
  b = await relire(dossier);
if (!b) {
  console.error(`Aucune base dans ${dossier}. Lancer « npm run data:import ».`);
  process.exit(1);
}
const { erreurs, alertes } = controler(b),
  presents = new Set(await lister(dossier));
for (const c of Object.keys(b.manifeste.fichiers))
  if (!presents.has(c)) erreurs.push(`${c} : fichier annoncé mais absent`);
for (const c of presents)
  if (c !== 'manifeste.json' && !(c in b.manifeste.fichiers)) erreurs.push(`${c} : fichier absent du manifeste`);
for (const x of erreurs.slice(0, 50)) console.error(`ERREUR  ${x}`);
if (o.alertes) for (const x of alertes) console.log(`alerte  ${x}`);
console.log(
  `Base ${b.manifeste.versionDonnees} : ${b.clubs.length} clubs, ${b.joueurs.length} joueurs, ${b.entraineurs.length} entraîneurs. ` +
    `${erreurs.length} erreur(s), ${alertes.length} alerte(s)${o.alertes ? '' : ' (--alertes pour les voir)'}.`,
);
process.exitCode = erreurs.length ? 1 : 0;
