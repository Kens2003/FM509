/**
 * L'argent des clubs, en centimes entiers. Quatre choses distinctes : la caisse, le budget de transfert, la masse
 * salariale (toujours recalculée depuis les contrats) et les engagements à venir. Aucun accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';

/** Budgets de transfert fixés pour la simulation. Ce ne sont pas des comptes publiés. */
export const BUDGETS_SCENARIO = {
  C000100: 60_000_000_000, // Paris Saint-Germain : 600 M€
  C000060: 40_000_000_000, // Real Madrid : 400 M€
  C000048: 12_000_000_000, // Barcelona : 120 M€
};
export const entier = (v) => {
  const n = Math.round(v);
  if (!Number.isSafeInteger(n)) throw new TypeError(`Montant invalide : ${v}`);
  return n;
};
/** `f` : finances simulées de la base, ou null pour un club hors championnat. */
export function creerFinances(id, f, masse, niveau = 65) {
  const revenus = entier(f?.revenus ?? 100 * Math.exp((niveau - 55) / 7) * 6_000_000),
    budget = BUDGETS_SCENARIO[id] ?? entier(f?.budgetTransferts ?? revenus * 0.1);
  return {
    caisse: entier(Math.max(f?.tresorerie ?? revenus * 0.2, budget * 1.05)),
    budget,
    plafond: entier(Math.max(f?.budgetSalarial ?? 0, masse * 1.12)),
    revenus,
    /* tout ce qui n'est ni salaire ni transfert */
    charges: entier(Math.max(0, revenus * 0.94 - masse)),
    recettes: f
      ? { Billetterie: f.billetterie, 'Droits télévisés': f.droitsTele, Sponsors: f.sponsoring, Commerce: f.commercial }
      : { Recettes: revenus },
    engage: 0,
    echeances: [],
    depense: 0,
    encaisse: 0,
    mois: [],
    courant: {},
  };
}
/** Écrit un mouvement de caisse et le classe dans le mois en cours. */
export function mouvement(f, montant, motif) {
  const n = entier(montant);
  if (!n) return;
  f.caisse += n;
  f.courant[motif] = (f.courant[motif] ?? 0) + n;
}
/** Billetterie d'un match de championnat à domicile : la recette annuelle partagée entre `n` rencontres. */
export function recetteDuMatch(f, n) {
  if (f.recettes.Billetterie) mouvement(f, f.recettes.Billetterie / n, 'Billetterie');
}
export const disponible = (f) => f.budget - f.engage;
/** Réserve une somme pour une offre ou une arrivée future ; la même somme ne sert jamais deux fois. */
export function reserver(f, montant) {
  if (montant > disponible(f)) return false;
  f.engage += entier(montant);
  return true;
}
export function liberer(f, montant) {
  f.engage = Math.max(0, f.engage - entier(montant));
}
/**
 * Paie un transfert en une ou plusieurs annuités. Les deux clubs bougent ensemble ; le vendeur réinvestit 75 % du
 * prix reçu.
 */
export function payer(acheteur, vendeur, montant, date, versements = 1) {
  const m = entier(montant);
  if (!m) return;
  const part = Math.floor(m / versements);
  acheteur.budget -= m;
  acheteur.depense += m;
  if (vendeur) {
    vendeur.budget += Math.round(m * 0.75);
    vendeur.encaisse += m;
  }
  for (let k = 0; k < versements; k++) {
    const x = k ? part : m - part * (versements - 1);
    if (!k) {
      mouvement(acheteur, -x, 'Achats de joueurs');
      if (vendeur) mouvement(vendeur, x, 'Ventes de joueurs');
      continue;
    }
    const d = ajouterJours(date, 365 * k);
    acheteur.echeances.push([d, -x, 'Achats de joueurs']);
    vendeur?.echeances.push([d, x, 'Ventes de joueurs']);
  }
}
export function echeancesDuJour(f, date) {
  if (!f.echeances.length) return;
  for (const [, m, motif] of f.echeances.filter(([d]) => d <= date)) mouvement(f, m, motif);
  f.echeances = f.echeances.filter(([d]) => d > date);
}
/**
 * Clôture d'un mois : recettes, salaires et charges, puis rapprochement. Clôturer deux fois le même mois est sans
 * effet. `detail` : club dirigé ; le mois est gardé pour l'écran, le staff sort des frais de fonctionnement et la
 * billetterie a déjà été encaissée match par match.
 */
export function cloturerMois(f, mois, masse, detail) {
  if (f.dernier === mois) return false;
  f.dernier = mois;
  for (const [nom, v] of Object.entries(f.recettes))
    if (v && !(detail && nom === 'Billetterie')) mouvement(f, v / 12, nom);
  mouvement(f, -masse / 12, 'Salaires');
  const { staff = 0, reference = 0, economie = 0 } = detail ?? {};
  if (staff) mouvement(f, -staff / 12, 'Staff');
  mouvement(f, -(Math.max(0, f.charges - reference) * (1 - economie)) / 12, 'Fonctionnement');
  const lignes = Object.entries(f.courant),
    total = lignes.reduce((s, [, v]) => s + v, 0);
  if (detail) {
    const avant = f.mois.at(-1)?.tresorerie ?? f.caisse - total;
    if (avant + total !== f.caisse) throw new Error('Rapprochement impossible : la caisse ne suit pas les mouvements.');
    f.mois.push({
      mois,
      recettes: Object.fromEntries(lignes.filter(([, v]) => v > 0)),
      depenses: Object.fromEntries(lignes.filter(([, v]) => v < 0).map(([k, v]) => [k, -v])),
      totalR: lignes.reduce((s, [, v]) => s + Math.max(0, v), 0),
      totalD: lignes.reduce((s, [, v]) => s + Math.max(0, -v), 0),
      tresorerie: f.caisse,
    });
    if (f.mois.length > 24) f.mois.shift();
  }
  f.courant = {};
  return true;
}
/** Un club qui rejoint une division professionnelle en touche les droits : ses recettes couvrent au moins ses salaires. */
export function rejoindreDivision(f, masse) {
  const manque = entier(masse * 1.2 - f.revenus);
  if (manque > 0) {
    f.recettes['Droits télévisés'] = (f.recettes['Droits télévisés'] ?? 0) + manque;
    f.revenus += manque;
  }
  f.charges = entier(Math.max(0, f.revenus * 0.94 - masse));
}
/** Nouveau budget au 1er juillet, selon la caisse, les recettes et les compétitions jouées. */
export function nouvelExercice(f, masse, prime = 0) {
  if (prime) mouvement(f, prime, 'Primes de compétition');
  const reste = Math.max(0, f.caisse - f.revenus * 0.08);
  f.budget = entier(Math.max(f.revenus * 0.04, Math.min(reste * 0.7, f.budget * 0.35 + f.revenus * 0.22)));
  f.plafond = entier(Math.max(f.revenus * 0.52, Math.min(masse * 1.1, f.revenus * 0.8)));
  f.charges = entier(Math.max(0, f.revenus * 0.94 - masse));
  f.depense = 0;
  f.encaisse = 0;
}
