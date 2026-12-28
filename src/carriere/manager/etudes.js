/**
 * Diplômes et modules du manager. On paie à l'inscription, on apprend dans la durée, on progresse à la fin. Règles
 * fictives. Le club peut payer, refuser ou demander une année de plus en échange. Aucun accès à la page.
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
/** Pourquoi une inscription est impossible, ou null. `payeur` : moi, club, ou bourse. */
export function refus(m, { id, langue, payeur = 'moi' } = {}) {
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
  if (charge(m) + poids(id) > place) return 'Votre emploi du temps est plein. Terminez d’abord une formation en cours.';
  if (payeur === 'bourse') return refusBourse(m, id);
  if (payeur === 'club') {
    if (!m.moi) return 'Vous n’avez pas de club.';
    const d = e.demande;
    if (d?.etat === 'attente') return 'Le club étudie déjà une demande.';
    const n = d ? 120 - joursEntre(d.date, m.date) : 0;
    return n > 0 && d.clubId === m.moi ? `Le club a déjà répondu à une demande. Revenez dans ${n} jours.` : null;
  }
  return m.carriere.compte.solde < x.cout ? `Il vous manque ${vie.euros(x.cout - m.carriere.compte.solde)}.` : null;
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
      reponseLe: ajouterJours(m.date, 3),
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
/** Réponse du club : elle dépend de sa confiance et de ses moyens, avec une part de caractère fixe. */
function repondreClub(m, d) {
  const c = m.clubs.get(m.moi),
    x = catalogue[d.id],
    { confiance } = siegeDe(m, c),
    humeur = (empreinte(`${m.graine}|${c.id}|${d.id}|${m.annee}|etude`) % 21) - 10,
    note = confiance + humeur - (x.cout > c.fin.revenus * 0.0006 ? 12 : 0);
  if (capacite(m, c) < x.cout * 4) return finDemande(m, d, 'refus', 'Le club n’a pas de marge pour cette dépense.');
  if (note < 45) return finDemande(m, d, 'refus', 'La direction préfère que vous vous consacriez à l’équipe.');
  if (note >= 64) return financer(m, d);
  const k = m.poste.contrat;
  d.etat = 'condition';
  vie.poster(m, {
    ...{
      type: 'club',
      de: 'Direction',
      objet: `${x.nom} : le club pose une condition`,
      lien: 'professionnel?onglet=formations',
    },
    corps: [
      `Le club paie ${vie.euros(x.cout)} si vous prolongez votre contrat d’un an, au même salaire.`,
      'Si vous partez avant la fin, ou dans l’année qui suit, une partie des frais vous sera retenue.',
    ],
    decision: {
      ...{
        suite: { type: 'etude', id: d.id, clubId: c.id },
        bloquante: false,
        reponse: null,
        echeance: ajouterJours(m.date, 14),
      },
      options: [
        {
          id: 'accepter',
          nom: 'Prolonger d’un an',
          confirmer: `Votre contrat ira jusqu’au 30 juin ${+k.fin.slice(0, 4) + 1}.`,
        },
        { id: 'refuser', nom: 'Refuser', confirmer: 'Vous pourrez toujours payer cette formation vous-même.' },
      ],
    },
  });
}
function finDemande(m, d, etat, motif) {
  Object.assign(d, { etat, motif });
  vie.poster(m, {
    ...{
      type: 'staff',
      de: 'Direction',
      objet: `${catalogue[d.id].nom} : réponse du club`,
      lien: 'professionnel?onglet=formations',
    },
    corps: [motif],
  });
}
function financer(m, d) {
  const x = catalogue[d.id];
  mouvement(m.clubs.get(m.moi).fin, -x.cout, 'Formation du manager');
  commencer(m, d, { club: m.moi, parts: { club: x.cout } });
  finDemande(m, d, 'accorde', `Le club paie ${vie.euros(x.cout)}. La formation commence aujourd’hui.`);
}
export function repondre(m, suite, choix) {
  const d = m.carriere.etudes.demande;
  if (!d || d.etat !== 'condition' || d.id !== suite.id || m.moi !== suite.clubId) return;
  if (choix !== 'accepter')
    return void Object.assign(d, { etat: 'refus', motif: 'Vous avez refusé la condition du club.' });
  /* entre-temps, l'emploi du temps a pu se remplir */
  const non = refus(m, { id: d.id, langue: d.langue });
  if (non && !non.startsWith('Il vous manque')) return void Object.assign(d, { etat: 'refus', motif: non });
  const k = m.poste.contrat;
  k.fin = `${+k.fin.slice(0, 4) + 1}-06-30`;
  financer(m, d);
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
  if (['attente', 'condition'].includes(e.demande?.etat)) e.demande.etat = 'caduc';
}
export function jour(m) {
  const e = m.carriere.etudes;
  if (e.demande?.etat === 'attente' && e.demande.reponseLe <= m.date) repondreClub(m, e.demande);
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
      ...{ type: 'club', de: 'Centre de formation des entraîneurs', cle: `etude-${x.ref}` },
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
