/**
 * L'argent des clubs, en centimes entiers. Quatre choses distinctes : la caisse, le budget de transfert, la masse
 * salariale (toujours recalculée depuis les contrats) et les engagements à venir. Aucun accès à la page.
 */
import { BUDGET_REFERENCE } from '../donnees/configuration/references.js';

export const entier = (v) => {
  const n = Math.round(v);
  if (!Number.isSafeInteger(n)) throw new TypeError(`Montant invalide : ${v}`);
  return n;
};
/** Un prix, une réserve ou un versement ne sont jamais négatifs. */
const positif = (v) => {
  const n = entier(v);
  if (n < 0) throw new RangeError(`Montant négatif : ${v}`);
  return n;
};
/** Refuse des finances altérées avant qu'elles ne contaminent les budgets. */
export function verifierFinances(f, club) {
  const nombres = ['caisse', 'budget', 'plafond', 'revenus', 'charges', 'engage'];
  if (
    nombres.some((k) => !Number.isFinite(f?.[k])) ||
    f.engage < 0 ||
    !Array.isArray(f.echeances) ||
    f.echeances.some((x) => !Number.isFinite(x?.[1]))
  )
    throw new Error(`Sauvegarde endommagée : les finances de ${club} sont illisibles.`);
}
/** `f` : finances simulées de la base, ou null pour un club hors championnat. */
export function creerFinances(id, f, masse, niveau = 65) {
  const revenus = entier(f?.revenus ?? 100 * Math.exp((niveau - 55) / 7) * 6_000_000),
    budget = entier(id in BUDGET_REFERENCE ? BUDGET_REFERENCE[id] * 1e8 : (f?.budgetTransferts ?? revenus * 0.1));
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
  const n = positif(montant);
  if (n > disponible(f)) return false;
  f.engage += n;
  return true;
}
export function liberer(f, montant) {
  f.engage = Math.max(0, f.engage - positif(montant));
}
/** Même jour, `n` années plus tard ; un 29 février devient un 28. */
export const anniversaire = (date, n) =>
  `${+date.slice(0, 4) + n}${n && date.slice(5) === '02-29' ? '-02-28' : date.slice(4)}`;
/**
 * Échéancier d'un prix : parts égales, la première prend le reste des centimes, ou montants choisis. La somme vaut
 * toujours exactement le prix convenu.
 */
export function echeancier(montant, versements = 1, tranches = null) {
  const m = positif(montant);
  if (tranches?.length) {
    if (tranches.some((v) => !Number.isSafeInteger(v) || v < 0) || tranches.reduce((s, v) => s + v, 0) !== m)
      throw new Error('La somme des échéances doit être égale au prix convenu.');
    return [...tranches];
  }
  if (!Number.isInteger(versements) || versements < 1 || versements > 120)
    throw new RangeError(`Nombre de versements invalide : ${versements}`);
  const part = Math.floor(m / versements);
  return Array.from({ length: versements }, (_, k) => (k ? part : m - part * (versements - 1)));
}
/** Part d'une vente que la direction rend au recrutement, au moment où l'argent arrive. */
const REINVESTI = 0.75;
/**
 * Paie un transfert en une ou plusieurs annuités, aux mêmes dates pour les deux clubs. L'acheteur engage tout le prix sur
 * son budget ; le vendeur ne réinvestit que ce qu'il a vraiment reçu, donc une recette ne compte jamais deux fois.
 */
