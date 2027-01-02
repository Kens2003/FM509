/**
 * Ce qui se raconte : messages au manager, articles et journal daté. Tout vient d'un fait enregistré ; une rumeur
 * s'appuie sur un indice réel et disparaît à la signature. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { classer } from '../saison/classement.js';
import { engagements } from './finances.js';
import { ageDe } from './joueurs.js';

const MAX_MESSAGES = 160,
  MAX_ARTICLES = 60;
export const euros = (c) => {
  const e = c / 100;
  return e >= 1e6 ? `${String(Math.round(e / 1e5) / 10).replace('.', ',')} M€` : `${Math.round(e / 1000)} k€`;
};
/** Montant à l'euro près, pour l'argent personnel : « 3 k€ » cacherait 2 500 €. */
export const eurosExacts = (c) => `${Math.round(c / 100).toLocaleString('fr-FR')} €`;
/**
 * `evenement` : { genre, niveau } pour ce qui mérite une fenêtre, voir src/interface/evenements.js. `cle` : un même fait
 * ne se raconte qu'une fois. `sujet` : l'alerte du calendrier qui le concerne, voir avance.js.
 */
export function poster(m, x) {
  if (!m.moi && x.type !== 'club') return null;
  if (x.cle && m.messages.some((y) => y.cle === x.cle)) return null;
  const id = `msg${++m.compteur}`;
  m.messages.unshift({ id, date: m.date, lu: false, ...x });
  if (m.messages.length > MAX_MESSAGES) m.messages.length = MAX_MESSAGES;
  return id;
}
export function publier(m, x) {
  m.articles.unshift({ id: `art${++m.compteur}`, date: m.date, clubs: [], joueurs: [], ...x });
  if (m.articles.length > MAX_ARTICLES) m.articles.length = MAX_ARTICLES;
}
const evenement = (genre, niveau = 'info') => ({ important: true, evenement: { genre, niveau } });
const nom = (m, id) => m.clubs.get(id)?.nom ?? 'club inconnu';

/* ---------- Joueurs ---------- */
export const blessure = (m, j, b) =>
  poster(m, {
    ...{ type: 'blessure', de: 'Médecin du club', objet: `${j.nom} blessé`, lien: 'preparation?onglet=medical' },
    ...(joursEntre(b.debut ?? m.date, b.retourMin ?? m.date) >= 45 ? evenement('blessure') : {}),
    corps: [
      `[[j:${j.id}]] souffre d’une blessure : ${b.type.toLowerCase()}.`,
      'La date de retour reste une estimation.',
    ],
  });
/** Un travail individuel vient d'aboutir ; `niveau` : fréquence atteinte, ou null si l'habitude a disparu. */
export const habitude = (m, j, quoi, niveau, sens) =>
  poster(m, {
    ...{ type: 'staff', de: 'Entraîneur adjoint', lien: `joueur/${j.id}` },
    objet: niveau ? `${j.nom} change son jeu` : `${j.nom} a perdu une habitude`,
    corps: [
      niveau
        ? `Le travail avec [[j:${j.id}]] ${sens === 'oublier' ? 'réduit' : 'installe'} une habitude : « ${quoi.toLowerCase()} », ${niveau} désormais.`
        : `[[j:${j.id}]] ne montre plus cette habitude : « ${quoi.toLowerCase()} ».`,
    ],
  });
export const staff = (m, p, poste, arrive) =>
  poster(m, {
    ...{ type: 'staff', de: 'Direction', lien: 'personnel', lu: true },
    objet: arrive ? `${p.nom} rejoint notre staff` : `${p.nom} quitte notre staff`,
    corps: [
      arrive
        ? `${p.nom} prend le poste suivant : ${poste.toLowerCase()}.`
        : `Le poste est vacant : ${poste.toLowerCase()}.`,
    ],
  });
export const depart = (m, j) =>
  poster(m, {
    ...{ type: 'club', de: 'Direction', objet: `Fin de contrat de ${j.nom}` },
    corps: [`Le contrat de [[j:${j.id}]] est arrivé à son terme. Le joueur est libre.`],
  });
export const retraite = (m, j) =>
  poster(m, {
    ...{ type: 'club', de: 'Direction', objet: `${j.nom} arrête sa carrière` },
    corps: [`${j.nom} met fin à sa carrière à ${ageDe(j, m.date)} ans.`],
  });
