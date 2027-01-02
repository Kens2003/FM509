/**
 * Trouver un club : dossiers, entretien, proposition, négociation, signature. Chaque dossier avance de jour en jour et se
 * ferme quand il devient impossible. Le hasard vient de la graine et du dossier : rouvrir une page ou redemander la même
 * chose ne change rien. Montants en centimes. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../../donnees/services/calculAge.js';
import { arrondirMontant } from '../../donnees/services/calculValeur.js';
import { generateur } from '../../donnees/services/hasard.js';
import * as banc from '../banc.js';
import { DIRECTIONS, caractere, siegeDe } from '../confiance.js';
import { changer } from '../presse/relations.js';
import * as vie from '../vie.js';
import * as agent from './agent.js';
import { capacite, coutPreavis, fourchette, peut, proposition, changerSalaire } from './contrat.js';
import * as eligibilite from './eligibilite.js';
import { aRembourser } from './etudes.js';
import * as engagements from './engagements.js';
import { ecart, gagner, parle } from './personne.js';
import * as K from './reglages.js';
import { etiquettes, fait, lire, pertinente } from './reputation.js';

const { borner } = K;
export const ETAPES = {
  entretien: 'Entretien à passer',
  reflexion: 'Le club réfléchit',
  offre: 'Proposition reçue',
  clos: 'Dossier clos',
};
const ORIGINES = {
  candidature: 'Votre candidature',
  approche: 'Le club vous a contacté',
  agent: 'Piste de votre agent',
  secours: 'Le club pense à vous',
};
const liste = (m) => m.carriere.emplois;
export const trouver = (m, id) => liste(m).find((d) => d.id === id) ?? null;
export const ouverts = (m) => liste(m).filter((d) => d.etape !== 'clos');
export const dossierDuClub = (m, clubId) => ouverts(m).find((d) => d.clubId === clubId) ?? null;
/** Salaire habituel du poste pour ce manager dans ce club. */
export const baseDe = (m, c) => banc.salaireDe(c, banc.gradeDe(m));

/* ---------- Ce qu'un club pense d'un dossier ---------- */
/**
 * { note, raisons } sur 100 environ. Le nom compte d'abord face au niveau du club ; le reste nuance. `baisse` : le
 * manager a fait savoir qu'il accepterait moins que son dernier salaire.
 */
export function evaluer(m, c, { baisse = false, plus = 0 } = {}) {
  const r = [],
    p = m.carriere.personne,
    dire = (cle, v, texte) => v && r.push({ cle, v, texte }),
    haut = banc.reputation(m, c.pays) - c.niveau;
  dire(
    'nom',
    borner(haut * (haut < 0 ? K.PENTE_NOM.dessous : K.PENTE_NOM.dessus), -45, 32),
    haut >= 4
      ? 'Votre réputation dépasse ce que le club attendait.'
      : haut >= -1
        ? 'Votre réputation correspond au niveau du club.'
        : 'Le club cherche un nom plus reconnu.',
  );
  const poids = K.POIDS_DIPLOME[p.diplome] * (c.division === 1 ? 1 : 0.5),
    diplome = eligibilite.suivie(m) ? Math.max(0, poids) : poids;
  dire(
    'diplome',
    diplome,
    diplome > 0 ? 'Votre diplôme rassure.' : 'Un diplôme plus élevé rassurerait les dirigeants.',
  );
  if (Object.keys(p.langues).length && parle(m, c.pays) < 2)
    dire('langue', -5, 'Vous ne parlez pas encore la langue du vestiaire.');
  const style = K.PHILOSOPHIES[p.philosophie]?.[1];
  if (style && style.attaque === c.culture.attaque) dire('style', 4, 'Vos idées de jeu ressemblent à celles du club.');
  if (c.jeunes >= 60 && lire(m, 'formateur') >= 50)
    dire('jeunes', 5, 'Votre travail avec les jeunes plaît à ce club formateur.');
  const connu = new Set(etiquettes(m).map((x) => x.id)),
    attendu = banc.rangAttendu(m, c.id) / m.divisions[c.ligue].length;
  if (haut < -1 && c.division > 1 && attendu > K.PARI.rang)
    dire('pari', K.PARI.points, 'Ce club modeste est prêt à parier sur un nouveau venu.');
  if (connu.has('maintien') && attendu > 0.7) dire('maintien', 5, 'Le club a besoin d’un spécialiste du maintien.');
  if (connu.has('crise') && c.interim) dire('crise', 4, 'Vous savez reprendre une équipe en difficulté.');
  if (connu.has('mercenaire')) dire('mercenaire', -6, 'Vos départs rapides inquiètent.');
  const habituel = m.poste.contrat?.salaire ?? m.carriere.dernierSalaire ?? 0,
    base = baseDe(m, c);
  if (habituel > base * 1.7) {
    if (baisse) dire('salaire', 3, 'Vous acceptez de gagner moins : le club peut vous écouter.');
    else dire('salaire', -18, `Votre dernier salaire, ${vie.euros(habituel)} par an, dépasse ses moyens.`);
  }
  if (plus) dire('contact', plus, 'Le contact est déjà établi.');
  return {
    note: Math.round(50 + r.reduce((s, x) => s + x.v, 0)),
    raisons: r.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)),
  };
}
export const motChances = (note) =>
  note >= K.SEUILS_CHANCES.bonnes ? 'Bonnes' : note >= K.SEUILS_CHANCES.moyennes ? 'Moyennes' : 'Faibles';
export const probabilite = (note) => borner(1 / (1 + Math.exp((46 - note) / 9)), 0.03, 0.94);

