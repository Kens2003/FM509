/**
 * Ce qu'un transfert ou un contrat promet pour plus tard : bonus entre clubs, pourcentage à la revente, primes du joueur.
 * Une clause n'est payée que si sa condition est remplie, et une seule fois. Chaque euro versé quitte une caisse et entre
 * dans une autre. Montants en centimes entiers. Aucun accès à la page.
 */
import { ageDe, statut, valeurDe } from './joueurs.js';
import { mouvement } from './finances.js';

/** Bonus de transfert. `seuil` : matchs joués ou buts marqués avec le nouveau club ; titres : au premier trophée. */
export const BONUS = {
  matchs: { nom: 'Bonus de matchs', condition: 'après 25 matchs joués', seuil: 25 },
  buts: { nom: 'Bonus de buts', condition: 'après 15 buts marqués', seuil: 15 },
  titres: { nom: 'Bonus de titre', condition: 'au premier trophée gagné', seuil: 1 },
};
export const PRIMES_JOUEUR = {
  signature: 'Prime de signature',
  fidelite: 'Prime de fidélité',
  buts: 'Prime par but',
  passes: 'Prime par passe décisive',
  titres: 'Prime de titre',
};
export const REVENTE_MAX = 40;
const CLOSES_GARDEES = 400;

const montants = (cles, x) => {
  const r = {};
  for (const k of cles) {
    const v = x?.[k] ?? 0;
    if (!Number.isSafeInteger(v) || v < 0) throw new Error('Le montant n’est pas valable.');
    if (v) r[k] = v;
  }
  return r;
};
export const lireBonus = (x) => montants(Object.keys(BONUS), x);
export const lirePrimes = (x) => montants(Object.keys(PRIMES_JOUEUR), x);
export const total = (x) => Object.values(x ?? {}).reduce((s, v) => s + v, 0);

/** Ce que des bonus valent probablement, d'après le rôle, le poste et le niveau du club. Un bonus n'est jamais du fixe. */
export function esperance(m, j, clubId, { bonus = {}, revente = 0 } = {}, role = j.contrat?.statut) {
  const joue = statut(role).part,
    poste = { ST: 0.5, SS: 0.42, LW: 0.32, RW: 0.32, AM: 0.24, LM: 0.15, RM: 0.15, CM: 0.1 }[j.poste] ?? 0.03,
    titre = Math.min(0.6, Math.max(0.08, ((m.clubs.get(clubId)?.niveau ?? 70) - 72) / 20)),
    age = ageDe(j, m.date);
  return Math.round(
    (bonus.matchs ?? 0) * Math.min(0.85, 0.25 + joue) +
      (bonus.buts ?? 0) * poste +
      (bonus.titres ?? 0) * titre +
      (revente / 100) * valeurDe(j, m.date) * (age <= 23 ? 0.55 : age <= 27 ? 0.32 : 0.1),
  );
}
/** Salaire annuel qui vaudrait la même chose pour le joueur, primes comprises. */
export function equivalent(j, { salaire, duree = 3, prime = 0, primes = {}, statut: role }) {
  const matchs = 38 * Math.min(0.9, statut(role).part + 0.15),
    buts = { ST: 0.42, SS: 0.36, LW: 0.26, RW: 0.26, AM: 0.2, CM: 0.09 }[j.poste] ?? 0.03,
    passes = { AM: 0.2, LW: 0.22, RW: 0.22, CM: 0.12, LB: 0.1, RB: 0.1 }[j.poste] ?? 0.05;
  return Math.round(
    salaire +
      (primes.signature ?? 0) / Math.max(1, duree) +
      (primes.fidelite ?? 0) * 0.7 +
      (prime + (primes.buts ?? 0) * buts + (primes.passes ?? 0) * passes) * matchs * 0.8 +
      (primes.titres ?? 0) * 0.25,
  );
}

