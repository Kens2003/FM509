/**
 * Repos entre les matchs. Un seul calendrier pour toutes les compétitions : on vise au moins 72 heures entre deux
 * coups d'envoi d'un même club, et jamais moins de 60 sans que l'exception soit signalée. Le solveur est borné : il ne
 * déplace que les matchs en conflit, dans leur propre semaine, et choisit le créneau le moins coûteux. Aucun accès à la
 * page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { EUROPE } from './formats.js';
import { fenetreDu } from '../selections/reglages.js';
import { jourSemaine } from '../saison/calendrier.js';

export const REPOS_VISE = 72;
export const REPOS_MINIMAL = 60;
const PASSES = 6;
/** Heures écoulées depuis le 29 juin 2026 : les heures sont celles du stade, tous les pays du jeu étant voisins. */
export const instant = (m) => {
  const [h, min] = (m.heure ?? '20:45').split(':').map(Number);
  return joursEntre('2026-06-29', m.date) * 24 + h + min / 60;
};

const HEURES = {
  0: ['20:45'],
  1: ['18:45', '21:00'],
  2: ['18:45', '21:00'],
  3: ['18:45', '21:00'],
  4: ['20:45'],
  5: ['13:00', '15:00', '17:00', '19:00', '21:00'],
  6: ['13:00', '15:00', '17:00', '20:45'],
};
/** Créneaux possibles pour une rencontre : le week-end va du vendredi au lundi, la semaine du mardi au jeudi. */
export function possibles(m) {
  if (m.fixe) return [];
  const lundi = ajouterJours(m.date, -jourSemaine(m.date)),
    j = jourSemaine(m.date),
    /* l'Europe garde ses soirs : mardi et mercredi pour la première compétition, jeudi pour les deux autres */
    numeros =
      m.comp === 'UCL'
        ? [1, 2]
        : EUROPE.includes(m.comp)
          ? [3]
          : j >= 1 && j <= 3
            ? [1, 2, 3]
            : j
              ? [4, 5, 6, 7]
              : [-3, -2, -1, 0],
    /* une fenêtre FIFA appartient aux sélections, sauf si le match s'y trouvait déjà */
    jours = numeros.map((k) => ajouterJours(lundi, k)).filter((d) => d === m.date || !fenetreDu(d));
  return jours.flatMap((date) => HEURES[jourSemaine(date)].map((heure) => ({ date, heure })));
}

/**
 * Déplace les matchs trop rapprochés. `matchs` : toutes les rencontres ; seules celles sans score, après `depuis`, et
 * non `fixe` bougent. `priorite(m)` : plus elle est haute, moins le match bouge. `deplacer(m, date, heure)` applique.
 * Rend les exceptions restantes sous 60 heures.
 */
