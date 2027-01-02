/**
 * Le manager humain à la tête d'une sélection : candidature, entretien, contrat, liste, rôles et départ. Un manager n'a
 * qu'un employeur : un club ou une nation, jamais les deux. Chaque refus donne sa raison. Aucun accès à la page.
 */
import { NATION } from '../donnees/configuration/associations.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import * as carriere from '../carriere/manager/index.js';
import * as vie from '../carriere/vie.js';
import { creerCoach } from '../tactique/coach.js';
import { ordre } from './classement.js';
import * as C from './convocations.js';
import * as F from './federations.js';
import * as K from './reglages.js';
import { personne } from './viviers.js';

const DELAI_LISTE = 10;
export const nationDirigee = (m) => m.sel?.poste?.nation ?? null;
const nom = (c) => NATION.get(c).nom;
export const rangDe = (m, code) => m.sel.rangs[code] ?? ordre(m.sel.points).indexOf(code) + 1;
export const { diplomeRequis } = K;
export function refusDiplome(m, code) {
  if (!carriere.eligibilite.suivie(m)) return null;
  const d = diplomeRequis(rangDe(m, code)),
    { diplome } = m.carriere.personne;
  return K.ORDRE.indexOf(diplome) >= K.ORDRE.indexOf(d)
    ? null
    : `${nom(code)} demande le ${carriere.eligibilite.nomDiplome(d)}.`;
}
/** Salaire annuel d'un sélectionneur, en centimes. */
export const salaireDe = (rang) => Math.round((3.4e8 * Math.exp(-(rang - 1) / 30) + 6e6) / 1e5) * 1e5;