/* ---------- Bonus entre clubs ---------- */
/** Inscrit les clauses d'un transfert conclu. `de` : ancien club, qui les touchera ; `vers` : nouveau club, qui les doit. */
export function inscrire(m, op, de) {
  if (!de) return;
  const ajouter = (type, x) =>
    m.clauses.push({
      ...{ id: `${op.id}-${type}`, joueurId: op.joueurId, doit: op.vers, recoit: de, type, n: 0, etat: 'encours' },
      ...{ date: m.date, ...x },
    });
  for (const [type, montant] of Object.entries(op.bonus ?? {})) if (montant) ajouter(type, { montant });
  if (op.revente) ajouter('revente', { part: op.revente });
}
function regler(m, c, montant) {
  if (c.etat !== 'encours') return false;
  c.etat = 'payee';
  c.montant = montant;
  c.payeeLe = m.date;
  const doit = m.clubs.get(c.doit)?.fin,
    recoit = m.clubs.get(c.recoit)?.fin;
  if (doit) {
    mouvement(doit, -montant, 'Bonus de transferts');
    doit.budget -= montant;
  }
  if (recoit) {
    mouvement(recoit, montant, 'Bonus de transferts');
    recoit.budget += Math.round(montant * 0.75);
  }
  return true;
}
/** Le joueur repart : la part à la revente est due, les autres promesses de ce club s'éteignent. */
export function departDuJoueur(m, joueurId, club, montant) {
  const payees = [];
  for (const c of m.clauses) {
    if (c.joueurId !== joueurId || c.doit !== club || c.etat !== 'encours') continue;
    if (c.type === 'revente' && montant > 0) {
      if (regler(m, c, Math.round((montant * c.part) / 100))) payees.push(c);
    } else c.etat = 'eteinte';
  }
  return payees;
}
/** Après un match : compteurs des clauses, puis primes du contrat. Rend les clauses payées. */
export function apresMatch(m, club, feuille) {
  const payees = [],
    f = m.clubs.get(club).fin;
  let primes = 0;
  for (const x of feuille) {
    if (!(x.minutes > 0)) continue;
    const k = m.joueurs.get(x.id)?.contrat;
    if (k?.prime || k?.primes)
      primes += (k.prime ?? 0) + (x.buts ?? 0) * (k.primes?.buts ?? 0) + (x.passes ?? 0) * (k.primes?.passes ?? 0);
  }
  if (primes) mouvement(f, -primes, 'Primes des joueurs');
  if (!m.clauses.length) return payees;
  for (const c of m.clauses) {
    if (c.etat !== 'encours' || c.doit !== club || !BONUS[c.type] || c.type === 'titres') continue;
    const x = feuille.find((y) => y.id === c.joueurId && y.minutes > 0);
    if (!x) continue;
    c.n += c.type === 'matchs' ? 1 : (x.buts ?? 0);
    if (c.n >= BONUS[c.type].seuil && regler(m, c, c.montant)) payees.push(c);
  }
  return payees;
}
/** Un trophée gagné : bonus de titre dus par le club, et prime de chaque joueur qui en a une. */
export function titre(m, club) {
  const payees = m.clauses.filter(
      (c) => c.type === 'titres' && c.doit === club && c.etat === 'encours' && regler(m, c, c.montant),
    ),
    primes = m.effectif(club).reduce((s, j) => s + (j.contrat?.primes?.titres ?? 0), 0);
  if (primes) mouvement(m.clubs.get(club).fin, -primes, 'Primes des joueurs');
  return payees;
}
/** Fin de saison : prime de fidélité de ceux qui sont encore là, et oubli des clauses closes. */
export function finDeSaison(m) {
  for (const c of m.clubs.values()) {
    const s = m.effectif(c.id).reduce((t, j) => t + (j.pret ? 0 : (j.contrat?.primes?.fidelite ?? 0)), 0);
    if (s) mouvement(c.fin, -s, 'Primes des joueurs');
  }
  /* une clause vivante est une dette : jamais tronquée ; seul l'historique des clauses closes est borné */
  const closes = new Set(
    m.clauses.filter((c) => c.etat !== 'encours' && (c.doit === m.moi || c.recoit === m.moi)).slice(-CLOSES_GARDEES),
  );
  m.clauses = m.clauses.filter((c) => c.etat === 'encours' || closes.has(c));
}
/** Bonus que notre club devra peut-être payer, et ceux qu'il pourrait toucher. */
export const enSuspens = (m, club) => {
  const l = m.clauses.filter((c) => c.etat === 'encours' && c.type !== 'revente'),
    s = (k) => l.reduce((t, c) => (c[k] === club ? t + c.montant : t), 0);
  return { aPayer: s('doit'), aRecevoir: s('recoit') };
};
