/** Chaîne commune à l'import, à la mise à jour et au recalcul : proposer → contrôler → comparer → sauvegarder → remplacer. */
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { DOSSIER_CACHE, ecrireFichier } from '../importation/reseau.js';
import { comparer, controler } from '../validation/controler.js';
import { DOSSIER_BASE, construire, differences, proposer, relire, remplacer } from './fichiers.js';

export class PublicationRefusee extends Error {}

/**
 * options : dossier, simulation (rien n'est remplacé), forcer (accepte une forte baisse), partielle (import d'essai).
 * Les erreurs de contrôle ne peuvent pas être forcées.
 */
export async function publier(
  faits,
  estimations,
  registres,
  { dossier = DOSSIER_BASE, simulation, forcer, partielle, dire = console.log } = {},
) {
  const fichiers = construire(faits, estimations, registres),
    proposition = `${dossier.replace(/\/$/, '')}.proposition`;
  await proposer(fichiers, proposition);
  try {
    const apres = await relire(proposition),
      avant = await relire(dossier);
    apres.partielle = partielle;
    const { erreurs, alertes } = controler(apres),
      c = comparer(avant, apres),
      d = await differences(fichiers, dossier);
    const rapport = { ...faits.rapport, erreurs, controles: alertes, comparaison: c };
    await ecrireFichier(join(DOSSIER_CACHE, 'dernier-import.json'), JSON.stringify(rapport, null, 1));
    dire(`Contrôles : ${erreurs.length} erreur(s), ${alertes.length} alerte(s).`);
    dire(`Fichiers : ${d.ajoutes.length} ajoutés, ${d.modifies.length} modifiés, ${d.retires.length} retirés.`);
    if (avant)
      dire(
        `Joueurs : ${c.avant.total} → ${c.apres.total}, ${c.nouveaux} nouveaux, ${c.mouvements.length} changements de club.`,
      );
    if (erreurs.length) throw new PublicationRefusee(`Base refusée :\n  ${erreurs.slice(0, 30).join('\n  ')}`);
    if (c.refus.length && !forcer)
      throw new PublicationRefusee(
        `Baisse anormale, base conservée (--forcer pour l'accepter) :\n  ${c.refus.slice(0, 30).join('\n  ')}`,
      );
    if (simulation) {
      dire('Simulation : rien n’a été remplacé.');
      return { ...rapport, differences: d, remplacee: false };
    }
    if (!d.ajoutes.length && !d.modifies.length && !d.retires.length) {
      dire('Base déjà à jour.');
      return { ...rapport, differences: d, remplacee: false };
    }
    const sauvegarde = await remplacer(proposition, dossier);
    dire(`Base écrite dans ${dossier}.${sauvegarde ? ` Ancienne version : ${sauvegarde}.` : ''}`);
    return { ...rapport, differences: d, remplacee: true, sauvegarde };
  } finally {
    await rm(proposition, { recursive: true, force: true });
  }
}
