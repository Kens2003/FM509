/**
 * La place d'un entraîneur, semaine après semaine. Une direction pèse plusieurs éléments à la fois, selon son caractère ;
 * sa confiance suit lentement ce jugement. Un départ suppose une alerte déjà donnée, sauf situation très grave. Les mêmes
 * calculs servent aux clubs du jeu et au manager humain. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { GRADES } from '../tactique/coach.js';
import { classer } from '../saison/classement.js';
import { ageDe } from './joueurs.js';

const borner = (v, a, b) => Math.max(a, Math.min(b, v));
/**
 * `seuil` : confiance sous laquelle un départ devient possible. `inertie` : part du chemin faite chaque semaine.
 * `delai` : jours entre l'alerte et un départ. `risque` : chance hebdomadaire une fois tout réuni. `poids` : ce qui compte
 * plus, ou moins, pour cette direction.
 */
export const DIRECTIONS = {
  patiente: {
    ...{ nom: 'Patiente', texte: 'Elle juge sur la durée et change rarement.' },
    ...{ seuil: 25, inertie: 0.12, delai: 35, matchs: 10, risque: 0.16, poids: { forme: 0.7, serie: 0.6 } },
  },
  exigeante: {
    ...{ nom: 'Très exigeante', texte: 'Elle attend des résultats et réagit vite.' },
    ...{ seuil: 35, inertie: 0.2, delai: 21, matchs: 6, risque: 0.4, poids: { classement: 1.2, forme: 1.2 } },
  },
  instable: {
    ...{ nom: 'Imprévisible', texte: 'Son avis peut changer en quelques semaines.' },
    ...{ seuil: 36, inertie: 0.3, delai: 14, matchs: 6, risque: 0.36, poids: { forme: 1.4, serie: 1.5 } },
  },
  fidele: {
    ...{ nom: 'Fidèle', texte: 'Elle soutient longtemps ceux qu’elle a choisis.' },
    ...{ seuil: 23, inertie: 0.11, delai: 42, matchs: 12, risque: 0.2, poids: { anciennete: 2, serie: 0.6 } },
  },
  jeunes: {
    ...{ nom: 'Attachée aux jeunes', texte: 'Le temps de jeu des jeunes compte autant que le classement.' },
    ...{ seuil: 27, inertie: 0.14, delai: 28, matchs: 9, risque: 0.22, poids: { jeunes: 3, classement: 0.85 } },
  },
  resultats: {
    ...{ nom: 'Obsédée par les résultats', texte: 'Seuls le classement et les trophées l’intéressent.' },
    ...{
      seuil: 34,
      inertie: 0.2,
      delai: 21,
      matchs: 7,
      risque: 0.36,
      poids: { classement: 1.4, trophees: 1.3, jeunes: 0 },
    },
  },
  prudente: {
    ...{ nom: 'Prudente avec l’argent', texte: 'Elle surveille les comptes et pèse le prix d’un départ.' },
    ...{ seuil: 28, inertie: 0.15, delai: 30, matchs: 9, risque: 0.18, poids: { finances: 2.5, moyens: 1.5 } },
  },
};
/** Le caractère d'une direction ne change pas : il vient du club et de la graine. */
export function caractere(m, c) {
  const R = generateur(m.graine, c.id, 'direction'),
    niveau = c.fiche.sportif?.niveauEquipe ?? 65,
    objectif = c.fiche.sportif?.objectif,
    poids = {
      patiente: 1.2,
      exigeante: 0.5 + Math.max(0, niveau - 70) / 9 + (objectif === 'titre' ? 0.8 : 0),
      instable: 0.7,
      fidele: 1,
      jeunes: 0.2 + Math.max(0, c.jeunes - 50) / 12,
      resultats: 0.6 + Math.max(0, niveau - 74) / 12,
      prudente: 0.9,
    },
    total = Object.values(poids).reduce((s, x) => s + x, 0);
  let u = R() * total;
  for (const [k, p] of Object.entries(poids)) if ((u -= p) < 0) return k;
  return 'patiente';
}
export const siegeNeuf = (date) => ({
  ...{ confiance: 62, cible: 62, depuis: date, alerte: null, echecs: 0, conflit: 0, titres: 0 },
  ...{ v: 0, n: 0, d: 0, sursis: null, reunion: null },
});
/** Le siège d'un club ; créé à la première lecture, donc aussi dans une ancienne sauvegarde. */
export const siegeDe = (m, c) => (c.siege ??= siegeNeuf(ajouterJours(m.date, -200)));

