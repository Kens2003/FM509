/**
 * Les négociations du joueur humain, offre par offre, sur plusieurs jours. Chaque club garde un prix plancher ou un prix
 * plafond secret, une patience limitée et le souvenir de ce qui a été dit : il n'accepte pas demain moins que ce qu'il a
 * refusé hier. Étapes : club, joueur, attente, arrive. Montants en centimes. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { empreinte } from '../donnees/services/hasard.js';
import { REVENTE_MAX, enSuspens, equivalent, esperance, lireBonus, lirePrimes, total } from './clauses.js';
import { disponible, echeancier, liberer, reserver } from './finances.js';
import { ageDe } from './joueurs.js';
import {
  avisDuJoueur,
  avisDuVendeur,
  besoins,
  chercherReleve,
  dureeVoulue,
  fermete,
  prixDeVente,
  prixDemande,
  salaireAttendu,
  statutPour,
} from './marche.js';
import { solliciter } from './mercato.js';
import * as prets from './prets.js';
import { RAISONS, controler, ouvert, peutPreSigner } from './regles.js';
import { plafondAutorise } from './budgets.js';
import * as rivalites from './rivalites.js';
import { refusAchat, refusVente } from './manager/contrat.js';
import * as vie from './vie.js';

export const TYPES_OFFRE = ['Achat', 'Prêt', 'Prêt avec option', 'Prêt avec obligation'];
export const ACTIFS = ['attente', 'contre', 'acceptee', 'suspendue'];
export const actif = (o) => ACTIFS.includes(o.statut);
/** Un vendeur qui a claqué la porte ne rouvre pas la discussion avant ce délai, sauf offre à son prix. */
const BROUILLE = 12,
  /* au-delà, on repart de zéro */
  OUBLI = 75,
  PAUSE_CONTRAT = 45,
  PART_BONUS_MAX = 0.35;
const dire = (r) => RAISONS[r] ?? r;
const trace = (m, o, par, x) => o.historique.push({ date: m.date, par, ...x });
const clubDe = (m, o) => m.clubs.get(o.sens === 'recue' ? o.clubId : m.moi);
const libererReserve = (m, o) => {
  if (o.reserve) liberer(clubDe(m, o).fin, o.reserve);
  o.reserve = 0;
};
const sort = (m, n, ...cle) => empreinte([m.graine, ...cle].join('|')) % n;
const cle = (o) => `${o.sens}|${o.joueurId}|${o.clubId ?? ''}`;
/** Ce que l'autre club retient d'une discussion terminée. */
function retenir(m, o, rupture = false) {
  m.memoires[cle(o)] = {
    ...{ date: m.date, refuse: o.refuse ?? 0, contre: o.contre ?? null, montant: o.montant, tours: o.tour },
    ...{ rupture, motif: o.motif ?? null },
    ...(o.sens === 'recue' ? { max: o.max ?? null, demande: o.demande ?? null, relance: o.retour ? 2 : 1 } : {}),
  };
}
const souvenir = (m, o) => {
  const x = m.memoires[cle(o)];
  return x && joursEntre(x.date, m.date) <= OUBLI ? x : null;
};
export const dossierDe = (m, joueurId, sens = 'envoyee') =>
  m.dossiers.find((o) => o.joueurId === joueurId && o.sens === sens && actif(o));
/** Lit et contrôle les conditions d'une offre. */
function conditions(x, avant = {}) {
  const montant = x.montant ?? avant.montant ?? 0,
    /* une seule somme sans détail : bonus de matchs */
    clauses = lireBonus(x.clauses ?? (x.bonus !== undefined ? { matchs: x.bonus } : (avant.clauses ?? {}))),
    revente = x.revente ?? avant.revente ?? 0,
    /* des montants choisis valent pour ce prix-là : un autre prix sans détail revient à des parts égales */
    tranches =
      x.tranches !== undefined ? x.tranches || null : x.versements || montant !== avant.montant ? null : avant.tranches,
    versements = tranches?.length ?? x.versements ?? avant.versements ?? 1,
    option = x.option ?? avant.option ?? 0,
    condition = x.condition ?? avant.condition ?? 0,
    /* part du salaire payée par le club d'accueil, pour un prêt */
    part = x.part ?? avant.part ?? 50;
  if (!prets.PARTS.includes(part)) throw new Error('Cette part du salaire n’est pas proposée.');
  for (const v of [montant, option]) if (!Number.isSafeInteger(v) || v < 0) throw new Error(RAISONS.montant);
  if (![1, 2, 3].includes(versements)) throw new Error('Le paiement se fait en une à trois fois.');
  if (!Number.isInteger(revente) || revente < 0 || revente > REVENTE_MAX)
    throw new Error(`Le pourcentage à la revente va de 0 à ${REVENTE_MAX} %.`);
  if (!Number.isInteger(condition) || condition < 0 || condition > 38)
    throw new Error('Le nombre de matchs va de 0 à 38.');
  if (tranches) echeancier(montant, versements, tranches);
  return {
    ...{ montant, clauses, bonus: total(clauses), revente, versements, option, condition, part },
    tranches: tranches ? [...tranches] : null,
  };
}
/** Bonus d'un dossier, y compris ceux ouverts avant le détail des clauses. */
const bonusDe = (o) => o.clauses ?? (o.bonus ? { matchs: o.bonus } : {});
/**
 * Une somme payée plus tard vaut un peu moins, année après année, surtout pour un club qui manque d'argent. Rend la valeur
 * d'un prix payé en plusieurs fois, pour un euro.
 */
export function facteurPaiement(x, fin) {
  const l = echeancier(x.montant, x.versements ?? 1, x.tranches),
    taux = fin && fin.caisse < fin.revenus * 0.1 ? 0.1 : 0.05;
  return x.montant ? 1 - l.reduce((s, v, k) => s + v * k * taux, 0) / x.montant : 1;
}
/** Part que le vendeur veut toucher dès la signature : la moitié s'il manque d'argent ou s'il a ce caractère, sinon rien. */
const acompte = (m, c, j) =>
  c.fin.caisse < c.fin.revenus * 0.1 || sort(m, 100, c.id, j.id, m.annee, 'acompte') < 30 ? 0.5 : 0;

/** Pourquoi une offre est impossible, ou null. */
export function refusOffre(m, joueurId) {
  const j = m.joueurs.get(joueurId);
  if (!m.moi) return 'Vous n’avez pas de club.';
  if (!j || j.retraite) return 'Ce joueur n’est plus disponible.';
  if (j.clubId === m.moi) return 'Ce joueur est déjà dans votre club.';
  if (dossierDe(m, joueurId)) return 'Une offre est déjà en cours pour ce joueur.';
  if (m.futurs.some((f) => f.joueurId === joueurId)) return 'Ce joueur a déjà signé ailleurs.';
  if (j.pret && j.proprietaireId === m.moi) return 'Ce joueur vous appartient déjà : il est en prêt.';
  if (j.pret) return 'Ce joueur est en prêt : attendez la fin de son prêt.';
  if (j.fictif) return 'Ce club extérieur ne vend pas ses joueurs dans le jeu.';
  const x = m.memoires[`envoyee|${joueurId}|${j.clubId ?? ''}`],
    n = x?.rupture ? BROUILLE - joursEntre(x.date, m.date) : 0;
  if (n > 0)
    return `Le club a mis fin aux discussions. Il pourra vous écouter de nouveau dans ${n} jour${n > 1 ? 's' : ''}.`;
  return null;
}
/* ---------- Les délais ---------- */
/** Le dernier jour du marché avance par heure, puis par demi-heure en soirée. */
export const PREMIERE_HEURE = '09:00',
  DERNIERE_HEURE = '23:00',
  SOIREE = 18 * 60;
