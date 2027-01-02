/**
 * Avancer jusqu'à une cible : une date, le prochain match, un diplôme ou le mercato. Un seul pas pour toutes les vitesses,
 * jour après jour, sans saut ; le reste du fichier dit où l'on va, ce qui oblige à s'arrêter et ce qui mérite de l'être.
 * Rien n'est décidé à la place du manager. Aucun accès à la page.
 */
import { ajouterJours, joursEntre, lireDate } from '../donnees/services/calculAge.js';
import { attentes } from './attentes.js';
import { moisPlusTard } from './manager/patrimoine.js';
import * as K from './manager/reglages.js';
import { ALERTES_DEFAUT } from './alertes.js';
import { avancerHeure } from './negociations.js';
import { changerDeSaison, saisonFinie } from './saisons.js';

/* ---------- Un pas ---------- */
/** La saison est jouée et l'été commence : il faut ouvrir la suivante. */
export const saisonAOuvrir = (m) => saisonFinie(m) && m.date >= `${m.annee + 1}-07-01`;
/**
 * Un cran de temps, le même pour « Continuer » et pour une longue avance : une heure le dernier jour du marché, sinon une
 * journée entière. { joues, heure, saison } ; `saison` : la suivante vient de s'ouvrir d'elle-même, sans club.
 */
export function pas(m, { heures = true } = {}) {
  if (heures && !m.matchDuJour && avancerHeure(m)) return { joues: [], heure: m.heure, saison: false };
  const joues = m.jour(),
    /* sans club, il n'y a pas de bilan : la saison suivante commence d'elle-même */
    saison = !m.moi && saisonAOuvrir(m);
  if (saison) changerDeSaison(m);
  return { joues, heure: null, saison };
}

/* ---------- La cible ---------- */
/** Au-delà, une date n'est plus un projet mais une faute de frappe. */
export const ANNEES_MAX = 3;
const jourMois = (d) => d.split('-').reverse().join('/');
/** Pourquoi cette date ne peut pas être visée, ou null. Aujourd'hui est permis : il ne consomme aucun jour. */
export function refusDate(m, date) {
  const d = lireDate(date);
  if (!d?.j) return 'Cette date n’existe pas.';
  if (date < m.date) return `Cette date est passée : nous sommes le ${jourMois(m.date)}.`;
  return date > moisPlusTard(m.date, 12 * ANNEES_MAX) ? `Choisissez une date à moins de ${ANNEES_MAX} ans.` : null;
}
/** Notre équipe du moment : le club, ou la sélection. */
const equipe = (m) => m.moi ?? m.sel?.poste?.nation ?? null;
const prochainMatch = (m) =>
  equipe(m) &&
  (m.moi ? m.saison : m.sel.saison).matchs
    .filter((x) => !x.score && x.date >= m.date && [x.dom, x.ext].includes(equipe(m)))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0];
/** Le diplôme en cours, jamais un module. */
const diplomeEnCours = (m) => m.carriere?.etudes.enCours.find((x) => Object.hasOwn(K.DIPLOMES, x.id));
const SANS_CLUB = { texte: 'Voir les emplois', lien: 'emplois' };
/**
 * Toutes les destinations du menu : { id, nom, date, raison, raccourci }. `date` : arrivée prévue aujourd'hui ; `raison` :
 * pourquoi elle est fermée, avec un raccourci utile.
 */
