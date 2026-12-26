/** Lecture de la base depuis le disque, pour les outils et les tests. Ne pas importer côté navigateur. */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { BaseDonnees } from './chargementDonnees.js';

export const DOSSIER_BASE = fileURLToPath(new URL('../base/', import.meta.url));
export const lecteurDisque =
  (dossier = DOSSIER_BASE) =>
  async (chemin) =>
    JSON.parse(await readFile(`${dossier}/${chemin}`, 'utf8'));
export const ouvrirBase = (dossier) => new BaseDonnees(lecteurDisque(dossier)).ouvrir();