export function transfert(m, j, de, op) {
  /* arrivée ou départ qui compte pour nous : signature d'un joueur du niveau du onze, ou très grosse somme */
  if (m.moi && (op.vers === m.moi || de === m.moi) && op.type !== 'retour') {
    const niveau = m.clubs.get(m.moi).niveau;
    if ((op.montant ?? 0) >= 3_500_000_000 || j.moy >= niveau)
      poster(m, {
        ...{
          type: 'offre',
          de: 'Direction sportive',
          lien: `joueur/${j.id}`,
          cle: `transfert-${op.id ?? j.id + m.date}`,
        },
        ...evenement('transfert'),
        objet: op.vers === m.moi ? `${j.nom} est arrivé` : `${j.nom} a quitté le club`,
        corps: [
          op.vers === m.moi
            ? `[[j:${j.id}]] rejoint le groupe${de ? `, en provenance de [[c:${de}]]` : ''}.`
            : `[[j:${j.id}]] rejoint [[c:${op.vers}]]${op.montant ? ` pour ${euros(op.montant)}` : ''}.`,
        ],
      });
  }
  m.articles = m.articles.filter((a) => !(a.rumeur && a.joueurs.includes(j.id)));
  const gros = (op.montant ?? 0) >= 3_500_000_000,
    nous = op.vers === m.moi || de === m.moi;
  if (!gros && !nous) return;
  const c = nom(m, op.vers);
  publier(m, {
    ...{ categorie: 'Transferts', joueurs: [j.id], clubs: [op.vers, de].filter(Boolean) },
    titre: op.type === 'pret' ? `${j.nom} prêté à ${c}` : `${j.nom} s’engage avec ${c}`,
    resume: op.montant ? `${euros(op.montant)} versés à ${nom(m, de)}.` : 'Arrivée sans indemnité.',
    corps: [
      `[[c:${op.vers}]] enregistre l’arrivée de [[j:${j.id}]]${de ? `, venu de [[c:${de}]]` : ''}.`,
      op.montant ? `Le montant s’élève à ${euros(op.montant)}.` : 'Aucune indemnité n’a été versée.',
    ],
  });
}
/** Une clause vient d'être payée ou touchée : une ligne au courrier, si elle nous concerne. */
export const clausePayee = (m, c) => {
  if (c.doit !== m.moi && c.recoit !== m.moi) return null;
  const j = m.joueurs.get(c.joueurId),
    autre = c.doit === m.moi ? c.recoit : c.doit,
    quoi = { matchs: 'bonus de matchs', buts: 'bonus de buts', titres: 'bonus de titre', revente: 'part à la revente' };
  return poster(m, {
    ...{ type: 'club', de: 'Direction sportive', lien: 'finances', objet: `${j.nom} : ${quoi[c.type]}` },
    corps: [
      c.doit === m.moi
        ? `La condition est remplie : nous versons ${euros(c.montant)} à [[c:${autre}]].`
        : `La condition est remplie : [[c:${autre}]] nous verse ${euros(c.montant)}.`,
    ],
  });
};
export const annulation = (m, j, raisons) =>
  poster(m, {
    ...{ type: 'offre', de: 'Direction sportive', objet: `L’arrivée de ${j.nom} est annulée` },
    corps: [
      `L’arrivée prévue n’a pas pu être enregistrée (${raisons.join(', ')}). La somme réservée est de nouveau disponible.`,
    ],
  });
