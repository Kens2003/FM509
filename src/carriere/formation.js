/**
 * Le centre de formation du club dirigé : une équipe de jeunes conduite par son propre entraîneur, un championnat, des
 * joueurs qui grandissent. Le manager consulte ; ses seules décisions portent sur son groupe : y envoyer un joueur, l'en
 * faire revenir, faire monter un jeune. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { classer } from '../saison/classement.js';
import { inventer } from '../competitions/externes.js';
import * as J from './joueurs.js';
import { effet } from './personnel.js';
import { formerJeune } from './saisons.js';
import { toucher } from './presse/consequences.js';
import { changer, changerJoueur, relationAvec } from './presse/relations.js';
import { notesRecentes } from './presse/faits.js';
import { retenirSortie } from './reglement.js';
import * as vie from './vie.js';

export const AGE_MAX = 20;
const EFFECTIF = 'GK GK CB CB CB CB LB LB RB RB DM DM CM CM CM AM AM LW LW RW RW ST ST ST'.split(' '),
  CLUBS = 12,
  /* le manager ne peut pas vider son vestiaire */
  ECARTES = 4;
const METHODES = {
  jeu: 'Le ballon d’abord : passes courtes et prises d’initiative.',
  intensite: 'Beaucoup de courses et un pressing sans calcul.',
  rigueur: 'Une équipe en place, qui apprend à défendre ensemble.',
  liberte: 'Des un contre un, des dribbles et le droit de se tromper.',
};
const LIGNES = [
  [1, ['GK']],
  [4, ['CB', 'LB', 'RB', 'LWB', 'RWB']],
  [3, ['DM', 'CM', 'AM', 'LM', 'RM']],
  [3, ['LW', 'RW', 'ST', 'SS']],
];
const BUTS = { ST: 5, SS: 4, LW: 3, RW: 3, AM: 3, CM: 2, LM: 1.6, RM: 1.6, DM: 0.8, LB: 0.5, RB: 0.5, CB: 0.6 };
const PASSES = { AM: 4, CM: 3, LW: 3.4, RW: 3.4, LM: 3, RM: 3, LB: 1.8, RB: 1.8, DM: 1.5, ST: 1.8, SS: 2.4, CB: 0.5 };
const samedi = (d) => ajouterJours(d, (6 - new Date(`${d}T00:00:00Z`).getUTCDay() + 7) % 7);
const poisson = (R, l) => {
  let n = 0;
  for (let p = R(), s = Math.exp(-l), t = s; p > s && n < 9; s += t) t *= l / ++n;
  return n;
};