/** Ce que l'écran annonce d'un poste vacant avant toute candidature. */
export function regarder(m, c) {
  const { note, raisons } = evaluer(m, c);
  return {
    ...{ chances: motChances(note), raisons: raisons.slice(0, 3).map(({ v, texte }) => ({ bon: v > 0, texte })) },
    ...{ salaire: fourchette(m, c, baseDe(m, c)), baisse: raisons.some((x) => x.cle === 'salaire' && x.v < 0) },
    ...{ attendu: banc.rangAttendu(m, c.id), direction: DIRECTIONS[caractere(m, c)].nom },
    ...{ stabilite: stabilite(m, c), budget: Math.max(0, c.fin.budget), acces: eligibilite.acces(m, c) },
  };
}
/** Entraîneurs passés par ce banc depuis trois ans, en un mot. */
export function stabilite(m, c) {
  const n = (c.bancs ?? []).filter((x) => joursEntre(x.fin, m.date) < 1095).length;
  return n <= 1 ? 'Stable' : n <= 3 ? 'Changements réguliers' : 'Banc très instable';
}

/* ---------- Ouvrir et fermer ---------- */
function ouvrir(m, c, { origine, etape, echeance, ...x }) {
  const d = {
    ...{ id: `emp${++m.carriere.compteur}`, clubId: c.id, origine, date: m.date, etape, echeance },
    ...{ vacant: Boolean(c.interim), reponses: {}, tours: [], patience: K.TOURS_MAX, offre: null, base: null, ...x },
  };
  liste(m).unshift(d);
  /* les vieux dossiers clos ne servent plus à rien */
  m.carriere.emplois = liste(m).filter((y, i) => y.etape !== 'clos' || i < 24);
  attendre(c, echeance);
  return d;
}
/** Le club ne nomme personne tant que la discussion avec nous est en cours. */
const attendre = (c, date) => {
  if (c.interim && c.interim.jusque <= date) c.interim.jusque = ajouterJours(date, 1);
};
/** Ferme un dossier et la question qui l'accompagnait dans le courrier. */
export function fermer(m, d, issue, motif) {
  Object.assign(d, { etape: 'clos', issue, motif, fin: m.date });
  for (const x of m.messages)
    if (x.decision?.dossier === d.id && !x.decision.reponse)
      x.decision.reponse = { signe: 'accepter', refus: 'refuser' }[issue] ?? 'expire';
}
/** Une proposition écrite : elle attend dans le courrier et dans l'écran Emplois. Rien pour un banc fermé au manager. */
export function offrir(m, c, raison, origine, x = {}) {
  if (eligibilite.refus(m, c)) return null;
  const echeance = ajouterJours(m.date, x.jours ?? K.DELAIS_EMPLOI.offre),
    offre = x.offre ?? proposition(m, c, baseDe(m, c)),
    d = x.dossier ?? ouvrir(m, c, { origine, etape: 'offre', echeance });
  Object.assign(d, { etape: 'offre', echeance, offre, base: structuredClone(offre) });
  attendre(c, echeance);
  vie.offrirPoste(m, c, raison, d);
  return d;
}
export function inviter(m, c, origine, x = {}) {
  if (eligibilite.refus(m, c)) return null;
  const echeance = ajouterJours(m.date, K.DELAIS_EMPLOI.entretien),
    d = ouvrir(m, c, { origine, etape: 'entretien', echeance, questions: questionsPour(m, c), ...x });
  vie.poster(m, {
    ...{ type: 'club', sujet: 'entretien', de: c.nom, lien: `emplois/${d.id}`, cle: d.id },
    objet: `${c.nom} veut vous rencontrer`,
    ...{ important: true, evenement: { genre: 'offreClub', niveau: 'info' } },
    corps: [
      `${ORIGINES[origine]} : [[c:${c.id}]] vous propose un entretien. Vos réponses compteront, et vos promesses aussi.`,
      `Sans réponse avant le ${echeance.split('-').reverse().join('/')}, le club choisira quelqu’un d’autre.`,
    ],
  });
  return d;
}

