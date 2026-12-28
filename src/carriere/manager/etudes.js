/**
 * Diplômes et modules du manager. On paie à l'inscription, on apprend dans la durée, on progresse à la fin. Règles
 * fictives. Le club peut tout payer, en payer une partie, demander une année de contrat en échange, ou refuser. Aucun accès
 * à la page.
 */
import { ajouterJours, joursEntre } from '../../donnees/services/calculAge.js';
import { empreinte } from '../../donnees/services/hasard.js';
import { siegeDe } from '../confiance.js';
import { mouvement } from '../finances.js';
import * as vie from '../vie.js';
import { capacite } from './contrat.js';
import { operer, payerAuMieux } from './compte.js';
import { bourseDe, moisPlusTard } from './patrimoine.js';
import * as eligibilite from './eligibilite.js';
import { apprendre } from './personne.js';
import * as K from './reglages.js';
import { pertinente } from './reputation.js';

export const catalogue = { ...K.DIPLOMES, ...K.MODULES };
export { moisPlusTard };
const estDiplome = (id) => Object.hasOwn(K.DIPLOMES, id);
const poids = (id) => (estDiplome(id) ? 2 : 1);
const charge = (m) => m.carriere.etudes.enCours.reduce((s, x) => s + poids(x.id), 0);
const niveau = (d) => ['aucun', ...Object.keys(K.DIPLOMES)].indexOf(d);
/** Montant que la bourse réglerait aujourd'hui, en centimes. */
export const bourseDuJour = (m, id = K.BOURSE.diplome) => {
  const { personne: p, compte, bourse } = m.carriere;
  return bourseDe(id, {
    ...{ origine: p.origine, diplome: p.diplome, enPoste: Boolean(m.moi) },
    ...{ solde: compte.solde, deja: Boolean(bourse) },
  });
};
function refusBourse(m, id) {
  if (!K.BOURSE.active || id !== K.BOURSE.diplome) return 'Aucune bourse n’existe pour cette formation.';
  if (m.carriere.bourse) return 'La bourse ne se donne qu’une fois.';
  if (m.moi) return 'La bourse est réservée aux managers sans club.';
  if (m.carriere.compte.solde >= catalogue[id].cout) return 'Votre solde couvre l’inscription.';
  return bourseDuJour(m, id) ? null : 'Votre profil ne donne pas droit à la bourse.';
}
/** Pourquoi cette formation ne peut pas être suivie aujourd'hui, sans parler d'argent, ou null. */
function refusSuivre(m, { id, langue } = {}) {
  const x = catalogue[id],
    e = m.carriere.etudes,
    p = m.carriere.personne;
  if (!x) return 'Cette formation n’existe pas.';
  if (e.enCours.some((y) => y.id === id)) return 'Vous suivez déjà cette formation.';
  if (estDiplome(id)) {
    if (niveau(p.diplome) >= niveau(id)) return 'Vous avez déjà ce diplôme.';
    if (x.avant && niveau(p.diplome) < niveau(x.avant))
      return `Il faut d’abord le diplôme ${x.avant === 'PRO' ? 'Pro' : x.avant}.`;
  } else {
    const fin = e.finies.filter((y) => y.id === id && (y.langue ?? null) === (langue ?? null)).at(-1)?.fin,
      n = fin ? K.DELAI_MODULE - joursEntre(fin, m.date) : 0;
    if (n > 0) return `Vous venez de terminer ce module. Il sera de nouveau utile dans ${n} jours.`;
  }
  if (x.langue) {
    if (!K.LANGUES[langue]) return 'Choisissez une langue.';
    if ((p.langues[langue] ?? 0) >= 3) return 'Vous parlez déjà cette langue couramment.';
  }
  const place = m.moi ? K.CAPACITE_ETUDES.enPoste : K.CAPACITE_ETUDES.libre;
  return charge(m) + poids(id) > place
    ? 'Votre emploi du temps est plein. Terminez d’abord une formation en cours.'
    : null;
}
const manque = (m, montant) =>
  m.carriere.compte.solde < montant ? `Il vous manque ${vie.eurosExacts(montant - m.carriere.compte.solde)}.` : null;