/* ---------- Ouverture ---------- */
/** Chaque club dirigé a son centre. Une ancienne sauvegarde ou un nouveau poste en reçoit un à la première lecture. */
export function ouvrir(m) {
  if (m.formation && m.formation.clubId !== m.moi) quitter(m);
  if (!m.moi || !m.clubs.get(m.moi)) return;
  if (!m.formation) {
    const c = m.clubs.get(m.moi),
      R = generateur(m.graine, c.id, m.date, 'centre'),
      { nomUsuel } = inventer(R, c.pays, new Set(), 0.1);
    m.formation = {
      ...{ clubId: c.id, annee: null, clubs: [], matchs: [], monte: [], avis: {} },
      coach: { nom: nomUsuel, methode: Object.keys(METHODES)[Math.floor(R() * 4)], depuis: m.annee },
    };
    completer(m, R);
  }
  if (m.formation.annee !== m.annee) nouvelleSaison(m);
}
function completer(m, R) {
  const c = m.clubs.get(m.moi),
    l = m.jeunesDe(c.id).map((j) => j.poste);
  for (const p of EFFECTIF) {
    const i = l.indexOf(p);
    if (i >= 0) l.splice(i, 1);
    else formerJeune(m, c, p, R, { centre: true });
  }
  if (m.desordre) m.reindexer();
}
/** Le manager s'en va : ses écartés reviennent au groupe, les jeunes jamais appelés sortent du récit. */
function quitter(m) {
  for (const j of [...m.jeunesDe(m.formation.clubId)])
    if (j.sanction) {
      m.affecter(j, null);
      j.sanction = null;
    } else {
      m.liberer(j);
      j.retraite = m.date;
    }
  m.formation = null;
  m.reindexer();
}
/** Championnat de douze équipes : deux tours, puis une phase finale à quatre. */
function nouvelleSaison(m) {
  const f = m.formation,
    c = m.clubs.get(m.moi),
    pays = [...m.clubs.values()].filter((x) => x.pays === c.pays && x.ligue && x.id !== c.id),
    adverses = pays.sort((a, b) => b.jeunes - a.jeunes || (a.id < b.id ? -1 : 1)).slice(0, CLUBS - 1),
    l = [c.id, ...adverses.map((x) => x.id)];
  Object.assign(f, { annee: m.annee, clubs: [...l].sort(), matchs: [], monte: [], avis: {}, titre: null });
  for (const j of m.jeunesDe(c.id)) j.statsJeunes = null;
  const n = l.length;
  if (n < 4) return;
  const tour = n % 2 ? [...l, null] : [...l],
    k = tour.length;
  let date = samedi(`${m.annee}-09-01`);
  const dates = [];
  while (dates.length < 2 * (k - 1)) {
    if (!(date > `${m.annee}-12-18` && date < `${m.annee + 1}-01-12`)) dates.push(date);
    date = ajouterJours(date, 7);
  }
  for (let j = 0; j < 2 * (k - 1); j++) {
    for (let i = 0; i < k / 2; i++) {
      const [a, b] = [tour[i], tour[k - 1 - i]];
      if (!a || !b) continue;
      const inverse = (j + i) % 2 === 0 ? j < k - 1 : j >= k - 1;
      f.matchs.push({ j: j + 1, date: dates[j], dom: inverse ? b : a, ext: inverse ? a : b, score: null });
    }
    tour.splice(1, 0, tour.pop());
  }
}
/** Chaque été : les plus âgés choisissent leur voie, une nouvelle promotion arrive. */
export function ete(m) {
  if (!m.moi || m.formation?.clubId !== m.moi) return ouvrir(m);
  const c = m.clubs.get(m.moi),
    R = generateur(m.graine, c.id, m.annee, 'promotion'),
    partis = [];
  for (const j of [...m.jeunesDe(c.id)]) {
    if (j.sanction || J.ageDe(j, m.date) < AGE_MAX || !m.moi) continue;
    if (j.moy >= c.niveau - 9) {
      m.affecter(j, null);
      m.formation.monte.push(j.id);
      j.contrat.statut = 'espoir';
      continue;
    }
    partis.push(j);
    retenirSortie(m, j, c.id, m.pourparlers[j.id]);
    m.liberer(j);
    m.consigner({ joueurId: j.id, de: c.id, vers: null, type: 'Fin de formation', montant: 0 });
  }
  completer(m, R);
  nouvelleSaison(m);
  const arrives = m.jeunesDe(c.id).filter((j) => j.contrat.debut === m.date).length;
  vie.poster(m, {
    ...{ type: 'staff', de: m.formation.coach.nom, lien: 'formation', objet: 'La nouvelle promotion est là' },
    corps: [
      `${arrives} jeunes rejoignent le centre de formation.`,
      partis.length
        ? `Ils nous quittent : ${partis
            .slice(0, 6)
            .map((j) => `[[j:${j.id}]]`)
            .join(', ')}.`
        : 'Aucun départ cet été.',
    ],
  });
}