export const offreRecue = (m, o) => {
  const j = m.joueurs.get(o.joueurId);
  return poster(m, {
    ...{ type: 'offre', de: 'Direction sportive', objet: `Offre pour ${j.nom}`, lien: `offre/${o.id}` },
    /* un joueur majeur ou une très grosse somme : la proposition mérite mieux qu'une ligne au courrier */
    ...(o.montant >= 3_500_000_000 || j.moy >= m.clubs.get(m.moi).niveau ? evenement('offre', 'choix') : {}),
    corps: [
      `[[c:${o.clubId}]] ${o.retour ? 'revient et ' : ''}propose ${euros(o.montant)} pour [[j:${j.id}]].`,
      'Vous pouvez accepter, refuser ou demander davantage.',
    ],
  });
};
export const pretDemande = (m, o) => {
  const j = m.joueurs.get(o.joueurId);
  return poster(m, {
    ...{ type: 'offre', de: 'Direction sportive', objet: `Demande de prêt pour ${j.nom}`, lien: `offre/${o.id}` },
    corps: [
      `[[c:${o.clubId}]] souhaite accueillir [[j:${j.id}]] jusqu’à la fin de la saison.`,
      `Le club prendrait ${o.part} % de son salaire${o.montant ? ` et verserait ${euros(o.montant)}` : ''}${o.option ? `, avec une option d’achat de ${euros(o.option)}` : ''}.`,
    ],
  });
};
/** Une vente promise ne se fait pas : si l'argent était attendu, la direction et le directeur sportif le disent. */
export function venteManquee(m, o) {
  const j = m.joueurs.get(o.joueurId),
    f = m.clubs.get(m.moi).fin,
    { aPayer } = engagements(f, ajouterJours(m.date, 365)),
    manque = aPayer - f.caisse;
  return poster(m, {
    ...{ type: 'direction', de: 'Directeur sportif', objet: `La vente de ${j.nom} ne se fera pas`, lien: 'finances' },
    ...(manque > 0 ? { important: true, ...evenement('offre', 'info') } : {}),
    corps: [
      `L’accord avec [[c:${o.clubId}]] pour [[j:${j.id}]] n’a pas été conclu à temps. Les ${euros(o.montant)} prévus n’arriveront pas.`,
      manque > 0
        ? `Le président est prévenu : il reste ${euros(aPayer)} à payer dans l’année pour ${euros(f.caisse)} en caisse. Il faudra vendre, ou acheter moins.`
        : `La caisse couvre les paiements déjà promis : ${euros(f.caisse)}, pour ${euros(aPayer)} à payer dans l’année.`,
    ],
  });
}
export const reponse = (m, o) => {
  const j = m.joueurs.get(o.joueurId),
    t = {
      acceptee: 'accepte votre offre',
      contre: 'fait une contre-proposition',
      refusee: 'refuse votre offre',
      attente: o.accord ? 'accepte votre prix' : 'fait une nouvelle proposition',
      retiree: 'se retire',
    }[o.statut];
  if (!t) return null;
  return poster(m, {
    ...{ type: 'offre', de: 'Direction sportive', objet: `Réponse pour ${j.nom}`, lien: `offre/${o.id}` },
    corps: [`[[c:${o.clubId}]] ${t} pour [[j:${j.id}]].${o.motif ? ` ${o.motif}` : ''}`],
  });
};

/* ---------- Clubs et entraîneurs ---------- */
const minuscule = (t) => t[0].toLowerCase() + t.slice(1);
/** Aucun candidat n'a dit oui : l'adjoint continue, et l'on sait pourquoi. */
export function interimProlonge(m, c, refus) {
  m.journal.push({ date: m.date, type: 'banc-interim', clubId: c.id, motif: refus[0]?.raison ?? null });
  if (c.division !== 1 && c.ligue !== m.clubs.get(m.moi)?.ligue) return;
  publier(m, {
    ...{ categorie: 'Entraîneurs', clubs: [c.id], titre: `L’adjoint reste en place à ${c.nom}` },
    resume: 'La direction n’a pas encore trouvé son entraîneur.',
    corps: [
      `L’intérim se poursuit à [[c:${c.id}]], au plus tard jusqu’au ${c.interim.jusque.split('-').reverse().join('/')}.`,
      ...refus.slice(0, 3).map((x) => `[[e:${x.id}|${x.nom}]] a décliné : ${minuscule(x.raison)}.`),
    ],
  });
}
export function banc(m, c, quoi, { id, nom: qui, motif, examines = [], choisi = null, refus = [], mandat = null }) {
  const coach = id && qui ? `[[e:${id}|${qui}]]` : qui;
  m.journal.push({ date: m.date, type: `banc-${quoi}`, clubId: c.id, qui, motif: motif ?? null });
  if (c.division !== 1 && c.ligue !== m.clubs.get(m.moi)?.ligue) return;
  publier(m, {
    ...{ categorie: 'Entraîneurs', clubs: [c.id] },
    titre:
      quoi === 'depart' ? `${c.nom} se sépare de son entraîneur` : `${qui ?? 'Un nouvel entraîneur'} arrive à ${c.nom}`,
    resume: quoi === 'depart' ? `En cause : ${motif}.` : 'Il prend ses fonctions immédiatement.',
    corps:
      quoi === 'depart'
        ? [
            `[[c:${c.id}]] ${qui ? `se sépare de ${coach}` : 'change d’entraîneur'}. En cause : ${motif}.`,
            ...(mandat && mandat.v + mandat.n + mandat.d
              ? [
                  `Sous son mandat : ${mandat.v} victoire${mandat.v > 1 ? 's' : ''}, ${mandat.n} nul${mandat.n > 1 ? 's' : ''}, ${mandat.d} défaite${mandat.d > 1 ? 's' : ''}.`,
                ]
              : []),
            'Un adjoint assure l’intérim pendant que la direction compare plusieurs profils.',
          ]
        : [
            `[[c:${c.id}]] a choisi ${coach}.${choisi?.atout ? ` ${choisi.atout}.` : ''}`,
            ...(examines.length
              ? [`Également étudiés : ${examines.map((x) => `[[e:${x.id}|${x.nom}]]`).join(', ')}.`]
              : []),
            ...refus.slice(0, 2).map((x) => `[[e:${x.id}|${x.nom}]] a décliné : ${minuscule(x.raison)}.`),
          ],
  });
}
/** Un entraîneur sur la sellette, dans notre championnat seulement. */
export function bancMenace(m, c, qui, formation) {
  if (!m.moi || c.ligue !== m.clubs.get(m.moi)?.ligue || !qui) return;
  publier(m, {
    ...{ categorie: 'Entraîneurs', clubs: [c.id] },
    titre: `${qui} sous pression à ${c.nom}`,
    resume: 'La direction attend une réaction.',
    corps: [
      `Les dirigeants de [[c:${c.id}]] attendent mieux. Rien n’est décidé.`,
      ...(formation ? [`${qui} va changer de système et passer en ${formation}.`] : []),
    ],
  });
}
const contratEnBref = ({ ans, salaire }) =>
  `Contrat de ${ans} saison${ans > 1 ? 's' : ''}, ${euros(salaire)} brut par an. Vous pouvez signer, ou négocier d’abord.`;
