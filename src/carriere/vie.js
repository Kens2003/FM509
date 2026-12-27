/**
 * Ce qui se raconte : messages au manager, articles et journal daté. Tout vient d'un fait enregistré ; une rumeur
 * s'appuie sur un indice réel et disparaît à la signature. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { ageDe } from './joueurs.js';

const MAX_MESSAGES = 160,
  MAX_ARTICLES = 60;
export const euros = (c) => {
  const e = c / 100;
  return e >= 1e6 ? `${String(Math.round(e / 1e5) / 10).replace('.', ',')} M€` : `${Math.round(e / 1000)} k€`;
};
export function poster(m, x) {
  if (!m.moi && x.type !== 'club') return null;
  const id = `msg${++m.compteur}`;
  m.messages.unshift({ id, date: m.date, lu: false, ...x });
  if (m.messages.length > MAX_MESSAGES) m.messages.length = MAX_MESSAGES;
  return id;
}
export function publier(m, x) {
  m.articles.unshift({ id: `art${++m.compteur}`, date: m.date, clubs: [], joueurs: [], ...x });
  if (m.articles.length > MAX_ARTICLES) m.articles.length = MAX_ARTICLES;
}
const nom = (m, id) => m.clubs.get(id)?.nom ?? 'club inconnu';

/* ---------- Joueurs ---------- */
export const blessure = (m, j, b) =>
  poster(m, {
    ...{ type: 'blessure', de: 'Médecin du club', objet: `${j.nom} blessé`, lien: 'preparation?onglet=medical' },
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
    corps: [
      `[[c:${o.clubId}]] ${o.retour ? 'revient et ' : ''}propose ${euros(o.montant)} pour [[j:${j.id}]].`,
      'Vous pouvez accepter, refuser ou demander davantage.',
    ],
  });
};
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
export function banc(m, c, quoi, { nom: qui, motif }) {
  m.journal.push({ date: m.date, type: `banc-${quoi}`, clubId: c.id, qui, motif: motif ?? null });
  if (c.division !== 1 && c.ligue !== m.clubs.get(m.moi)?.ligue) return;
  publier(m, {
    ...{ categorie: 'Entraîneurs', clubs: [c.id] },
    titre:
      quoi === 'depart' ? `${c.nom} se sépare de son entraîneur` : `${qui ?? 'Un nouvel entraîneur'} arrive à ${c.nom}`,
    resume: quoi === 'depart' ? `Le club est ${motif}.` : 'Il prend ses fonctions immédiatement.',
    corps: [
      quoi === 'depart'
        ? `[[c:${c.id}]] ${qui ? `se sépare de ${qui}` : 'change d’entraîneur'}. Un adjoint assure l’intérim.`
        : `[[c:${c.id}]] a choisi ${qui}.`,
    ],
  });
}
/** Un club qui vient de se séparer de son entraîneur peut s'intéresser au manager humain. */
export function proposerPoste(m, c) {
  const moi = m.clubs.get(m.moi),
    R = generateur(m.graine, c.id, m.date, 'poste');
  /* sans club, on commence par des équipes plus modestes */
  if (moi ? Math.abs(c.niveau - moi.niveau) > 6 || R() > 0.3 : c.niveau > 74) return;
  if (m.messages.some((x) => x.decision?.poste && !x.decision.reponse)) return;
  poster(m, {
    ...{ type: 'club', de: c.nom, objet: `${c.nom} vous propose son banc` },
    corps: [
      `[[c:${c.id}]] cherche un manager et pense à vous.`,
      'Accepter vous fait quitter votre club immédiatement.',
    ],
    decision: {
      ...{ poste: c.id, bloquante: false, reponse: null },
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
export const grade = (m, avant, apres) =>
  poster(m, {
    ...{ type: 'club', de: 'Direction', objet: `Votre grade passe de ${avant} à ${apres}` },
    corps: ['Il suit l’écart entre le classement attendu et celui obtenu.'],
  });

/* ---------- Matchs et saison ---------- */
export function apresMatch(m, x) {
  const chez = x.dom === m.moi,
    adverse = chez ? x.ext : x.dom,
    [a, b] = chez ? x.score : [...x.score].reverse(),
    c = m.clubs.get(m.moi),
    derby = c.rivaux.includes(adverse);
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
  if (derby || Math.abs(a - b) >= 3 || x.neutre)
    conference(m, x, x.neutre ? 'finale' : derby ? 'derby' : a > b ? 'large' : 'lourde', adverse);
}
/** Trois tons : sobre, ambitieux, protecteur. */
const QUESTIONS = {
  finale: [
    'Que retenez-vous de cette finale ?',
    'Une finale se prépare toute une saison.',
    'Nous reviendrons pour en jouer d’autres.',
    'Je veux que l’on parle d’abord de mes joueurs.',
  ],
  derby: [
    'Que représentait ce match face à un rival ?',
    'Nous l’avons préparé comme les autres.',
    'Il compte double pour nos supporters.',
    'Mes joueurs ont tenu leur rang, laissez-les souffler.',
  ],
  large: [
    'Cette victoire change-t-elle vos ambitions ?',
    'Rien ne change, on avance match après match.',
    'Nous pouvons viser plus haut.',
    'Ne mettons pas de pression inutile sur le groupe.',
  ],
  lourde: [
    'Comment expliquez-vous cet écart ?',
    'La responsabilité est la mienne.',
    'Nous répondrons dès le prochain match.',
    'Je ne critiquerai aucun joueur en public.',
  ],
};
/** Conférence facultative : elle ne bloque jamais le calendrier et ne change aucun résultat. */
function conference(m, x, genre, adverse) {
  const [q, ...reponses] = QUESTIONS[genre];
  poster(m, {
    ...{ type: 'match', de: 'Service de presse', objet: 'La presse vous attend' },
    corps: [
      `Après la rencontre face à [[c:${adverse}]], un journaliste demande : « ${q} »`,
      'Vous pouvez ne pas répondre.',
    ],
    decision: {
      ...{ presse: x.id, bloquante: false, reponse: null },
      options: [
        ...reponses.map((nom, i) => ({ id: `r${i + 1}`, nom, confirmer: 'Votre réponse sera publiée.' })),
        { id: 'passer', nom: 'Ne pas répondre', confirmer: 'La conférence est annulée.' },
      ],
    },
  });
}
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
