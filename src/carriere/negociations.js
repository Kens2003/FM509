/**
 * Les négociations du joueur humain, offre par offre. Trois échanges au plus avec le club, puis le joueur décide.
 * Étapes : interet, club, joueur, signe, attente, arrive ; ou refus, retrait, expiration. Montants en centimes.
 * Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { disponible, liberer, reserver } from './finances.js';
import { ageDe } from './joueurs.js';
import { avisDuJoueur, avisDuVendeur, noterPret, prixDemande, salaireAttendu, statutPour } from './marche.js';
import { RAISONS, controler, ouvert, peutPreSigner } from './regles.js';
import * as vie from './vie.js';

export const TYPES_OFFRE = ['Achat', 'Prêt', 'Prêt avec option', 'Prêt avec obligation'];
export const ACTIFS = ['attente', 'contre', 'acceptee'];
export const actif = (o) => ACTIFS.includes(o.statut);
const dire = (r) => RAISONS[r] ?? r;
const trace = (m, o, par, x) => o.historique.push({ date: m.date, par, ...x });
const libererReserve = (m, o) => {
  if (o.reserve) liberer(m.clubs.get(o.sens === 'recue' ? o.clubId : m.moi).fin, o.reserve);
  o.reserve = 0;
};
export const dossierDe = (m, joueurId, sens = 'envoyee') =>
  m.dossiers.find((o) => o.joueurId === joueurId && o.sens === sens && actif(o));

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
  return null;
}
/** Ouvre un dossier. Un joueur libre, ou en fin de contrat, se négocie directement avec lui. */
export function offrir(
  m,
  { joueurId, montant = 0, bonus = 0, type = 'Achat', option = 0, versements = 1, echangeId = null },
) {
  const non = refusOffre(m, joueurId);
  if (non) throw new Error(non);
  if (!TYPES_OFFRE.includes(type)) throw new Error('Type d’offre inconnu.');
  for (const v of [montant, bonus, option]) if (!Number.isSafeInteger(v) || v < 0) throw new Error(RAISONS.montant);
  if (![1, 2, 3].includes(versements)) throw new Error('Le paiement se fait en une à trois fois.');
  const donne = echangeId ? m.joueurs.get(echangeId) : null;
  if (echangeId && (type !== 'Achat' || donne?.clubId !== m.moi || donne.pret))
    throw new Error('Le joueur proposé en échange doit vous appartenir, pour un achat.');
  const j = m.joueurs.get(joueurId),
    direct = !j.clubId || (montant === 0 && !echangeId && type === 'Achat' && peutPreSigner(j, m.date)),
    o = {
      ...{
        id: `o${++m.compteur}`,
        sens: 'envoyee',
        joueurId,
        clubId: j.clubId,
        type: direct ? 'Libre' : type,
        montant,
      },
      ...{
        bonus,
        option,
        versements,
        date: m.date,
        echeance: ajouterJours(m.date, direct ? 10 : 6),
        tour: 1,
        reserve: 0,
      },
      ...{ statut: direct ? 'acceptee' : 'attente', etape: direct ? 'joueur' : 'club', historique: [] },
      echangeId,
    };
  if (!direct && !reserver(m.clubs.get(m.moi).fin, montant)) throw new Error(RAISONS.budget);
  o.reserve = direct ? 0 : montant;
  trace(m, o, 'nous', direct ? { texte: 'Discussion ouverte avec le joueur' } : { montant, bonus });
  m.dossiers.unshift(o);
  return o.id;
}
/** Ce que vaut, pour le vendeur, le joueur que nous donnons en échange : rien s'il refuse de le rejoindre. */
function apport(m, o) {
  const j = o.echangeId && m.joueurs.get(o.echangeId);
  if (!j || j.clubId !== m.moi) return 0;
  const a = avisDuJoueur(m, j, o.clubId, { salaire: salaireAttendu(m, j, o.clubId) });
  return a.reponse === 'non' ? 0 : arrondirMontant(prixDemande(m, j) * 0.85);
}
/** Offre d'un club du jeu pour un joueur de l'humain. */
export function recevoir(m, j, club, montant) {
  if (!reserver(club.fin, montant)) return null;
  const o = {
    ...{ id: `o${++m.compteur}`, sens: 'recue', joueurId: j.id, clubId: club.id, type: 'Achat', montant, bonus: 0 },
    ...{ date: m.date, echeance: ajouterJours(m.date, 5), tour: 1, reserve: montant, statut: 'attente', etape: 'club' },
    historique: [{ date: m.date, par: 'eux', montant, bonus: 0 }],
  };
  m.dossiers.unshift(o);
  vie.offreRecue(m, o);
  return o.id;
}
export function refusReponse(m, id) {
  const o = m.dossiers.find((x) => x.id === id);
  if (!o) return 'Cette offre n’existe plus.';
  if (o.echeance < m.date || o.statut === 'expiree') return 'Cette offre a expiré.';
  if (o.statut === 'acceptee' && o.sens === 'envoyee') return 'Le club est d’accord : reste à convaincre le joueur.';
  return ['attente', 'contre'].includes(o.statut) ? null : 'Cette offre est close.';
}
export function repondre(m, { id, choix, montant, bonus }) {
  const o = m.dossiers.find((x) => x.id === id);
  if (o && choix === 'retirer' && actif(o)) {
    libererReserve(m, o);
    o.statut = 'retiree';
    trace(m, o, 'nous', { texte: 'Retrait de la négociation' });
    return;
  }
  const non = refusReponse(m, id);
  if (non) throw new Error(non);
  const recue = o.sens === 'recue';
  if (choix === 'refuser') {
    libererReserve(m, o);
    o.statut = 'refusee';
    trace(m, o, 'nous', { texte: 'Offre refusée' });
  } else if (choix === 'modifier') {
    if (!Number.isSafeInteger(montant) || montant < 0) throw new Error(RAISONS.montant);
    if (recue) {
      /* contre-proposition : le club extérieur répond le lendemain */
      Object.assign(o, { demande: montant, statut: 'contre' });
      trace(m, o, 'nous', { texte: 'Contre-proposition', montant });
      return;
    }
    if (o.tour >= 3) throw new Error('Trois propositions ont déjà été faites : acceptez ou retirez-vous.');
    const f = m.clubs.get(m.moi).fin;
    if (montant > disponible(f) + o.reserve) throw new Error(RAISONS.budget);
    libererReserve(m, o);
    reserver(f, montant);
    Object.assign(o, { montant, bonus: bonus ?? o.bonus, statut: 'attente', reserve: montant, tour: o.tour + 1 });
    o.echeance = ajouterJours(m.date, 6);
    trace(m, o, 'nous', { montant, bonus: o.bonus });
  } else if (choix === 'accepter') {
    if (recue) return vendre(m, o);
    if (o.statut !== 'contre') throw new Error('Le club n’a pas encore répondu.');
    const f = m.clubs.get(m.moi).fin;
    if (o.contre > disponible(f) + o.reserve) throw new Error(RAISONS.budget);
    libererReserve(m, o);
    reserver(f, o.contre);
    Object.assign(o, { montant: o.contre, reserve: o.contre, statut: 'acceptee', etape: 'joueur' });
    if (o.optionDemandee) o.option = o.optionDemandee;
    o.echeance = ajouterJours(m.date, 10);
    trace(m, o, 'nous', { texte: 'Accord donné' });
  }
}
/** L'humain accepte de vendre : le joueur doit encore dire oui à son futur club. */
function vendre(m, o) {
  const j = m.joueurs.get(o.joueurId),
    c = m.clubs.get(o.clubId),
    statut = statutPour(m, j, c.id),
    salaire = arrondirMontant(salaireAttendu(m, j, c.id) * 1.05),
    avis = avisDuJoueur(m, j, c.id, { statut, salaire }),
    montant = o.montant;
  trace(m, o, 'nous', { texte: 'Accord donné' });
  if (avis.reponse === 'non') {
    libererReserve(m, o);
    o.statut = 'refusee';
    trace(m, o, 'joueur', { texte: `${j.nom} préfère rester. ${avis.motif}` });
    return;
  }
  const op = {
    ...{ id: `op-${o.id}`, type: 'achat', joueurId: j.id, de: m.moi, vers: c.id, montant, statut },
    ...{ salaire: avis.salaire ?? salaire, duree: ageDe(j, m.date) > 31 ? 2 : 4, reserve: o.reserve },
  };
  const refus = m.appliquer(op);
  if (refus.length) throw new Error(refus.map(dire).join(' '));
  o.reserve = 0;
  o.statut = 'terminee';
  o.etape = 'arrive';
}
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
  return null;
}
/**
 * Proposition de contrat. Avec `offreId`, elle conclut une arrivée ; sans, c'est une prolongation. Rend
 * { accord, contre?, motif, arrivee? }.
 */