const minutes = (h) => +h.slice(0, 2) * 60 + +h.slice(3),
  enHeure = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export const dernierJour = (m) => {
  const h = m.moi ? m.horizon(m.moi) : null;
  return Boolean(h?.ouvert && h.jours === 0);
};
/** Heure qui suit, ou null quand la journée est finie. */
export function heureSuivante(h) {
  const n = minutes(h ?? PREMIERE_HEURE);
  return n >= minutes(DERNIERE_HEURE) ? null : enHeure(n + (n >= SOIREE ? 30 : 60));
}
/** Un club répond le lendemain ; le dernier jour, à l'heure ou à la demi-heure suivante. */
function programmer(m, o) {
  const h = dernierJour(m) ? heureSuivante(m.heure) : null;
  o.reponseLe = h ? m.date : ajouterJours(m.date, 1);
  o.reponseA = h;
}
const contrepartieDe = (m, o, donne, vers) => ({
  ...{ id: `op-${o.id}-echange`, type: 'achat', joueurId: donne.id, de: m.moi, vers, montant: 0, duree: 3 },
  salaire: salaireAttendu(m, donne, vers),
});
/** Pire cas : le prix fixe, les bonus proposés et ceux déjà promis doivent tenir ensemble dans le budget. */
function exigerCouverture(m, montant, bonus, reserve) {
  const conditionnel = total(bonus);
  if (
    conditionnel &&
    montant + conditionnel + enSuspens(m, m.moi).aPayer > disponible(m.clubs.get(m.moi).fin) + reserve
  )
    throw new Error('Le budget ne couvrirait pas cette offre si tous les bonus devenaient dus.');
}
/** Ouvre un dossier. Un joueur libre, ou en fin de contrat, se négocie directement avec lui. */
export function offrir(m, { joueurId, type = 'Achat', echangeId = null, delegue = false, ...x }) {
  const non = refusOffre(m, joueurId);
  if (non) throw new Error(non);
  if (!TYPES_OFFRE.includes(type)) throw new Error('Type d’offre inconnu.');
  const c = conditions(x),
    { montant } = c,
    donne = echangeId ? m.joueurs.get(echangeId) : null;
  if (type !== 'Achat') Object.assign(c, { revente: 0, clauses: {}, bonus: 0, versements: 1, tranches: null });
  if (type !== 'Prêt avec obligation') c.condition = 0;
  if (echangeId && (type !== 'Achat' || donne?.clubId !== m.moi || donne.pret))
    throw new Error('Le joueur proposé en échange doit vous appartenir, pour un achat.');
  const j = m.joueurs.get(joueurId),
    direct = !j.clubId || (montant === 0 && !echangeId && type === 'Achat' && peutPreSigner(j, m.date)),
    o = {
      ...{ id: `o${++m.compteur}`, sens: 'envoyee', joueurId, clubId: j.clubId, type: direct ? 'Libre' : type },
      ...c,
      ...{ date: m.date, echeance: ajouterJours(m.date, 10), tour: 1, reserve: 0 },
      ...{ statut: direct ? 'acceptee' : 'attente', etape: direct ? 'joueur' : 'club', historique: [] },
      echangeId,
      ...(delegue ? { delegue } : {}),
    };
  /* un mandat du directeur sportif a déjà été contrôlé quand il a été confié */
  const limite = type === 'Achat' && !delegue ? refusAchat(m, montant) : null;
  if (limite) throw new Error(limite);
  if (!direct) exigerCouverture(m, montant, c.clauses, 0);
  if (!direct && !reserver(m.clubs.get(m.moi).fin, montant)) throw new Error(RAISONS.budget);
  o.reserve = direct ? 0 : montant;
  o.refuse = souvenir(m, o)?.refuse ?? 0;
  if (!direct) programmer(m, o);
  trace(m, o, 'nous', direct ? { texte: 'Discussion ouverte avec le joueur' } : resumer(o));
  m.dossiers.unshift(o);
  return o.id;
}
/** Conditions d'un dossier telles qu'elles entrent dans l'historique. */
const resumer = (o) => ({
  ...{ montant: o.montant, bonus: o.bonus, revente: o.revente, versements: o.versements },
  ...(o.tranches ? { tranches: o.tranches } : {}),
});
/** Ce que vaut, pour le vendeur, le joueur que nous donnons en échange : rien s'il refuse de le rejoindre. */
function apport(m, o) {
  const j = o.echangeId && m.joueurs.get(o.echangeId);
  if (!j || j.clubId !== m.moi) return 0;
  const a = avisDuJoueur(m, j, o.clubId, { salaire: salaireAttendu(m, j, o.clubId) });
  return a.reponse === 'non' ? 0 : arrondirMontant(prixDemande(m, j) * 0.85);
}

