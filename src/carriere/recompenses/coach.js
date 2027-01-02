/**
 * Coach de l'année FM509 : entraîneurs humain et du jeu jugés sur les mêmes faits de la saison de championnat, figés à
 * sa clôture. Aucun tirage : la même saison donne toujours le même classement. Aucun accès à la page.
 */
import { nomDe } from '../banc.js';
import { lireMatch } from '../../saison/codage.js';

/** Poids des six critères, chacun noté sur 100. */
export const POIDS = {
  ...{ resultats: 0.3, surperformance: 0.25, moyens: 0.15 },
  ...{ effectif: 0.1, continuite: 0.1, humain: 0.1 },
};
const EUROPE = new Set(['UCL', 'UEL', 'UECL']);
/** Matchs à partir desquels un joueur a vraiment été associé à la saison. */
const ASSOCIE = 5;
/** Matchs minimum au poste pour être jugé. */
export const MATCHS_MIN = 20;
const NOMMES = 5;
const borner = (v) => Math.max(0, Math.min(100, v));
/** Rang de chaque club d'une liste selon une valeur, la plus grande d'abord ; l'identifiant départage. */
const rangs = (ids, valeur) =>
  new Map([...ids].sort((a, b) => valeur(b) - valeur(a) || (a < b ? -1 : 1)).map((id, i) => [id, i + 1]));

/** Cartons (un rouge en vaut trois) et joueurs alignés assez souvent, sur les matchs jugés. */
function groupe(id, matchs) {
  const vus = new Map();
  let cartons = 0;
  for (const x of matchs) {
    if (!x.brut) continue;
    const camp = x.dom === id ? 0 : 1,
      codee = typeof x.brut === 'string',
      feuille = codee ? lireMatch(x.brut).feuilles[camp] : (x.brut.equipes?.[camp]?.joueurs ?? []);
    for (const p of feuille) {
      cartons += (p.jaunes ?? 0) + (p.rouge ? 3 : 0);
      const cle = codee ? p.rang : p.id;
      vus.set(cle, (vus.get(cle) ?? 0) + 1);
    }
  }
  return { cartons, associes: [...vus.values()].filter((v) => v >= ASSOCIE).length };
}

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
      const miens = championnat.matchs
        .filter((x) => x.score && (x.dom === id || x.ext === id) && x.date >= depuis)
        .sort((a, b) => a.date.localeCompare(b.date));
      const joues = miens.length;
      if (joues < MATCHS_MIN) continue;
      const pris = miens.map((x) => {
          const ecart = x.dom === id ? x.score[0] - x.score[1] : x.score[1] - x.score[0];
          return ecart > 0 ? 3 : ecart ? 0 : 1;
        }),
        somme = (l) => l.reduce((s, v) => s + v, 0),
        points = somme(pris),
        moitie = joues >> 1,
        elan = somme(pris.slice(-moitie)) / moitie - somme(pris.slice(0, moitie)) / moitie,
        enPlace = !depuis || depuis <= `${m.annee}-08-20`,
        { cartons, associes } = groupe(id, miens),
        trophees = Object.values(m.epreuves ?? {})
          .filter((e) => e.vainqueur === id)
          .reduce((s, e) => s + (EUROPE.has(e.id) ? 25 : 10), 0);
      const rang = i + 1,
        d = {
          resultats: borner((points / joues / 2.5) * 100 * prestige + (rang === 1 ? 10 * prestige : 0) + trophees),
          surperformance: borner(50 + ((attendu.get(id) - rang) / n) * 125),
          moyens: borner(50 + ((riche.get(id) - rang) / n) * 125),
          /* progression de l'effectif depuis l'été ; inconnue dans une ancienne sauvegarde : note neutre */
          effectif: borner(50 + (c.niveauDepart ? (c.niveau - c.niveauDepart) * 25 : 0)),
          continuite: borner((enPlace ? 60 : 35) + elan * 40),
          /* joueurs réellement associés, moins les avertissements et les exclusions */
          humain: borner(((associes - 14) / 10) * 50 + 100 - (cartons / joues) * 20),
        };
      candidats.push({
        /* un entraîneur sans fiche est désigné par son club, jamais laissé sans nom */
        ...{ id: c.coach.id, nom: nomDe(m, c.coach.id) ?? `Entraîneur de ${c.nom}`, clubId: id, club: c.nom },
        ...{ rang, matchs: joues, points },
        attendu: attendu.get(id),
        merite: Math.round(Object.entries(POIDS).reduce((s, [k, p]) => s + d[k] * p, 0) * 100) / 100,
        ...{ sportif: d.resultats, surperformance: d.surperformance },
      });
    }
  }
  return candidats
    .sort(
      (a, b) =>
        b.merite - a.merite ||
        b.sportif - a.sportif ||
        b.surperformance - a.surperformance ||
        (a.clubId < b.clubId ? -1 : 1),
    )
    .slice(0, NOMMES)
    .map(({ sportif, surperformance, ...x }) => x);
}
/** Le meilleur entraîneur de chaque championnat, avec les mêmes critères. */
export const coachsDesChampionnats = (m, finals) =>
  Object.entries(finals).flatMap(([ligue, classement]) => {
    const [x] = coachDeLaSaison(m, { [ligue]: classement });
    return x ? [{ ligue, nom: x.nom, id: x.id, club: x.club, clubId: x.clubId, rang: x.rang, points: x.points }] : [];
  });
