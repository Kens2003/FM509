/**
 * `npm run data:update` : relit les pages plus vieilles que --jours (7 par défaut), puis refait l'import complet.
 *   --championnat=L00005   ne relit que ce championnat ; les autres viennent du cache
 *   --simulation, --forcer, --dossier : comme data:import
 * Interrompue (réseau, quota), la mise à jour reprend : les pages déjà relues sont dans le cache.
 */
import { DOSSIER_BASE } from '../base/fichiers.js';
import { options } from '../base/options.js';
import { collecter } from '../importation/collecter.js';
import { executer, importer } from '../importation/importer.js';

const o = options(),
  jours = Number(o.jours ?? 7);
if (!(jours >= 0)) throw new Error('--jours attend un nombre');
const apres = new Date(Date.now() - jours * 864e5).toISOString(),
  championnats = o.championnat?.split(','),
  suivi = (m) => console.log(`  ${m}`);
await executer(async () => {
  if (championnats) await collecter({ championnats, apres, suivi });
  const r = await importer({
    apres: championnats ? undefined : apres,
    dossier: o.dossier ?? DOSSIER_BASE,
    simulation: !!o.simulation,
    forcer: !!o.forcer,
  });
  for (const m of r.comparaison.mouvements.slice(0, 40))
    console.log(`  ${m.nom} : ${m.de ?? 'aucun'} → ${m.vers ?? 'aucun'}`);
});