/* ---------- Le club vendeur, face à notre offre ---------- */
/** { reponse, motif, contre?, contreClauses?, option? }. Lit et met à jour la mémoire du dossier. */
export function jugerOffre(m, o) {
  const j = m.joueurs.get(o.joueurId),
    c = m.clubs.get(o.clubId),
    don = apport(m, o);
  if (o.type !== 'Achat') {
    o.patience ??= 3;
    /* plus nous prenons du salaire, moins le propriétaire demande d'indemnité */
    const effort = Math.round((((o.part ?? 50) - 50) / 100) * (j.contrat?.salaire ?? 0) * 0.5),
      a = avisDuVendeur(m, j, { ...o, apport: don + effort, tour: o.tour >= o.patience ? 3 : Math.min(2, o.tour) });
    if (a.contre !== undefined) a.contre = Math.max(0, a.contre - effort);
    if (a.reponse === 'oui' && prets.accueilDe(m, m.moi) < 35)
      return { reponse: 'non', motif: 'Le club n’a pas oublié le sort du dernier joueur qu’il nous a prêté.' };
    return a;
  }
  if (j.poste === 'GK' && m.effectif(j.clubId).filter((x) => x.poste === 'GK').length <= 2)
    return { reponse: 'non', motif: 'Le club n’a pas assez de gardiens pour vendre.' };
  if (j.contrat?.clause && o.montant >= j.contrat.clause)
    return { reponse: 'oui', motif: 'La clause de départ est atteinte.' };
  /* il cherche déjà qui prendrait la place, et son prix en tient compte */
  const releve = chercherReleve(m, j),
    dur = fermete(m, c.id),
    cible = prixDeVente(m, j),
    h = m.horizon(c.id);
  /* prix de départ, plancher et patience sont fixés une fois pour toute la discussion */
  o.exige ??= Math.round(cible * (1.05 + dur * 0.09));
  o.plancher ??= Math.round(cible * (0.93 + dur * 0.05));
  o.patience ??= 3 + Math.round((1 - dur) * 2) + (j.liste ? 1 : 0);
  const presse = h.ouvert && h.jours <= 4 && j.liste ? 0.96 : 1,
    attente = Math.round((o.plancher + (o.exige - o.plancher) * 0.55 ** (o.tour - 1)) * presse),
    /* des promesses hors de proportion avec le joueur ne valent pas un prix : le vendeur en retient une part bornée */
    plus = Math.min(
      esperance(m, j, m.moi, { bonus: bonusDe(o), revente: o.revente ?? 0 }, statutPour(m, j, m.moi)),
      Math.round(cible * PART_BONUS_MAX),
    ),
    vaut = Math.round(o.montant * facteurPaiement(o, c.fin) + plus + don),
    recule = o.refuse > 0 && vaut <= o.refuse,
    rival = rivalites.concurrent(m, o),
    comptant = arrondirMontant(o.montant * acompte(m, c, j)),
    premiere = echeancier(o.montant, o.versements ?? 1, o.tranches)[0];
  /* un autre club offre davantage : le vendeur le dit et attend mieux */
  if (rival && rival.montant > vaut && vaut >= cible * 0.55) {
    o.refuse = Math.max(o.refuse ?? 0, vaut);
    if (--o.patience <= 0)
      return { reponse: 'non', rupture: true, motif: `Le club préfère l’offre de ${m.clubs.get(rival.clubId).nom}.` };
    return {
      ...{ reponse: 'contre', contre: arrondirMontant(Math.max(rival.montant * 1.02, attente) - (vaut - o.montant)) },
      motif: `${m.clubs.get(rival.clubId).nom} propose ${vie.euros(rival.montant)}. Il faut faire mieux.`,
    };
  }
  /* le prix convient, mais pas le calendrier : il demande une vraie somme à la signature */
  if (vaut >= attente && !recule && comptant > premiere) {
    const reste = o.montant - comptant,
      n = (o.versements ?? 1) - 1;
    return {
      ...{ reponse: 'contre', contre: o.montant, contreTranches: [comptant, ...echeancier(reste, n)] },
      motif: `Le prix convient, mais le club veut ${vie.euros(comptant)} dès la signature.`,
    };
  }
  if (vaut >= attente && !recule)
    return {
      reponse: 'oui',
      motif: releve
        ? 'Le montant convient, et le club a déjà une piste pour le remplacer.'
        : 'Le montant convient au club.',
    };
  o.patience -= recule ? 2 : vaut < cible * 0.55 ? 2 : 1;
  o.refuse = Math.max(o.refuse ?? 0, vaut);
  if (vaut < cible * 0.4) return { reponse: 'non', motif: 'L’offre est trop loin de ses attentes.' };
  if (o.patience <= 0)
    return {
      ...{ reponse: 'non', rupture: true },
      motif: recule
        ? 'Votre offre n’a pas progressé : le club met fin aux discussions.'
        : 'Le club met fin aux discussions.',
    };
  /* il ne remonte jamais une demande déjà faite */
  const ecart = attente - vaut,
    fixe = Math.min(o.contre ?? Infinity, arrondirMontant(Math.max(o.montant * 1.01, o.montant + ecart))),
    fin = o.patience === 1 ? ' C’est sa dernière position.' : '';
  if (!recule && ecart < attente * 0.16 && !o.clauses?.matchs && dur < 0.75) {
    const part = arrondirMontant(ecart * 0.8),
      reduit = arrondirMontant(o.montant + ecart * 0.5);
    if (reduit < fixe)
      return {
        ...{ reponse: 'contre', contre: reduit, contreClauses: { ...bonusDe(o), matchs: part } },
        motif: `Le club accepte un fixe plus bas contre un bonus de matchs.${fin}`,
      };
  }
  return {
    ...{ reponse: 'contre', contre: fixe },
    motif: `${recule ? 'Une offre plus forte a déjà été refusée.' : vaut < cible * 0.6 ? 'L’offre est loin du compte.' : releve ? 'Le club attend davantage, mais il étudie déjà un remplaçant.' : 'Le club attend davantage : il n’a pas de remplaçant.'}${fin}`,
  };
}

