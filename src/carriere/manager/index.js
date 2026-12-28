/**
 * La carrière du manager, d'un club à l'autre : ouverture, passage des jours, arrivée et départ. Ce fichier relie les
 * modules du dossier au monde ; `m.carriere` porte tout ce qui se sauvegarde. Aucun accès à la page.
 */
import { creerCoach } from '../../tactique/coach.js';
import * as banc from '../banc.js';
import { siegeDe } from '../confiance.js';
import { changerJoueur } from '../presse/relations.js';
import * as agent from './agent.js';
import * as compte from './compte.js';
import * as contrat from './contrat.js';
import * as eligibilite from './eligibilite.js';
import * as emplois from './emplois.js';
import * as engagements from './engagements.js';
import * as etudes from './etudes.js';
import * as libre from './libre.js';
import * as parcours from './parcours.js';
import * as patrimoine from './patrimoine.js';
import * as personne from './personne.js';
import * as K from './reglages.js';
import * as reputation from './reputation.js';

/** Relit l'état sauvegardé. Une version future ou un état abîmé arrête l'ouverture : l'original reste intact. */
export function lireCarriere(etat) {
  if (!etat) return null;
  if (etat.version > K.VERSION_CARRIERE) throw new Error('Cette carrière vient d’une version plus récente du jeu.');
  if (!Number.isSafeInteger(etat.compte?.solde) || etat.compte.solde < 0)
    throw new Error('Sauvegarde endommagée : le compte du manager est illisible.');
  return structuredClone(etat);
}
/**
 * Prépare la carrière une seule fois. `p` : manager décrit à la création. `ancienne` : sauvegarde d'avant cette version ;
 * elle garde club, contrat, parcours et réputation, et le salaire se paie à partir d'aujourd'hui, jamais avant.
 */