/* ---------- L'entretien ---------- */
export const QUESTIONS = {
  objectif: 'Que visez-vous avec cette équipe ?',
  delai: 'Combien de temps vous faut-il ?',
  moyens: 'De quels moyens avez-vous besoin ?',
  jeunes: 'Quelle place pour les jeunes joueurs ?',
  style: 'Quel football verra-t-on ?',
  staff: 'Que ferez-vous du staff en place ?',
};
const DELAIS = { un: 1, deux: 2, trois: 3 };
/** Réponses possibles, selon la situation du club. Elles sont figées à l'invitation. */
function questionsPour(m, c) {
  const n = m.divisions[c.ligue].length,
    attendu = banc.rangAttendu(m, c.id),
    budget = Math.max(0, c.fin.budget),
    moyens = [arrondirMontant(budget * 0.15), arrondirMontant(budget * 0.5)],
    haut =
      c.division === 2 ? ['montee'] : [...(attendu <= 4 ? ['titre'] : []), ...(attendu <= n * 0.6 ? ['europe'] : [])];
  return [
    { q: 'objectif', options: [...haut.map((id) => ({ id })), { id: 'rang', valeur: attendu }, { id: 'maintien' }] },
    { q: 'delai', options: Object.keys(DELAIS).map((id) => ({ id })) },
    {
      q: 'moyens',
      options: [
        { id: 'effectif' },
        { id: 'renforts', valeur: moyens[0] },
        { id: 'grands', valeur: moyens[1] },
        { id: 'ventes' },
      ],
    },
    { q: 'jeunes', options: [{ id: 'priorite', valeur: 2500 }, { id: 'equilibre' }, { id: 'experience' }] },
    { q: 'style', options: [{ id: 'offensif', valeur: 1.5 }, { id: 'solide', valeur: 1.2 }, { id: 'culture' }] },
    { q: 'staff', options: [{ id: 'garder' }, { id: 'arrivee' }] },
  ];
}
const TEXTES = {
  titre: () => ['Gagner le championnat', 'Vous serez jugé sur le titre.'],
  europe: () => ['Qualifier le club pour l’Europe', 'Vous serez jugé sur cette qualification.'],
  montee: () => ['Monter en première division', 'Vous serez jugé sur la montée.'],
  rang: (v) => [`Finir ${v}${v === 1 ? 'er' : 'e'} ou mieux`, 'C’est la place que l’effectif permet d’attendre.'],
  maintien: () => ['Assurer le maintien d’abord', 'Un objectif prudent, vérifié dès la fin de la saison.'],
  un: () => ['Une saison suffit', 'L’objectif sera jugé à la fin de la première saison.'],
  deux: () => ['Deux saisons', 'L’objectif sera jugé à la fin de la deuxième saison.'],
  trois: () => ['Trois saisons', 'L’objectif sera jugé à la fin de la troisième saison.'],
  effectif: () => ['L’effectif actuel suffit', 'Vous ne demandez rien de plus.'],
  renforts: (v) => [`Quelques renforts : ${vie.euros(v)}`, 'Le club dira ce qu’il peut vraiment ajouter.'],
  grands: (v) => [`De vrais moyens : ${vie.euros(v)}`, 'Une grosse demande, qui peut faire reculer le club.'],
  ventes: () => ['Vendre avant d’acheter', 'Le recrutement se paiera avec les ventes.'],
  priorite: (v) => [
    'Les lancer pour de bon',
    `Promesse vérifiée : ${v.toLocaleString('fr-FR')} minutes aux moins de 22 ans par saison.`,
  ],
  equilibre: () => ['Selon leurs matchs', 'Aucune promesse.'],
  experience: () => ['L’expérience d’abord', 'Aucune promesse. Un club formateur le prendra mal.'],
  offensif: (v) => [
    'Un football offensif',
    `Promesse vérifiée : au moins ${String(v).replace('.', ',')} but par match.`,
  ],
  solide: (v) => [
    'Une équipe solide',
    `Promesse vérifiée : au plus ${String(v).replace('.', ',')} but encaissé par match.`,
  ],
  culture: () => ['Celui que le club aime déjà', 'Vous respectez les habitudes de la maison.'],
  garder: () => ['Travailler avec les personnes en place', 'Le club n’a rien à payer.'],
  arrivee: () => ['Choisir mes adjoints', 'Vous demandez la main sur le staff.'],
};
/** Paroles qui se contredisent : la seconde est refusée, avec la raison. */
const CONTRAIRES = [
  ['titre', 'ventes', 'Vous ne pouvez pas promettre le titre et vendre d’abord.'],
  ['maintien', 'trois', 'Le maintien se joue cette saison, pas dans trois ans.'],
  ['maintien', 'deux', 'Le maintien se joue cette saison, pas dans deux ans.'],
  ['experience', 'ventes', 'Sans argent et sans jeunes, le club ne voit pas avec qui vous joueriez.'],
];
/** Effet d'une réponse sur ce club, en points de dossier. */
function effet(m, c, id, valeur) {
  const type = caractere(m, c),
    presse = ['exigeante', 'resultats', 'instable'].includes(type),
    calme = ['patiente', 'fidele', 'jeunes'].includes(type),
    n = m.divisions[c.ligue].length,
    attendu = banc.rangAttendu(m, c.id),
    formateur = c.jeunes >= 60;
  switch (id) {
    case 'titre':
      return (presse ? 7 : 2) - Math.max(0, attendu - 2) * 2;
    case 'europe':
    case 'montee':
      return (presse ? 6 : 3) - Math.max(0, attendu - 8) * (type === 'prudente' ? 1.6 : 1);
    case 'rang':
      return presse ? 0 : 3;
    case 'maintien':
      return attendu > n * 0.7 ? 4 : presse ? -10 : -6;
    case 'un':
      return presse ? 5 : 0;
    case 'deux':
      return 1;
    case 'trois':
      return calme ? 6 : presse ? -7 : 2;
    case 'effectif':
      return type === 'prudente' ? 7 : 3;
    case 'renforts':
      return (type === 'prudente' ? -5 : -1) - (valeur > capacite(m, c) ? 4 : 0);
    case 'grands':
      return (type === 'prudente' ? -13 : -8) + pertinente(m, 'direction') / 16 - (valeur > capacite(m, c) ? 5 : 0);
    case 'ventes':
      return type === 'prudente' ? 7 : 2;
    case 'priorite':
      return (
        (type === 'jeunes' ? 9 : type === 'resultats' ? -4 : 1) + (formateur ? 3 : 0) + (lire(m, 'formateur') - 30) / 18
      );
    case 'experience':
      return type === 'jeunes' || formateur ? -7 : 2;
    case 'offensif':
      return attendu <= n * 0.5 ? 3 : -1;
    case 'solide':
      return attendu > n * 0.5 ? 3 : 0;
    case 'culture':
      return c.culture.attache >= 65 ? 5 : 2;
    case 'garder':
      return type === 'prudente' ? 5 : 2;
    case 'arrivee':
      return -4 + pertinente(m, 'staff') / 22;
    default:
      return 0;
  }
}
const mot = (v) =>
  v >= 5
    ? 'Plaira beaucoup'
    : v >= 1.5
      ? 'Devrait plaire'
      : v > -1.5
        ? 'Ne pèsera guère'
        : v > -6
          ? 'Risque de déplaire'
          : 'Passera très mal';
