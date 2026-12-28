/**
 * Les cinq défis : une situation de départ, un objectif, une durée. Chaque défi est une partie indépendante, jugée sur
 * les archives des saisons, jamais à l'avance. Aucun accès à la page.
 */
import { creerCoach } from '../tactique/coach.js';
import { verifierContrat } from './banc.js';
import { ageDe } from './joueurs.js';

const place = (a, club) => {
  for (const [ligue, l] of Object.entries(a.classements)) {
    const i = l.findIndex((x) => x[0] === club);
    if (i >= 0) return { ligue, rang: i + 1 };
  }
  return { ligue: null, rang: 99 };
};
const gagne = (a, id, club) => a.epreuves.some((e) => e.id === id && e.vainqueur === club);
const champion = (a, ligue, club) => {
  const p = place(a, club);
  return p.ligue === ligue && p.rang === 1;
};
const demi = (a, club) => Boolean(a.demies?.UCL?.includes(club));

/** `evaluer(archives, m)` rend les étapes : { nom, fait, rate }. */
export const DEFIS = [
  {
    ...{ id: 'pochettino', nom: 'Le calvaire de Pochettino', clubId: 'C000016', club: 'Manchester United', saisons: 1 },
    situation: 'Vous arrivez en cours de saison, juste après le match contre Arsenal.',
    objectif: 'Terminer dans les quatre premiers du championnat.',
    /* le championnat se joue sans nous jusqu'à cette rencontre */
    apres: 'C000001',
    evaluer: (l, club) => [{ nom: 'Finir dans les quatre premiers', fait: l.some((a) => place(a, club).rang <= 4) }],
  },
  {
    ...{ id: 'double', nom: 'Back to back again?', clubId: 'C000100', club: 'Paris Saint-Germain', saisons: 1 },
    situation: 'Le club de Luis Enrique est champion d’Europe en titre.',
    objectif: 'Gagner de nouveau la Ligue des champions.',
    evaluer: (l, club) => [{ nom: 'Gagner la Ligue des champions', fait: l.some((a) => gagne(a, 'UCL', club)) }],
  },
  {
    ...{ id: 'premiers', nom: 'À jamais les premiers', clubId: 'C000096', club: 'Marseille', saisons: 3 },
    situation: 'Marseille veut retrouver la France, puis l’Europe.',
    objectif: 'Gagner la Ligue 1, puis la Ligue des champions, en trois saisons.',
    evaluer: (l, club) => {
      const i = l.findIndex((a) => champion(a, 'L00005', club));
      return [
        { nom: 'Gagner la Ligue 1', fait: i >= 0 },
        /* « puis » : la même saison compte, le championnat s'achevant avant la finale */
        { nom: 'Gagner ensuite la Ligue des champions', fait: i >= 0 && l.slice(i).some((a) => gagne(a, 'UCL', club)) },
      ];
    },
  },
  {
    ...{ id: 'sommets', nom: 'Retrouver les sommets', clubId: 'C000048', club: 'Barcelona', saisons: 2 },
    situation: 'L’équipe de Hansi Flick doit briller avec un budget surveillé.',
    objectif: 'Gagner la Liga et atteindre au moins la demi-finale de Ligue des champions en deux saisons.',
    evaluer: (l, club) => [
      { nom: 'Gagner la Liga', fait: l.some((a) => champion(a, 'L00003', club)) },
      { nom: 'Atteindre une demi-finale de Ligue des champions', fait: l.some((a) => demi(a, club)) },
      {
        nom: 'Rester dans le budget',
        fait: l.length > 0 && l.every((a) => a.caisse >= 0),
        rate: l.some((a) => a.caisse < 0),
      },
    ],
  },
  {
    ...{ id: 'guardiochemar', nom: 'Enzo Guardiochemar', clubId: 'C000015', club: 'Manchester City', saisons: 2 },
    situation: 'Enzo Maresca succède à Pep Guardiola. Vous prenez sa place.',
    objectif: 'Gagner la Premier League en deux saisons, avec un jeune du centre à 900 minutes de championnat.',
    evaluer: (l, club) => [
      { nom: 'Gagner la Premier League', fait: l.some((a) => champion(a, 'L00001', club)) },
      { nom: 'Donner 900 minutes à un jeune du centre', fait: l.some((a) => a.minutesJeune >= 900) },
    ],
  },
];
export const defiDe = (id) => DEFIS.find((d) => d.id === id) ?? null;

/** Le manager humain prend un club, sans changer le savoir-faire déjà installé. */
export function prendreClub(m, clubId) {
  const c = m.clubs.get(clubId);
  if (!c?.ligue) throw new Error('Ce club ne peut pas être dirigé.');
  m.moi = clubId;
  c.coach = { ...(c.coach ?? creerCoach('moi')), id: 'moi' };
  c.interim = null;
  verifierContrat(m, true);
}
/** Met en place la situation de départ d'un défi dans un monde neuf et sans manager humain. */
export function lancerDefi(m, id, jour = () => m.jour()) {
  const d = defiDe(id);
  if (!d) throw new Error('Défi inconnu.');
  /* l'histoire du manager commence avec le défi : rien ne se paie ni ne se propose avant */
  const { carriere } = m;
  m.carriere = null;
  m.poste.libreDepuis = null;
  if (d.apres) {
    const l = m.saison.matchs.filter(
      (x) => x.comp[0] === 'L' && [x.dom, x.ext].includes(d.clubId) && [x.dom, x.ext].includes(d.apres),
    );
    /* des deux rencontres, celle qui est la plus proche du milieu de saison */
    const milieu = `${m.annee + 1}-01-01`,
      ecart = (x) => Math.abs(Date.parse(x.date) - Date.parse(milieu)),
      vise = l.sort((a, b) => ecart(a) - ecart(b))[0];
    while (!vise.score) jour();
  }
  if (carriere) {
    carriere.compte.depuis = m.date;
    m.carriere = carriere;
  }
  prendreClub(m, d.clubId);
  m.defi = { id, debut: m.date, annee: m.annee, statut: 'encours' };
}
/** Avancement. À appeler après chaque saison ; une fois jugé, le défi ne change plus d'avis. */
export function etatDefi(m) {
  const e = m.defi,
    d = e && defiDe(e.id);
  if (!d) return null;
  const l = m.archives.filter((a) => a.annee >= e.annee && a.annee < e.annee + d.saisons),
    etapes = d.evaluer(l, d.clubId);
  if (e.statut === 'encours') {
    if (l.length && etapes.every((x) => x.fait)) e.statut = 'reussi';
    else if (l.length >= d.saisons || etapes.some((x) => x.rate) || m.moi !== d.clubId) e.statut = 'manque';
    if (e.statut !== 'encours') e.fin = m.date;
  }
  return { ...d, ...e, etapes, reste: Math.max(0, d.saisons - l.length) };
}
/** Plus grand temps de jeu en championnat d'un joueur formé au club. */
export function minutesJeune(m, joueurs, club) {
  let max = 0;
  for (const [id, l] of Object.entries(joueurs)) {
    const j = m.joueurs.get(id);
    if (!j || ageDe(j, m.date) > 23) continue;
    if (j.jeuneDuClub !== club && !m.fiches.get(id)?.profilSportif.formeAuClub) continue;
    max = Math.max(
      max,
      l.filter((x) => x[0] === club && x[1][0] === 'L').reduce((s, x) => s + x[3], 0),
    );
  }
  return max;
}