/** Pourquoi une inscription est impossible, ou null. `payeur` : moi, club, ou bourse. */
export function refus(m, { id, langue, payeur = 'moi' } = {}) {
  const non = refusSuivre(m, { id, langue });
  if (non) return non;
  if (payeur === 'bourse') return refusBourse(m, id);
  if (payeur !== 'club') return manque(m, catalogue[id].cout);
  if (!m.moi) return 'Vous n’avez pas de club.';
  const d = m.carriere.etudes.demande;
  if (d?.etat === 'attente') return 'Le club étudie déjà une demande.';
  if (d?.etat === 'condition') return 'Le club attend votre réponse à sa proposition.';
  const n = d && d.etat !== 'caduc' ? K.FINANCEMENT.rappel - joursEntre(d.date, m.date) : 0;
  return n > 0 && d.clubId === m.moi ? `Le club a déjà répondu à une demande. Revenez dans ${n} jours.` : null;
}
/**
 * `parts` : qui a payé quoi, en centimes. `cout` reste la part du club, seule base d'un remboursement, comme dans les
 * anciennes sauvegardes.
 */
function commencer(m, { id, langue = null }, { club = null, parts }) {
  const e = m.carriere.etudes,
    x = catalogue[id];
  e.enCours.push({
    ...{ ref: `etu${++m.carriere.compteur}`, id, debut: m.date, fin: moisPlusTard(m.date, x.mois) },
    ...(x.langue ? { langue } : {}),
    ...(club ? { clubId: club, cout: parts.club } : {}),
    parts,
  });
}
const payer = (m, id, montant) =>
  montant > 0 &&
  operer(m, {
    ...{ id: `etude|${id}|${m.date}`, type: 'formation', montant: -montant, motif: catalogue[id].nom },
    contrepartie: 'Centre de formation des entraîneurs',
  });
/** Inscription. Payée par le manager tout de suite, ou demandée au club, qui répond en quelques jours. */
export function inscrire(m, { id, langue = null, payeur = 'moi' }) {
  const non = refus(m, { id, langue, payeur });
  if (non) throw new Error(non);
  const x = catalogue[id];
  if (payeur === 'club') {
    m.carriere.etudes.demande = {
      ...{ id, langue, date: m.date, clubId: m.moi, etat: 'attente' },
      reponseLe: ajouterJours(m.date, K.FINANCEMENT.reponse),
    };
    return 'demande';
  }
  /* la bourse va droit au centre : seule la part personnelle passe par le compte */
  const bourse = payeur === 'bourse' ? bourseDuJour(m, id) : 0;
  payer(m, id, x.cout - bourse);
  if (bourse) m.carriere.bourse = { date: m.date, diplome: id, montant: bourse };
  commencer(m, { id, langue }, { parts: { moi: x.cout - bourse, ...(bourse ? { bourse } : {}) } });
  return 'inscrit';
}

/* ---------- Quand le club paie ---------- */
/**
 * Avis de la direction : { note, facteurs, offre } ou { note, facteurs, motif } pour un refus. `offre` : type, part du club,
 * part du manager, et nouvelle fin de contrat s'il y en a une. À graine et situation égales, la réponse est la même.
 */
