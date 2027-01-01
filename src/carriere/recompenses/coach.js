/**
 * Coach de l'année FM509 : entraîneurs humain et du jeu jugés sur les mêmes faits de la saison de championnat, figés à
 * sa clôture. Aucun tirage : la même saison donne toujours le même classement. Aucun accès à la page.
 */
import { nomDe } from '../banc.js';

const POIDS = { resultats: 0.4, surperformance: 0.35, moyens: 0.25 };
/** Matchs minimum au poste pour être jugé. */
export const MATCHS_MIN = 20;
const NOMMES = 5;
const borner = (v) => Math.max(0, Math.min(100, v));
/** Rang de chaque club d'une liste selon une valeur, la plus grande d'abord ; l'identifiant départage. */
const rangs = (ids, valeur) =>
  new Map([...ids].sort((a, b) => valeur(b) - valeur(a) || (a < b ? -1 : 1)).map((id, i) => [id, i + 1]));

/** `finals` : classement final de chaque championnat, { ligue: [clubId] }. */
export function coachDeLaSaison(m, finals) {
  const candidats = [];
  for (const [ligue, classement] of Object.entries(finals)) {
    const championnat = m.saison.championnats.get(ligue),
      n = classement.length;
    if (!championnat || n < 2) continue;
    /* attente neutre : le niveau du club et son argent, jamais les objectifs négociés par le manager */
    const attendu = rangs(classement, (id) => m.clubs.get(id).niveau ?? 0),
      riche = rangs(classement, (id) => m.clubs.get(id).fin.revenus),
      prestige = m.base.championnats.get(ligue).niveau === 1 ? 1 : 0.85;
    for (const [i, id] of classement.entries()) {
      const c = m.clubs.get(id),
        depuis = c.siege?.depuis ?? '';
      let joues = 0,
        points = 0;
      for (const x of championnat.matchs) {
        if (!x.score || (x.dom !== id && x.ext !== id) || x.date < depuis) continue;
        const ecart = x.dom === id ? x.score[0] - x.score[1] : x.score[1] - x.score[0];
        joues++;
        points += ecart > 0 ? 3 : ecart ? 0 : 1;
      }
      if (joues < MATCHS_MIN) continue;
      const rang = i + 1,
        d = {
          resultats: borner((points / joues / 2.5) * 100 * prestige + (rang === 1 ? 10 * prestige : 0)),
          surperformance: borner(50 + ((attendu.get(id) - rang) / n) * 125),
          moyens: borner(50 + ((riche.get(id) - rang) / n) * 125),
        };
      candidats.push({
        ...{ id: c.coach.id, nom: nomDe(m, c.coach.id), clubId: id, club: c.nom, rang, matchs: joues, points },
        attendu: attendu.get(id),
        merite: Math.round(Object.entries(POIDS).reduce((s, [k, p]) => s + d[k] * p, 0) * 100) / 100,
        surperformance: d.surperformance,
      });
    }
  }
  return candidats
    .sort((a, b) => b.merite - a.merite || b.surperformance - a.surperformance || (a.clubId < b.clubId ? -1 : 1))
    .slice(0, NOMMES)
    .map(({ surperformance, ...x }) => x);
}