export function refusReponse(m, id, q, option) {
  const d = trouver(m, id);
  if (d?.etape !== 'entretien') return 'Cet entretien est terminé.';
  const x = d.questions.find((y) => y.q === q);
  if (!x?.options.some((o) => o.id === option)) return 'Cette réponse n’existe pas.';
  const dites = Object.entries(d.reponses).flatMap(([k, v]) => (k === q ? [] : [v]));
  return (
    CONTRAIRES.find(([a, b]) => (a === option && dites.includes(b)) || (b === option && dites.includes(a)))?.[2] ?? null
  );
}
export function repondre(m, id, q, option) {
  const non = refusReponse(m, id, q, option);
  if (non) throw new Error(non);
  trouver(m, id).reponses[q] = option;
}
export function refusConclure(m, id) {
  const d = trouver(m, id);
  if (d?.etape !== 'entretien') return 'Cet entretien est terminé.';
  const n = d.questions.length - Object.keys(d.reponses).length;
  return n ? `Il reste ${n} question${n > 1 ? 's' : ''}.` : eligibilite.refus(m, m.clubs.get(d.clubId));
}
/** Le manager a tout dit : le club compare et répond deux jours plus tard. */
export function conclure(m, id) {
  const non = refusConclure(m, id);
  if (non) throw new Error(non);
  const d = trouver(m, id);
  Object.assign(d, { etape: 'reflexion', echeance: ajouterJours(m.date, K.DELAIS_EMPLOI.reflexion) });
  gagner(m, 'communication', 0.3);
}
const valeurDe = (d, q) => d.questions.find((x) => x.q === q)?.options.find((o) => o.id === d.reponses[q])?.valeur;
/** Total des réponses : bien parler aide un peu les bonnes, jamais les mauvaises. */
const effetsDe = (m, c, d) =>
  Object.entries(d.reponses).map(([q, id]) => {
    const v = effet(m, c, id, valeurDe(d, q));
    return { q, id, v: v > 0 ? v * (1 + ecart(m, 'communication') * 0.3) : v };
  });
/** Première saison jugée : celle en cours s'il reste assez de matchs, sinon la suivante. */
function premiereSaison(m, c) {
  const reste = m.saison.championnats
    .get(c.ligue)
    .matchs.filter((x) => !x.score && [x.dom, x.ext].includes(c.id)).length;
  return reste >= 12 ? m.annee : m.annee + 1;
}
/** Ce que le manager promet s'il signe : objectif daté, jeunes, style. */
export function promesses(m, d) {
  const c = m.clubs.get(d.clubId),
    r = [],
    a = premiereSaison(m, c),
    { objectif, delai, jeunes, style } = d.reponses;
  if (objectif)
    r.push({ type: objectif, valeur: valeurDe(d, 'objectif') ?? null, annee: a + (DELAIS[delai] ?? 1) - 1 });
  if (jeunes === 'priorite') r.push({ type: 'jeunes', valeur: valeurDe(d, 'jeunes'), annee: a });
  if (['offensif', 'solide'].includes(style)) r.push({ type: style, valeur: valeurDe(d, 'style'), annee: a });
  /* sans liberté tactique, c'est le club qui fixe le style */
  else if (d.offre && !d.offre.pouvoirs.tactique)
    r.push(
      banc.rangAttendu(m, c.id) <= m.divisions[c.ligue].length / 2
        ? { type: 'offensif', valeur: 1.3, annee: a }
        : { type: 'solide', valeur: 1.4, annee: a },
    );
  /* un gros salaire s'accompagne d'une exigence, même sans rien avoir promis */
  if (d.offre && !objectif && d.offre.salaire > d.offre.reference * 1.2)
    r.push({ type: 'rang', valeur: Math.max(1, banc.rangAttendu(m, c.id)), annee: a });
  return r;
}
function trancher(m, d) {
  const c = m.clubs.get(d.clubId),
    e = evaluer(m, c, { baisse: d.baisse, plus: d.plus }),
    dits = effetsDe(m, c, d),
    note = e.note + dits.reduce((s, x) => s + x.v, 0),
    R = generateur(m.graine, d.id, d.clubId, d.date, 'embauche');
  d.note = Math.round(note);
  if (R() >= probabilite(note)) {
    const pire = dits.sort((a, b) => a.v - b.v)[0],
      rival = c.interim?.candidats?.[0]?.nom,
      freins = e.raisons.filter((x) => x.v < 0)[0],
      motif =
        pire?.v <= -4
          ? `Votre réponse n’a pas convaincu : « ${TEXTES[pire.id](valeurDe(d, pire.q))[0].toLowerCase()} ».`
          : freins && freins.v <= -4
            ? freins.texte
            : rival
              ? `Les dirigeants ont préféré le profil de ${rival}.`
              : 'Les dirigeants ont préféré un autre profil.';
    return refuser(m, d, c, motif);
  }
  const offre = proposition(m, c, baseDe(m, c)),
    voulu = ['renforts', 'grands'].includes(d.reponses.moyens) ? valeurDe(d, 'moyens') : 0;
  /* une promesse de budget reste finançable, même pour un grand nom */
  if (voulu) offre.budget = Math.min(voulu, arrondirMontant(capacite(m, c) * 0.5));
  if (d.reponses.staff === 'arrivee') offre.pouvoirs.staff = true;
  if (d.reponses.delai === 'trois') offre.ans = Math.max(3, offre.ans);
  offrir(m, c, 'Votre entretien a convaincu les dirigeants.', d.origine, { dossier: d, offre });
}
function refuser(m, d, c, motif) {
  fermer(m, d, 'non', motif);
  if (d.public) echecPublic(m, c, d.id);
  vie.poster(m, {
    ...{ type: 'club', sujet: 'candidature', de: c.nom, lien: 'emplois' },
    objet: `${c.nom} choisit quelqu’un d’autre`,
    corps: [motif],
  });
}
/** S'être montré en public puis être écarté : les médias s'en souviennent un peu. */
export const echecPublic = (m, c, cle) =>
  fait(m, {
    cle: `public-${cle}`,
    motif: `Candidature publique refusée par ${c.nom}`,
    effets: { medias: -1.5, dirigeants: -1 },
    pays: c.pays,
  });