export function avisDuClub(m, id) {
  const c = m.clubs.get(m.moi),
    k = m.poste.contrat,
    F = K.FINANCEMENT,
    { cout, mois } = catalogue[id],
    { confiance } = siegeDe(m, c),
    nom = pertinente(m, 'direction'),
    ecart = c.bilan ? c.bilan.attendu - c.bilan.rang : 0,
    humeur = (empreinte(`${m.graine}|${c.id}|${id}|${m.annee}|etude`) % (2 * F.caractere + 1)) - F.caractere,
    cher = cout > c.fin.revenus * F.cher.part,
    libre = capacite(m, c),
    apport = (nom - 50) * F.reputation + K.borner(ecart * 2, -F.resultats, F.resultats),
    note = Math.round(confiance + humeur + apport - (cher ? F.cher.points : 0)),
    facteurs = [
      {
        bon: confiance >= 55,
        texte:
          confiance >= 55 ? 'La direction vous fait confiance.' : 'La confiance de la direction est encore fragile.',
      },
      { bon: nom >= 40, texte: nom >= 40 ? 'Votre réputation plaide pour vous.' : 'Votre réputation reste modeste.' },
      ...(ecart
        ? [
            {
              bon: ecart > 0,
              texte:
                ecart > 0 ? 'Vos résultats dépassent les attentes.' : 'Vos résultats sont en dessous des attentes.',
            },
          ]
        : []),
      ...(cher ? [{ bon: false, texte: 'Cette formation coûte cher pour ce club.' }] : []),
      ...(libre < cout * F.marge.partiel ? [{ bon: false, texte: 'Le club a peu d’argent disponible.' }] : []),
      ...(Math.abs(humeur) >= 4
        ? [
            {
              bon: humeur > 0,
              texte:
                humeur > 0
                  ? 'Ce club croit à la formation de ses entraîneurs.'
                  : 'Ce club investit peu dans la formation de ses entraîneurs.',
            },
          ]
        : []),
    ],
    non = (motif) => ({ note, facteurs, motif }),
    oui = (type, club, x = {}) => ({ note, facteurs, offre: { type, club, moi: cout - club, ...x } }),
    partiel = () => oui('partiel', Math.round((cout * F.part) / 100) * 100);
  if (libre < cout * F.marge.rien) return non('Le club n’a pas de marge pour cette dépense.');
  if (note < F.seuils.partiel) return non('La direction préfère que vous vous consacriez à l’équipe.');
  if (note < F.seuils.prolongation || libre < cout * F.marge.partiel) return partiel();
  /* un contrat qui s'arrête avant l'examen : le club veut profiter de ce qu'il paie */
  const court = k.fin < moisPlusTard(m.date, mois);
  if (note >= F.seuils.integral && !court) return oui('integral', cout);
  return joursEntre(m.date, k.fin) > F.contratLong * 365
    ? partiel()
    : oui('prolongation', cout, { finContrat: anDePlus(k.fin) });
}
const anDePlus = (fin) => `${+fin.slice(0, 4) + 1}-06-30`;
const jourMois = (d) => d.split('-').reverse().join('/');
function repondreClub(m, d) {
  const x = catalogue[d.id],
    a = avisDuClub(m, d.id),
    /* entre la demande et la réponse, le manager a pu s'inscrire ailleurs */
    non = refusSuivre(m, d) ?? a.motif;
  d.facteurs = a.facteurs;
  if (non)
    return finDemande(m, d, 'refus', non, [
      a.motif
        ? `Vous pouvez toujours payer cette formation vous-même : ${vie.eurosExacts(x.cout)}.`
        : 'Rien n’a été payé.',
    ]);
  d.offre = a.offre;
  if (a.offre.type === 'integral') return conclure(m, d);
  const { club, moi, finContrat } = a.offre;
  d.etat = 'condition';
  d.echeance = ajouterJours(m.date, K.FINANCEMENT.reflexion);
  vie.poster(m, {
    ...{ type: 'club', sujet: 'formation', de: 'Direction', lien: 'professionnel?onglet=formations' },
    objet: finContrat ? `${x.nom} : le club pose une condition` : `${x.nom} : le club paie une partie`,
    corps: [
      finContrat
        ? `Le club paie tout, soit ${vie.eurosExacts(club)}, si vous prolongez votre contrat d’un an, au même salaire, jusqu’au ${jourMois(finContrat)}.`
        : `Le club paie ${vie.eurosExacts(club)} sur ${vie.eurosExacts(x.cout)}. Il vous reste ${vie.eurosExacts(moi)} à payer sur votre compte personnel.`,
      a.facteurs.map((f) => f.texte).join(' '),
      `Si vous partez avant la fin, ou dans l’année qui suit, une partie des ${vie.eurosExacts(club)} vous sera retenue. Rien n’est payé avant votre accord.`,
    ],
    decision: {
      ...{ suite: { type: 'etude', id: d.id, clubId: m.moi }, bloquante: false, reponse: null, echeance: d.echeance },
      options: [
        {
          id: 'accepter',
          nom: finContrat ? 'Prolonger d’un an' : `Payer ${vie.eurosExacts(moi)}`,
          confirmer: finContrat
            ? `Votre contrat ira jusqu’au ${jourMois(finContrat)}. Vous ne payez rien.`
            : `${vie.eurosExacts(moi)} partent de votre compte aujourd’hui et la formation commence.`,
        },
        { id: 'refuser', nom: 'Refuser', confirmer: 'Vous pourrez toujours payer cette formation vous-même.' },
      ],
    },
  });
}
/** La question posée dans le courrier se ferme avec le dossier, d'où que vienne la réponse. */
function fermerCourrier(m, reponse) {
  for (const x of m.messages)
    if (x.decision?.suite?.type === 'etude' && !x.decision.reponse) x.decision.reponse = reponse;
}
function finDemande(m, d, etat, motif, plus = []) {
  Object.assign(d, { etat, motif });
  vie.poster(m, {
    ...{ type: 'staff', sujet: 'formation', de: 'Direction', lien: 'professionnel?onglet=formations' },
    objet: `${catalogue[d.id].nom} : réponse du club`,
    corps: [motif, ...(d.facteurs?.length ? [d.facteurs.map((f) => f.texte).join(' ')] : []), ...plus],
  });
}
/** Une demande d'avant les réponses partielles : le club payait tout contre une année de plus. */
const offreDe = (m, d) =>
  d.offre ?? {
    ...{ type: 'prolongation', club: catalogue[d.id].cout, moi: 0 },
    finContrat: m.poste.contrat && anDePlus(m.poste.contrat.fin),
  };
