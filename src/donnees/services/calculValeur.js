/** Valeur estimée par le moteur économique du jeu, en centimes d'euro. Ce n'est jamais une valeur de marché réelle. */
import { POSTES } from '../configuration/postes.js';
import {
  CONTRAT_SUPPOSE,
  POIDS_POTENTIEL,
  SALAIRE_AGE,
  SALAIRE_CHAMPIONNAT,
  SALAIRE_NIVEAU,
  VALEUR_AGE,
  VALEUR_CONTRAT,
  VALEUR_LIGNE,
  VALEUR_NIVEAU,
} from '../configuration/finances.js';
import { interpoler } from './calculNiveau.js';
import { joursEntre } from './calculAge.js';

const LOG_SALAIRE = SALAIRE_NIVEAU.map(([n, v]) => [n, Math.log(v)]);
const LOG_NIVEAU = VALEUR_NIVEAU.map(([n, v]) => [n, Math.log(v)]);

export const enCentimes = (euros) => (euros === null ? null : Math.round(euros * 100));
export const enEuros = (centimes) => (centimes === null ? null : centimes / 100);
/** Arrondit un montant en centimes à un pas lisible (3 chiffres significatifs, au moins 1 €). */
export function arrondirMontant(centimes) {
  const pas = Math.max(100, 10 ** (Math.floor(Math.log10(Math.max(1, centimes))) - 2));
  return Math.round(centimes / pas) * pas;
}
/**
 * Années de contrat restantes à la date du jeu, ou null. Une échéance connue à l'année près est placée au 30 juin,
 * fin habituelle des contrats européens.
 */
export function dureeRestante(contrat, dateJeu) {
  const fin = contrat?.dateExpiration,
    j = joursEntre(dateJeu, /^\d{4}$/.test(fin ?? '') ? `${fin}-06-30` : fin);
  return j === null ? null : Math.max(0, Math.round((j / 365.25) * 100) / 100);
}

/**
 * facteurs optionnels, 1 par défaut : performance, reputation, championnat, demande.
 */
export function estimerValeur({ niveau, potentiel, age, poste, anneesContrat = null, facteurs = {} }) {
  if (niveau === null) return null;
  const a = age ?? 26,
    n = niveau + Math.max(0, (potentiel ?? niveau) - niveau) * interpoler(POIDS_POTENTIEL, a);
  const f = Object.values({ performance: 1, reputation: 1, championnat: 1, demande: 1, ...facteurs }).reduce(
    (x, y) => x * y,
    1,
  );
  const euros =
    Math.exp(interpoler(LOG_NIVEAU, n)) *
    interpoler(VALEUR_AGE, a) *
    interpoler(VALEUR_CONTRAT, anneesContrat ?? CONTRAT_SUPPOSE) *
    VALEUR_LIGNE[POSTES[poste].ligne] *
    f;
  return arrondirMontant(enCentimes(euros));
}

/** Salaire hebdomadaire supposé pour l'équilibrage du jeu, en centimes : toujours « simulated ». */
export function estimerSalaire({ niveau, age, championnatId }) {
  if (niveau === null) return null;
  return arrondirMontant(
    enCentimes(
      Math.exp(interpoler(LOG_SALAIRE, niveau)) *
        (SALAIRE_CHAMPIONNAT[championnatId] ?? 0.4) *
        interpoler(SALAIRE_AGE, age ?? 26),
    ),
  );
}