/* ---------- La négociation ---------- */
const BORNES = { ans: [1, 4], indemniteMois: [0, 18], preavis: [0, 90] };
/** Conditions lues et contrôlées ; un champ absent garde la valeur sur la table. */
function lireTermes(x, avant) {
  const r = { ...structuredClone(avant), ...Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) };
  r.primes = { ...avant.primes, ...(x.primes ?? {}) };
  r.pouvoirs = { ...avant.pouvoirs, ...(x.pouvoirs ?? {}) };
  r.reference = avant.reference;
  for (const [k, [a, b]] of Object.entries(BORNES))
    if (!Number.isInteger(r[k]) || r[k] < a || r[k] > b) throw new Error('Une des conditions n’est pas valable.');
  for (const v of [r.salaire, r.budget, r.primes.europe, r.primes.titre])
    if (!Number.isSafeInteger(v) || v < 0) throw new Error('Un des montants n’est pas valable.');
  if (!r.salaire) throw new Error('Le salaire ne peut pas être nul.');
  for (const k of Object.keys(r.pouvoirs)) if (!(k in avant.pouvoirs)) delete r.pouvoirs[k];
  return r;
}
/** Ce que coûtent ces conditions au club, en points, par rapport à sa première proposition. */
function exigences(m, c, t, base) {
  const part = (a, b) => (a - b) / base.salaire,
    pouvoirs = Object.keys(base.pouvoirs).reduce((s, k) => s + (t.pouvoirs[k] ? 1 : 0) - (base.pouvoirs[k] ? 1 : 0), 0),
    d = {
      salaire: t.salaire >= base.salaire ? part(t.salaire, base.salaire) * 90 : part(t.salaire, base.salaire) * 50,
      ans: Math.max(-1, t.ans - base.ans) * (['patiente', 'fidele'].includes(caractere(m, c)) ? 2 : 4),
      budget: ((t.budget - base.budget) / Math.max(1, capacite(m, c))) * 35,
      primes: (part(t.primes.europe, base.primes.europe) + part(t.primes.titre, base.primes.titre)) * 22,
      indemnite: (t.indemniteMois - base.indemniteMois) * 1.1,
      preavis: (base.preavis - t.preavis) * 0.04,
      pouvoirs: pouvoirs * 5,
    };
  return { ...d, total: Object.values(d).reduce((s, v) => s + v, 0) };
}
/** Points que le club accepte de lâcher : son envie, votre savoir-faire, votre agent. */
export function tolerance(m, d) {
  const c = m.clubs.get(d.clubId),
    note = d.note ?? evaluer(m, c, { baisse: d.baisse, plus: 12 }).note;
  return borner(9 + (note - 46) * 0.3, 5, 18) + ecart(m, 'negociation') * 6 + agent.marge(m) * 0.7;
}
export function refusNegocier(m, id) {
  const d = trouver(m, id);
  if (d?.etape !== 'offre') return 'Cette proposition n’est plus sur la table.';
  return d.tours.length >= K.TOURS_MAX
    ? 'Le club ne discutera plus : à prendre ou à laisser.'
    : eligibilite.refus(m, m.clubs.get(d.clubId));
}
/** Un tour de discussion. Rend { issue: 'accord' | 'contre' | 'refus' | 'rupture', motif }. */
export function negocier(m, id, x) {
  const non = refusNegocier(m, id);
  if (non) throw new Error(non);
  const d = trouver(m, id),
    c = m.clubs.get(d.clubId),
    t = lireTermes(x, d.offre),
    cle = JSON.stringify(t);
  if (JSON.stringify(d.offre) === cle) throw new Error('Ces conditions sont déjà sur la table.');
  if (d.tours.some((y) => y.cle === cle)) throw new Error('Le club a déjà répondu à ces conditions.');
  /* des copies : la suite de la discussion ne réécrit jamais un tour passé */
  const avant = structuredClone(d.offre),
    e = exigences(m, c, t, d.base),
    max = tolerance(m, d),
    trop = t.budget > capacite(m, c) * 0.6 && t.budget > d.base.budget;
  let issue,
    motif,
    refusees = [];
  if (trop) {
    issue = 'refus';
    motif = 'Le club n’a pas cet argent : il ne promettra pas un budget qu’il ne peut pas payer.';
    refusees = ['budget'];
    d.patience--;
  } else if (e.total <= max) {
    issue = 'accord';
    motif = 'Le club accepte ces conditions.';
    d.offre = structuredClone(t);
  } else if (e.total <= max * 2.2) {
    issue = 'contre';
    d.offre = couperLaPoire(d.base, t, borner(max / e.total, 0, 1));
    motif = 'Le club fait une partie du chemin. Ses nouvelles conditions sont sur la table.';
    d.patience--;
  } else {
    issue = 'refus';
    const lourd = Object.entries(e)
      .filter(([k]) => k !== 'total')
      .sort((a, b) => b[1] - a[1])[0][0];
    motif = `C’est trop pour le club, surtout ${LOURDS[lourd]}.`;
    d.patience -= e.total > max * 3.5 ? 2 : 1;
  }
  const rupture = d.patience <= 0 && issue === 'refus';
  d.tours.push({
    ...{ date: m.date, cle, issue: rupture ? 'rupture' : issue, motif, avant, demande: t, refusees },
    /* un refus ne dit rien des autres clauses : la réponse reste absente, l'offre précédente reste valable */
    reponse: issue === 'refus' ? null : structuredClone(d.offre),
    ...{ patience: Math.max(0, d.patience), echeance: d.echeance },
  });
  gagner(m, 'negociation', issue === 'accord' ? 0.4 : 0.2);
  if (issue !== 'refus') vie.majPoste(m, d);
  if (rupture) {
    fermer(m, d, 'rupture', 'Le club a mis fin aux discussions.');
    vie.poster(m, {
      ...{ type: 'club', sujet: 'candidature', de: c.nom, lien: 'emplois' },
      objet: `${c.nom} met fin aux discussions`,
      corps: [motif, 'Le club cherche désormais un autre entraîneur.'],
    });
    return { issue: 'rupture', motif };
  }
  return { issue, motif };
}
const LOURDS = {
  ...{ salaire: 'le salaire', ans: 'la durée', budget: 'le budget', primes: 'les primes' },
  ...{ indemnite: 'l’indemnité de départ', preavis: 'le préavis', pouvoirs: 'les pouvoirs demandés' },
};
/** Contre-proposition : la même part de chaque effort demandé ; un pouvoir ne se coupe pas en deux. */
function couperLaPoire(base, t, part) {
  const entre = (a, b) => (b > a ? arrondirMontant(a + (b - a) * part) : b),
    r = {
      ...structuredClone(t),
      ...{ salaire: entre(base.salaire, t.salaire), budget: entre(base.budget, t.budget) },
      primes: { europe: entre(base.primes.europe, t.primes.europe), titre: entre(base.primes.titre, t.primes.titre) },
      ans: t.ans > base.ans && part < 0.75 ? t.ans - 1 : t.ans,
      indemniteMois: Math.round(
        base.indemniteMois + (t.indemniteMois - base.indemniteMois) * (t.indemniteMois > base.indemniteMois ? part : 1),
      ),
    };
  let garde = Object.keys(t.pouvoirs).filter((k) => t.pouvoirs[k] && !base.pouvoirs[k]);
  garde = garde.slice(0, Math.floor(garde.length * part));
  for (const k of Object.keys(t.pouvoirs)) if (t.pouvoirs[k] && !base.pouvoirs[k]) r.pouvoirs[k] = garde.includes(k);
  return r;
}
/** Ce que l'agent conseille de demander : tout ce que le club devrait accepter, sur le point choisi. */
export function conseilAgent(m, id, priorite = 'salaire') {
  const d = trouver(m, id);
  if (!m.carriere.agent) throw new Error('Il vous faut un agent pour préparer une contre-offre.');
  if (d?.etape !== 'offre') throw new Error('Cette proposition n’est plus sur la table.');
  const max = tolerance(m, d) * 0.9,
    t = structuredClone(d.base);
  if (priorite === 'securite') t.indemniteMois = Math.min(18, t.indemniteMois + Math.floor(max / 1.1));
  else t.salaire = Math.floor((t.salaire * (1 + max / 90)) / 1e5) * 1e5;
  return t;
}