/** Après une négociation, le courrier annonce les conditions à jour : c'est elles que l'on accepterait. */
export function majPoste(m, d) {
  const x = m.messages.find((y) => y.decision?.dossier === d.id && y.decision.poste && !y.decision.reponse);
  if (x) x.corps[1] = contratEnBref(d.offre);
}
/** `d` : dossier du manager, avec l'offre écrite et sa date limite. La négociation se fait dans l'écran Emplois. */
export function offrirPoste(m, c, raison, d) {
  const { offre } = d;
  poster(m, {
    ...{ type: 'club', de: c.nom, objet: `${c.nom} vous propose son banc`, lien: `emplois/${d.id}` },
    ...{ important: true, evenement: { genre: 'offreClub', niveau: 'choix' } },
    corps: [
      `[[c:${c.id}]] vous contacte. ${raison}`,
      contratEnBref(offre),
      m.moi ? 'Accepter vous fait quitter votre club immédiatement.' : 'Vous pouvez commencer dès aujourd’hui.',
    ],
    decision: {
      ...{ poste: c.id, dossier: d.id, bloquante: false, reponse: null, echeance: d.echeance },
      options: [
        {
          id: 'accepter',
          nom: 'Accepter',
          confirmer: `Vous rejoignez ${c.nom}. Cette décision est définitive.`,
        },
        { id: 'refuser', nom: 'Refuser', confirmer: 'Vous déclinez la proposition.' },
      ],
    },
  });
}
/** Fin d'un poste du manager humain : la carrière continue sans club. */
export function finDePoste(m, c, motif, indemnite, raison = null) {
  poster(m, {
    ...{ type: 'club', de: c.nom, lien: 'quartier' },
    ...(motif === 'licencie' ? { important: true, evenement: { genre: 'licenciement', niveau: 'info' } } : {}),
    objet: {
      retrait: `Votre aventure à ${c.nom} s’arrête là`,
      licencie: `${c.nom} met fin à votre contrat`,
      terme: `Votre contrat à ${c.nom} est terminé`,
      demission: `Vous avez quitté ${c.nom}`,
    }[motif],
    corps: [
      raison ? `En cause : ${raison}.` : 'Votre départ prend effet aujourd’hui.',
      ...(indemnite ? [`Le club vous verse ${euros(indemnite)} d’indemnité.`] : []),
      'Votre carrière continue : consultez les clubs qui cherchent un entraîneur et envoyez vos candidatures.',
    ],
  });
}
export const grade = (m, avant, apres) =>
  poster(m, {
    ...{ type: 'club', de: 'Direction', objet: `Votre grade passe de ${avant} à ${apres}` },
    corps: ['Il suit l’écart entre le classement attendu et celui obtenu.'],
  });