/* ---------- Trouver un poste ---------- */
const candidatures = (m) => (m.sel.propositionsPoste ??= []);
export const ouverts = (m) => candidatures(m).filter((d) => ['etude', 'entretien', 'offre'].includes(d.etape));
export function refusPostuler(m, code) {
  if (!m.sel) return 'Les sélections ne sont pas chargées.';
  const c = m.sel.coachs[code];
  if (!c) return 'Cette sélection n’existe pas.';
  if (nationDirigee(m)) return 'Vous dirigez déjà une sélection.';
  if (m.moi) return 'Vous avez un contrat avec un club : quittez-le d’abord.';
  if (m.defi?.statut === 'encours') return 'Un défi en cours ne permet pas de changer de poste.';
  if (m.carriere?.pause) return 'Vous êtes en pause. Mettez-y fin pour candidater.';
  if (!c.interim) return 'Ce poste est occupé.';
  if (ouverts(m).some((d) => d.nation === code)) return 'Votre dossier est déjà ouvert.';
  if (ouverts(m).length >= 3) return 'Trois dossiers sont déjà ouverts.';
  return refusDiplome(m, code);
}
/** Profil du manager, au format des candidats d'une fédération. */
function profil(m) {
  const c = m.poste.coach ?? creerCoach('moi');
  return { ...c, id: 'moi', pays: m.carriere?.personne.pays ?? null };
}
/** Chances du manager : même barème que les autres entraîneurs, plus son propre renom. */
export function evaluer(m, code) {
  const x = F.evaluer(m, code, profil(m)),
    renom = m.carriere ? (carriere.reputation.pertinente(m, 'emploi') - 45) * 0.25 : 0;
  return { ...x, note: Math.max(0, Math.min(100, x.note + renom)) };
}
export const motChances = (note) => (note >= 62 ? 'Bonnes' : note >= 48 ? 'Moyennes' : 'Faibles');
export function postuler(m, code) {
  const non = refusPostuler(m, code);
  if (non) throw new Error(non);
  const R = generateur(m.sel.graine, 'poste', code, m.date),
    d = {
      ...{ id: `sel-${code}-${m.date}`, nation: code, le: m.date, etape: 'etude', reponses: {} },
      ...{ echeance: ajouterJours(m.date, 3 + Math.floor(R() * 4)), offre: null, motif: null },
    };
  candidatures(m).push(d);
  m.sel.propositionsPoste = candidatures(m).slice(-20);
  attendre(m, code, d.echeance);
  return d;
}
/** La fédération suspend son choix tant que le dossier est ouvert. */
function attendre(m, code, date) {
  const i = m.sel.coachs[code].interim;
  if (i && i.jusque <= date) i.jusque = ajouterJours(date, 2);
}
/** Deux questions d'entretien ; chaque réponse est tenue pour un engagement de jeu ou d'ambition. */
export const QUESTIONS = {
  jeu: {
    texte: 'Quel football voulez-vous pour cette sélection ?',
    options: [
      { id: 'tradition', nom: 'Respecter l’identité du pays' },
      { id: 'pragmatique', nom: 'S’adapter aux joueurs disponibles' },
      { id: 'rupture', nom: 'Imposer mes idées' },
    ],
  },
  ambition: {
    texte: 'Que promettez-vous à la fédération ?',
    options: [
      { id: 'resultat', nom: 'Des résultats tout de suite' },
      { id: 'jeunes', nom: 'Faire grandir les jeunes' },
      { id: 'prudence', nom: 'Avancer étape par étape' },
    ],
  },
};
const trouver = (m, id) => candidatures(m).find((d) => d.id === id);
export function refusRepondre(m, id) {
  const d = trouver(m, id);
  return d?.etape === 'entretien' ? null : 'Cet entretien n’est plus ouvert.';
}
export function repondre(m, { id, jeu, ambition }) {
  const non = refusRepondre(m, id);
  if (non) throw new Error(non);
  for (const [q, v] of [
    ['jeu', jeu],
    ['ambition', ambition],
  ])
    if (!QUESTIONS[q].options.some((o) => o.id === v)) throw new Error('Répondez aux deux questions.');
  const d = trouver(m, id),
    [, dur] = F.projetDe(m, d.nation),
    { note, detail } = evaluer(m, d.nation),
    R = generateur(m.sel.graine, id, 'entretien'),
    effet =
      { tradition: detail.style > 0.6 ? 6 : 1, pragmatique: 4, rupture: dur > 0.5 ? -10 : 3 }[jeu] +
      { resultat: rangDe(m, d.nation) <= 40 ? 5 : 1, jeunes: 3, prudence: 2 }[ambition];
  d.reponses = { jeu, ambition };
  if (note + effet + R() * 10 < 50) return clore(m, d, 'refus', 'La fédération a préféré un autre profil.');
  const rang = rangDe(m, d.nation);
  d.etape = 'offre';
  d.echeance = ajouterJours(m.date, 8);
  attendre(m, d.nation, d.echeance);
  d.offre = { salaire: salaireDe(rang), ans: 2, marge: 0.05 + Math.max(0, note - 50) / 250, negocie: false };
}
export function refusNegocier(m, { id, salaire }) {
  const d = trouver(m, id);
  if (d?.etape !== 'offre') return 'Cette offre n’est plus valable.';
  if (d.offre.negocie) return 'La fédération a donné sa dernière réponse.';
  return salaire !== undefined && !(Number.isSafeInteger(salaire) && salaire > 0)
    ? 'Le montant n’est pas valable.'
    : null;
}
/** Une seule demande ; trop forte, elle est ramenée au maximum de la fédération. */
export function negocier(m, x) {
  const non = refusNegocier(m, x);
  if (non) throw new Error(non);
  const { offre } = trouver(m, x.id),
    max = Math.round((offre.salaire * (1 + offre.marge)) / 1e5) * 1e5;
  offre.negocie = true;
  offre.salaire = Math.max(offre.salaire, Math.min(max, x.salaire));
  return { accorde: offre.salaire, complet: x.salaire <= max };
}
export function refusSigner(m, id) {
  const d = trouver(m, id);
  if (d?.etape !== 'offre') return 'Cette offre n’est plus valable.';
  if (m.moi) return 'Vous avez un contrat avec un club : quittez-le d’abord.';
  return nationDirigee(m) ? 'Vous dirigez déjà une sélection.' : null;
}
export function signer(m, id) {
  const non = refusSigner(m, id);
  if (non) throw new Error(non);
  const d = trouver(m, id);
  d.etape = 'signe';
  for (const x of ouverts(m)) clore(m, x, 'retire', 'Vous avez signé ailleurs.');
  prendre(m, d.nation, d.offre.salaire);
}
export function decliner(m, id) {
  const d = trouver(m, id);
  if (!d || !ouverts(m).includes(d)) throw new Error('Ce dossier est déjà clos.');
  clore(m, d, 'retire', 'Vous avez retiré votre candidature.');
}
function clore(m, d, etape, motif) {
  Object.assign(d, { etape, motif, echeance: null });
  if (etape === 'refus')
    vie.poster(m, {
      ...{ type: 'club', sujet: 'candidature', de: 'Fédération', lien: 'emplois' },
      ...{ objet: `${nom(d.nation)} : candidature refusée`, corps: [motif] },
    });
}