/* ---------- Le jour de match ---------- */
/** Onze du jour : ceux qui n'ont pas joué avec les professionnels depuis deux jours. */
function onze(m, R) {
  const l = m
      .jeunesDe(m.moi)
      .filter((j) => J.disponible(j) && !j.charges.some(([d]) => joursEntre(d, m.date) < 2))
      .map((j) => [j.moy + R() * 5 + (j.cond - 80) / 10, j])
      .sort((a, b) => b[0] - a[0])
      .map((x) => x[1]),
    pris = LIGNES.flatMap(([n, postes]) => l.filter((j) => postes.includes(j.poste)).slice(0, n));
  for (const j of l) if (pris.length < 11 && !pris.includes(j) && j.poste !== 'GK') pris.push(j);
  return { titulaires: pris, banc: l.filter((j) => !pris.includes(j) && j.poste !== 'GK').slice(0, 5) };
}
const forceDe = (m, id) => {
  const c = m.clubs.get(id);
  /* les écarts entre jeunes sont plus faibles qu'entre professionnels */
  return 61 + (c.niveau - 76) * 0.45 + (c.jeunes - 50) / 8;
};
function tirerBut(R, joue, poids, sauf) {
  const l = [...joue.keys()],
    w = l.map((j) => (j === sauf ? 0 : (poids[j.poste] ?? 0) * (j.moy / 60) ** 2 * joue.get(j)));
  let u = R() * w.reduce((s, x) => s + x, 0);
  return l.find((_, i) => (u -= w[i]) < 0) ?? null;
}
function jouer(m, x) {
  const R = generateur(m.graine, x.date, x.dom, x.ext, 'jeunes'),
    camp = x.dom === m.moi ? 0 : x.ext === m.moi ? 1 : -1,
    { titulaires, banc } = camp < 0 ? {} : onze(m, R),
    force = [x.dom, x.ext].map((id, i) =>
      i === camp ? titulaires.reduce((s, j) => s + j.moy, 0) / Math.max(8, titulaires.length) : forceDe(m, id),
    ),
    ecart = (force[0] - force[1]) / 17 + (x.tour === 'Finale' ? 0 : 0.12);
  x.score = [poisson(R, 1.55 * Math.exp(ecart)), poisson(R, 1.55 * Math.exp(-ecart))];
  if (x.tour && x.score[0] === x.score[1]) x.tab = R() < 0.5 ? [5, 4] : [3, 4];
  if (camp < 0) return;
  const joue = new Map(titulaires.map((j) => [j, 90]));
  banc.forEach((j, i) => {
    const sort = titulaires[titulaires.length - 1 - i];
    if (!sort || sort.poste === 'GK') return;
    const min = 58 + Math.floor(R() * 25);
    joue.set(sort, min);
    joue.set(j, 90 - min);
  });
  const stats = (j) =>
    j.statsJeunes?.annee === m.annee ? j.statsJeunes : (j.statsJeunes = { annee: m.annee, m: 0, min: 0, b: 0, p: 0 });
  x.buts = [];
  for (let k = 0; k < x.score[camp]; k++) {
    const b = tirerBut(R, joue, BUTS);
    if (!b) continue;
    const p = R() < 0.72 ? tirerBut(R, joue, PASSES, b) : null;
    stats(b).b++;
    if (p) stats(p).p++;
    x.buts.push([b.id, 1 + Math.floor(R() * 90), p?.id ?? null]);
  }
  x.buts.sort((a, b) => a[1] - b[1]);
  const gagne = Math.sign(x.score[camp] - x.score[1 - camp]);
  for (const j of m.jeunesDe(m.moi)) if (!j.sanction) j.matchsEquipe++;
  for (const [j, min] of joue) {
    Object.assign(stats(j), { m: stats(j).m + 1, min: stats(j).min + min });
    const { minutes } = j,
      marque = x.buts.filter((b) => b[0] === j.id).length;
    J.apresMatch(j, x.date, min, 6.3 + gagne * 0.35 + marque * 0.8 + (R() - 0.5));
    /* ses minutes chez les jeunes ne comptent pas dans le temps de jeu promis avec les professionnels */
    if (j.sanction) j.minutes = minutes;
    if (!j.blessure && R() < J.risque(j, x.date, min) * 0.6) {
      const b = J.blesser(j, x.date, R, 1);
      if (j.sanction) vie.blessure(m, j, b);
    }
  }
}
/** Classement du championnat des jeunes, phase finale exclue. */
export const classement = (m) =>
  classer(
    m.formation.clubs,
    m.formation.matchs.filter((x) => !x.tour),
  );
