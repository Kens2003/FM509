/**
 * Langage commun des schémas. Un schéma est une table « chemin.du.champ » → description ; il sert à la fois à
 * compléter les fiches (valeur null si inconnue), à les valider et à produire le dictionnaire des données.
 */
import { lireDate } from '../services/calculAge.js';
import { estId, estSaison } from '../services/gestionIdentifiants.js';

export const VERSION_SCHEMA = 1;

/** Statut de fiabilité d'une donnée. */
export const CATEGORIES = {
  verified: 'Information réelle, rattachée à une source identifiée',
  calculated: 'Information calculée par notre système à partir de données réelles',
  estimated: 'Estimation fondée sur des éléments disponibles',
  simulated: 'Paramètre généré pour la simulation, fictif',
  unknown: 'Information indisponible',
};

/** Déclare un champ : type, description, statut attendu quand il est rempli, options (min, max, valeurs, vide). */
export const champ = (type, description, statut = 'verified', options = {}) => ({
  type,
  description,
  statut,
  ...options,
});
export const note = (description, statut = 'estimated') => champ('note', description, statut);
export const montant = (description, statut = 'verified') =>
  champ('montant', `${description} (centimes, voir devise)`, statut);

const fini = (v) => typeof v === 'number' && Number.isFinite(v);
const TYPES = {
  texte: (v) => typeof v === 'string' && v.trim() !== '',
  entier: (v) => Number.isSafeInteger(v),
  nombre: fini,
  note: (v) => fini(v) && v >= 0 && v <= 100,
  montant: (v) => Number.isSafeInteger(v) && v >= 0,
  booleen: (v) => typeof v === 'boolean',
  date: (v) => lireDate(v) !== null,
  saison: estSaison,
  pays: (v) => /^[A-Z]{3}$/.test(v),
  objet: (v) => typeof v === 'object' && v !== null && !Array.isArray(v),
};
export function typeValide(type, v) {
  if (type.startsWith('liste:')) return Array.isArray(v) && v.every((x) => typeValide(type.slice(6), x));
  if (type.startsWith('id:')) return estId(type.slice(3), v);
  return TYPES[type](v);
}

export function lire(objet, chemin) {
  let o = objet;
  for (const c of chemin.split('.')) {
    if (o === null || o === undefined) return undefined;
    o = o[c];
  }
  return o;
}
export function ecrire(objet, chemin, valeur) {
  const c = chemin.split('.'),
    dernier = c.pop();
  let o = objet;
  for (const k of c) o = o[k] ??= {};
  o[dernier] = valeur;
  return objet;
}

/** Fiche complète : tous les champs du schéma existent, à null quand l'information est inconnue. */
export function completer(schema, partiel) {
  const r = structuredClone(partiel);
  for (const chemin of Object.keys(schema.champs)) if (lire(r, chemin) === undefined) ecrire(r, chemin, null);
  return r;
}
/** Fiche compacte : retire les champs inconnus, pour le stockage. */
export function compacter(schema, fiche) {
  const r = {};
  for (const chemin of Object.keys(schema.champs)) {
    const v = lire(fiche, chemin);
    if (v !== null && v !== undefined) ecrire(r, chemin, v);
  }
  return r;
}

/** Liste des anomalies d'une fiche, vide si tout va bien. */
export function valider(schema, fiche) {
  const erreurs = [];
  for (const [chemin, c] of Object.entries(schema.champs)) {
    const v = lire(fiche, chemin);
    if (v === null || v === undefined) {
      if (c.obligatoire) erreurs.push(`${chemin} manque`);
      continue;
    }
    if (typeof v === 'number' && !Number.isFinite(v)) erreurs.push(`${chemin} n'est pas un nombre fini`);
    else if (!typeValide(c.type, v))
      erreurs.push(`${chemin} invalide (${c.type}) : ${JSON.stringify(v)?.slice(0, 80)}`);
    else if ((c.min !== undefined && v < c.min) || (c.max !== undefined && v > c.max))
      erreurs.push(`${chemin} hors limites : ${v}`);
    else if (c.valeurs && ![v].flat().every((x) => c.valeurs.includes(x)))
      erreurs.push(`${chemin} : valeur non prévue ${JSON.stringify(v)}`);
  }
  const connus = Object.keys(schema.champs);
  const parcourir = (o, prefixe) => {
    for (const [k, v] of Object.entries(o)) {
      const chemin = prefixe + k;
      if (chemin in schema.champs) continue;
      if (v && typeof v === 'object' && !Array.isArray(v) && connus.some((c) => c.startsWith(chemin + '.')))
        parcourir(v, chemin + '.');
      else erreurs.push(`${chemin} n'est pas prévu par le schéma`);
    }
  };
  parcourir(fiche, '');
  return erreurs;
}
/** Regroupe des champs sous un préfixe. */
export const sous = (prefixe, champs) =>
  Object.fromEntries(Object.entries(champs).map(([k, c]) => [`${prefixe}.${k}`, c]));

export const METADONNEES = {
  versionSchema: champ('entier', 'Version du schéma de la fiche', 'calculated'),
  dateActualisation: champ('date', 'Dernière collecte de la fiche', 'calculated'),
  sources: champ('liste:texte', 'Codes des sources utilisées (voir le registre des sources)', 'calculated'),
  provenance: champ(
    'objet',
    'Par champ : code de provenance (table provenances du manifeste : source, statut, confiance, méthode)',
    'calculated',
  ),
};