/* ---------- Le club acheteur, face à notre joueur ---------- */
/** Somme qu'un club ne dépassera pas : son besoin, son argent, son caractère, la fin du marché et la concurrence. */
function plafondAcheteur(m, j, club, montant) {
  const besoin = besoins(m, club.id).find((b) => b.base === j.poste)?.score ?? 20,
    h = m.horizon(club.id),
    rivaux = m.dossiers.filter((o) => o.sens === 'recue' && o.joueurId === j.id && actif(o) && o.clubId !== club.id),
    f =
      0.96 +
      (sort(m, 100, club.id, j.id, m.annee, 'envie') / 100) * 0.24 +
      Math.min(1, besoin / 100) * 0.16 +
      (disponible(club.fin) > prixDemande(m, j) * 5 ? 0.08 : 0) +
      (h.ouvert && h.jours <= 5 ? 0.06 : 0) +
      rivaux.length * 0.06 -
      fermete(m, club.id) * 0.08;
  return Math.max(montant, Math.min(disponible(club.fin) + montant, arrondirMontant(prixDemande(m, j) * f)));
}
/** Offre d'un club du jeu pour un joueur de l'humain. `retour` : il revient après un premier échec. */
export function recevoir(m, j, club, montant, retour = null) {
  if (j.intransferable) return null;
  if (!reserver(club.fin, montant)) return null;
  const o = {
    ...{ id: `o${++m.compteur}`, sens: 'recue', joueurId: j.id, clubId: club.id, type: 'Achat', montant, bonus: 0 },
    ...{ clauses: {}, revente: 0, versements: 1, date: m.date, echeance: ajouterJours(m.date, 6), tour: 1 },
    ...{ reserve: montant, statut: 'attente', etape: 'club', patience: 3 + sort(m, 3, club.id, j.id, m.date) },
    ...(retour ? { retour: true } : {}),
    historique: [
      {
        date: m.date,
        par: 'eux',
        montant,
        bonus: 0,
        ...(retour ? { texte: 'Le club revient avec une nouvelle offre' } : {}),
      },
    ],
  };
  liberer(club.fin, montant);
  o.max = Math.max(montant, retour?.max ?? 0, plafondAcheteur(m, j, club, montant));
  reserver(club.fin, montant);
  m.dossiers.unshift(o);
  vie.offreRecue(m, o);
  return o.id;
}
/** Demande de prêt reçue : une réponse claire, sans surenchère. */
export function recevoirPret(m, { j, c, accueil, frais, option }) {
  if (!reserver(c.fin, frais)) return null;
  const o = {
    ...{ id: `o${++m.compteur}`, sens: 'recue', joueurId: j.id, clubId: c.id, montant: frais, bonus: 0, clauses: {} },
    ...{ type: option ? 'Prêt avec option' : 'Prêt', part: accueil, option, condition: 0, revente: 0, versements: 1 },
    ...{ date: m.date, echeance: ajouterJours(m.date, 7), tour: 1, reserve: frais, statut: 'attente', etape: 'club' },
    ...{ patience: 3, historique: [{ date: m.date, par: 'eux', montant: frais, bonus: 0, texte: 'Demande de prêt' }] },
  };
  m.dossiers.unshift(o);
  vie.pretDemande(m, o);
  return o.id;
}
function jugerPretDemande(m, o) {
  const j = m.joueurs.get(o.joueurId),
    c = m.clubs.get(o.clubId),
    d = o.voulu;
  libererReserve(m, o);
  const r = prets.jugerConditions(m, j, c, { frais: d.montant, accueil: d.part, option: d.option }, o.tour);
  if (r.accord && reserver(c.fin, d.montant)) {
    Object.assign(o, { montant: d.montant, part: d.part, option: d.option, reserve: d.montant, statut: 'attente' });
    Object.assign(o, { accord: true, motif: null, echeance: ajouterJours(m.date, 6) });
    return trace(m, o, 'eux', { texte: r.motif, montant: d.montant });
  }
  if (--o.patience <= 0 || !reserver(c.fin, o.montant)) {
    Object.assign(o, { statut: 'retiree', motif: r.motif });
    trace(m, o, 'eux', { texte: `Le club se retire. ${r.motif}` });
    return retenir(m, o);
  }
  Object.assign(o, {
    statut: 'attente',
    accord: false,
    reserve: o.montant,
    motif: r.motif,
    echeance: ajouterJours(m.date, 6),
  });
  trace(m, o, 'eux', { texte: 'Le club maintient sa première demande', montant: o.montant });
}
/** Nous lui avons appris l'offre d'un concurrent : il passe devant, ou il s'en va. */
function jugerEnchere(m, o) {
  const c = m.clubs.get(o.clubId),
    rival = m.dossiers.find((x) => x.id === o.enchere.id),
    /* si le concurrent est parti entre-temps, notre annonce tient toujours */
    seuil = Math.max(o.enchere.montant, rival && actif(rival) ? rival.montant : 0),
    montant = rivalites.surenchere(m, o, seuil);
  o.enchere = null;
  libererReserve(m, o);
  if (!montant || !reserver(c.fin, montant)) {
    o.statut = 'retiree';
    o.motif = 'Il ne suivra pas à ce prix.';
    trace(m, o, 'eux', { texte: `Le club se retire. ${o.motif}` });
    return retenir(m, o);
  }
  Object.assign(o, { montant, reserve: montant, statut: 'attente', accord: false, tranches: null });
  Object.assign(o, { echeance: ajouterJours(m.date, 6), motif: 'Il passe devant son concurrent.' });
  trace(m, o, 'eux', { texte: 'Nouvelle offre, au-dessus du concurrent', ...resumer(o) });
}
/** Le club répond à notre contre-proposition : il accepte, fait un pas, ou se retire. */
function jugerDemande(m, o) {
  if (o.type.startsWith('Prêt')) return jugerPretDemande(m, o);
  if (o.enchere) return jugerEnchere(m, o);
  const j = m.joueurs.get(o.joueurId),
    c = m.clubs.get(o.clubId),
    d = o.voulu ?? { montant: o.demande, clauses: {}, revente: 0, versements: 1 },
    role = statutPour(m, j, c.id),
    cout = d.montant * facteurPaiement(d, null) + esperance(m, j, c.id, { bonus: d.clauses, revente: d.revente }, role),
    max = Math.min((o.max ??= Math.round(o.montant * 1.22)), disponible(c.fin) + o.reserve),
    /* il garde un peu de marge pour la suite, moins à chaque tour */
    pret = max * Math.min(1, 0.88 + 0.05 * o.tour),
    /* même si tous les bonus tombent, l'acheteur doit pouvoir payer */
    reservable = d.montant + total(d.clauses) <= disponible(c.fin) + o.reserve;
  o.patience ??= 3;
  libererReserve(m, o);
  if (cout <= pret && reservable) {
    reserver(c.fin, d.montant);
    Object.assign(o, {
      ...{ montant: d.montant, clauses: d.clauses, bonus: total(d.clauses), revente: d.revente },
      ...{
        versements: d.versements,
        tranches: d.tranches ?? null,
        reserve: d.montant,
        statut: 'attente',
        accord: true,
      },
      ...{ echeance: ajouterJours(m.date, 6), motif: null },
    });
    trace(m, o, 'eux', { texte: 'Vos conditions sont acceptées', montant: d.montant });
    return;
  }
  const insiste = o.demandeAvant !== undefined && cout >= o.demandeAvant;
  o.patience -= (cout > max * 1.6 ? 2 : 1) + (insiste ? 1 : 0);
  o.demandeAvant = cout;
  if (o.patience <= 0) {
    o.statut = 'retiree';
    o.motif = insiste ? 'Votre demande n’a pas bougé.' : 'Votre prix est trop élevé pour lui.';
    trace(m, o, 'eux', { texte: `Le club se retire. ${o.motif}` });
    retenir(m, o, true);
    return;
  }
  const actuel = o.montant + esperance(m, j, c.id, { bonus: bonusDe(o), revente: o.revente ?? 0 }, role),
    pas = Math.max(0, Math.min(max, cout) - actuel) * (0.4 + sort(m, 25, o.id, o.tour) / 100),
    revente = d.revente && d.revente <= 15 ? d.revente : (o.revente ?? 0),
    clauses = { ...bonusDe(o) };
  let montant = arrondirMontant(o.montant + pas);
  /* près de sa limite, il préfère promettre un bonus que payer tout de suite */
  if (cout > max && pas > 0 && o.tour >= 1) {
    clauses.matchs = Math.max(clauses.matchs ?? 0, arrondirMontant(Math.max(pas * 0.5, max * 0.04)));
    montant = arrondirMontant(o.montant + pas * 0.65);
  }
  montant = Math.min(montant, Math.floor(disponible(c.fin)));
  if (montant < o.montant) montant = o.montant;
  if (!reserver(c.fin, montant)) {
    o.statut = 'retiree';
    trace(m, o, 'eux', { texte: 'Le club n’a plus le budget nécessaire' });
    retenir(m, o);
    return;
  }
  Object.assign(o, {
    ...{ montant, clauses, bonus: total(clauses), revente, reserve: montant, statut: 'attente', accord: false },
    tranches: null,
    ...{ echeance: ajouterJours(m.date, 6), motif: o.patience === 1 ? 'C’est sa dernière proposition.' : null },
  });
  trace(m, o, 'eux', {
    texte: o.patience === 1 ? 'Dernière proposition' : 'Nouvelle proposition',
    ...resumer(o),
  });
}

