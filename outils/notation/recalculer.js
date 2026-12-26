/** `npm run data:ratings` : recalcule toutes les estimations à partir des faits publiés, sans réseau. Options : --simulation, --dossier. */
import { DOSSIER_BASE, relire } from '../base/fichiers.js';
import { options } from '../base/options.js';
import { publier } from '../base/publier.js';
import { executer } from '../importation/importer.js';
import { lireRegistres } from '../importation/registres.js';
import { estimerBase } from './estimer.js';

const o = options(),
  dossier = o.dossier ?? DOSSIER_BASE;
await executer(async () => {
  const base = await relire(dossier);
  if (!base) throw new Error(`Aucune base dans ${dossier}`);
  await publier(base, estimerBase(base), await lireRegistres(dossier), { dossier, simulation: !!o.simulation });
});
