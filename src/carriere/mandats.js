/**
 * Ce que le manager confie au directeur sportif : un joueur, des limites, et la suite se négocie sans lui. Le directeur
 * passe par les mêmes discussions et les mêmes contrôles que le manager ; il ne dépasse jamais un plafond et rend compte
 * une seule fois de chaque décision. Montants en centimes. Aucun accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { statut } from './joueurs.js';
import { prixDemande, salaireAttendu, statutPour } from './marche.js';
import { refusAchat } from './manager/contrat.js';
import * as N from './negociations.js';
import * as vie from './vie.js';

export const MANDATS_MAX = 5;
const DUREE = 30;
export const actif = (x) => ['encours', 'arbitrage'].includes(x.etat);
export const ETATS = {
  encours: 'En cours',
  arbitrage: 'Attend votre accord',
  reussi: 'Conclu',
  echoue: 'Sans suite',
  annule: 'Annulé',
  expire: 'Terme dépassé',
};
const entier = (v) => Number.isSafeInteger(v) && v >= 0;
/** Coût garanti complet : indemnité fixe et salaires sur la durée. */
export const garanti = (x) => x.montant + x.salaire * x.ans;
export function refus(m, x) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  const non = N.refusOffre(m, x.joueurId);
  if (non) return non;
  if (m.mandats.some((y) => actif(y) && y.joueurId === x.joueurId)) return 'Le directeur sportif suit déjà ce joueur.';
  if (m.mandats.filter(actif).length >= MANDATS_MAX) return `Le directeur sportif suit déjà ${MANDATS_MAX} dossiers.`;
  if (x.montant === undefined) return null;
  if (![x.montant, x.maximum, x.salaire].every(entier)) return 'Un montant n’est pas valable.';
  if (x.maximum < x.montant) return 'Le montant avec bonus ne peut pas être plus bas que le montant garanti.';
  const limite = refusAchat(m, x.montant);
  if (limite) return limite;
  if (!Number.isInteger(x.ans) || x.ans < 1 || x.ans > 5) return 'La durée va de un à cinq ans.';
  return x.salaire < 1_000_000 ? 'Le salaire maximal est trop bas.' : null;
}
/** Ouvre un mandat. Deux mandats au même poste sont une cible et son repli : le second attend que le premier échoue. */
export function confier(m, x) {
  const non = refus(m, x);
  if (non) throw new Error(non);
  const j = m.joueurs.get(x.joueurId),
    id = `mdt${++m.compteur}`;
  m.mandats.unshift({
    ...{ id, joueurId: j.id, poste: j.poste, etat: 'encours', date: m.date, echeance: ajouterJours(m.date, DUREE) },
    ...{ montant: x.montant, maximum: x.maximum, salaire: x.salaire, ans: x.ans },
    ...{ statutMax: x.statutMax ?? null, pret: Boolean(x.pret), revente: !x.sansRevente, seul: Boolean(x.seul) },
    ...{ offre: null, journal: [{ date: m.date, texte: 'Mandat confié' }] },
  });
  m.mandats = m.mandats.filter((y, i) => actif(y) || i < 30);
  return id;
}
const noter = (m, x, texte) => x.journal.push({ date: m.date, texte });
const dossierDe = (m, x) => m.dossiers.find((o) => o.id === x.offre);
function clore(m, x, etat, texte, annonce = true) {
  const o = dossierDe(m, x);
  if (o && N.actif(o)) N.repondre(m, { id: o.id, choix: 'retirer' });
  x.etat = etat;
  noter(m, x, texte);
  if (!annonce) return;
  const suivant = etat !== 'reussi' && enAttente(m, x)[0];
  vie.poster(m, {
    ...{ type: 'offre', de: 'Directeur sportif', lien: 'transferts?onglet=mandats', cle: `mandat-${x.id}-${etat}` },
    objet: `${m.joueurs.get(x.joueurId)?.nom ?? 'Joueur'} : ${etat === 'reussi' ? 'mission accomplie' : 'mandat clos'}`,
    corps: [texte, ...(suivant ? [`Je me tourne vers [[j:${suivant.joueurId}]], notre solution de repli.`] : [])],
  });
}
/** Mandats plus récents au même poste, en réserve. */
const enAttente = (m, x) =>
  m.mandats.filter((y) => y !== x && y.etat === 'encours' && y.poste === x.poste && !y.offre).reverse();