export function ouvrir(m, p, ancienne) {
  /* une sauvegarde d'avant les diplômes obligatoires : la liste des petits clubs se fige à l'ouverture */
  if (m.carriere) return eligibilite.figer(m);
  const moi = personne.identite(m, p),
    argent = ancienne ? null : patrimoine.lireDepart(p),
    c = m.clubs.get(m.moi),
    /* une ancienne carrière n'a pas de profil au sens d'aujourd'hui : rien ne doit la changer */
    o = ancienne ? null : K.ORIGINES[moi.origine];
  if (!o) Object.assign(moi, { origine: null, diplome: 'A' });
  const egal = K.borner((banc.reputationDeDepart(m) - 62) * 4, 2, 98),
    pays = c?.pays ?? moi.pays;
  m.carriere = {
    ...{ version: K.VERSION_CARRIERE, compteur: 0, personne: moi, competences: personne.competencesDe(moi) },
    reputation: o
      ? reputation.reputationNeuve({ ...o.reputation, formateur: o.formateur }, pays)
      : reputation.reputationEgale(egal, pays, { medias: m.presse.medias, supporters: m.presse.supporters }),
    /* le montant choisi remplace la suggestion du profil, zéro compris ; une ancienne carrière ne reçoit rien */
    compte: compte.compteNeuf(m.date, argent?.montant ?? o?.epargne ?? 0),
    patrimoine: ancienne ? null : { montant: argent?.montant ?? o?.epargne ?? 0, date: m.date },
    ...{ agent: null, etudes: { enCours: [], finies: [], demande: null }, emplois: [], mandats: [], engagements: [] },
    ...{
      carnet: {},
      activites: {},
      pause: null,
      integration: 100,
      dernierSalaire: null,
      renegocie: null,
      bourse: null,
    },
  };
  eligibilite.figer(m);
  if (argent?.train) m.carriere.compte.train = argent.train;
  if (ancienne) reprendre(m);
  /* sans club dès le départ : la recherche commence aujourd'hui, avec le même filet que les autres */
  if (!m.moi && (p || ancienne) && m.defi?.statut !== 'encours') m.poste.libreDepuis ??= m.date;
  if (o && !m.moi) m.poste.coach ??= coachDe(m, moi, o);
}
function coachDe(m, moi, o) {
  const style = K.PHILOSOPHIES[moi.philosophie]?.[1];
  return {
    ...creerCoach('moi'),
    ...(style ?? {}),
    ...(moi.formation ? { formation: moi.formation } : {}),
    ...(o ? { grade: o.grade } : {}),
  };
}
/** Contrat en cours d'une ancienne sauvegarde : complété sans rien changer à ses conditions. */
function reprendre(m) {
  const k = m.poste.contrat,
    c = m.clubs.get(k?.clubId);
  if (!k || !c) return;
  completer(m, k);
  k.payeJusque = m.date;
  const s = siegeDe(m, c);
  parcours.ouvrir(m, k, { entree: 'Avant cette version', acquis: { v: s.v, n: s.n, d: s.d } });
}
function completer(m, k) {
  k.id ??= `ctr-${k.clubId}-${k.debut}`;
  k.reference ??= k.salaire;
  k.payeJusque ??= k.debut;
}
/** Un contrat vient d'être signé. `offre` : conditions négociées, ou null pour un contrat ordinaire. */
export function signer(m, c, { offre = null, entree }) {
  if (!m.carriere) return;
  const k = m.poste.contrat;
  if (offre) {
    const { ans, salaire, reference, primes, indemniteMois, preavis, prolongation, pouvoirs } = offre,
      an = +m.date.slice(0, 4) + (m.date.slice(5) >= '05-01' ? 1 : 0);
    Object.assign(k, { salaire, reference, primes, indemniteMois, preavis, prolongation, pouvoirs });
    k.fin = `${an + ans - 1}-06-30`;
  }
  completer(m, k);
  parcours.ouvrir(m, k, { entree });
  m.carriere.pause = null;
}
/** Premier jour dans un vestiaire : le nom, le leadership et la langue décident de l'accueil. */
export function prendreFonction(m) {
  const c = m.clubs.get(m.moi);
  personne.arriver(m, c.pays);
  const nom = (reputation.lire(m, 'joueurs') - 45) / 18,
    poids = K.borner(nom + personne.ecart(m, 'leadership') * 2, -2.5, 4);
  for (const j of m.effectif(m.moi))
    if (['icone', 'pilier'].includes(j.contrat?.statut)) changerJoueur(m, j.id, K.arrondi(poids));
  /* supporters et médias accueillent un nom, puis jugent les matchs */
  for (const [k, n] of [
    ['supporters', 55],
    ['medias', 50],
  ])
    m.presse[k] = K.arrondi(K.borner(m.presse[k] * 0.4 + 0.6 * (n + (reputation.lire(m, k) - 45) * 0.2)));
  libre.reprendreCarnet(m);
}
/** Le manager quitte son club, quelle qu'en soit la raison. À appeler avant de vider le contrat. Rend l'indemnité brute. */
export function partir(m, motif) {
  if (!m.carriere) return 0;
  const c = m.clubs.get(m.moi);
  /* un championnat achevé est jugé avant le départ, sinon titre et prime seraient perdus */
  parcours.trophees(m);
  parcours.bilanDeSaison(m);
  parcours.noterDepart(m, c, motif);
  const v = contrat.liquider(m, motif);
  etudes.quitterClub(m, motif);
  m.carriere.dernierSalaire = m.poste.contrat?.salaire ?? null;
  parcours.fermer(m, motif);
  engagements.clore(m, c.id);
  return v;
}
export function jour(m) {
  if (!m.carriere) return;
  parcours.trophees(m);
  engagements.jour(m);
  etudes.jour(m);
  emplois.jour(m);
  libre.jour(m);
  if (m.date.endsWith('-01')) {
    compte.cloturer(m, (mois, part) => agent.facturer(m, mois, part));
    reputation.vieillir(m);
  }
  agent.jour(m);
  if (new Date(`${m.date}T00:00:00Z`).getUTCDay() === 1) {
    personne.integrer(m);
    if (m.moi && Object.keys(m.suivis).length >= 3) personne.gagner(m, 'recrutement', 0.12);
  }
}
/** Lue par l'écran : dates utiles à venir, pour savoir jusqu'où avancer. */
export function echeances(m) {
  const c = m.carriere;
  return [
    ...emplois
      .ouverts(m)
      .map((d) => [d.echeance, `${emplois.ETAPES[d.etape]} : ${m.clubs.get(d.clubId).nom}`, `emplois/${d.id}`]),
    ...c.etudes.enCours.map((x) => [x.fin, `Fin : ${etudes.catalogue[x.id].nom}`, 'professionnel?onglet=formations']),
    ...(c.agent ? [[c.agent.fin, 'Fin du contrat d’agent', 'professionnel?onglet=agent']] : []),
    ...(c.pause ? [[c.pause.jusque, 'Fin de la pause', 'emplois']] : []),
    ...c.engagements
      .filter((e) => e.etat === 'encours')
      .map((e) => [e.echeance, engagements.texteDe(e), 'professionnel?onglet=parcours']),
    ...(m.poste.contrat ? [[m.poste.contrat.fin, 'Fin de votre contrat', 'professionnel']] : []),
  ].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
export * as agent from './agent.js';
export * as compte from './compte.js';
export * as contrat from './contrat.js';
export * as eligibilite from './eligibilite.js';
export * as emplois from './emplois.js';
export * as engagements from './engagements.js';
export * as etudes from './etudes.js';
export * as libre from './libre.js';
export * as parcours from './parcours.js';
export * as patrimoine from './patrimoine.js';
export * as personne from './personne.js';
export * as reputation from './reputation.js';