/* ---------- Prendre et quitter le poste ---------- */
/** Première carrière directement à la tête d'une sélection. Même règle de diplôme que pour une candidature. */
export function commencer(m, code) {
  const non = (m.moi && 'Un manager ne dirige pas un club et une sélection.') || refusDiplome(m, code);
  if (non) throw new Error(non);
  prendre(m, code, salaireDe(rangDe(m, code)));
}
function prendre(m, code, salaire) {
  const S = m.sel,
    ancien = S.coachs[code],
    moi = m.poste.coach ?? creerCoach('moi'),
    an = +m.date.slice(0, 4),
    fin = an + (an % 2 ? 1 : 2);
  if (!ancien.interim)
    (S.bancs[code] ??= []).push({
      ...{ id: ancien.coach.id, nom: F.nomCoach(m, ancien.coach.id), debut: ancien.depuis, fin: m.date },
      ...{ motif: 'l’arrivée d’un nouveau sélectionneur', v: ancien.v, n: ancien.n, d: ancien.d },
    });
  S.coachs[code] = {
    ...ancien,
    ...{ coach: { ...moi, id: 'moi' }, depuis: m.date, fin: `${fin}-07-31`, confiance: 64, alerte: 0, interim: null },
    ...{ v: 0, n: 0, d: 0, an: null },
  };
  S.poste = {
    ...{ nation: code, depuis: m.date, salaire, paye: m.date.slice(0, 7), liste: null, vues: [], bilan: null },
    rangs: [[m.date, rangDe(m, code)]],
  };
  Object.assign(m.poste, { coach: null, candidatures: [], libreDepuis: null });
  if (m.carriere) m.carriere.emplois.forEach((d) => d.etape !== 'clos' && carriere.emplois.decliner(m, d.id));
  vie.poster(m, {
    ...{ type: 'club', de: 'Fédération', lien: 'selection', important: true },
    objet: `Vous voilà sélectionneur : ${nom(code)}`,
    corps: [`Votre contrat court jusqu’au 31/07/${fin}. ${nom(code)} est ${rangDe(m, code)}e au classement mondial.`],
  });
}
/** Fin du mandat, décidée par la fédération ou par le manager. Le savoir-faire du manager est gardé. */
export function finir(m, motif) {
  const S = m.sel,
    p = S.poste;
  if (!p) return;
  const c = S.coachs[p.nation];
  (S.parcours ??= []).push({
    ...{ nation: p.nation, debut: p.depuis, fin: m.date, motif, v: c.v, n: c.n, d: c.d },
    ...{ rangs: [p.rangs?.[0]?.[1] ?? null, rangDe(m, p.nation)], bilan: p.bilan },
  });
  m.poste.coach = { ...c.coach, id: 'moi' };
  m.poste.libreDepuis = m.date;
  S.poste = null;
  vie.poster(m, {
    ...{ type: 'club', de: 'Fédération', lien: 'emplois', important: true },
    objet: `Votre mandat s’achève : ${nom(p.nation)}`,
    corps: [
      motif === 'demission' ? 'Votre démission est acceptée.' : `La fédération met fin à votre contrat : ${motif}.`,
    ],
  });
}
export function refusDemission(m) {
  const n = nationDirigee(m);
  if (!n) return 'Vous ne dirigez aucune sélection.';
  return m.sel.appels[n]?.tournoi ? 'Attendez la fin du tournoi.' : null;
}
export function demissionner(m) {
  const non = refusDemission(m);
  if (non) throw new Error(non);
  F.decider(m, nationDirigee(m), 'la démission du sélectionneur', 'demission');
}

