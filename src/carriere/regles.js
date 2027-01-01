/**
 * Contrôle de toutes les opérations. Une demande est proposée, contrôlée, puis appliquée en une fois ou refusée avec ses
 * raisons. Même identifiant deux fois : la seconde demande ne change rien. Les mêmes règles valent pour tous les clubs.
 * Schéma des états : docs/saison.md. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { ageDe } from './joueurs.js';
import { plafondAutorise } from './budgets.js';
import { disponible as budgetDisponible } from './finances.js';
import { refusReglement } from './reglement.js';

export const RAISONS = {
  deja: 'Cette opération a déjà été enregistrée.',
  joueur: 'Ce joueur n’est plus disponible pour cette opération.',
  club: 'Le joueur est déjà dans ce club.',
  ferme: 'Le marché est fermé : l’arrivée est impossible à cette date.',
  budget: 'Le budget de transfert ne suffit pas.',
  salaire: 'La masse salariale dépasserait son plafond.',
  gardien: 'Le club vendeur n’aurait plus assez de gardiens.',
  minimum: 'Le club vendeur n’aurait plus assez de joueurs.',
  quota: 'La liste des joueurs de plus de 21 ans est complète.',
  effectif: 'L’effectif est complet.',
  prete: 'Un joueur prêté ne peut pas être cédé.',
  periode: 'Ce joueur a déjà changé de club pendant cette période.',
  montant: 'Le montant n’est pas valable.',
  duree: 'La durée doit aller de un à cinq ans.',
  contrat: 'Le contrat actuel court encore.',
  pretsRecus: 'Le club accueille déjà le nombre maximal de joueurs prêtés.',
  pretsDonnes: 'Le club prête déjà le nombre maximal de joueurs.',
  pretsClub: 'Le nombre maximal de prêts entre ces deux clubs est atteint.',
  mineur: 'Un joueur mineur ne peut pas changer de pays dans ces conditions.',
  maillots: 'Il a déjà joué pour le nombre maximal de clubs cette saison.',
  interdit: 'Les achats payants sont suspendus tant que la trésorerie est négative.',
  promis: 'Ce joueur est déjà promis dans un échange.',
  forfait: 'Il ne resterait pas assez de joueurs disponibles pour la prochaine rencontre.',
};
export const EFFECTIF_MIN = 18;
export const EFFECTIF_MAX = 42;

/** Périodes d'ouverture d'un pays pour l'année donnée, à partir de celles de 2026-2027. */
export function fenetres(marche, annee) {
  const d = (t) => `${+t.slice(0, 4) + annee - 2026}${t.slice(4)}`;
  return Object.values(marche ?? {}).map(([a, b]) => [d(a), d(b)]);
}
const anneeDe = (date) => (date.slice(5) >= '06-01' ? +date.slice(0, 4) : +date.slice(0, 4) - 1);
export const ouvert = (date, marche) => fenetres(marche, anneeDe(date)).some(([a, b]) => date >= a && date <= b);
/** Prochaine ouverture et prochaine fermeture, avec le nombre de jours restants. */
export function horizon(date, marche) {
  const l = [anneeDe(date), anneeDe(date) + 1]
      .flatMap((a) => fenetres(marche, a))
      .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    courante = l.find(([a, b]) => date >= a && date <= b),
    suivante = l.find(([a]) => a > date);
  return {
    ouvert: Boolean(courante),
    fermeture: courante?.[1] ?? null,
    jours: courante ? joursEntre(date, courante[1]) : joursEntre(date, suivante[0]),
    ouverture: suivante[0],
  };
}
export const peutNegocier = (j, clubId) => !j.retraite && j.clubId !== clubId;
/** Un joueur libre, ou à moins de six mois de la fin de son contrat, peut s'engager avec un autre club. */
export const peutPreSigner = (j, date) =>
  !j.clubId || (!j.pret && j.contrat && joursEntre(date, j.contrat.fin) <= 183 && joursEntre(date, j.contrat.fin) >= 0);
export const peutEnregistrer = (date, marche, libre) => libre || ouvert(date, marche);

/**
 * `op` : { id, type, joueurId, de, vers, montant, salaire, duree }. Rend la liste des refus, vide si tout est permis.
 * `monde` donne l'accès aux clubs, aux effectifs et à la date.
 */
export function controler(op, monde) {
  const r = [],
    j = monde.joueurs.get(op.joueurId),
    refuser = (k) => r.push(k);
  if (monde.operations.has(op.id)) return ['deja'];
  if (!j || j.retraite) return ['joueur'];
  /* un joueur promis en échange ne peut plus partir ailleurs avant l'exécution de l'accord */
  if (monde.futurs?.some((f) => f.contrepartie?.joueurId === op.joueurId)) return ['promis'];
  for (const v of [op.montant ?? 0, op.salaire ?? 0]) if (!Number.isSafeInteger(v) || v < 0) return ['montant'];
  if (op.duree !== undefined && !(Number.isInteger(op.duree) && op.duree >= 1 && op.duree <= 5)) refuser('duree');
  const acheteur = monde.clubs.get(op.vers),
    vendeur = op.de ? monde.clubs.get(op.de) : null;
  if (!acheteur) return ['club'];
  if (op.type === 'prolongation') {
    if (j.clubId !== op.vers || j.pret) refuser('joueur');
    if (monde.masse(op.vers) - (j.contrat?.salaire ?? 0) + op.salaire > plafondAutorise(monde, op.vers))
      refuser('salaire');
    if ((op.primes?.signature ?? 0) > budgetDisponible(acheteur.fin)) refuser('budget');
    return r;
  }
  if ((j.clubId ?? null) !== (op.de ?? null)) return ['joueur'];
  if (op.vers === op.de) return ['club'];
  r.push(...refusReglement(monde, op, j));
  if (j.pret) refuser('prete');
  if (!peutEnregistrer(monde.date, monde.marcheDe(op.vers), !op.de)) refuser('ferme');
  if (j.recrute && op.de && joursEntre(j.recrute, monde.date) < 120) refuser('periode');
  if ((op.montant ?? 0) + (op.primes?.signature ?? 0) > budgetDisponible(acheteur.fin) + (op.reserve ?? 0))
    refuser('budget');
  if (monde.masse(op.vers) + (op.salaire ?? 0) * (op.part ?? 1) > plafondAutorise(monde, op.vers)) refuser('salaire');
  const chez = monde.effectif(op.vers);
  if (chez.length >= EFFECTIF_MAX) refuser('effectif');
  const max = monde.inscription(op.vers)?.max;
  if (max && ageDe(j, monde.date) > 21) {
    const n = chez.filter((x) => ageDe(x, monde.date) > 21).length;
    /* un effectif de départ déjà au-dessus de la liste ne bloque que les nouvelles arrivées */
    if (n >= Math.max(max, 25) + 3) refuser('quota');
  }
  if (vendeur && !op.fin) {
    const l = monde.effectif(op.de);
    if (l.length <= EFFECTIF_MIN) refuser('minimum');
    if (j.poste === 'GK' && l.filter((x) => x.poste === 'GK').length <= 2) refuser('gardien');
    if (!monde.resteAlignable(op.de, j.id)) refuser('forfait');
  }
  return r;
}