/* ---------- Ce que voit une direction ---------- */
/** Matchs joués par club sur quarante-deux jours, du plus ancien au plus récent. */
function recents(m) {
  const r = new Map(),
    ranger = (id, x, a, b, adv) => {
      if (!r.has(id)) r.set(id, []);
      r.get(id).push({ date: x.date, a, b, adv, x });
    };
  for (let k = 42; k >= 0; k--)
    for (const x of m.saison.parDate.get(ajouterJours(m.date, -k)) ?? []) {
      if (!x.score) continue;
      ranger(x.dom, x, ...x.score, x.ext);
      ranger(x.ext, x, x.score[1], x.score[0], x.dom);
    }
  return r;
}
/** Classement et rang attendu de tous les clubs d'un championnat, calculés une fois. */
function tableau(m, ligue) {
  const e = m.edition(ligue),
    cl = classer(m.divisions[ligue], m.saison.championnats.get(ligue).matchs, {
      points: e.points,
      departage: e.departage,
    }),
    force = [...m.divisions[ligue]].sort((a, b) => m.clubs.get(b).force - m.clubs.get(a).force || (a < b ? -1 : 1));
  return { cl, force, journees: e.nombreJournees };
}
/** Points par match habituels pour un club de ce rang. */
const rythme = (attendu, n) => 2.1 - (1.2 * (attendu - 1)) / (n - 1);
/** Championnat joué par l'entraîneur en place, sans les matchs de son prédécesseur. */
function mandat(m, c, s) {
  let points = 0,
    joues = 0;
  for (const x of m.saison.championnats.get(c.ligue).matchs) {
    if (!x.score || x.date <= s.depuis || (x.dom !== c.id && x.ext !== c.id)) continue;
    const [a, b] = x.dom === c.id ? x.score : [x.score[1], x.score[0]];
    joues++;
    points += a > b ? 3 : a === b ? 1 : 0;
  }
  return { points, joues };
}
const serie = (l, test) => {
  let n = 0;
  for (const x of [...l].reverse()) {
    if (!test(x)) break;
    n++;
  }
  return n;
};
/** Éléments du jugement : { cle, v } en points de confiance, et une phrase quand l'élément est notable. */
export function elements(m, c, ctx = null) {
  const t = ctx?.tableaux.get(c.ligue) ?? tableau(m, c.ligue),
    s = siegeDe(m, c),
    /* arrivé en cours de saison, il ne répond que de ses propres matchs */
    miens = s.depuis > `${m.annee}-08-20`,
    l = ((ctx?.recents ?? recents(m)).get(c.id) ?? []).filter((x) => x.date > s.depuis),
    n = t.cl.length,
    i = t.cl.findIndex((x) => x.clubId === c.id),
    { mj } = t.cl[i],
    attendu = t.force.indexOf(c.id) + 1,
    humain = c.id === m.moi,
    r = [],
    dire = (cle, v, texte = null) => Math.abs(v) >= 0.5 && r.push({ cle, v, texte });
  /* le classement prend du poids au fil des journées */
  const ecart = attendu - (i + 1);
  if (miens) {
    const x = mandat(m, c, s),
      gain = x.joues ? x.points / x.joues - rythme(attendu, n) : 0;
    if (x.joues >= 4)
      dire(
        'classement',
        borner(gain * 22, -26, 24) * Math.min(1, x.joues / 12),
        gain > 0.35
          ? 'L’équipe prend plus de points depuis son arrivée.'
          : gain < -0.45
            ? 'Les résultats ne décollent pas depuis son arrivée.'
            : null,
      );
  } else if (mj >= 4)
    dire(
      'classement',
      borner((ecart / n) * 78, -36, 24) * Math.min(1, mj / 11),
      ecart >= n * 0.15
        ? `La ${i + 1}${i ? 'e' : 're'} place dépasse les attentes.`
        : ecart <= -n * 0.15
          ? `La ${i + 1}${i ? 'e' : 're'} place est loin de ce qui était attendu.`
          : null,
    );
  /* la forme compare les points pris à ce qu'un club de ce rang prend d'habitude */
  const six = l.slice(-6);
  if (six.length >= 3) {
    const pts = six.reduce((x, y) => x + (y.a > y.b ? 3 : y.a === y.b ? 1 : 0), 0) / six.length,
      habitude = rythme(attendu, n),
      v = borner((pts - habitude) * 13, -17, 14);
    dire(
      'forme',
      v,
      v > 7 ? 'L’équipe sort d’une bonne période.' : v < -7 ? 'Les derniers résultats inquiètent.' : null,
    );
  }
  const perdus = serie(l, (x) => x.a < x.b),
    sans = serie(l, (x) => x.a <= x.b),
    gagnes = serie(l, (x) => x.a > x.b);
  if (perdus >= 3) dire('serie', -Math.min(16, 4 * (perdus - 2)), `${perdus} défaites de suite.`);
  else if (sans >= 5) dire('serie', -Math.min(10, 2 * (sans - 3)), `${sans} matchs sans victoire.`);
  if (gagnes >= 4) dire('serie', Math.min(9, gagnes + 1), `${gagnes} victoires de suite.`);
  /* une humiliation récente : très lourde défaite, ou élimination face à bien plus faible */
  const honte = l.find((x) => joursEntre(x.date, m.date) <= 24 && x.b - x.a >= 4),
    petit = l.find(
      (x) =>
        joursEntre(x.date, m.date) <= 24 && x.x.tour && x.a < x.b && (m.clubs.get(x.adv)?.niveau ?? 99) < c.niveau - 8,
    );
  if (honte || petit)
    dire(
      'humiliation',
      -7,
      petit
        ? 'L’élimination face à un club bien plus modeste reste en mémoire.'
        : 'Une très lourde défaite a marqué le club.',
    );
  const europe = l.filter((x) => m.epreuves[x.x.comp]?.type === 'europe' && x.x.tour),
    loin = europe.some((x) => /^(Quarts|Demi|Finale)/.test(x.x.tour));
  if (loin) dire('europe', 9, 'Le parcours européen fait la fierté du club.');
  const gagnees = Object.values(m.epreuves).filter((e) => e.vainqueur === c.id && e.type !== 'barrage').length;
  if (gagnees + s.titres)
    dire('trophees', Math.min(24, gagnees * 12 + s.titres * 4), 'Les trophées gagnés comptent beaucoup.');
  /* moyens donnés et état des comptes */
  const effort = c.fin.depense / c.fin.revenus;
  if (effort > 0.14 && ecart < 0 && mj >= 6)
    dire('moyens', -Math.min(9, effort * 26), 'Les dépenses de transfert n’ont pas donné les résultats espérés.');
  if (c.fin.caisse < c.fin.revenus * 0.02) dire('finances', -3, 'Les comptes du club sont tendus.');
  /* circonstances */
  const e = m.effectif(c.id),
    absents = e.filter((j) => j.blessure).length;
  if (absents >= 5) dire('blessures', Math.min(9, absents + 0.5), `${absents} blessés : la direction en tient compte.`);
  const charges = l.filter((x) => joursEntre(x.date, m.date) <= 28).length;
  if (charges >= 8) dire('calendrier', 3, 'Le calendrier est très chargé.');
  const depuis = joursEntre(s.depuis, m.date);
  if (depuis < 75) dire('nouveau', 13 - depuis / 6, 'Le travail vient de commencer.');
  else dire('anciennete', Math.min(5, depuis / 200) + (c.culture.attache - 60) / 12);
  dire('reputation', (GRADES.indexOf(c.coach.grade) - 5) * 1.3);
  if (s.echecs) dire('echecs', -Math.min(18, 7 * s.echecs), 'Les objectifs ont déjà été manqués les saisons passées.');
  if (s.conflit >= 1) dire('conflit', -Math.min(14, s.conflit), 'Vos rapports avec la direction sont tendus.');
  if (c.niveau >= 84) dire('ambition', -4);
  const jeunes = e.filter((j) => !j.fictif && ageDe(j, m.date) <= 21 && j.matchsEquipe >= 5),
    part = jeunes.reduce((x, j) => x + j.minutes / (90 * j.matchsEquipe), 0);
  if (mj >= 6)
    dire(
      'jeunes',
      borner((part - 0.9) * 2.4, -2.6, 3),
      part > 1.8 ? 'Les jeunes ont leur place.' : part < 0.3 ? 'Les jeunes jouent très peu.' : null,
    );
  if (humain) {
    const p = (m.presse.supporters - 55) * 0.22;
    dire(
      'supporters',
      p,
      p > 3 ? 'Les supporters sont derrière vous.' : p < -3 ? 'Les supporters perdent patience.' : null,
    );
  }
  /* chaque direction pèse à sa façon */
  const { poids } = DIRECTIONS[caractere(m, c)];
  for (const x of r) x.v = Math.round(x.v * (poids[x.cle] ?? 1) * 10) / 10;
  return { l: r.filter((x) => x.v), mj, rang: i + 1, attendu, reste: t.journees - mj, perdus, recents: l };
}
const cibleDe = (l) => borner(62 + l.reduce((s, x) => s + x.v, 0), 0, 100);