/* ---------- Nos réponses ---------- */
export function refusReponse(m, id) {
  const o = m.dossiers.find((x) => x.id === id);
  if (!o) return 'Cette offre n’existe plus.';
  if (o.echeance < m.date || o.statut === 'expiree') return 'Cette offre a expiré.';
  if (o.statut === 'acceptee' && o.sens === 'envoyee') return 'Le club est d’accord : reste à convaincre le joueur.';
  return ['attente', 'contre', 'suspendue'].includes(o.statut) ? null : 'Cette offre est close.';
}
/** Pourquoi on ne peut pas faire monter ce club, ou null. */
export function refusEnchere(m, id) {
  const non = refusReponse(m, id),
    o = m.dossiers.find((x) => x.id === id);
  if (non) return non;
  if (o.sens !== 'recue' || o.type !== 'Achat') return 'Seule une offre d’achat reçue peut monter.';
  if (o.statut !== 'attente') return 'Le club n’a pas encore répondu.';
  return rivalites.mieuxPlace(m, o) ? null : 'Aucun autre club ne propose davantage.';
}
/** `choix` : accepter, refuser, modifier, encherir, retirer, suspendre ou reprendre. */
export function repondre(m, { id, choix, ...x }) {
  const o = m.dossiers.find((y) => y.id === id);
  if (o && choix === 'retirer' && actif(o)) {
    libererReserve(m, o);
    o.statut = 'retiree';
    trace(m, o, 'nous', { texte: 'Retrait de la négociation' });
    if (o.etape === 'club') retenir(m, o);
    if (o.sens === 'envoyee') rivalites.concurrentConclut(m, o);
    return;
  }
  const non = refusReponse(m, id);
  if (non) throw new Error(non);
  const recue = o.sens === 'recue',
    f = m.clubs.get(m.moi).fin;
  if (choix === 'suspendre') {
    if (o.statut === 'suspendue') return;
    libererReserve(m, o);
    Object.assign(o, { avant: o.statut, statut: 'suspendue', echeance: ajouterJours(m.date, 30) });
    trace(m, o, 'nous', { texte: 'Discussion mise en pause' });
    return;
  }
  if (choix === 'reprendre') {
    if (o.statut !== 'suspendue') throw new Error('Cette discussion n’est pas en pause.');
    if (!reserver(clubDe(m, o).fin, o.montant))
      throw new Error(recue ? 'Le club a dépensé son budget entre-temps.' : RAISONS.budget);
    Object.assign(o, { statut: o.avant ?? 'attente', reserve: o.montant, echeance: ajouterJours(m.date, 8) });
    if (o.statut !== (recue ? 'attente' : 'contre')) programmer(m, o);
    trace(m, o, 'nous', { texte: 'Discussion reprise' });
    return;
  }
  if (o.statut === 'suspendue') throw new Error('Reprenez d’abord la discussion.');
  if (choix === 'encherir') {
    const raison = refusEnchere(m, id);
    if (raison) throw new Error(raison);
    const rival = rivalites.mieuxPlace(m, o);
    Object.assign(o, { enchere: { id: rival.id, montant: rival.montant }, encheres: (o.encheres ?? 0) + 1 });
    Object.assign(o, { statut: 'contre', accord: false, echeance: ajouterJours(m.date, 10) });
    programmer(m, o);
    trace(m, o, 'nous', {
      texte: `Nous signalons l’offre de ${m.clubs.get(rival.clubId).nom}`,
      montant: rival.montant,
    });
    return;
  }
  if (choix === 'refuser') {
    libererReserve(m, o);
    o.statut = 'refusee';
    trace(m, o, 'nous', { texte: 'Offre refusée' });
    retenir(m, o);
  } else if (choix === 'modifier') {
    const c = conditions(x, o);
    if (recue) {
      if (o.statut !== 'attente') throw new Error('Le club n’a pas encore répondu.');
      /* contre-proposition complète : le club extérieur répond dans les jours qui suivent */
      Object.assign(o, { demande: c.montant, voulu: c, statut: 'contre', accord: false, tour: o.tour + 1 });
      programmer(m, o);
      o.echeance = ajouterJours(m.date, 10);
      trace(m, o, 'nous', { texte: 'Contre-proposition', ...resumer(c) });
      return;
    }
    if (c.montant > disponible(f) + o.reserve) throw new Error(RAISONS.budget);
    const limite = o.type === 'Achat' && !o.delegue ? refusAchat(m, c.montant) : null;
    if (limite) throw new Error(limite);
    exigerCouverture(m, c.montant, c.clauses, o.reserve);
    libererReserve(m, o);
    reserver(f, c.montant);
    /* une offre corrigée avant la réponse ne compte pas comme un nouveau tour */
    Object.assign(o, {
      ...c,
      statut: 'attente',
      reserve: c.montant,
      tour: o.statut === 'contre' ? o.tour + 1 : o.tour,
    });
    programmer(m, o);
    o.echeance = ajouterJours(m.date, 10);
    trace(m, o, 'nous', resumer(o));
  } else if (choix === 'accepter') {
    if (recue) return vendre(m, o);
    if (o.statut !== 'contre') throw new Error('Le club n’a pas encore répondu.');
    if (o.contre > disponible(f) + o.reserve) throw new Error(RAISONS.budget);
    const limite = o.type === 'Achat' && !o.delegue ? refusAchat(m, o.contre) : null;
    if (limite) throw new Error(limite);
    exigerCouverture(m, o.contre, o.contreClauses ?? o.clauses, o.reserve);
    libererReserve(m, o);
    reserver(f, o.contre);
    Object.assign(o, { montant: o.contre, reserve: o.contre, statut: 'acceptee', etape: 'joueur' });
    if (o.contreTranches) Object.assign(o, { tranches: o.contreTranches, versements: o.contreTranches.length });
    else if (o.tranches && o.tranches.reduce((t, v) => t + v, 0) !== o.montant) o.tranches = null;
    if (o.contreClauses) Object.assign(o, { clauses: o.contreClauses, bonus: total(o.contreClauses) });
    if (o.optionDemandee) o.option = o.optionDemandee;
    o.echeance = ajouterJours(m.date, 10);
    trace(m, o, 'nous', { texte: 'Accord donné' });
  } else throw new Error('Réponse inconnue.');
}
/** L'humain accepte de vendre : le joueur doit encore dire oui à son futur club. */
function vendre(m, o) {
  if (o.statut !== 'attente') throw new Error('Le club n’a pas encore répondu.');
  if (o.type.startsWith('Prêt')) return laisserPartir(m, o);
  const j = m.joueurs.get(o.joueurId),
    limite = refusVente(m, j);
  if (limite) throw new Error(limite);
  const c = m.clubs.get(o.clubId),
    statut = statutPour(m, j, c.id),
    salaire = arrondirMontant(salaireAttendu(m, j, c.id) * 1.15),
    avis = avisDuJoueur(m, j, c.id, { statut, salaire }),
    montant = o.montant;
  if (avis.reponse === 'non') {
    trace(m, o, 'nous', { texte: 'Accord donné' });
    libererReserve(m, o);
    o.statut = 'refusee';
    trace(m, o, 'joueur', { texte: `${j.nom} préfère rester. ${avis.motif}` });
    retenir(m, o, true);
    return;
  }
  const op = {
    ...{ id: `op-${o.id}`, type: 'achat', joueurId: j.id, de: m.moi, vers: c.id, montant, statut },
    ...{ salaire: avis.salaire ?? salaire, duree: ageDe(j, m.date) > 31 ? 2 : 4, reserve: o.reserve },
    ...{ versements: o.versements ?? 1, tranches: o.tranches ?? null, bonus: bonusDe(o), revente: o.revente ?? 0 },
  };
  const refus = m.appliquer(op);
  if (refus.length) throw new Error(refus.map(dire).join(' '));
  trace(m, o, 'nous', { texte: 'Accord donné' });
  o.reserve = 0;
  o.statut = 'terminee';
  o.etape = 'arrive';
  /* les autres clubs l'apprennent tout de suite */
  for (const x of m.dossiers)
    if (x !== o && x.sens === 'recue' && x.joueurId === j.id && actif(x)) {
      libererReserve(m, x);
      x.statut = 'expiree';
      trace(m, x, 'eux', { texte: `Le joueur part à ${c.nom}` });
    }
}