/* ---------- Signer, refuser, comparer ---------- */
export function refusSigner(m, id) {
  const d = trouver(m, id),
    c = m.clubs.get(d?.clubId);
  if (d?.etape !== 'offre') return 'Cette proposition n’est plus sur la table.';
  if (banc.protege(m)) return 'Un défi en cours ne permet pas de changer de club.';
  if (!c?.ligue || c.id === m.moi || (d.vacant && !c.interim)) return 'Ce poste n’est plus disponible.';
  const ferme = eligibilite.refus(m, c);
  if (ferme) return ferme;
  return d.offre.budget > capacite(m, c)
    ? `Le club n’a plus les ${vie.euros(d.offre.budget)} promis pour les transferts. Demandez moins, ou attendez qu’il les retrouve.`
    : null;
}
export function signer(m, id) {
  const non = refusSigner(m, id);
  if (non) throw new Error(non);
  banc.changerDeClub(m, trouver(m, id).clubId);
}
/** Appelé par la signature : promesses, budget promis et fin des autres discussions. */
export function installer(m, d) {
  const c = m.clubs.get(m.moi),
    l = promesses(m, d);
  if (d.offre.budget) {
    /* une enveloppe prise sur la trésorerie disponible, contrôlée avant la signature : rien n'est créé, rien n'est rogné */
    c.fin.budget += d.offre.budget;
    d.verse = d.offre.budget;
  }
  fermer(m, d, 'signe', 'Contrat signé');
  for (const x of l)
    engagements.promettre(m, { ...x, source: d.reponses.objectif ? 'entretien' : 'contrat', ref: d.id });
}
export function toutFermer(m, motif) {
  for (const d of ouverts(m)) fermer(m, d, 'retire', motif);
}
export const refusDecliner = (m, id) => (ouverts(m).some((d) => d.id === id) ? null : 'Ce dossier est déjà clos.');
export function decliner(m, id) {
  const non = refusDecliner(m, id);
  if (non) throw new Error(non);
  const d = trouver(m, id);
  fermer(m, d, 'refus', 'Vous avez mis fin aux discussions.');
}
/**
 * Ce que vaut une proposition, sans la réduire au salaire. `plancher` : ce qu'il touche même renvoyé au bout d'un an ;
 * `maximum` : contrat mené au bout, toutes primes gagnées. Les trois autres axes vont de 0 à 100.
 */