function phaseFinale(m) {
  const f = m.formation,
    demies = f.matchs.filter((x) => x.tour === 'Demi-finale'),
    vainqueur = (x) => ((x.tab ?? x.score)[0] > (x.tab ?? x.score)[1] ? x.dom : x.ext);
  if (!demies.length) {
    if (!f.matchs.length || f.matchs.some((x) => !x.score)) return;
    const q = classement(m).slice(0, 4),
      date = samedi(ajouterJours(m.date, 14));
    f.matchs.push(
      { j: 90, tour: 'Demi-finale', date, dom: q[0].clubId, ext: q[3].clubId, score: null },
      { j: 90, tour: 'Demi-finale', date, dom: q[1].clubId, ext: q[2].clubId, score: null },
    );
  } else if (demies.every((x) => x.score)) {
    const fin = f.matchs.find((x) => x.tour === 'Finale');
    if (!fin) {
      const [a, b] = demies.map(vainqueur);
      f.matchs.push({
        ...{ j: 91, tour: 'Finale', date: samedi(ajouterJours(m.date, 10)) },
        ...{ dom: a, ext: b, score: null },
      });
    } else if (fin.score && !f.titre) {
      f.titre = vainqueur(fin);
      if (f.titre === m.moi) {
        vie.poster(m, {
          ...{ type: 'club', de: f.coach.nom, lien: 'formation?onglet=matchs', cle: `jeunes-${m.annee}` },
          objet: 'Nos jeunes sont champions',
          corps: ['Le centre de formation remporte la finale. Plusieurs joueurs frappent à la porte du groupe.'],
        });
        changer(m, 'supporters', 1);
      }
    }
  }
}

