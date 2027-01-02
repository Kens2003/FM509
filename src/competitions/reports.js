/**
 * Reports de matchs : rares, motivés, et seulement quand un autre créneau existe pour les deux clubs. La rencontre garde
 * son identifiant ; un match joué ne bouge jamais. Aucun accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { fenetreDu } from '../selections/reglages.js';
import { tourSuivantLe } from './epreuves.js';
import { REPOS_MINIMAL, instant, possibles } from './espacement.js';

export const MOTIFS = [
  'intempéries exceptionnelles',
  'pelouse impraticable',
  'stade indisponible',
  'événement majeur dans la ville',
  'décision des autorités',
];
export const CHANCE = 0.0012;
const DELAI = 75;

/** Nouveau créneau libre, après la date d'origine, avant la manche suivante et la fin de saison ; null sinon. */
export function chercherCreneau(m, x) {
  const clubs = [x.dom, x.ext],
    autres = m.saison.matchs.filter((y) => y !== x && (clubs.includes(y.dom) || clubs.includes(y.ext))),
    retour = m.saison.matchs.find((y) => y.aller === x.id),
    limite = [ajouterJours(x.date, DELAI), `${m.annee + 1}-05-31`, retour?.date, tourSuivantLe(m.epreuves[x.comp], x)]
      .filter(Boolean)
      .sort()[0],
    stade = m.clubs.get(x.dom)?.stade ?? null;
  for (let semaine = 1; semaine <= 11; semaine++)
    for (const jours of [2, 7])
      for (const p of possibles({ ...x, date: ajouterJours(x.date, (semaine - 1) * 7 + jours), fixe: false })) {
        if (p.date <= x.date || p.date >= limite || fenetreDu(p.date)) continue;
        const t = instant(p);
        if (autres.some((y) => Math.abs(instant(y) - t) < REPOS_MINIMAL)) continue;
        if (stade && m.saison.matchs.some((y) => y !== x && y.date === p.date && m.clubs.get(y.dom)?.stade === stade))
          continue;
        return p;
      }
  return null;
}
/** Sans autre créneau, la rencontre reste à sa date et la demande est notée « non résolue » : aucun résultat inventé. */
export function reporter(m, x, motif) {
  if (x.score || x.fixe) return false;
  const p = chercherCreneau(m, x);
  if (!p) {
    m.reports[x.id] ??= { initiale: x.date, date: x.date, motif, le: m.date, nonResolu: true };
    return false;
  }
  const initiale = m.reports[x.id]?.initiale ?? x.date;
  m.reports[x.id] = { initiale, date: p.date, motif, le: m.date };
  m.saison.deplacer(x, p.date, p.heure);
  return true;
}
/** La veille des matchs : un report reste exceptionnel, et un même match n'est reporté qu'une fois. */
export function jour(m, chance = CHANCE) {
  const demain = ajouterJours(m.date, 1),
    reportes = [];
  for (const x of [...(m.saison.parDate.get(demain) ?? [])]) {
    if (x.score || x.fixe || m.reports[x.id]) continue;
    const R = generateur(m.graine, x.id, m.annee, 'report');
    if (R() >= chance) continue;
    const motif = MOTIFS[Math.floor(R() * MOTIFS.length)];
    reporter(m, x, motif);
    if (m.reports[x.id]) reportes.push(x);
  }
  return reportes;
}