/** Pourquoi la proposition du club ne peut pas être acceptée maintenant, ou null. Tout est revérifié le jour de l'accord. */
export function refusAccepter(m) {
  const d = m.carriere.etudes.demande;
  if (d?.etat !== 'condition' || d.clubId !== m.moi || (d.echeance && d.echeance < m.date))
    return 'Cette proposition n’est plus valable.';
  const o = offreDe(m, d);
  if (o.finContrat && o.finContrat !== anDePlus(m.poste.contrat.fin))
    return 'Votre contrat a changé depuis cette proposition.';
  return (
    refusSuivre(m, d) ??
    manque(m, o.moi) ??
    (capacite(m, m.clubs.get(m.moi)) < o.club
      ? 'Le club n’a plus l’argent prévu. Il peut le retrouver avant l’échéance.'
      : null)
  );
}
/** Les deux paiements, le contrat et l'inscription : tout a été contrôlé avant la première écriture. */
function conclure(m, d) {
  const x = catalogue[d.id],
    o = offreDe(m, d);
  payer(m, d.id, o.moi);
  mouvement(m.clubs.get(m.moi).fin, -o.club, 'Formation du manager');
  if (o.finContrat) m.poste.contrat.fin = o.finContrat;
  commencer(m, d, { club: m.moi, parts: { ...(o.moi ? { moi: o.moi } : {}), club: o.club } });
  finDemande(
    m,
    d,
    'accorde',
    `Le club paie ${vie.eurosExacts(o.club)}${o.moi ? `, vous avez payé ${vie.eurosExacts(o.moi)}` : `, soit tout le prix`}. La formation commence aujourd’hui, jusqu’au ${jourMois(moisPlusTard(m.date, x.mois))}.${o.finContrat ? ` Votre contrat va jusqu’au ${jourMois(o.finContrat)}.` : ''}`,
  );
}
/** Réponse du manager à une proposition, depuis le courrier ou l'écran Formations. */
export function trancher(m, choix) {
  const d = m.carriere.etudes.demande;
  if (d?.etat !== 'condition') throw new Error('Cette proposition n’est plus valable.');
  if (choix !== 'accepter') Object.assign(d, { etat: 'refus', motif: 'Vous avez refusé la proposition du club.' });
  else {
    const non = refusAccepter(m);
    /* la question reste ouverte : le manager peut attendre un salaire ou finir un module */
    if (non) throw new Error(non);
    conclure(m, d);
  }
  fermerCourrier(m, choix);
}
export function repondre(m, suite, choix) {
  const d = m.carriere.etudes.demande;
  if (d?.etat === 'condition' && d.id === suite.id && m.moi === suite.clubId) trancher(m, choix);
}
/** Une proposition sans réponse s'éteint. Un contrat renouvelé entre-temps la rend sans objet. */
function veiller(m, d) {
  const passee = d.echeance
    ? d.echeance < m.date
    : m.messages.some(
        (x) => x.decision?.suite?.type === 'etude' && x.decision.suite.id === d.id && x.decision.reponse === 'expire',
      );
  if (passee) Object.assign(d, { etat: 'expire', motif: 'Vous n’avez pas répondu à temps. Rien n’a été payé.' });
  else if (d.offre?.finContrat && d.offre.finContrat !== anDePlus(m.poste.contrat.fin))
    Object.assign(d, { etat: 'caduc', motif: 'Votre contrat a changé : la proposition n’a plus d’objet.' });
  else return;
  fermerCourrier(m, 'expire');
}
/** Part à rembourser au club si l'on part aujourd'hui : elle baisse avec le temps. */
export function aRembourser(m, clubId = m.moi) {
  const e = m.carriere.etudes;
  return [...e.enCours, ...e.finies]
    .filter((x) => x.clubId === clubId && !x.rembourse)
    .reduce((s, x) => {
      const reste = K.FIDELITE_FORMATION - Math.max(0, joursEntre(x.fin, m.date));
      return s + (reste > 0 ? Math.round((x.cout * Math.min(K.FIDELITE_FORMATION, reste)) / K.FIDELITE_FORMATION) : 0);
    }, 0);
}
/** Départ choisi : le club récupère sa part. Après un renvoi, il ne demande rien. */
export function quitterClub(m, motif) {
  const c = m.clubs.get(m.moi),
    e = m.carriere.etudes,
    du = ['demission', 'parti'].includes(motif) ? aRembourser(m) : 0;
  if (du) {
    const v = payerAuMieux(m, {
      ...{ id: `rembourse|${c.id}|${m.date}`, type: 'formation', montant: du, clubId: c.id, contrepartie: c.nom },
      motif: 'Remboursement de formation',
    });
    if (v) mouvement(c.fin, v, 'Formation du manager');
  }
  for (const x of [...e.enCours, ...e.finies]) if (x.clubId === c.id) x.rembourse = true;
  if (['attente', 'condition'].includes(e.demande?.etat)) {
    Object.assign(e.demande, { etat: 'caduc', motif: 'Vous avez quitté ce club. Rien n’a été payé.' });
    fermerCourrier(m, 'expire');
  }
}
export function jour(m) {
  const e = m.carriere.etudes;
  if (e.demande?.etat === 'attente' && e.demande.reponseLe <= m.date) repondreClub(m, e.demande);
  else if (e.demande?.etat === 'condition') veiller(m, e.demande);
  for (const x of e.enCours.filter((y) => y.fin <= m.date)) {
    const f = catalogue[x.id],
      p = m.carriere.personne,
      deja = e.finies.filter((y) => y.id === x.id).length;
    e.enCours = e.enCours.filter((y) => y !== x);
    e.finies.push(x);
    apprendre(m, f.gains, 0.6 ** deja);
    const sansAcces = !eligibilite.peutTravailler(m);
    if (estDiplome(x.id)) p.diplome = x.id;
    /* la recherche d'emploi commence aujourd'hui : les semaines sans droit d'entraîner ne comptent pas */
    if (sansAcces && eligibilite.peutTravailler(m) && !m.moi) m.poste.libreDepuis = m.date;
    if (x.langue) p.langues[x.langue] = Math.min(3, (p.langues[x.langue] ?? 0) + 1);
    vie.poster(m, {
      ...{ type: 'club', sujet: 'formation', de: 'Centre de formation des entraîneurs', cle: `etude-${x.ref}` },
      lien: estDiplome(x.id) && !m.moi ? 'emplois' : 'professionnel?onglet=formations',
      objet: estDiplome(x.id) ? `${f.nom} obtenu` : `${f.nom} : terminé`,
      corps: [
        x.langue
          ? `${K.LANGUES[x.langue]} : ${K.MAITRISES[p.langues[x.langue]].toLowerCase()}.`
          : `Vos progrès : ${gainsEnMots(f)}.`,
        ...(estDiplome(x.id) ? debouches(m) : []),
      ],
    });
  }
}
/** Le jour d'un diplôme : ce qu'il ouvre, et ce que le marché offre vraiment aujourd'hui. */
function debouches(m) {
  if (!eligibilite.suivie(m)) return [];
  const n = [...m.clubs.values()].filter((c) => c.ligue && c.interim && !eligibilite.refus(m, c)).length;
  return [
    `Postes accessibles désormais : ${eligibilite.DEBOUCHES[m.carriere.personne.diplome].toLowerCase()}.`,
    n
      ? `${n} poste${n > 1 ? 's correspondent' : ' correspond'} aujourd’hui à votre diplôme. Réputation, expérience et résultats décideront ensuite.`
      : 'Aucun poste ne correspond aujourd’hui. Des bancs se libèrent toute la saison, et ces clubs peuvent maintenant vous contacter.',
  ];
}
export const gainsEnMots = (f) =>
  Object.keys(f.gains)
    .map((k) => K.COMPETENCES[k][0].toLowerCase())
    .join(', ');