/** Contexte commun à tous les clubs, un lundi. */
export const lireSemaine = (m) => ({
  recents: recents(m),
  tableaux: new Map(Object.keys(m.divisions).map((l) => [l, tableau(m, l)])),
});
/** Une semaine passe pour un club. Rend la situation du jour. */
export function peser(m, c, ctx) {
  const s = siegeDe(m, c),
    d = DIRECTIONS[caractere(m, c)],
    x = elements(m, c, ctx),
    R = generateur(m.graine, c.id, m.date, 'humeur'),
    humeur = d === DIRECTIONS.instable ? (R() - 0.5) * 16 : 0;
  s.cible = Math.round(cibleDe(x.l) + humeur);
  s.confiance = Math.round(borner(s.confiance + (s.cible - s.confiance) * d.inertie, 0, 100) * 10) / 10;
  s.conflit = Math.max(0, Math.round((s.conflit - 0.25) * 100) / 100);
  for (const y of x.recents)
    if (joursEntre(y.date, m.date) <= 7 && y.date > s.depuis && y.date < m.date)
      s[y.a > y.b ? 'v' : y.a < y.b ? 'd' : 'n']++;
  const joues = s.v + s.n + s.d,
    /* une situation très grave dispense d'attendre : longue série et confiance effondrée */
    grave = s.confiance < d.seuil - 13 && x.perdus >= 5,
    /* un entraîneur arrivé en cours de saison a droit à une vraie période d'essai ; deux renvois en un an, à la patience */
    deja = (c.bancs ?? []).filter((b) => joursEntre(b.fin, m.date) < 300 && b.fin <= s.depuis).length,
    essai = s.depuis > `${m.annee}-08-20` ? 95 + deja * 40 : 0,
    installe = joursEntre(s.depuis, m.date) >= essai;
  return {
    ...{ s, d, x, joues, grave },
    fragile: s.confiance < d.seuil + 10,
    menace:
      installe &&
      s.confiance < d.seuil &&
      joues >= d.matchs &&
      x.reste > 3 &&
      (grave || (s.alerte && joursEntre(s.alerte, m.date) >= d.delai)),
  };
}
/** Raisons principales, en clair, de la plus lourde à la plus légère. `sens` : -1 reproches, 1 satisfactions. */
export const raisons = (l, sens, n = 3) =>
  l
    .filter((x) => x.texte && Math.sign(x.v) === sens)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, n)
    .map((x) => x.texte);
const MOTS = [
  [80, 'Totale'],
  [64, 'Solide'],
  [50, 'Correcte'],
  [38, 'Fragile'],
  [24, 'Faible'],
  [0, 'Presque perdue'],
];
export const motConfiance = (v) => MOTS.find(([s]) => v >= s)[1];