/* ---------- Écarter, faire revenir, faire monter ---------- */
export const MOTIFS = {
  comportement: { nom: 'Son comportement', dit: 'pour son comportement' },
  implication: { nom: 'Son manque d’implication', dit: 'pour son manque d’implication' },
  niveau: { nom: 'Son niveau du moment', dit: 'pour son niveau du moment' },
  reprise: { nom: 'Retrouver du rythme', dit: 'pour retrouver du rythme', doux: true },
  progression: { nom: 'Jouer davantage pour progresser', dit: 'pour jouer davantage', doux: true },
};
export function refusEnvoi(m, id, motif = null) {
  const j = m.joueurs.get(id);
  if (!m.moi || j?.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
  if (j.equipe === 'jeunes') return 'Il est déjà avec l’équipe des jeunes.';
  if (j.transit) return 'Il n’a pas encore rejoint le club.';
  if (j.blessure) return 'Il est blessé : il se soigne avec le staff médical.';
  if (j.pret) return 'Un joueur emprunté reste avec le groupe professionnel.';
  if (m.jeunesDe(m.moi).filter((x) => x.sanction).length >= ECARTES)
    return `${ECARTES} joueurs sont déjà écartés du groupe.`;
  if (j.poste === 'GK' && m.effectif(m.moi).filter((x) => x.poste === 'GK').length <= 2)
    return 'Il ne resterait pas assez de gardiens dans le groupe.';
  if (!m.resteAlignable(m.moi, id)) return 'Il ne resterait pas assez de joueurs disponibles.';
  if (motif === 'progression' && J.ageDe(j, m.date) > 21)
    return 'Cette raison ne vaut que pour un joueur de 21 ans ou moins.';
  return motif && !MOTIFS[motif] ? 'Cette raison n’existe pas.' : null;
}
/** Les faits donnent-ils raison au manager ? Le vestiaire, lui, le sait très bien. */
function juste(m, j, motif) {
  const l = notesRecentes(m, j.id, 4),
    moy = l.length ? l.reduce((s, x) => s + x, 0) / l.length : 6.4;
  if (motif === 'niveau') return l.length >= 2 && moy < 6.3;
  if (motif === 'comportement')
    return (
      Object.keys(j.suspensions).length > 0 || relationAvec(m, j.id) <= -5 || (j.perso?.professionnalisme ?? 60) < 45
    );
  if (motif === 'implication') return (j.perso?.professionnalisme ?? 60) < 55 || (l.length > 1 && moy < 6.2);
  if (motif === 'progression') return !j.matchsEquipe || j.minutes / (90 * j.matchsEquipe) < 0.35;
  return !j.charges.some(([d]) => joursEntre(d, m.date) < 21);
}
const CADRES = ['icone', 'pilier'];
/** Envoie un joueur du groupe chez les jeunes. Rend sa réaction, en une phrase. */
export function envoyer(m, id, motif) {
  const non = refusEnvoi(m, id, motif ?? 'aucun');
  if (non) throw new Error(non);
  const j = m.joueurs.get(id),
    ok = juste(m, j, motif),
    { doux } = MOTIFS[motif],
    cadre = CADRES.includes(j.contrat?.statut),
    dur = (j.perso?.reactionCritiques ?? 55) + (j.perso?.professionnalisme ?? 55) < 105;
  m.affecter(j, 'jeunes');
  j.sanction = { depuis: m.date, motif, juste: ok };
  const lien = doux ? (ok ? 0.5 : -2) : ok ? -1.5 : dur ? -7 : -4.5;
  changerJoueur(m, id, lien);
  /* une décision comprise resserre le groupe ; une injustice, surtout contre un cadre, l'abîme */
  const groupe = doux ? 0 : ok ? 0.8 : cadre ? -4 : -1.5;
  if (groupe) for (const x of m.effectif(m.moi)) if (!x.blessure) toucher(x, groupe);
  if (cadre && !doux) changer(m, 'supporters', ok ? -0.5 : -2.5);
  const siege = m.clubs.get(m.moi).siege;
  if (siege && !doux && !ok && (j.contrat?.salaire ?? 0) > m.masse(m.moi) * 0.06)
    siege.conflit = Math.min(20, siege.conflit + 1.5);
  vie.poster(m, {
    ...{ type: 'staff', de: 'Entraîneur adjoint', lien: 'formation', lu: true },
    objet: `${j.nom} rejoint l’équipe des jeunes`,
    corps: [
      `[[j:${id}]] s’entraîne désormais avec le centre, ${MOTIFS[motif].dit}. Vous pouvez le rappeler à tout moment.`,
    ],
  });
  if (!doux && j.moy >= m.clubs.get(m.moi).niveau - 3)
    vie.publier(m, {
      ...{ categorie: 'Vestiaire', joueurs: [id], clubs: [m.moi] },
      titre: `${j.nom} écarté du groupe professionnel`,
      resume: 'Il s’entraîne avec les jeunes.',
      corps: [
        `[[c:${m.moi}]] a envoyé [[j:${id}]] avec le centre de formation. Le club parle d’une décision sportive.`,
      ],
    });
  if (doux) return ok ? 'Il comprend l’idée et veut en profiter.' : 'Il ne voit pas ce que ce passage lui apportera.';
  if (ok) return dur ? 'Il encaisse mal, mais il sait pourquoi.' : 'Il baisse la tête et promet de réagir.';
  return dur
    ? 'Il quitte le bureau sans un mot. Cette décision laissera des traces.'
    : 'Il ne comprend pas ce qu’on lui reproche.';
}
export function refusRetour(m, id) {
  const j = m.joueurs.get(id);
  if (!m.moi || j?.clubId !== m.moi || j.equipe !== 'jeunes') return 'Ce joueur n’est pas avec les jeunes.';
  if (j.sanction) return null;
  if (J.ageDe(j, m.date) < 16) return 'Il est trop jeune pour s’entraîner avec les professionnels.';
  return m.effectif(m.moi).length >= 40 ? 'Le groupe professionnel est complet.' : null;
}
/** Fait revenir un joueur écarté, ou monter un jeune du centre. Rend une phrase. */
export function revenir(m, id) {
  const non = refusRetour(m, id);
  if (non) throw new Error(non);
  const j = m.joueurs.get(id),
    s = j.sanction;
  m.affecter(j, null);
  if (!s) {
    Object.assign(j, { minutes: 0, matchsEquipe: 0, recrute: null });
    j.contrat.statut = 'espoir';
    j.contrat.salaire = Math.max(j.contrat.salaire, 6_000_000);
    m.formation.monte.push(id);
    m.jeunes.push({ id, date: m.date });
    changerJoueur(m, id, 4);
    toucher(j, 8);
    return 'Il rejoint le groupe professionnel, le sourire aux lèvres.';
  }
  const n = joursEntre(s.depuis, m.date);
  j.sanction = null;
  j.suivi = null;
  if (MOTIFS[s.motif].doux) {
    toucher(j, Math.min(8, n / 4));
    changerJoueur(m, id, 1);
    return 'Il revient avec du rythme dans les jambes.';
  }
  if (s.juste && n <= 28) {
    changerJoueur(m, id, 1.5);
    toucher(j, 7);
    if (j.perso) j.perso.professionnalisme = Math.min(95, (j.perso.professionnalisme ?? 55) + 2);
    return 'La leçon a porté : il revient décidé à regagner sa place.';
  }
  changerJoueur(m, id, n > 45 ? -2 : 0.5);
  return n > 45
    ? 'Il revient, mais ces semaines loin du groupe ont laissé une distance.'
    : 'Il retrouve le groupe sans faire de commentaire.';
}

/* ---------- Le suivi ---------- */
/** Une mise à l'écart qui dure se rappelle au manager, puis pousse le joueur vers la sortie. */
function suivreEcartes(m) {
  for (const j of m.jeunesDe(m.moi)) {
    if (!j.sanction || MOTIFS[j.sanction.motif].doux) continue;
    const n = joursEntre(j.sanction.depuis, m.date);
    if (n === 21)
      vie.poster(m, {
        ...{ type: 'staff', de: 'Entraîneur adjoint', lien: `joueur/${j.id}` },
        objet: `${j.nom}, trois semaines avec les jeunes`,
        corps: [
          `[[j:${j.id}]] ${(j.perso?.professionnalisme ?? 55) > 55 ? 'travaille bien et attend un signe' : 'commence à trouver le temps long'}.`,
          'Le rappeler maintenant garderait la porte ouverte.',
        ],
      });
    if (n === 45 && relationAvec(m, j.id) < 0)
      vie.poster(m, {
        ...{ type: 'staff', de: j.nom, lien: `joueur/${j.id}`, objet: `${j.nom} veut un avenir plus clair` },
        corps: [`[[j:${j.id}]] n’a plus de contact avec le groupe. Il demande une décision.`],
        decision: {
          ...{ suite: { type: 'ecarte', joueurId: j.id }, bloquante: false, reponse: null },
          echeance: ajouterJours(m.date, 21),
          options: [
            { id: 'revenir', nom: 'Le réintégrer', confirmer: 'Il retrouve le groupe professionnel.' },
            { id: 'vendre', nom: 'Le laisser partir', confirmer: 'Il est placé sur la liste des transferts.' },
            { id: 'rester', nom: 'Maintenir la décision', confirmer: 'Il reste avec les jeunes et le vivra mal.' },
          ],
        },
      });
  }
}
/** Un jeune prêt, ou un poste dégarni en équipe première : l'entraîneur du centre le signale, une fois par saison. */
function proposer(m) {
  const f = m.formation,
    c = m.clubs.get(m.moi);
  let mieux = null;
  for (const j of m.jeunesDe(c.id)) {
    if (j.sanction || j.blessure || f.avis[j.id] || J.ageDe(j, m.date) < 17) continue;
    const devant = m.effectif(c.id).filter((x) => x.poste === j.poste && J.disponible(x)).length,
      note = j.moy - (c.niveau - 10) + (devant < 2 ? 5 : 0) + (j.statsJeunes?.b ?? 0) / 5;
    if (note > 0 && (!mieux || note > mieux.note)) mieux = { j, note, devant };
  }
  if (!mieux) return;
  const { j, devant } = mieux,
    st = j.statsJeunes;
  f.avis[j.id] = m.date;
  vie.poster(m, {
    ...{ type: 'staff', de: f.coach.nom, lien: `joueur/${j.id}`, objet: `${j.nom} est prêt à s’entraîner avec vous` },
    corps: [
      `[[j:${j.id}]], ${J.ageDe(j, m.date)} ans, sort du lot${st?.m ? ` : ${st.m} matchs, ${st.b} but${st.b > 1 ? 's' : ''} et ${st.p} passe${st.p > 1 ? 's' : ''} décisive${st.p > 1 ? 's' : ''}` : ''}.`,
      devant < 2 ? 'Votre groupe manque de solutions à son poste.' : 'La décision vous appartient.',
    ],
    decision: {
      ...{ suite: { type: 'monter', joueurId: j.id }, bloquante: false, reponse: null },
      echeance: ajouterJours(m.date, 30),
      options: [
        { id: 'monter', nom: 'Le faire monter', confirmer: 'Il rejoint le groupe professionnel.' },
        { id: 'attendre', nom: 'Le laisser grandir', confirmer: 'Il poursuit sa saison avec les jeunes.' },
      ],
    },
  });
}
function bilanDuMois(m) {
  const mois = ajouterJours(m.date, -1).slice(0, 7),
    l = m.formation.matchs.filter((x) => x.score && x.date.startsWith(mois) && [x.dom, x.ext].includes(m.moi));
  if (!l.length) return;
  const cl = classement(m).findIndex((x) => x.clubId === m.moi) + 1,
    [b] = [...m.jeunesDe(m.moi)].sort((x, y) => (y.statsJeunes?.b ?? 0) - (x.statsJeunes?.b ?? 0)),
    issue = (x) => Math.sign((x.dom === m.moi ? 1 : -1) * (x.score[0] - x.score[1])),
    n = (v) => l.filter((x) => issue(x) === v).length;
  vie.poster(m, {
    ...{ type: 'staff', de: m.formation.coach.nom, lien: 'formation', objet: 'Des nouvelles du centre de formation' },
    corps: [
      `Ce mois-ci : ${n(1)} victoire${n(1) > 1 ? 's' : ''}, ${n(0)} nul${n(0) > 1 ? 's' : ''}, ${n(-1)} défaite${n(-1) > 1 ? 's' : ''}. L’équipe est ${cl}${cl === 1 ? 're' : 'e'}.`,
      ...(b?.statsJeunes?.b
        ? [`[[j:${b.id}]] mène les buteurs avec ${b.statsJeunes.b} but${b.statsJeunes.b > 1 ? 's' : ''}.`]
        : []),
    ],
  });
}
export function jour(m) {
  ouvrir(m);
  const f = m.formation;
  if (!m.moi || !f) return;
  /* la veille s'est jouée : les matchs d'hier sont complets, y compris ceux des professionnels */
  const hier = ajouterJours(m.date, -1),
    l = f.matchs.filter((x) => !x.score && x.date <= hier);
  for (const x of l) jouer(m, x);
  if (l.length) phaseFinale(m);
  suivreEcartes(m);
  if (m.date.endsWith('-01')) bilanDuMois(m);
  if (m.date.endsWith('-15') && !['05', '06'].includes(m.date.slice(5, 7))) proposer(m);
}
/** Réponse à un message du centre. */
export function repondre(m, { type, joueurId }, choix) {
  const j = m.joueurs.get(joueurId);
  if (j?.clubId !== m.moi) return;
  if (type === 'monter') {
    if (choix === 'monter' && !refusRetour(m, joueurId)) revenir(m, joueurId);
    else if (choix === 'attendre') changerJoueur(m, joueurId, -0.5);
    return;
  }
  if (choix === 'revenir' && !refusRetour(m, joueurId)) revenir(m, joueurId);
  else if (choix === 'vendre') j.liste = true;
  else if (choix === 'rester') changerJoueur(m, joueurId, -4);
}
/** Ce que l'écran peut montrer du centre. */
export function vue(m) {
  const f = m.formation;
  if (!f || f.clubId !== m.moi) return null;
  return {
    ...{ coach: { ...f.coach, texte: METHODES[f.coach.methode] }, titre: f.titre ?? null, clubs: f.clubs },
    joueurs: m.jeunesDe(m.moi).map((j) => j.id),
    ecartes: m
      .jeunesDe(m.moi)
      .filter((j) => j.sanction)
      .map((j) => ({ joueurId: j.id, ...j.sanction })),
    matchs: f.matchs.map((x) => ({ ...x })),
    classement: classement(m),
    monte: f.monte,
    soutien: effet(m, 'academie') >= 0,
  };
}