export function espacer(matchs, { depuis = '0000', priorite = () => 0, stadeDe = () => null, deplacer }) {
  const parClub = new Map(),
    parStade = new Map(),
    cleStade = (m, date) => `${stadeDe(m.dom)}|${date}`;
  for (const m of matchs) {
    m.t = instant(m);
    for (const c of [m.dom, m.ext]) {
      if (!parClub.has(c)) parClub.set(c, []);
      parClub.get(c).push(m);
    }
    if (stadeDe(m.dom)) parStade.set(cleStade(m, m.date), (parStade.get(cleStade(m, m.date)) ?? 0) + 1);
  }
  const cout = (m, t, date) => {
    let c = 0;
    for (const club of [m.dom, m.ext])
      for (const x of parClub.get(club)) {
        if (x === m) continue;
        const e = Math.abs(x.t - t);
        if (e < REPOS_MINIMAL) c += 1000 + (REPOS_MINIMAL - e) * 40;
        else if (e < REPOS_VISE) c += 40 + (REPOS_VISE - e) * 4;
      }
    if (stadeDe(m.dom) && (parStade.get(cleStade(m, date)) ?? 0) > (date === m.date ? 1 : 0)) c += 400;
    return c;
  };
  const bouger = (m, date, heure) => {
    if (stadeDe(m.dom)) {
      parStade.set(cleStade(m, m.date), parStade.get(cleStade(m, m.date)) - 1);
      parStade.set(cleStade(m, date), (parStade.get(cleStade(m, date)) ?? 0) + 1);
    }
    deplacer(m, date, heure);
    m.t = instant(m);
  };
  const seuls = () => {
    for (let k = 0; k < PASSES; k++) {
      let bouge = false;
      const l = matchs
        .filter((m) => !m.score && !m.fixe && m.date > depuis && cout(m, m.t, m.date) > 0)
        .sort((a, b) => priorite(a) - priorite(b) || a.t - b.t || (a.id < b.id ? -1 : 1));
      for (const m of l) {
        const actuel = cout(m, m.t, m.date);
        if (!actuel) continue;
        let mieux = null;
        for (const p of possibles(m)) {
          if (p.date <= depuis) continue;
          const t = instant(p),
            c = cout(m, t, p.date) + Math.abs(t - m.t) / 48 + priorite(m) * 3;
          if (!mieux || c < mieux.c) mieux = { ...p, t, c };
        }
        if (!mieux || mieux.c >= actuel - 0.5) continue;
        bouger(m, mieux.date, mieux.heure);
        bouge = true;
      }
      if (!bouge) break;
    }
  };
  const libre = (m) => !m.score && !m.fixe && m.date > depuis;
  seuls();
  /* derniers cas : on déplace le match, puis ses voisins s'adaptent ; on ne garde que ce qui réduit le total */
  for (const e of exceptions(matchs)) {
    for (const m of parClub.get(e.clubId).filter((x) => (x.id === e.avant || x.id === e.apres) && libre(x))) {
      const voisins = [...parClub.get(m.dom), ...parClub.get(m.ext)].filter(
          (x) => x !== m && libre(x) && Math.abs(x.t - m.t) < 200,
        ),
        total = () => [m, ...voisins].reduce((t, x) => t + cout(x, x.t, x.date), 0),
        avant = total(),
        places = [m, ...voisins].map((x) => [x, x.date, x.heure]);
      let mieux = null;
      for (const p of possibles(m).filter((y) => y.date > depuis)) {
        bouger(m, p.date, p.heure);
        for (const x of voisins) {
          if (!cout(x, x.t, x.date)) continue;
          const [c, q] = possibles(x)
            .filter((y) => y.date > depuis)
            .map((y) => [cout(x, instant(y), y.date), y])
            .reduce((g, y) => (y[0] < g[0] ? y : g), [Infinity, null]);
          if (c < cout(x, x.t, x.date)) bouger(x, q.date, q.heure);
        }
        const c = total();
        if (c < avant - 0.5 && (!mieux || c < mieux.c))
          mieux = { c, l: [m, ...voisins].map((x) => [x, x.date, x.heure]) };
        for (const l of places) bouger(...l);
      }
      if (mieux) for (const l of mieux.l) bouger(...l);
    }
  }
  seuls();
  const r = exceptions(matchs);
  for (const m of matchs) delete m.t;
  return r;
}
/** Enchaînements sous le minimum, à signaler. */
export function exceptions(matchs, seuil = REPOS_MINIMAL) {
  const parClub = new Map(),
    r = [];
  for (const m of matchs)
    for (const c of [m.dom, m.ext]) {
      if (!parClub.has(c)) parClub.set(c, []);
      parClub.get(c).push(m);
    }
  for (const [clubId, l] of parClub) {
    l.sort((a, b) => instant(a) - instant(b));
    for (let i = 1; i < l.length; i++) {
      const heures = instant(l[i]) - instant(l[i - 1]);
      if (heures < seuil) r.push({ clubId, avant: l[i - 1].id, apres: l[i].id, heures });
    }
  }
  return r;
}