/* ---------- Matchs et saison ---------- */
export function apresMatch(m, x) {
  const chez = x.dom === m.moi,
    adverse = chez ? x.ext : x.dom,
    c = m.clubs.get(m.moi),
    derby = c.rivaux.includes(adverse) || (m.chronique.rivalites[[m.moi, adverse].sort().join('|')]?.s ?? 0) >= 12;
  poster(m, {
    ...{
      type: 'match',
      de: 'Analyste',
      objet: `${nom(m, x.dom)} – ${nom(m, x.ext)} : ${x.score.join(' – ')}`,
      lien: `rapport/${x.id}`,
    },
    corps: [
      `Le compte rendu de [[m:${x.id}|la rencontre]] est disponible.`,
      ...(derby ? [`Ce match face à un rival compte davantage pour les supporters.`] : []),
    ],
  });
}
/** Dix victoires d'affilée, puis tous les cinq matchs : assez rare pour être fêté. */
export function serieRare(m) {
  let n = 0;
  for (const x of m.saison.matchs
    .filter((y) => y.score && (y.dom === m.moi || y.ext === m.moi))
    .sort((a, b) => (a.date < b.date ? 1 : -1))) {
    const [a, b] = x.dom === m.moi ? x.score : [x.score[1], x.score[0]];
    if (a <= b) break;
    n++;
  }
  if (n < 10 || n % 5) return;
  poster(m, {
    ...{ type: 'club', de: 'Direction', cle: `serie-${m.date}`, lien: 'calendrier' },
    ...evenement('exceptionnel'),
    objet: `${n} victoires de suite`,
    corps: ['Une telle série est exceptionnelle. Tout le club vous félicite.'],
  });
}
/** Réponse à une question d'une ancienne sauvegarde ; les entretiens actuels sont dans presse/entretien.js. */
export function repondrePresse(m, msg, id) {
  if (id === 'passer') return;
  const x = m.matchDe(msg.decision.presse);
  publier(m, {
    ...{ categorie: 'Conférence', clubs: [m.moi] },
    titre: `${m.manager} après ${x ? `${nom(m, x.dom)} – ${nom(m, x.ext)}` : 'le match'}`,
    resume: `« ${msg.decision.options.find((o) => o.id === id).nom} »`,
    corps: [`« ${msg.decision.options.find((o) => o.id === id).nom} », a déclaré le manager de [[c:${m.moi}]].`],
  });
}
export function sacre(m, e) {
  if (e.type === 'barrage' && e.pays !== m.clubs.get(m.moi)?.pays) return;
  publier(m, {
    ...{
      categorie: e.type === 'europe' ? 'Europe' : e.type === 'barrage' ? 'Barrages' : 'Coupe',
      clubs: [e.vainqueur, e.finaliste],
    },
    titre: `${nom(m, e.vainqueur)} remporte ${e.type === 'barrage' ? 'les barrages' : `la finale : ${e.nom}`}`,
    resume: `Finaliste : ${nom(m, e.finaliste)}.`,
    corps: [`[[c:${e.vainqueur}]] s’impose face à [[c:${e.finaliste}]].`],
  });
  if (e.vainqueur === m.moi)
    poster(m, {
      ...evenement('trophee'),
      type: 'club',
      de: 'Direction',
      objet: `${e.nom} : le titre est à nous`,
      corps: ['Toute la direction vous félicite.'],
    });
}
export function finSaison(m, a) {
  if (!m.moi) return;
  const ligue = m.clubs.get(m.moi).ligue,
    place = a.classements[ligue].findIndex((x) => x[0] === m.moi) + 1;
  poster(m, {
    ...{ type: 'club', de: 'Direction', objet: `Fin de la saison ${a.saison}` },
    corps: [
      `Nous terminons ${place}${place === 1 ? 're' : 'e'} du championnat.`,
      'Les archives de la saison restent consultables.',
    ],
  });
}
export const nouvelleSaison = (m) =>
  poster(m, {
    ...{ type: 'club', de: 'Direction', objet: `Saison ${m.annee}-${m.annee + 1}` },
    corps: [
      'Le nouveau calendrier est prêt et le budget a été revu.',
      ...(m.jeunes.some((j) => j.date === m.date)
        ? ['De nouveaux jeunes du centre rejoignent le groupe professionnel.']
        : []),
    ],
  });