/** L'humain accepte une demande de prêt. */
function laisserPartir(m, o) {
  const j = m.joueurs.get(o.joueurId),
    refus = m.appliquer({
      ...{ id: `op-${o.id}`, type: 'pret', joueurId: j.id, de: m.moi, vers: o.clubId, montant: o.montant },
      ...{ salaire: j.contrat?.salaire ?? 0, part: (o.part ?? 50) / 100, option: o.option || null, reserve: o.reserve },
      ...{ finPret: m.finSaison(), statut: statutPour(m, j, o.clubId), rappel: true },
    });
  if (refus.length) throw new Error(refus.map(dire).join(' '));
  trace(m, o, 'nous', { texte: 'Prêt accepté' });
  Object.assign(o, { reserve: 0, statut: 'terminee', etape: 'arrive' });
}
/**
 * Un joueur intransférable : ses offres ordinaires sont refusées et les suivantes ne nous parviennent plus. Une clause de
 * départ garde toute sa force. Recommencer rouvre la porte.
 */
export function declarerIntransferable(m, joueurId, oui) {
  const j = m.joueurs.get(joueurId);
  if (j?.clubId !== m.moi) throw new Error('Ce joueur n’est pas dans votre club.');
  j.intransferable = oui;
  if (!oui) return;
  j.liste = false;
  j.motifListe = null;
  for (const o of m.dossiers)
    if (
      o.sens === 'recue' &&
      o.joueurId === joueurId &&
      actif(o) &&
      !(j.contrat?.clause && o.montant >= j.contrat.clause)
    ) {
      libererReserve(m, o);
      o.statut = 'refusee';
      trace(m, o, 'nous', { texte: 'Joueur déclaré intransférable' });
    }
}