/* ---------- La liste ---------- */
/** Prochain rassemblement : { debut, fin, objet, tournoi, taille, limite }, ou null s'il n'y a rien au calendrier. */
export function prochainRassemblement(m, code = nationDirigee(m)) {
  const S = m.sel;
  if (!code) return null;
  for (const e of Object.values(S.editions))
    if (e.dates && e.participants?.includes(code) && !e.rassemblee && e.etat !== 'fini') {
      const debut = ajouterJours(e.dates[0], -7);
      if (debut > m.date && !fenetreAvant(m, code, debut))
        return { debut, fin: e.dates[1], objet: e.nom, tournoi: true, comp: e.id, limite: ajouterJours(debut, -1) };
    }
  const f = fenetreAvant(m, code, '9');
  return f && { ...f, limite: ajouterJours(f.debut, -1) };
}
function fenetreAvant(m, code, avant) {
  const S = m.sel,
    an = +m.date.slice(0, 4),
    l = [...K.fenetresDe(an), ...K.fenetresDe(an + 1)].filter((f) => f.debut > m.date && f.debut < avant);
  for (const f of l)
    if ([...(S.agenda.get(code) ?? [])].some((d) => d >= f.debut && d <= ajouterJours(f.fin, 1)))
      return { debut: f.debut, fin: f.fin, objet: `Fenêtre de ${K.NOMS_FENETRES[f.nom]}`, tournoi: false, comp: null };
  return null;
}
/** Contrôle d'une liste : taille, gardiens, doublons, éligibilité, disponibilité. Rend une raison, ou null. */
export function refusListe(m, ids) {
  const code = nationDirigee(m);
  if (!code) return 'Vous ne dirigez aucune sélection.';
  const r = prochainRassemblement(m);
  if (!r) return 'Aucun rassemblement n’est prévu.';
  const max = r.tournoi ? C.TAILLES.tournoi : C.TAILLES.tournoi;
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return 'Un joueur figure deux fois dans la liste.';
  if (ids.length < C.MIN_LISTE || ids.length > max) return `La liste compte de ${C.MIN_LISTE} à ${max} joueurs.`;
  const l = ids.map((id) => personne(m, id));
  if (l.some((j) => !j)) return 'Un joueur de la liste n’existe plus.';
  if (l.filter((j) => j.poste === 'GK').length < C.GARDIENS) return `Il faut au moins ${C.GARDIENS} gardiens.`;
  for (const j of l) {
    const non = C.indisponible(m, j, code, r.comp);
    if (non) return `${j.nom} : ${non}`;
  }
  return null;
}
export function enregistrerListe(m, ids) {
  const non = refusListe(m, ids);
  if (non) throw new Error(non);
  m.sel.poste.liste = [...ids];
}
/** Proposition de l'adjoint : même méthode que les autres sélectionneurs, avec les raisons de chaque choix. */
export const proposer = (m) => {
  const r = prochainRassemblement(m);
  return C.selectionner(m, nationDirigee(m), r?.tournoi ? C.TAILLES.tournoi : C.TAILLES.fenetre, r?.comp ?? null);
};
/** Un blessé du groupe se remplace jusqu'à la veille du premier match. */
export function refusRemplacer(m, id) {
  const n = nationDirigee(m),
    a = n && m.sel.appels[n];
  if (!a) return 'Aucun rassemblement n’est en cours.';
  const j = a.liste.some((x) => x.id === id) && personne(m, id);
  if (!j) return 'Ce joueur n’est pas dans la liste.';
  if (!j.blessure && !(m.sel.absents[id] > m.date)) return 'Seul un blessé peut être remplacé.';
  const joue = [...(m.sel.agenda.get(n) ?? [])].some((d) => d >= a.debut && d < m.date);
  return joue && a.tournoi ? 'Le tournoi a commencé : la liste ne change plus.' : null;
}
export function remplacer(m, id) {
  const non = refusRemplacer(m, id);
  if (non) throw new Error(non);
  const x = C.remplacer(m, nationDirigee(m), id);
  if (!x) throw new Error('Aucun remplaçant disponible à ce poste.');
  return x;
}