export function mesurer({ ans, salaire, primes, indemniteMois, pouvoirs }, { risque, projet }) {
  const reste = Math.max(0, ans - 1) * 12,
    plancher = salaire + Math.round((salaire * Math.min(reste, indemniteMois)) / 12),
    n = Object.values(pouvoirs);
  return {
    ...{ plancher, maximum: Math.round(ans * (salaire + primes.europe + primes.titre)) },
    securite: Math.round(borner(100 - risque * 0.75 - (ans === 1 ? 12 : 0) + indemniteMois)),
    ...{ projet: Math.round(projet), autonomie: Math.round((100 * n.filter(Boolean).length) / n.length) },
  };
}
/** Repère commun à plusieurs offres : 30 % d'argent garanti, 25 % de sécurité, 25 % de projet, 20 % d'autonomie. */
export function classer(l) {
  const haut = Math.max(...l.map((x) => x.plancher));
  return l
    .map((x) => ({
      ...x,
      repere: Math.round(30 * Math.sqrt(x.plancher / haut) + 0.25 * x.securite + 0.25 * x.projet + 0.2 * x.autonomie),
    }))
    .sort((a, b) => b.repere - a.repere);
}
/** Risque de départ, de 0 à 100 : le caractère de la direction, puis l'exigence promise. */
export function risqueDe(m, c, exigence = null) {
  const d = DIRECTIONS[caractere(m, c)],
    dur = { titre: 22, europe: 12, montee: 14, rang: 4, maintien: 0 }[exigence] ?? 5;
  return Math.round(borner((d.risque - 0.14) * 200 + (d.seuil - 22) * 1.5 + dur));
}
export const projetDe = (m, c) =>
  borner(
    (c.niveau - 64) * 3.2 +
      (m.europeDe(c.id) ? 12 : 0) +
      (c.division === 1 ? 8 : 0) +
      (c.fin.caisse > c.fin.revenus * 0.2 ? 5 : 0),
  );
export function comparer(m) {
  const l = ouverts(m)
      .filter((d) => d.etape === 'offre')
      .map((d) => {
        const c = m.clubs.get(d.clubId);
        return {
          id: d.id,
          clubId: c.id,
          ...mesurer(d.offre, { risque: risqueDe(m, c, d.reponses.objectif), projet: projetDe(m, c) }),
        };
      }),
    k = m.poste.contrat,
    c = m.clubs.get(m.moi);
  if (c?.ligue && k && l.length)
    l.push({
      ...{ id: 'actuel', clubId: c.id },
      ...mesurer(
        {
          ans: Math.max(1, Math.ceil(joursEntre(m.date, k.fin) / 365)),
          ...{ salaire: k.salaire, primes: k.primes ?? { europe: 0, titre: 0 }, indemniteMois: k.indemniteMois ?? 12 },
          pouvoirs: Object.fromEntries(
            Object.keys(l.length && ouverts(m).find((d) => d.offre).offre.pouvoirs).map((x) => [x, peut(m, x)]),
          ),
        },
        { risque: risqueDe(m, c), projet: projetDe(m, c) },
      ),
    });
  return l.length ? classer(l) : [];
}

/* ---------- Se servir d'une offre chez soi ---------- */
export function refusRenegocier(m, id) {
  const d = trouver(m, id);
  if (!m.moi) return 'Vous n’avez pas de club.';
  if (d?.etape !== 'offre') return 'Il faut une vraie proposition d’un autre club.';
  if (d.montree) return 'Votre direction connaît déjà cette proposition.';
  if (m.carriere.renegocie === m.annee) return 'Vous avez déjà utilisé une offre cette saison.';
  return d.offre.salaire <= m.poste.contrat.salaire ? 'Cette proposition ne paie pas mieux que votre contrat.' : null;
}
/** Une fois par saison : la direction s'aligne en partie, ou le prend mal. Rend { accord, motif, salaire }. */
export function renegocier(m, id) {
  const non = refusRenegocier(m, id);
  if (non) throw new Error(non);
  const d = trouver(m, id),
    c = m.clubs.get(m.moi),
    k = m.poste.contrat,
    s = siegeDe(m, c),
    note = s.confiance + (pertinente(m, 'direction') - 50) * 0.2 - s.conflit * 2;
  const avant = { salaire: k.salaire, fin: k.fin },
    noter = (issue, motif) => {
      /* le contrat en vigueur est la vraie réponse : un refus le laisse tel quel */
      const tour = {
        ...{ date: m.date, clubId: c.id, rivalId: d.clubId, issue, motif, avant },
        ...{ demande: { ...avant, salaire: d.offre.salaire }, reponse: { salaire: k.salaire, fin: k.fin } },
      };
      m.carriere.renegociations = [tour, ...(m.carriere.renegociations ?? [])].slice(0, K.RENEGOCIATIONS_MAX);
    };
  d.montree = true;
  m.carriere.renegocie = m.annee;
  gagner(m, 'negociation', 0.4);
  if (note >= 60) {
    const salaire = Math.max(
      k.salaire,
      arrondirMontant(Math.min(d.offre.salaire, k.salaire * 1.4, baseDe(m, c) * 1.6)),
    );
    changerSalaire(m, salaire, Math.max(k.reference ?? 0, baseDe(m, c)));
    k.fin = `${+k.fin.slice(0, 4) + 1}-06-30`;
    delete k.refus;
    fermer(m, d, 'refus', 'Vous restez dans votre club, avec un meilleur contrat.');
    const motif = 'La direction veut vous garder : salaire revu et une année de plus.';
    noter(salaire === d.offre.salaire ? 'accord' : 'contre', motif);
    return { accord: true, salaire, motif };
  }
  s.confiance = Math.max(0, s.confiance - 4);
  s.conflit = Math.min(20, s.conflit + 4);
  fait(m, { cle: `chantage-${d.id}`, motif: `Bras de fer avec ${c.nom}`, effets: { dirigeants: -1.5 } });
  const motif = 'La direction refuse de s’aligner et n’a pas aimé la méthode.';
  noter('refus', motif);
  return { accord: false, motif };
}