/* ---------- Le contrat du joueur ---------- */
/** Raisons d'un refus de contrat, ou null. */
export function refusContrat(m, joueurId, offreId) {
  const j = m.joueurs.get(joueurId);
  if (offreId) {
    const o = m.dossiers.find((x) => x.id === offreId);
    if (o?.joueurId !== joueurId || o.statut !== 'acceptee') return 'L’accord avec le club n’est plus valable.';
    return o.echeance < m.date ? 'Cette offre a expiré.' : null;
  }
  if (!m.moi || j?.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
  if (j.pret) return 'Son contrat dépend du club qui le prête.';
  const p = m.pourparlers[joueurId],
    n = p?.bloque ? joursEntre(m.date, p.bloque) : 0;
  if (n > 0)
    return `Il ne veut plus parler de son contrat pour l’instant. Réessayez dans ${n} jour${n > 1 ? 's' : ''}.`;
  return null;
}
/** Contrat que le joueur signerait vraiment : sa contre-proposition est toujours acceptable telle quelle. */
function contreDuJoueur(m, j, x, avis) {
  const duree = Math.abs(x.duree - dureeVoulue(m, j)) > 1 ? dureeVoulue(m, j) : x.duree,
    autres = equivalent(j, { ...x, salaire: 0 });
  let vise = avis.salaire ?? salaireAttendu(m, j, m.moi);
  for (let k = 0; k < 8; k++) {
    const salaire = arrondirMontant(Math.max(1_000_000, vise - autres)),
      a = avisDuJoueur(m, j, m.moi, { ...x, duree, salaire });
    if (a.reponse === 'oui') return { salaire, duree };
    vise = Math.max(vise * 1.03, a.salaire ?? 0);
  }
  return { salaire: arrondirMontant(vise), duree };
}
/**
 * Proposition de contrat. Avec `offreId`, elle conclut une arrivée ; sans, c'est une prolongation. `primes` : signature,
 * fidelite, buts, passes, titres. Rend { accord, contre?, motif, arrivee?, refus?, reste? }.
 */
export function contracter(m, { joueurId, offreId = null, ...x }) {
  const non = refusContrat(m, joueurId, offreId);
  if (non) throw new Error(non);
  const j = m.joueurs.get(joueurId),
    o = offreId ? m.dossiers.find((y) => y.id === offreId) : null,
    pret = Boolean(o?.type.startsWith('Prêt')),
    s = x.statut || (offreId ? statutPour(m, j, m.moi) : (j.contrat?.statut ?? statutPour(m, j, m.moi))),
    primes = pret ? {} : lirePrimes(x.primes),
    { duree, prime = 0, clause = null } = x,
    salaire = pret ? (j.contrat?.salaire ?? x.salaire) : x.salaire;
  for (const v of [salaire, prime, clause ?? 0])
    if (!Number.isSafeInteger(v) || v < 0) throw new Error(RAISONS.montant);
  const offre = { statut: s, salaire, prime, primes, clause: pret ? null : clause, ...(pret ? {} : { duree }) },
    suivi = o ? (o.contrat ??= { tours: 0 }) : (m.pourparlers[joueurId] ??= { tours: 0 }),
    vaut = equivalent(j, offre),
    avis = avisDuJoueur(m, j, m.moi, offre);
  if (avis.reponse !== 'oui' && !(pret && avis.reponse === 'contre')) {
    /* quelques échanges, puis il se lasse ; une offre qui recule le lasse plus vite */
    suivi.tours += vaut <= (suivi.refuse ?? 0) ? 2 : 1;
    suivi.refuse = Math.max(suivi.refuse ?? 0, vaut);
    const reste = 5 - suivi.tours,
      ferme = avis.reponse === 'non' || reste <= 0,
      motif = avis.reponse !== 'non' && reste <= 0 ? 'Il met fin aux discussions.' : avis.motif;
    if (o) trace(m, o, 'joueur', { texte: motif });
    if (ferme && o) {
      libererReserve(m, o);
      o.statut = 'refusee';
      return { accord: false, refus: true, motif };
    }
    if (reste <= 0) {
      m.pourparlers[joueurId] = { tours: 0, bloque: ajouterJours(m.date, PAUSE_CONTRAT) };
      return { accord: false, refus: true, motif };
    }
    return { accord: false, motif, reste, contre: { ...contreDuJoueur(m, j, offre, avis), prime, primes } };
  }
  if (!offreId) {
    const refus = m.appliquer({
      ...{ id: `op-${m.date}-${j.id}-${vaut}-${duree}-prolongation`, type: 'prolongation', joueurId, de: m.moi },
      ...{ vers: m.moi, montant: 0, salaire, duree, prime, primes, statut: s, clause },
    });
    if (refus.length) throw new Error(refus.map(dire).join(' '));
    delete m.pourparlers[joueurId];
    return { accord: true, motif: 'Il signe son nouveau contrat.' };
  }
  const enCours = o.type === 'Libre' && j.clubId,
    op = {
      ...{ id: `op-${o.id}`, type: pret ? 'pret' : o.type === 'Libre' && !j.clubId ? 'libre' : 'achat', joueurId },
      ...{ de: j.clubId, vers: m.moi, montant: o.montant, salaire, duree, prime, primes, statut: s, clause },
      ...{ versements: o.versements, tranches: o.tranches ?? null, bonus: bonusDe(o), revente: o.revente ?? 0 },
      ...(pret
        ? {
            ...{ part: (o.part ?? 50) / 100, option: o.option || null, obligation: o.type === 'Prêt avec obligation' },
            ...{ condition: o.condition || 0, duree: undefined, bonus: {}, revente: 0 },
          }
        : {}),
    },
    arrivee = enCours ? ajouterJours(j.contrat.fin, 1) : null;
  if (enCours) {
    /* engagement avant la fin du contrat : l'arrivée attend son terme, sans indemnité */
    const r = m.differer({ ...op, type: 'libre', montant: 0, bonus: {}, revente: 0, libre: true }, arrivee);
    if (r.length) throw new Error(r.map(dire).join(' '));
  } else if (j.clubId && !ouvert(m.date, m.marcheDe(m.moi))) {
    const garde = o.reserve;
    libererReserve(m, o);
    const quand = m.horizon(m.moi).ouverture,
      donne = o.echangeId && m.joueurs.get(o.echangeId),
      /* la contrepartie voyage avec l'accord : les deux mouvements auront lieu ensemble, ou aucun */
      r = m.differer(donne ? { ...op, contrepartie: contrepartieDe(m, o, donne, j.clubId) } : op, quand);
    if (o.echangeId && !donne) r.push('joueur');
    if (r.length) {
      if (reserver(m.clubs.get(m.moi).fin, garde)) o.reserve = garde;
      throw new Error(r.map(dire).join(' '));
    }
    o.statut = 'terminee';
    o.etape = 'attente';
    o.arrivee = quand;
    trace(m, o, 'joueur', { texte: 'Contrat signé, arrivée à l’ouverture du marché' });
    return { accord: true, motif: avis.motif, arrivee: quand };
  } else {
    const essai = controler({ ...op, reserve: o.reserve }, m);
    if (essai.length) throw new Error(essai.map(dire).join(' '));
    const de = j.clubId,
      donne = o.echangeId && m.joueurs.get(o.echangeId),
      contrepartie = donne && contrepartieDe(m, o, donne, de);
    if (o.echangeId && !donne) throw new Error('Échange impossible : le joueur proposé n’est plus là.');
    /* les deux mouvements passent ensemble, ou aucun */
    if (contrepartie) {
      const bloque = controler(contrepartie, m);
      if (bloque.length) throw new Error(`Échange impossible. ${bloque.map(dire).join(' ')}`);
    }
    m.appliquer({ ...op, reserve: o.reserve });
    if (contrepartie) m.appliquer(contrepartie);
    o.reserve = 0;
  }
  o.statut = 'terminee';
  o.etape = arrivee ? 'attente' : 'arrive';
  o.arrivee = arrivee;
  trace(m, o, 'joueur', { texte: arrivee ? 'Contrat signé, arrivée à la fin de son contrat actuel' : 'Contrat signé' });
  return { accord: true, motif: avis.motif, arrivee };
}

/* ---------- Le temps ---------- */
/** Offres périmées et réponses arrivées à échéance. */
function traiter(m) {
  for (const o of m.dossiers) {
    if (!actif(o)) continue;
    const j = m.joueurs.get(o.joueurId),
      parti = o.sens === 'envoyee' ? (j.clubId ?? null) !== (o.clubId ?? null) : j.clubId !== m.moi;
    if (o.echeance < m.date || parti || j.retraite) {
      libererReserve(m, o);
      if (o.etape === 'club') retenir(m, o);
      if (o.sens === 'recue' && o.accord && o.type === 'Achat' && !parti) vie.venteManquee(m, o);
      o.statut = 'expiree';
      trace(m, o, 'eux', { texte: parti ? 'Le joueur a changé de club' : 'Délai dépassé' });
      continue;
    }
    if (o.statut === 'suspendue') continue;
    if (o.reponseLe === m.date && o.reponseA && (m.heure ?? PREMIERE_HEURE) < o.reponseA) continue;
    if (o.reponseLe ? m.date < o.reponseLe : joursEntre(o.historique.at(-1).date, m.date) < 1) continue;
    if (o.sens === 'recue' && o.statut === 'contre') {
      jugerDemande(m, o);
      vie.reponse(m, o);
    } else if (o.sens === 'envoyee' && o.statut === 'attente') {
      const a = jugerOffre(m, o);
      o.motif = a.motif;
      if (a.reponse === 'oui') {
        Object.assign(o, { statut: 'acceptee', etape: 'joueur', echeance: ajouterJours(m.date, 10) });
        trace(m, o, 'eux', { texte: `Accord : ${a.motif}` });
      } else if (a.reponse === 'contre') {
        Object.assign(o, {
          ...{ statut: 'contre', contre: a.contre, contreClauses: a.contreClauses ?? null },
          contreTranches: a.contreTranches ?? null,
          ...{ optionDemandee: a.option ?? null, echeance: ajouterJours(m.date, 8) },
        });
        trace(m, o, 'eux', {
          texte: a.motif,
          montant: a.contre,
          ...(a.contreClauses ? { bonus: total(a.contreClauses) } : {}),
          ...(a.contreTranches ? { versements: a.contreTranches.length, tranches: a.contreTranches } : {}),
        });
      } else {
        libererReserve(m, o);
        o.statut = 'refusee';
        trace(m, o, 'eux', { texte: a.motif });
        retenir(m, o, Boolean(a.rupture));
        if (rivalites.concurrentConclut(m, o)) o.motif = `Il a signé à ${m.clubs.get(o.rival.clubId).nom}.`;
      }
      vie.reponse(m, o);
    }
  }
}
/**
 * Avance d'un cran le dernier jour du marché. Rend faux quand la journée est finie. Les clubs qui surveillent un joueur
 * à vendre peuvent encore se décider.
 */
export function avancerHeure(m) {
  if (!dernierJour(m)) return false;
  const h = heureSuivante(m.heure);
  if (!h) return false;
  m.heure = h;
  traiter(m);
  solliciter(m, h);
  return true;
}
/** Chaque matin : réponses des clubs, offres périmées, puis clubs qui reviennent à la charge. */
export function jour(m) {
  m.heure = dernierJour(m) ? PREMIERE_HEURE : null;
  traiter(m);
  relancer(m);
  const demande = m.moi && prets.solliciter(m);
  if (demande) recevoirPret(m, demande);
  /* les dossiers clos depuis plus d'un an s'effacent, les vieux souvenirs aussi */
  if (m.dossiers.length > 80) m.dossiers = m.dossiers.filter((o, i) => actif(o) || i < 60);
  if (m.date.endsWith('-01')) {
    for (const [k, x] of Object.entries(m.memoires)) if (joursEntre(x.date, m.date) > 200) delete m.memoires[k];
    for (const [k, x] of Object.entries(m.pourparlers)) if (x.bloque && x.bloque < m.date) delete m.pourparlers[k];
  }
}
/** Un joueur qui arrête : ses dossiers se ferment, les sommes réservées sont rendues, les accords à venir tombent. */
export function fermerPour(m, joueurId) {
  for (const o of m.dossiers)
    if (o.joueurId === joueurId && actif(o)) {
      libererReserve(m, o);
      o.statut = 'expiree';
      trace(m, o, 'joueur', { texte: 'Le joueur met fin à sa carrière' });
    }
  for (const f of m.futurs.filter((x) => x.joueurId === joueurId || x.contrepartie?.joueurId === joueurId)) {
    liberer(m.clubs.get(f.vers).fin, f.reserve);
    m.futurs.splice(m.futurs.indexOf(f), 1);
  }
}
/** Un club éconduit peut revenir une fois, deux à cinq semaines plus tard, avec un effort. */
function relancer(m) {
  if (!m.moi || !m.horizon(m.moi).ouvert) return;
  for (const [k, x] of Object.entries(m.memoires)) {
    const [sens, joueurId, clubId] = k.split('|');
    if (sens !== 'recue' || x.relance !== 1 || !x.max) continue;
    if (joursEntre(x.date, m.date) < 14 + sort(m, 21, k, x.date)) continue;
    x.relance = 2;
    const j = m.joueurs.get(joueurId),
      c = m.clubs.get(clubId);
    if (sort(m, 100, k, x.date, 'retour') >= 45 || j?.clubId !== m.moi || j.pret || !c?.ligue) continue;
    if (dossierDe(m, joueurId, 'recue')?.clubId === clubId || !m.horizon(clubId).ouvert) continue;
    const montant = Math.min(disponible(c.fin), arrondirMontant(Math.max(x.montant * 1.06, x.max * 0.94)));
    if (montant > x.montant) recevoir(m, j, c, montant, { max: Math.round(x.max * 1.05) });
  }
}

/* ---------- Nos joueurs en prêt ---------- */
/** Clubs prêts à accueillir un de nos joueurs aux conditions habituelles, le meilleur projet d'abord. */
export function destinations(m, joueurId, n = 3) {
  const j = m.joueurs.get(joueurId);
  if (!m.moi || j?.clubId !== m.moi || j.pret) return [];
  return [...m.clubs.values()]
    .filter((c) => c.ligue && c.id !== m.moi && m.horizon(c.id).ouvert && Math.abs(c.niveau - j.moy) <= 8)
    .map((c) => ({ clubId: c.id, statut: statutPour(m, j, c.id), note: prets.avisPreteur(m, j, c, { accueil: 50 }) }))
    .filter((x) => !['profondeur', 'pari', 'espoir'].includes(x.statut))
    .sort((a, b) => b.note - a.note || (a.clubId < b.clubId ? -1 : 1))
    .filter((x) => !controler(operationPret(m, j, x), m).length)
    .filter((x) => prets.repondreProposition(m, j, m.clubs.get(x.clubId), { accueil: 50, frais: 0 }).reponse !== 'non')
    .slice(0, n)
    .map(({ clubId, statut }) => ({ clubId, statut, ...prets.pourquoi(m, j, m.clubs.get(clubId)) }));
}
const operationPret = (m, j, { clubId, statut, accueil = 50, frais = 0, option = 0 }) => ({
  ...{
    id: `op-${m.date}-${j.id}-${clubId}-pret`,
    type: 'pret',
    joueurId: j.id,
    de: m.moi,
    vers: clubId,
    montant: frais,
  },
  ...{
    salaire: j.contrat?.salaire ?? 0,
    part: accueil / 100,
    option: option || null,
    finPret: m.finSaison(),
    statut,
    rappel: true,
  },
});
/** Propose un joueur à un club précis. Rend { accord, motif, contre? } ; rien ne bouge sans accord. */
export function preter(m, joueurId, clubId, { part = 50, montant = 0, option = 0 } = {}) {
  const j = m.joueurs.get(joueurId),
    c = m.clubs.get(clubId);
  if (j?.clubId !== m.moi || j.pret || !c?.ligue || clubId === m.moi || !m.horizon(clubId).ouvert)
    throw new Error('Ce club ne peut pas accueillir le joueur aujourd’hui.');
  if (!prets.PARTS.includes(part)) throw new Error('Cette part du salaire n’est pas proposée.');
  for (const v of [montant, option]) if (!Number.isSafeInteger(v) || v < 0) throw new Error(RAISONS.montant);
  const deja = m.memoires[`pret|${joueurId}|${clubId}`];
  if (deja && joursEntre(deja.date, m.date) < 10 && !deja.contre)
    throw new Error('Ce club a déjà répondu non ces derniers jours.');
  const r = prets.repondreProposition(m, j, c, { accueil: part, frais: montant });
  if (r.reponse !== 'oui') {
    m.memoires[`pret|${joueurId}|${clubId}`] = { date: m.date, contre: r.reponse === 'contre' };
    return {
      accord: false,
      motif: r.motif,
      ...(r.reponse === 'contre' ? { contre: { part: r.accueil, montant: r.frais } } : {}),
    };
  }
  const refus = m.appliquer(
    operationPret(m, j, { clubId, statut: statutPour(m, j, clubId), accueil: part, frais: montant, option }),
  );
  if (refus.length) throw new Error(refus.map(dire).join(' '));
  j.motifListe = null;
  return { accord: true, motif: r.motif };
}
/** Rappel d'un joueur prêté, pendant une période d'ouverture. */
export function refusRappel(m, joueurId) {
  const j = m.joueurs.get(joueurId);
  if (!j?.pret || j.proprietaireId !== m.moi) return 'Ce joueur n’est pas prêté par votre club.';
  if (!j.pret.rappel) return 'Son prêt ne prévoit pas de rappel.';
  if (!ouvert(m.date, m.marcheDe(m.moi))) return RAISONS.ferme;
  return m.resteAlignable(j.clubId, j.id) ? null : RAISONS.minimum;
}
/** Levée de l'option d'achat d'un joueur prêté chez nous : jusqu'à la fin du prêt, au montant convenu. */
export function refusOption(m, joueurId) {
  const j = m.joueurs.get(joueurId);
  if (!m.moi || j?.clubId !== m.moi || !j.pret) return 'Ce joueur n’est pas prêté à votre club.';
  if (!j.pret.option) return 'Son prêt ne comporte pas d’option d’achat.';
  if (j.pret.fin < m.date) return 'La date limite de l’option est passée.';
  const fin = m.clubs.get(m.moi).fin,
    salaire = j.contrat?.salaire ?? 0;
  if (disponible(fin) < j.pret.option) return RAISONS.budget;
  return m.masse(m.moi) + salaire * (1 - (j.pret.part ?? 1)) > plafondAutorise(m, m.moi) ? RAISONS.salaire : null;
}
export function leverOption(m, joueurId) {
  const non = refusOption(m, joueurId);
  if (non) throw new Error(non);
  const j = m.joueurs.get(joueurId),
    chez = j.clubId,
    pret = j.pret,
    proprietaire = j.proprietaireId;
  m.rendre(j);
  const refus = m.appliquer({
    ...{ id: `op-${m.date}-${chez}-${j.id}-option`, type: 'achat', joueurId: j.id, de: proprietaire, vers: chez },
    ...{ montant: pret.option, salaire: j.contrat?.salaire ?? 0, duree: 3, fin: true, horsPeriode: true },
  });
  if (!refus.length) return;
  /* refus inattendu : le prêt reprend tel qu'il était */
  m.deplacer(j, chez);
  j.pret = pret;
  m.listePrets = null;
  throw new Error(RAISONS[refus[0]] ?? 'L’option ne peut pas être levée.');
}
export function rappeler(m, joueurId) {
  const non = refusRappel(m, joueurId);
  if (non) throw new Error(non);
  m.rendre(m.joueurs.get(joueurId));
}
