/** Registres d'identifiants sur le disque : ils sont versionnés avec la base et ne perdent jamais une entrée. */
import { DOSSIER_BASE } from '../../src/donnees/services/lecteurNode.js';
import { FORMATS, Registre } from '../../src/donnees/services/gestionIdentifiants.js';
import { lireJson } from './reseau.js';

export async function lireRegistres(dossier = DOSSIER_BASE) {
  const r = {};
  for (const type of Object.keys(FORMATS))
    if (type !== 'championnat') r[type] = new Registre(type, await lireJson(`${dossier}/registres/${type}.json`));
  return r;
}
