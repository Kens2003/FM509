/**
 * `npm run data:import` : collecte, assemble, note et publie la base.
 *   --championnat=L00005,L00006   import d'essai de quelques championnats
 *   --clubs="Page A|Page B"       import d'essai de quelques clubs (titres des articles)
 *   --simulation                  montre ce qui changerait sans rien remplacer
 *   --forcer                      accepte une forte baisse des effectifs
 *   --dossier=chemin              autre dossier de destination
 * Un import d'essai s'écrit dans le cache, jamais dans la base du jeu. Interrompu, il reprend où il en était.
 */
import { join } from 'node:path';
import { estimerBase } from '../notation/estimer.js';
import { DOSSIER_BASE, relire } from '../base/fichiers.js';
import { options } from '../base/options.js';
import { PublicationRefusee, publier } from '../base/publier.js';
import { assembler } from './assembler.js';
import { collecter } from './collecter.js';
import { rapprocherJoueurs } from './rapprocherJoueurs.js';
import { lireRegistres } from './registres.js';
import { DOSSIER_CACHE, QuotaEpuise } from './reseau.js';

export async function importer({ championnats, clubs, apres, dossier, simulation, forcer, dire = console.log } = {}) {
  const essai = !!(championnats || clubs),
    cible = dossier ?? (essai ? join(DOSSIER_CACHE, 'essai') : DOSSIER_BASE);
  const brut = await collecter({ championnats, clubs, apres, suivi: (m) => dire(`  ${m}`) }),
    rapproches = await rapprocherJoueurs(brut, { suivi: (m) => dire(`  ${m}`) }),
    registres = await lireRegistres(cible),
    faits = assembler(brut, registres, { ancienne: await relire(cible), rapproches }),
    estimations = estimerBase(faits);
  dire(`${faits.clubs.length} clubs, ${faits.joueurs.length} joueurs, ${faits.entraineurs.length} entraîneurs.`);
  const r = await publier(faits, estimations, registres, {
    dossier: cible,
    simulation,
    forcer,
    partielle: essai,
    dire,
  });
  return { ...r, dossier: cible };
}
/** Messages lisibles pour les arrêts attendus ; toute autre erreur garde sa trace. */
export async function executer(tache) {
  try {
    await tache();
  } catch (e) {
    if (!(e instanceof PublicationRefusee) && !(e instanceof QuotaEpuise)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] === import.meta.filename) {
  const o = options();
  await executer(() =>
    importer({
      championnats: o.championnat?.split(','),
      clubs: o.clubs?.split('|'),
      dossier: o.dossier,
      simulation: !!o.simulation,
      forcer: !!o.forcer,
    }),
  );
}