/* ---------- Amicaux ---------- */
export function refusAmical(m, { creneau, contre }) {
  const n = nationDirigee(m);
  if (!n) return 'Vous ne dirigez aucune sélection.';
  if (!NATION.has(contre) || contre === n) return 'Choisissez un adversaire.';
  const f = [...K.fenetresDe(+m.date.slice(0, 4)), ...K.fenetresDe(+m.date.slice(0, 4) + 1)].find((x) =>
      x.creneaux.some((y) => y.id === creneau),
    ),
    c = f?.creneaux.find((y) => y.id === creneau);
  if (!c || joursEntre(m.date, f.debut) < 15) return 'Cette date n’est plus libre.';
  const pris = (code) => [...(m.sel.agenda.get(code) ?? [])].some((d) => Math.abs(joursEntre(d, c.date)) < 3);
  if (pris(n)) return 'Vous jouez déjà à cette date.';
  if (pris(contre)) return `${nom(contre)} joue déjà à cette date.`;
  return m.sel.propositions.some((p) => p.creneau === creneau && p.etat === 'accepte')
    ? 'Un amical est déjà prévu à cette date.'
    : null;
}
/** L'adversaire répond selon l'intérêt sportif. Un match officiel fixé plus tard annule l'accord. */
export function demanderAmical(m, x) {
  const non = refusAmical(m, x);
  if (non) throw new Error(non);
  const S = m.sel,
    n = nationDirigee(m),
    ecart = S.points[x.contre] - S.points[n],
    R = generateur(S.graine, x.creneau, x.contre, 'demande'),
    oui = ecart < 120 + R() * 260 && !(S.amicaux[n] ?? []).slice(-2).includes(x.contre);
  S.propositions = [
    ...S.propositions.filter((p) => p.creneau !== x.creneau),
    { creneau: x.creneau, contre: x.contre, le: m.date, etat: oui ? 'accepte' : 'refuse' },
  ].slice(-12);
  return oui;
}

/* ---------- Chaque jour ---------- */
export function jour(m) {
  const S = m.sel,
    p = S.poste;
  for (const d of ouverts(m)) {
    const libre = S.coachs[d.nation].interim;
    if (!libre) clore(m, d, 'refus', 'Le poste n’est plus disponible.');
    else if (d.etape === 'etude' && d.echeance <= m.date) {
      const x = evaluer(m, d.nation),
        R = generateur(S.graine, d.id, 'etude');
      if (x.refus || x.note + R() * 12 < 46) {
        clore(m, d, 'refus', x.refus ?? 'Votre profil n’a pas été retenu.');
        continue;
      }
      Object.assign(d, { etape: 'entretien', echeance: ajouterJours(m.date, 10) });
      attendre(m, d.nation, d.echeance);
      vie.poster(m, {
        ...{ type: 'club', sujet: 'candidature', de: 'Fédération', lien: 'emplois', important: true },
        objet: `${nom(d.nation)} veut vous rencontrer`,
        corps: [`Répondez aux deux questions de la fédération avant le ${d.echeance.split('-').reverse().join('/')}.`],
      });
    } else if (d.echeance < m.date) clore(m, d, 'refus', 'Vous n’avez pas répondu à temps.');
  }
  if (!p) return;
  const mois = m.date.slice(0, 7);
  /* payé le premier du mois pour le mois écoulé, une seule fois */
  if (p.paye < mois && m.carriere) {
    carriere.compte.encaisser(m, {
      ...{
        id: `sel|${p.nation}|${mois}`,
        type: 'salaire',
        brut: Math.round(p.salaire / 12),
        mandatId: null,
        clubId: null,
      },
      ...{ contrepartie: nom(p.nation), motif: 'Salaire de sélectionneur' },
    });
    p.paye = mois;
  }
  const r = prochainRassemblement(m);
  if (r && ajouterJours(r.debut, -DELAI_LISTE) === m.date) {
    p.liste = null;
    vie.poster(m, {
      ...{ type: 'club', de: 'Votre adjoint', lien: 'selection?onglet=liste', important: true },
      objet: `Liste à donner : ${r.objet}`,
      corps: [
        `Le groupe se réunit le ${r.debut.split('-').reverse().join('/')}. Sans liste de votre part, votre adjoint enverra la sienne.`,
      ],
    });
  }
}