export function destinations(m) {
  const match = prochainMatch(m),
    etude = diplomeEnCours(m),
    marche = m.moi ? m.horizon(m.moi) : null,
    ferme = (raison, raccourci) => ({ date: null, raison, raccourci });
  return [
    { id: 'jour', nom: 'Un jour', date: ajouterJours(m.date, 1), raison: null },
    { id: 'semaine', nom: 'Une semaine', date: ajouterJours(m.date, 7), raison: null },
    { id: 'mois', nom: 'Un mois', date: moisPlusTard(m.date, 1), raison: null },
    { id: 'date', nom: 'À une date précise', date: null, raison: null },
    {
      ...{ id: 'match', nom: 'Jusqu’au prochain match' },
      ...(match
        ? { date: match.date, raison: null }
        : equipe(m)
          ? ferme('Aucun match au calendrier pour le moment.', { texte: 'Voir le calendrier', lien: 'calendrier' })
          : ferme('Vous n’avez pas de club.', SANS_CLUB)),
    },
    {
      ...{ id: 'diplome', nom: 'Jusqu’au diplôme' },
      ...(etude
        ? { date: etude.fin, raison: null }
        : ferme('Aucun diplôme en cours.', {
            texte: 'Voir les formations',
            lien: 'professionnel?onglet=formations',
          })),
    },
    {
      ...{ id: 'mercato', nom: 'Jusqu’au mercato' },
      ...(marche ? { date: marche.ouverture, raison: null } : ferme('Vous n’avez pas de club.', SANS_CLUB)),
    },
  ];
}
/** Une cible neuve. Dates et durées deviennent une date fixe ; un événement garde son identité et se suit. */
export function viser(m, id, date = null) {
  const d = destinations(m).find((x) => x.id === id);
  if (!d) throw new Error('Cette destination n’existe pas.');
  if (d.raison) throw new Error(d.raison);
  const but = id === 'date' ? date : d.date,
    non = refusDate(m, but);
  if (non) throw new Error(non);
  return {
    genre: ['jour', 'semaine', 'mois'].includes(id) ? 'date' : id,
    ...{ date: but, depart: m.date, clubId: equipe(m), etat: 'cours' },
    ...(id === 'match' ? { matchId: prochainMatch(m).id } : {}),
    ...(id === 'diplome' ? { etude: diplomeEnCours(m).ref, diplome: diplomeEnCours(m).id } : {}),
    ...{ jours: 0, matchs: 0, transferts: 0, nosTransferts: 0, depenses: 0 },
    /* tout ce qui a été écrit jusqu'ici est déjà connu */
    ...{ repere: m.compteur, vus: [] },
  };
}
/** Où en est la cible aujourd'hui : { date, atteinte, impossible }. `impossible` : la raison, quand elle n'existe plus. */
export function situer(m, c) {
  const rend = (date, x = {}) => ({ date, atteinte: false, impossible: null, ...x }),
    parti = c.clubId !== equipe(m) && 'Vous avez changé de situation : cette destination ne concerne plus votre club.';
  if (c.genre === 'date') return rend(c.date, { atteinte: m.date >= c.date });
  if (c.genre === 'diplome') {
    const { enCours, finies } = m.carriere?.etudes ?? { enCours: [], finies: [] },
      x = enCours.find((y) => y.ref === c.etude);
    if (x) return rend(x.fin);
    return finies.some((y) => y.ref === c.etude)
      ? rend(m.date, { atteinte: true })
      : rend(null, { impossible: 'Cette formation n’est plus en cours : le diplôme ne peut plus arriver.' });
  }
  if (parti) return rend(null, { impossible: parti });
  if (c.genre === 'match') {
    const x = [m.saison, m.sel?.saison].flatMap((l) => l?.matchs ?? []).find((y) => y.id === c.matchId);
    if (!x) return rend(null, { impossible: 'Ce match n’est plus au calendrier.' });
    /* un match reporté change de date, pas d'identité */
    return rend(x.date, { atteinte: Boolean(x.score) || m.date >= x.date });
  }
  /* mercato : la prochaine ouverture, quelle que soit la date où elle tombe */
  return m.date >= c.date ? rend(c.date, { atteinte: true }) : rend(m.horizon(m.moi).ouverture);
}

/* ---------- Les arrêts ---------- */
const MOYENS = ['finances?onglet=direction', 'manager?onglet=direction'];
/** Sujet d'un message, pour les alertes. `sujet` est écrit par les messages récents ; le reste se lit sur sa forme. */
export function sujetDe(x) {
  if (x.sujet) return x.sujet;
  if (x.decision?.poste) return 'emploi';
  if (x.decision?.prolongation) return 'contrat';
  if (x.type === 'blessure') return x.evenement ? 'blessure' : null;
  if (x.type === 'offre') return 'transfert';
  if (x.type === 'direction') return 'direction';
  if (x.type === 'match' || x.evenement?.genre === 'competition') return 'resultats';
  if (x.type === 'staff') return x.decision ? 'equipe' : null;
  return x.important || x.evenement || x.decision || MOYENS.includes(x.lien) ? 'direction' : null;
}
const numero = (id) => Number(String(id).replace(/^\D+/, ''));
/** Décisions facultatives dont c'est le dernier jour : demain, elles seraient perdues. */
const derniersJours = (m) => [
  ...m.messages
    .filter((x) => x.decision && !x.decision.bloquante && !x.decision.reponse && x.decision.echeance === m.date)
    .map((x) => ({ id: `fin-${x.id}`, texte: x.objet, lien: x.lien ?? `messagerie/${x.id}` })),
  ...(m.carriere?.emplois ?? [])
    .filter((d) => d.etape === 'entretien' && d.echeance === m.date)
    .map((d) => ({
      id: `fin-${d.id}`,
      texte: `Entretien avec ${m.clubs.get(d.clubId)?.nom}`,
      lien: `emplois/${d.id}`,
    })),
];
/**
 * Ce qui interdit d'avancer aujourd'hui : [{ id, type, texte, lien }]. Vide si la voie est libre. Une décision qui bloque
 * reste une raison tant qu'elle est ouverte, même déjà montrée ; un dernier jour ne se rappelle qu'une fois.
 */