export function payer(acheteur, vendeur, montant, date, versements = 1, tranches = null) {
  const m = positif(montant);
  if (!m) return;
  /* l'échéancier est vérifié avant tout mouvement : une demande invalide ne débite rien */
  const parts = echeancier(m, versements, tranches);
  acheteur.budget -= m;
  acheteur.depense += m;
  if (vendeur) vendeur.encaisse += m;
  for (const [k, x] of parts.entries()) {
    if (!x) continue;
    if (!k) {
      mouvement(acheteur, -x, 'Achats de joueurs');
      if (!vendeur) continue;
      mouvement(vendeur, x, 'Ventes de joueurs');
      vendeur.budget += Math.round(x * REINVESTI);
      continue;
    }
    const d = anniversaire(date, k);
    acheteur.echeances.push([d, -x, 'Achats de joueurs']);
    /* le dernier champ signale une recette pas encore rendue au budget ; il manque dans les anciennes sauvegardes */
    vendeur?.echeances.push([d, x, 'Ventes de joueurs', 1]);
  }
}
export function echeancesDuJour(f, date) {
  if (!f.echeances.length) return;
  for (const [, m, motif, aRendre] of f.echeances.filter(([d]) => d <= date)) {
    mouvement(f, m, motif);
    if (aRendre) f.budget += Math.round(m * REINVESTI);
  }
  f.echeances = f.echeances.filter(([d]) => d > date);
}
/** Ce qu'il reste à payer et à recevoir jusqu'à une date, ou en tout. */
export function engagements(f, jusque = null) {
  const l = f.echeances.filter(([d]) => !jusque || d <= jusque);
  return {
    aPayer: -l.reduce((s, [, m]) => s + Math.min(0, m), 0),
    aRecevoir: l.reduce((s, [, m]) => s + Math.max(0, m), 0),
  };
}
/**
 * Clôture d'un mois : recettes, salaires et charges, puis rapprochement. Clôturer deux fois le même mois est sans
 * effet. `detail` : club dirigé ; le mois est gardé pour l'écran, le staff sort des frais de fonctionnement et la
 * billetterie a déjà été encaissée match par match.
 */
export function cloturerMois(f, mois, masse, detail) {
  if (f.dernier === mois) return false;
  const { staff = 0, reference = 0, economie = 0 } = detail ?? {};
  /* rapproché avant toute écriture : une clôture refusée ne laisse aucune trace et peut être relancée */
  const enCours = Object.values(f.courant).reduce((s, v) => s + v, 0),
    ouverture = f.solde ?? soldeAncien(f, mois) ?? f.caisse - enCours;
  if (ouverture + enCours !== f.caisse)
    throw new Error('Rapprochement impossible : la caisse ne suit pas les mouvements.');
  for (const [nom, v] of Object.entries(f.recettes))
    if (v && !(detail && nom === 'Billetterie')) mouvement(f, v / 12, nom);
  mouvement(f, -masse / 12, 'Salaires');
  if (staff) mouvement(f, -staff / 12, 'Staff');
  mouvement(f, -(Math.max(0, f.charges - reference) * (1 - economie)) / 12, 'Fonctionnement');
  const lignes = Object.entries(f.courant),
    total = lignes.reduce((s, [, v]) => s + v, 0);
  if (detail) {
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
  /* base comptable, tenue pour tous les clubs, dirigés ou non : distincte de l'historique affiché */
  f.solde = f.caisse;
  f.dernier = mois;
  return true;
}
/**
 * Ancienne sauvegarde sans solde : le dernier mois détaillé n'est une base que s'il précède immédiatement celui qu'on
 * clôture. Un mois détaillé d'un passage précédent dans le club ne dit rien de la caisse d'aujourd'hui.
 */
function soldeAncien(f, mois) {
  const dernier = f.mois.at(-1);
  return dernier && dernier.mois === f.dernier ? dernier.tresorerie : null;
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
/**
 * Nouveau budget au 1er juillet, selon la caisse, les recettes et les compétitions jouées. Les annuités déjà signées pour
 * l'année qui vient sont mises de côté ; celles à recevoir n'entrent au budget que le jour où elles arrivent.
 */
export function nouvelExercice(f, masse, prime = 0, date = null) {
  if (prime) mouvement(f, prime, 'Primes de compétition');
  const du = date ? engagements(f, anniversaire(date, 1)).aPayer : 0,
    reste = Math.max(0, f.caisse - du - f.revenus * 0.08);
  f.budget = entier(Math.max(f.revenus * 0.04, Math.min(reste * 0.7, f.budget * 0.35 + f.revenus * 0.22)));
  f.plafond = entier(Math.max(f.revenus * 0.52, Math.min(masse * 1.1, f.revenus * 0.8)));
  f.charges = entier(Math.max(0, f.revenus * 0.94 - masse));
  f.depense = 0;
  f.encaisse = 0;
}