/* ---------- Se faire connaître ---------- */
/** Ce que change la manière de candidater, au moment de l'envoi. */
export function annoncer(m, c, publique) {
  const moi = m.clubs.get(m.moi),
    fuite = moi && !publique && generateur(m.graine, m.date, c.id, 'fuite')() < 0.2;
  if (!publique && !fuite) return;
  vie.publier(m, {
    ...{ categorie: 'Entraîneurs', clubs: [c.id, m.moi].filter(Boolean) },
    titre: publique ? `${m.manager} se verrait bien à ${c.nom}` : `${m.manager} aurait contacté ${c.nom}`,
    resume: publique ? 'Le manager affiche son intérêt.' : 'L’information devait rester confidentielle.',
    corps: [`Le banc de [[c:${c.id}]] est libre, et le nom circule.`],
  });
  if (!moi) return;
  const s = siegeDe(m, moi);
  s.confiance = Math.max(0, s.confiance - (publique ? 7 : 4));
  changer(m, 'supporters', publique ? -4 : -2);
}
/** Coûts à prévoir pour quitter le club actuel, avant de confirmer. */
export const coutDepart = (m) => (m.moi ? { preavis: coutPreavis(m), formation: aRembourser(m) } : null);

/* ---------- Chaque jour ---------- */
const PERIME = 'Vous n’avez pas répondu à temps.';
export function jour(m) {
  for (const d of ouverts(m)) {
    const c = m.clubs.get(d.clubId);
    if (!c?.ligue || c.id === m.moi || (d.vacant && !c.interim)) {
      fermer(m, d, 'pourvu', 'Le poste n’est plus disponible.');
      vie.poster(m, {
        ...{ type: 'staff', sujet: 'candidature', de: c?.nom ?? 'Club', lien: 'emplois' },
        objet: 'Ce poste n’est plus disponible',
        corps: ['Le club a trouvé une autre solution.'],
      });
    } else if (eligibilite.refus(m, c)) {
      /* dossier d'avant la règle, ou club qui a changé de catégorie : la raison est dite, le manager ne perd rien d'autre */
      const motif = eligibilite.refus(m, c);
      fermer(m, d, 'diplome', motif);
      vie.poster(m, {
        ...{ type: 'club', sujet: 'candidature', de: c.nom, objet: `${c.nom} ne peut pas vous engager` },
        ...{ lien: 'professionnel?onglet=formations', corps: [motif] },
      });
    } else if (d.etape === 'reflexion' && d.echeance <= m.date) trancher(m, d);
    else if (d.echeance < m.date) fermer(m, d, 'perime', PERIME);
  }
  if (banc.protege(m) || m.carriere.pause || m.sel?.poste) return;
  if (agent.trouve(m)) apporter(m);
  if (m.moi && m.date.endsWith('-10')) debaucher(m);
}
/** L'agent obtient un rendez-vous dans un club à portée qui cherche quelqu'un. */
function apporter(m) {
  const [c] = [...m.clubs.values()]
    .filter((x) => x.ligue && x.interim && !banc.quitteRecemment(m, x.id) && !dossierDuClub(m, x.id))
    .filter((x) => !eligibilite.refus(m, x))
    .map((x) => [evaluer(m, x).note, x])
    .filter(([n]) => n >= 30)
    .sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1))
    .map((x) => x[1]);
  if (c) inviter(m, c, 'agent', { plus: 6 });
}
/** Un club un peu plus grand, mécontent du sien, vient chercher un manager qui réussit. */
function debaucher(m) {
  const moi = m.clubs.get(m.moi),
    s = moi.siege;
  if (!moi.ligue || !s || s.confiance < 66 || s.v + s.n + s.d < 12) return;
  if (ouverts(m).length || generateur(m.graine, m.date, 'debauchage')() > 0.18) return;
  const r = banc.reputation(m),
    [c] = [...m.clubs.values()]
      .filter((x) => x.ligue && x.id !== moi.id && !x.interim && x.siege?.alerte && !banc.quitteRecemment(m, x.id))
      .filter((x) => x.niveau > moi.niveau && x.niveau <= Math.min(moi.niveau + 7, r + 2) && !eligibilite.refus(m, x))
      .sort((a, b) => b.niveau - a.niveau || (a.id < b.id ? -1 : 1));
  if (c) inviter(m, c, 'approche', { plus: 12, confidentiel: true });
}

/* ---------- Ce que montre l'écran ---------- */
/** Un entretien prêt à lire : chaque réponse, sa conséquence prévisible, et ce qui l'interdit. */
export function vueEntretien(m, d) {
  const c = m.clubs.get(d.clubId);
  return (d.questions ?? []).map((x) => ({
    ...{ q: x.q, texte: QUESTIONS[x.q], choisi: d.reponses[x.q] ?? null },
    options: x.options.map((o) => {
      const [nom, detail] = TEXTES[o.id](o.valeur);
      return {
        ...{ id: o.id, nom, detail, accueil: mot(effet(m, c, o.id, o.valeur)) },
        refus: d.etape === 'entretien' ? refusReponse(m, d.id, x.q, o.id) : null,
      };
    }),
  }));
}
export const nomOrigine = (d) => ORIGINES[d.origine];