export function annuler(m, id) {
  const x = m.mandats.find((y) => y.id === id);
  if (!x || !actif(x)) throw new Error('Ce mandat est déjà clos.');
  fermerMessages(m, id);
  clore(m, x, 'annule', 'Vous avez repris le dossier.', false);
}
const fermerMessages = (m, id) => {
  for (const y of m.messages)
    if (y.decision?.suite?.type === 'mandat' && y.decision.suite.id === id && !y.decision.reponse)
      y.decision.reponse = 'expire';
};
/** Rôle promis au joueur : celui qu'il aurait vraiment, sans dépasser la limite fixée. */
function role(m, x, j) {
  const s = statutPour(m, j, m.moi);
  return x.statutMax && statut(s).part > statut(x.statutMax).part ? x.statutMax : s;
}
function ouvrir(m, x, j) {
  const prix = j.clubId ? prixDemande(m, j) : 0,
    montant = Math.min(x.montant, arrondirMontant(prix * 0.86));
  try {
    x.offre = N.offrir(m, { joueurId: j.id, type: 'Achat', montant, delegue: true });
    noter(m, x, j.clubId ? `Première offre : ${vie.euros(montant)}` : 'Discussion ouverte avec le joueur');
  } catch (e) {
    /* une impossibilité passagère se retente ; les autres closent le dossier */
    if (!/jour|budget/i.test(e.message)) clore(m, x, 'echoue', `${e.message}`);
  }
}
function repliPret(m, x, j) {
  if (!x.pret || x.pretTente || !j.clubId) return false;
  x.pretTente = true;
  try {
    x.offre = N.offrir(m, {
      ...{
        joueurId: j.id,
        type: 'Prêt avec option',
        montant: Math.min(x.montant, arrondirMontant(prixDemande(m, j) * 0.06)),
      },
      option: x.montant,
    });
    noter(m, x, 'Achat impossible : demande de prêt avec option');
    return true;
  } catch {
    return false;
  }
}
/** Une étape par jour, sans jamais franchir une limite. */
function avancer(m, x) {
  const j = m.joueurs.get(x.joueurId);
  if (!j || j.retraite || j.clubId === m.moi) return clore(m, x, 'echoue', 'Le joueur n’est plus disponible.');
  if (x.echeance < m.date) return clore(m, x, 'expire', `Aucun accord trouvé en ${DUREE} jours pour [[j:${j.id}]].`);
  const o = dossierDe(m, x);
  if (!o) {
    const avant = m.mandats.some(
      (y) =>
        y !== x &&
        actif(y) &&
        y.poste === x.poste &&
        (y.offre || y.date < x.date || (y.date === x.date && y.id < x.id)),
    );
    return avant ? null : ouvrir(m, x, j);
  }
  if (['refusee', 'expiree', 'retiree'].includes(o.statut)) {
    if (o.type === 'Achat' && repliPret(m, x, j)) return null;
    return clore(m, x, 'echoue', `Le dossier [[j:${j.id}]] n’a pas abouti.${o.motif ? ` ${o.motif}` : ''}`);
  }
  if (o.statut === 'contre') {
    const pret = o.type !== 'Achat',
      bonus = o.contreClauses?.matchs ?? 0;
    if (o.contre <= x.montant && o.contre + bonus <= x.maximum && (!pret || (o.optionDemandee ?? 0) <= x.montant)) {
      N.repondre(m, { id: o.id, choix: 'accepter' });
      return noter(m, x, `Accord du club à ${vie.euros(o.montant)}`);
    }
    const reste = x.maximum - x.montant,
      mieux = Math.min(x.montant, arrondirMontant((o.montant + o.contre) / 2)),
      suite = {
        ...{ id: o.id, choix: 'modifier', montant: Math.max(o.montant, mieux) },
        clauses: reste ? { matchs: Math.min(reste, arrondirMontant(Math.max(0, o.contre - mieux))) } : {},
        revente: x.revente && j.moy < m.clubs.get(m.moi).niveau + 3 ? 10 : 0,
      };
    if (
      suite.montant === o.montant &&
      (o.bonus ?? 0) >= (suite.clauses.matchs ?? 0) &&
      (o.revente ?? 0) >= suite.revente
    )
      return clore(
        m,
        x,
        'echoue',
        `Le club de [[j:${j.id}]] demande ${vie.euros(o.contre)}, au-dessus de votre limite.`,
      );
    if (pret) Object.assign(suite, { clauses: {}, revente: 0 });
    N.repondre(m, suite);
    return noter(m, x, `Nouvelle offre : ${vie.euros(suite.montant)}`);
  }
  if (o.statut !== 'acceptee') return null;
  if (x.seul || x.accord) return signer(m, x, o, j);
  x.etat = 'arbitrage';
  noter(m, x, 'Accord du club, en attente de votre feu vert');
  vie.poster(m, {
    ...{
      type: 'offre',
      de: 'Directeur sportif',
      lien: 'transferts?onglet=mandats',
      objet: `Votre accord pour ${j.nom}`,
    },
    corps: [
      j.clubId
        ? `[[c:${j.clubId}]] accepte ${vie.euros(o.montant)} pour [[j:${j.id}]].`
        : `[[j:${j.id}]] est prêt à discuter.`,
      `Je peux conclure avec un salaire annuel de ${vie.euros(x.salaire)} au maximum.`,
    ],
    decision: {
      ...{ suite: { type: 'mandat', id: x.id }, bloquante: false, reponse: null, echeance: o.echeance },
      options: [
        { id: 'conclure', nom: 'Conclure', confirmer: 'Le directeur sportif finalise le contrat.' },
        { id: 'arreter', nom: 'Arrêter là', confirmer: 'Le dossier est abandonné et la somme redevient disponible.' },
      ],
    },
  });
}
function signer(m, x, o, j) {
  const pret = o.type.startsWith('Prêt'),
    s = role(m, x, j);
  let salaire = Math.min(x.salaire, salaireAttendu(m, j, m.moi));
  try {
    for (let k = 0; k < 3; k++) {
      const r = N.contracter(m, { joueurId: j.id, offreId: o.id, salaire, duree: x.ans, statut: s });
      if (r.accord)
        return clore(
          m,
          x,
          'reussi',
          `[[j:${j.id}]] a signé${r.arrivee ? `, arrivée le ${r.arrivee.split('-').reverse().join('/')}` : ''}. Montant : ${vie.euros(o.montant)}${pret ? ', en prêt' : `, salaire annuel : ${vie.euros(salaire)}`}.`,
        );
      if (r.refus) return clore(m, x, 'echoue', `[[j:${j.id}]] refuse. ${r.motif}`);
      if (!r.contre || r.contre.salaire > x.salaire || r.contre.duree > x.ans)
        return clore(m, x, 'echoue', `[[j:${j.id}]] demande plus que vos limites. ${r.motif}`);
      salaire = r.contre.salaire;
    }
    clore(m, x, 'echoue', `Pas d’accord avec [[j:${j.id}]] sur le contrat.`);
  } catch (e) {
    clore(m, x, 'echoue', `La signature de [[j:${j.id}]] est impossible. ${e.message}`);
  }
}
export function repondre(m, { id }, choix) {
  const x = m.mandats.find((y) => y.id === id);
  if (x?.etat !== 'arbitrage') return;
  x.etat = 'encours';
  if (choix !== 'conclure') return clore(m, x, 'annule', 'Vous avez préféré arrêter.', false);
  x.accord = true;
  avancer(m, x);
}
export function jour(m) {
  if (!m.moi) return void (m.mandats = m.mandats.map((x) => (actif(x) ? { ...x, etat: 'annule' } : x)));
  for (const x of [...m.mandats].reverse()) {
    if (x.etat === 'arbitrage' && !N.actif(dossierDe(m, x) ?? {})) {
      fermerMessages(m, x.id);
      x.etat = 'encours';
    }
    if (x.etat === 'encours') avancer(m, x);
  }
}
/** Salaire à prévoir ; le prix, lui, reste une fourchette de recruteur. */
export const estimation = (m, j) => ({
  salaire: salaireAttendu(m, j, m.moi),
});