/** Titre de champion, montée, grande qualification, comptes dans le rouge : chacun une seule fois. */
function grandesDates(m) {
  const c = m.clubs.get(m.moi),
    matchs = c.ligue ? m.saison.championnats.get(c.ligue).matchs : [];
  if (matchs.length && matchs.every((x) => x.score)) {
    const e = m.edition(c.ligue),
      i = classer(m.divisions[c.ligue], matchs, { points: e.points, departage: e.departage }).findIndex(
        (x) => x.clubId === c.id,
      ),
      competition = m.base.championnats.get(c.ligue).nomCourt;
    if (!i)
      poster(m, {
        ...{ type: 'club', de: 'Direction', cle: `titre-${m.annee}`, lien: `competition/${c.ligue}` },
        ...evenement('trophee'),
        objet: `Champions : ${competition}`,
        corps: ['Le titre est à nous. Toute la direction félicite le staff et les joueurs.'],
      });
    if (e.promotions?.directes?.includes(i + 1))
      poster(m, {
        ...{ type: 'club', de: 'Direction', cle: `montee-${m.annee}`, lien: `competition/${c.ligue}` },
        ...evenement('qualification'),
        objet: 'Le club monte en première division',
        corps: [`Notre place en ${competition} nous ouvre la division supérieure.`],
      });
  }
  /* demi-finale et finale : le prochain tour est tiré et nous y sommes */
  for (const x of m.saison.autres) {
    if (x.score || (x.dom !== m.moi && x.ext !== m.moi) || !/^(Demi|Finale)/.test(x.tour ?? '')) continue;
    const e = m.epreuves[x.comp],
      finale = x.tour === 'Finale';
    if (
      !e ||
      ['barrage', 'super'].includes(e.type) ||
      !m.saison.autres.some((y) => y.comp === x.comp && y.score && [y.dom, y.ext].includes(m.moi))
    )
      continue;
    poster(m, {
      ...{ type: 'club', de: 'Direction', lien: `competition/${x.comp}` },
      ...{ cle: `tour-${m.annee}-${x.comp}-${finale ? 'finale' : 'demie'}`, ...evenement('qualification') },
      objet: `${e.nom} : nous sommes en ${finale ? 'finale' : 'demi-finale'}`,
      corps: [`Prochain adversaire : [[c:${x.dom === m.moi ? x.ext : x.dom}]].`],
    });
  }
  if (m.date.endsWith('-01') && c.fin.caisse < 0)
    poster(m, {
      ...{ type: 'club', de: 'Direction', cle: `rouge-${m.annee}`, lien: 'finances' },
      ...evenement('finances'),
      objet: 'Les comptes du club sont dans le rouge',
      corps: ['La trésorerie est négative. Les prochains achats devront attendre des ventes ou de nouvelles recettes.'],
    });
}
/** Alertes du marché et rumeurs. */
export function jour(m) {
  if (!m.moi) return;
  const h = m.horizon(m.moi);
  if (h.ouvert && [30, 7, 1].includes(h.jours))
    poster(m, {
      ...{
        type: 'offre',
        de: 'Direction sportive',
        objet: h.jours === 1 ? 'Le marché ferme demain' : `Le marché ferme dans ${h.jours} jours`,
      },
      ...{ lien: 'transferts', corps: ['Après la fermeture, seuls les joueurs libres peuvent encore arriver.'] },
    });
  grandesDates(m);
  if (h.ouvert && m.date === m.marcheOuvert) return;
  const R = generateur(m.graine, m.date, 'rumeur');
  if (h.ouvert && R() < 0.12) rumeur(m, R);
  m.articles = m.articles.filter((a) => !a.rumeur || joursEntre(a.date, m.date) < 15);
}
/** Indices admis : joueur sur la liste des transferts, ou offre réellement en cours. */
function rumeur(m, R) {
  const o = m.dossiers.find((x) => ['attente', 'contre', 'acceptee'].includes(x.statut)),
    listes = o ? [] : m.effectif(m.moi).filter((j) => j.liste),
    j = o ? m.joueurs.get(o.joueurId) : listes[Math.floor(R() * listes.length)];
  if (!j || m.articles.some((a) => a.rumeur && a.joueurs.includes(j.id))) return;
  publier(m, {
    ...{ categorie: 'Rumeur', rumeur: true, joueurs: [j.id], clubs: [j.clubId, o?.clubId].filter(Boolean) },
    titre: `L’avenir de ${j.nom} en question`,
    resume: o ? 'Des discussions seraient en cours.' : 'Le joueur serait disponible.',
    corps: [`Selon la presse, [[j:${j.id}]] pourrait changer de club. Rien n’est signé.`],
  });
}