export function contracter(m, { joueurId, salaire, duree, prime = 0, statut: promis, clause = null, offreId = null }) {
  const non = refusContrat(m, joueurId, offreId);
  if (non) throw new Error(non);
  const j = m.joueurs.get(joueurId),
    s = promis || (offreId ? statutPour(m, j, m.moi) : (j.contrat?.statut ?? statutPour(m, j, m.moi)));
  if (!offreId) {
    const avis = avisDuJoueur(m, j, m.moi, { statut: s, salaire });
    if (avis.reponse !== 'oui')
      return {
        accord: false,
        motif: avis.motif,
        contre: { salaire: avis.salaire ?? salaireAttendu(m, j, m.moi), duree, prime },
      };
    const refus = m.appliquer({
      ...{
        id: `op-${m.date}-${j.id}-${salaire}-${duree}-prolongation`,
        type: 'prolongation',
        joueurId,
        de: m.moi,
        vers: m.moi,
      },
      ...{ montant: 0, salaire, duree, prime, statut: s },
    });
    if (refus.length) throw new Error(refus.map(dire).join(' '));
    return { accord: true, motif: avis.motif };
  }
  const o = m.dossiers.find((x) => x.id === offreId),
    pret = o.type.startsWith('Prêt'),
    paye = pret ? (j.contrat?.salaire ?? salaire) : salaire,
    avis = avisDuJoueur(m, j, m.moi, { statut: s, salaire: paye });
  if (avis.reponse === 'contre' && !pret) {
    trace(m, o, 'joueur', { texte: avis.motif });
    return { accord: false, motif: avis.motif, contre: { salaire: avis.salaire, duree, prime } };
  }
  if (avis.reponse === 'non') {
    libererReserve(m, o);
    o.statut = 'refusee';
    trace(m, o, 'joueur', { texte: avis.motif });
    return {
      accord: false,
      refus: true,
      motif: avis.motif,
      contre: { salaire: avis.salaire ?? salaire, duree, prime },
    };
  }
  const enCours = o.type === 'Libre' && j.clubId,
    op = {
      ...{
        id: `op-${o.id}`,
        type: pret ? 'pret' : o.type === 'Libre' && !j.clubId ? 'libre' : 'achat',
        joueurId,
        de: j.clubId,
      },
      ...{ vers: m.moi, montant: o.montant, salaire: paye, duree, prime, statut: s, clause, versements: o.versements },
      ...(pret
        ? { part: 0.5, option: o.option || null, obligation: o.type === 'Prêt avec obligation', duree: undefined }
        : {}),
    },
    arrivee = enCours ? ajouterJours(j.contrat.fin, 1) : null;
  if (enCours) {
    /* engagement avant la fin du contrat : l'arrivée attend son terme, sans indemnité */
    const r = m.differer({ ...op, type: 'libre', montant: 0, libre: true }, arrivee);
    if (r.length) throw new Error(r.map(dire).join(' '));
  } else if (j.clubId && !ouvert(m.date, m.marcheDe(m.moi))) {
    libererReserve(m, o);
    const quand = m.horizon(m.moi).ouverture,
      r = m.differer(op, quand);
    if (r.length) throw new Error(r.map(dire).join(' '));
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
      contrepartie = donne && {
        ...{ id: `op-${o.id}-echange`, type: 'achat', joueurId: donne.id, de: m.moi, vers: de, montant: 0, duree: 3 },
        salaire: salaireAttendu(m, donne, de),
      };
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
/** Chaque matin : réponses des clubs, puis offres périmées. */
export function jour(m) {
  for (const o of m.dossiers) {
    if (!actif(o)) continue;
    const j = m.joueurs.get(o.joueurId),
      parti = o.sens === 'envoyee' ? (j.clubId ?? null) !== (o.clubId ?? null) : j.clubId !== m.moi;
    if (o.echeance < m.date || parti || j.retraite) {
      libererReserve(m, o);
      o.statut = 'expiree';
      trace(m, o, 'eux', { texte: parti ? 'Le joueur a changé de club' : 'Délai dépassé' });
      continue;
    }
    if (joursEntre(o.historique.at(-1).date, m.date) < 1) continue;
    if (o.sens === 'recue' && o.statut === 'contre') {
      const c = m.clubs.get(o.clubId),
        max = Math.min(disponible(c.fin) + o.reserve, Math.round(o.montant * 1.22));
      libererReserve(m, o);
      if (o.demande <= max) {
        reserver(c.fin, o.demande);
        Object.assign(o, {
          montant: o.demande,
          reserve: o.demande,
          statut: 'attente',
          echeance: ajouterJours(m.date, 4),
        });
        trace(m, o, 'eux', { texte: 'Votre prix est accepté', montant: o.demande });
      } else {
        o.statut = 'retiree';
        trace(m, o, 'eux', { texte: 'Le club se retire : votre prix est trop élevé' });
      }
      vie.reponse(m, o);
    } else if (o.sens === 'envoyee' && o.statut === 'attente') {
      const a = avisDuVendeur(m, j, {
        apport: apport(m, o),
        type: o.type,
        montant: o.montant,
        bonus: o.bonus,
        option: o.option,
        tour: o.tour,
      });
      o.motif = a.motif;
      if (a.reponse === 'oui') {
        Object.assign(o, { statut: 'acceptee', etape: 'joueur', echeance: ajouterJours(m.date, 10) });
        trace(m, o, 'eux', { texte: `Accord : ${a.motif}` });
      } else if (a.reponse === 'contre') {
        Object.assign(o, { statut: 'contre', contre: a.contre, optionDemandee: a.option ?? null });
        trace(m, o, 'eux', { texte: a.motif, montant: a.contre });
      } else {
        libererReserve(m, o);
        o.statut = 'refusee';
        trace(m, o, 'eux', { texte: a.motif });
      }
      vie.reponse(m, o);
    }
  }
  /* les dossiers clos depuis plus d'un an s'effacent */
  if (m.dossiers.length > 80) m.dossiers = m.dossiers.filter((o, i) => actif(o) || i < 60);
}

/* ---------- Nos joueurs en prêt ---------- */
/** Jusqu'à trois clubs prêts à accueillir un de nos joueurs, le meilleur projet d'abord. */
export function destinations(m, joueurId) {
  const j = m.joueurs.get(joueurId);
  if (!m.moi || j?.clubId !== m.moi || j.pret) return [];
  return [...m.clubs.values()]
    .filter((c) => c.ligue && c.id !== m.moi && m.horizon(c.id).ouvert && Math.abs(c.niveau - j.moy) <= 8)
    .map((c) => ({ clubId: c.id, statut: statutPour(m, j, c.id), note: noterPret(m, j, c) }))
    .filter((x) => !['profondeur', 'pari', 'espoir'].includes(x.statut))
    .sort((a, b) => b.note - a.note || (a.clubId < b.clubId ? -1 : 1))
    .filter((x) => !controler(operationPret(m, j, x), m).length)
    .slice(0, 3)
    .map(({ clubId, statut }) => ({ clubId, statut }));
}
const operationPret = (m, j, { clubId, statut }) => ({
  ...{ id: `op-${m.date}-${j.id}-${clubId}-pret`, type: 'pret', joueurId: j.id, de: m.moi, vers: clubId, montant: 0 },
  ...{ salaire: j.contrat?.salaire ?? 0, part: 0.5, finPret: m.finSaison(), statut, rappel: true },
});
export function preter(m, joueurId, clubId) {
  const d = destinations(m, joueurId).find((x) => x.clubId === clubId);
  if (!d) throw new Error('Ce club ne peut pas accueillir le joueur aujourd’hui.');
  const refus = m.appliquer(operationPret(m, m.joueurs.get(joueurId), d));
  if (refus.length) throw new Error(refus.map(dire).join(' '));
}
/** Rappel d'un joueur prêté, pendant une période d'ouverture. */
export function refusRappel(m, joueurId) {
  const j = m.joueurs.get(joueurId);
  if (!j?.pret || j.proprietaireId !== m.moi) return 'Ce joueur n’est pas prêté par votre club.';
  if (!j.pret.rappel) return 'Son prêt ne prévoit pas de rappel.';
  if (!ouvert(m.date, m.marcheDe(m.moi))) return RAISONS.ferme;
  return m.resteAlignable(j.clubId, j.id) ? null : RAISONS.minimum;
}
export function rappeler(m, joueurId) {
  const non = refusRappel(m, joueurId);
  if (non) throw new Error(non);
  m.rendre(m.joueurs.get(joueurId));
}