export function obligations(m, c = null) {
  const LIENS = {
      decision: (a) => `messagerie/${a.id}`,
      offre: (a) => `offre/${a.id}`,
      presse: (a) => `presse/${a.id}`,
    },
    l = attentes(m).map((a) => ({ id: a.id, type: a.type, texte: a.raison, lien: LIENS[a.type](a) })),
    match = m.matchDuJour;
  if (match)
    l.push({ id: match.id, type: 'match', texte: 'Un match vous attend aujourd’hui.', lien: `match/${match.id}` });
  if (c && ['date', 'diplome'].includes(c.genre) && c.clubId !== equipe(m))
    l.push({ id: `club-${c.clubId}`, type: 'club', texte: 'Vous ne dirigez plus votre club.', lien: 'emplois' });
  if (m.moi && saisonAOuvrir(m))
    l.push({ id: `saison-${m.annee}`, type: 'saison', texte: 'La saison est finie : ouvrez le bilan.', lien: 'bilan' });
  for (const x of derniersJours(m))
    if (c && !c.vus.includes(x.id))
      l.push({ ...x, type: 'echeance', texte: `Dernier jour pour répondre : ${x.texte}` });
  return l;
}
/** Nouvelles arrivées depuis le dernier arrêt et voulues par les réglages, la plus ancienne d'abord. */
export function nouveautes(m, c, alertes = ALERTES_DEFAUT) {
  const l = m.messages
    .filter((x) => numero(x.id) > c.repere)
    .map((x) => ({ id: x.id, type: sujetDe(x), texte: x.objet, lien: x.lien ?? `messagerie/${x.id}` }))
    .filter((x) => x.type && alertes[x.type])
    .reverse();
  if (alertes.actualites)
    for (const a of m.articles.filter((x) => numero(x.id) > c.repere).reverse())
      l.push({ id: a.id, type: 'actualites', texte: a.titre, lien: `article/${a.id}` });
  return l;
}
/** Marque comme montré tout ce qui existe : on ne s'arrête jamais deux fois sur la même nouvelle. */
export function retenir(m, c) {
  c.repere = m.compteur;
  if (['date', 'diplome'].includes(c.genre)) c.clubId = equipe(m);
  c.vus = [...new Set([...c.vus, ...derniersJours(m).map((x) => x.id)])].slice(-40);
}

/* ---------- Le trajet ---------- */
/** Opérations de compte du manager depuis la dernière lecture ; leur liste est bornée, on compte donc chaque jour. */
const sorties = (m, avant) => {
  let s = 0;
  for (const o of m.carriere?.compte.operations ?? []) {
    if (o === avant) break;
    if (o.montant < 0) s -= o.montant;
  }
  return s;
};
/** Un cran du trajet, avec ses compteurs observés. Rend le résultat du pas. */
export function avancerTrajet(m, c) {
  const jour = m.date,
    derniere = m.carriere?.compte.operations[0],
    n = m.compteur,
    r = pas(m);
  c.jours += joursEntre(jour, m.date);
  c.matchs += r.joues.length;
  c.depenses += sorties(m, derniere);
  /* la liste s'allège au changement de saison : on compte par numéro, jamais par position */
  const l = m.transferts.filter((t) => numero(t.id) > n);
  c.transferts += l.length;
  if (m.moi) c.nosTransferts += l.filter((t) => t.de === m.moi || t.vers === m.moi).length;
  return r;
}
/**
 * Faut-il s'arrêter ici ? null pour continuer, ou { type, evenements, raison }. `type` : arrivee, impossible, obligatoire
 * ou alerte. Les faits du même jour sont tous rendus ensemble. `depart` : avant le premier pas, seules les obligations
 * et la cible comptent.
 */
export function arret(m, c, alertes = ALERTES_DEFAUT, { depart = false } = {}) {
  const { atteinte, impossible, date } = situer(m, c),
    exige = obligations(m, c),
    nouvelles = depart ? [] : nouveautes(m, c, alertes),
    evenements = [...exige, ...nouvelles.filter((x) => !exige.some((y) => y.id === x.id))];
  if (date) c.date = date;
  if (atteinte) return { type: 'arrivee', evenements, raison: null };
  if (impossible) return { type: 'impossible', evenements, raison: impossible };
  /* un événement sans cesse repoussé ne doit pas faire tourner le calendrier sans fin */
  if (joursEntre(c.depart, m.date) > 366 * ANNEES_MAX)
    return { type: 'impossible', evenements, raison: `Cette destination n’est pas arrivée en ${ANNEES_MAX} ans.` };
  if (exige.length) return { type: 'obligatoire', evenements, raison: null };
  return nouvelles.length ? { type: 'alerte', evenements, raison: null } : null;
}
/** Relit une avance sauvegardée : une valeur abîmée s'oublie, la carrière s'ouvre quand même. */
export function relireTrajet(x) {
  const bon =
    x &&
    ['date', 'match', 'diplome', 'mercato'].includes(x.genre) &&
    [x.date, x.depart].every((d) => lireDate(d)?.j) &&
    ['jours', 'matchs', 'transferts', 'nosTransferts', 'depenses', 'repere'].every((k) => Number.isSafeInteger(x[k])) &&
    Array.isArray(x.vus);
  /* jamais relancée d'elle-même */
  return bon ? { ...structuredClone(x), etat: 'pause' } : null;
}
