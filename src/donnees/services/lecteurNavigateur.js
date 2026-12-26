/**
 * Lecture de la base dans le navigateur. Les fichiers sont copiés avec le site par Vite et lus un par un, à la
 * demande : rien ne vient d'un autre serveur.
 */
import { BaseDonnees } from './chargementDonnees.js';

const adresses = import.meta.glob(['../base/**/*.json', '!../base/registres/**'], {
  query: '?url',
  import: 'default',
  eager: true,
});
async function lire(chemin) {
  const adresse = adresses[`../base/${chemin}`];
  if (!adresse) throw new Error(`Fichier absent de la base : ${chemin}`);
  const r = await fetch(adresse);
  if (!r.ok) throw new Error(`Lecture impossible : ${chemin} (${r.status})`);
  return r.json();
}
export const ouvrirBase = () => new BaseDonnees(lire).ouvrir();
