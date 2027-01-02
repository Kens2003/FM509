/**
 * Entraîneur de l'année FM509 : entraîneurs de club et sélectionneurs, humain compris, jugés sur les faits de leur propre
 * mandat. Aucun tirage : la même saison donne toujours le même classement, et la décomposition des points reste lisible.
 * Aucun accès à la page.
 */
import { NATION } from '../../donnees/configuration/associations.js';
import { nomDe } from '../banc.js';
import { lireMatch } from '../../saison/codage.js';

/** Poids des huit critères, chacun noté sur 100. */
export const POIDS = {
  ...{ trophees: 0.3, resultats: 0.2, exploits: 0.12, surperformance: 0.12 },
  ...{ difficulte: 0.08, progression: 0.08, humain: 0.05, continuite: 0.05 },
};
/** Prestige d'un titre, et d'un beau parcours sans titre : finale perdue, demi-finale, quart. */
const TITRES = { UCL: 62, UEL: 30, UECL: 17, D1: 46, D2: 12, coupe: 15, secondaire: 7, super: 3 },
  PARCOURS = { UCL: [45, 28, 14], UEL: [26, 14, 6], UECL: [14, 7, 3], coupe: [11, 5, 0] },
  NATIONS = { CDM: 100, EURO: 62, COPA: 56, CAN: 46, ASIE: 40, GOLD: 30, LDN: 24, CNL: 14, OFC: 8 };
/** Les titres s'additionnent de moins en moins : un triplé ne vaut pas trois fois un titre. */
const tasser = (v, k = 62) => 100 * (1 - Math.exp(-v / k));
const EUROPE = new Set(['UCL', 'UEL', 'UECL']);
/** Matchs à partir desquels un joueur a vraiment été associé à la saison. */
const ASSOCIE = 5;
/** Matchs minimum au poste pour être jugé, en club puis en sélection. */
export const MATCHS_MIN = 20;
export const MATCHS_MIN_NATION = 6;
const NOMMES = 5;
/** Part d'un championnat qu'il faut avoir dirigée pour que le titre soit le sien. */
const PART_DU_TITRE = 0.6;
const borner = (v) => Math.max(0, Math.min(100, v));
/** Rang de chaque club d'une liste selon une valeur, la plus grande d'abord ; l'identifiant départage. */
const rangs = (ids, valeur) =>
  new Map([...ids].sort((a, b) => valeur(b) - valeur(a) || (a < b ? -1 : 1)).map((id, i) => [id, i + 1]));
const totaliser = (d) => Math.round(Object.entries(POIDS).reduce((s, [k, p]) => s + d[k] * p, 0) * 100) / 100;
const arrondir = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Math.round(v * 10) / 10]));
const trier = (l) =>
  l.sort(
    (a, b) =>
      b.merite - a.merite ||
      b.detail.trophees - a.detail.trophees ||
      b.detail.resultats - a.detail.resultats ||
      ((a.clubId ?? a.nation) < (b.clubId ?? b.nation) ? -1 : 1),
  );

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

/** `finals` : classement final de chaque championnat, { ligue: [clubId] }. `n` : nombre de noms gardés. */
export function coachDeLaSaison(m, finals, n = NOMMES) {
  const candidats = [],
    parClub = new Map();
  for (const x of m.saison.matchs)
    if (x.score)
      for (const c of [x.dom, x.ext]) {
        if (!parClub.has(c)) parClub.set(c, []);
        parClub.get(c).push(x);
      }
  const force = (id) => m.clubs.get(id)?.force ?? 65;
  for (const [ligue, classement] of Object.entries(finals)) {
    const championnat = m.saison.championnats.get(ligue),
      taille = classement.length;
    if (!championnat || taille < 2) continue;
    /* attente neutre : le niveau du club et son argent, jamais les objectifs négociés par le manager */
    const attendu = rangs(classement, (id) => m.clubs.get(id).niveau ?? 0),
      riche = rangs(classement, (id) => m.clubs.get(id).fin.revenus),
      premiere = m.base.championnats.get(ligue).niveau === 1,
      niveau = classement.reduce((s, id) => s + force(id), 0) / taille,
      /* les championnats se comparent par leur force moyenne, sans jamais en écraser un */
      prestige = (premiere ? 1 : 0.72) * Math.max(0.9, Math.min(1, 1 - (78 - niveau) * 0.01));
    for (const [i, id] of classement.entries()) {
      const c = m.clubs.get(id),
        depuis = c.siege?.depuis ?? '',
        /* seuls comptent les matchs de son mandat */
        tous = (parClub.get(id) ?? []).filter((x) => x.date >= depuis).sort((a, b) => a.date.localeCompare(b.date)),
        miens = tous.filter((x) => x.comp === ligue),
        joues = miens.length;
      if (joues < MATCHS_MIN) continue;
      const gain = (x) => {
          const ecart = x.dom === id ? x.score[0] - x.score[1] : x.score[1] - x.score[0];
          return ecart > 0 ? 3 : ecart ? 0 : 1;
        },
        somme = (l) => l.reduce((s, x) => s + gain(x), 0),
        points = somme(miens),
        moitie = joues >> 1,
        elan = somme(miens.slice(-moitie)) / moitie - somme(miens.slice(0, moitie)) / moitie,
        enPlace = !depuis || depuis <= `${m.annee}-08-20`,
        rang = i + 1,
        entier = joues >= championnat.matchs.filter((x) => x.dom === id || x.ext === id).length * PART_DU_TITRE,
        continental = tous.filter((x) => EUROPE.has(x.comp)),
        { cartons, associes } = groupe(id, miens);
      let titres = rang === 1 && entier ? (premiere ? TITRES.D1 * prestige : TITRES.D2) : 0,
        /* gagner contre plus fort que soi, hors matchs décisifs déjà récompensés par un titre */
        exploits = Math.min(
          36,
          tous.filter((x) => gain(x) === 3 && force(x.dom === id ? x.ext : x.dom) > force(id) + 2.5).length * 6,
        );
      for (const e of Object.values(m.epreuves ?? {})) {
        if (e.type === 'barrage' || !e.vainqueur) continue;
        const bareme = EUROPE.has(e.id)
            ? e.id
            : e.type === 'super'
              ? 'super'
              : e.id.endsWith('2')
                ? 'secondaire'
                : 'coupe',
          dernier = tous.filter((x) => x.comp === e.id && x.tour).at(-1);
        if (!dernier) continue;
        if (e.vainqueur === id) titres += TITRES[bareme];
        else {
          const k = { Finale: 0, 'Demi-finales': 1, 'Quarts de finale': 2 }[dernier.tour];
          exploits += PARCOURS[bareme]?.[k] ?? 0;
        }
      }
      if (rang === 2 && premiere && entier) exploits += 18;
      if (rang === 3 && premiere && entier) exploits += 8;
      const ligueParMatch = (points / joues / 2.5) * 100 * prestige,
        d = {
          trophees: tasser(titres),
          resultats: borner(
            continental.length >= 6
              ? ligueParMatch * 0.68 + (somme(continental) / continental.length / 2.5) * 100 * 0.32
              : ligueParMatch * 0.94,
          ),
          exploits: borner(exploits),
          surperformance: borner(50 + ((attendu.get(id) - rang) / taille) * 125),
          difficulte: borner(42 + ((riche.get(id) - rang) / taille) * 90 + Math.min(24, (tous.length - joues) * 1.2)),
          /* progression de l'effectif depuis l'été ; inconnue dans une ancienne sauvegarde : note neutre */
          progression: borner(50 + (c.niveauDepart ? (c.niveau - c.niveauDepart) * 25 : 0)),
          continuite: borner((enPlace ? 60 : 35) + elan * 40),
          /* joueurs réellement associés, moins les avertissements et les exclusions */
          humain: borner(((associes - 14) / 10) * 50 + 100 - (cartons / joues) * 20),
        };
      candidats.push({
        /* un entraîneur sans fiche est désigné par son club, jamais laissé sans nom */
        ...{ id: c.coach.id, nom: nomDe(m, c.coach.id) ?? `Entraîneur de ${c.nom}`, clubId: id, club: c.nom },
        ...{ rang, matchs: joues, points, attendu: attendu.get(id), merite: totaliser(d), detail: arrondir(d) },
      });
    }
  }
  return trier(candidats).slice(0, n);
}
/**
 * Les sélectionneurs de l'année, sur la même échelle. `annee` : saison récompensée. Un titre ne compte que si le
 * sélectionneur était en poste avant le début de la phase finale.
 */
export function selectionneurs(m, annee) {
  const S = m.sel;
  if (!S) return [];
  const periode = S.archives.filter((a) => a.le > `${annee}-08-01` && a.le <= `${annee + 1}-08-01`),
    l = [];
  for (const [code, c] of Object.entries(S.coachs)) {
    const an = c.an;
    if (c.interim || !an || an.j < MATCHS_MIN_NATION) continue;
    let titres = 0,
      exploits = Math.min(30, (an.grands ?? 0) * 7),
      palmares = null;
    for (const a of periode) {
      const e = S.editions[a.id],
        valeur = NATIONS[a.type];
      if (!valeur || !e || c.depuis > (e.dates?.[0] ?? e.ouverte)) continue;
      const fait = e.participants?.includes(code) ? e.parcours?.[code] : null;
      if (a.vainqueur === code) titres += valeur;
      else if (a.finaliste === code) exploits += valeur * 0.6;
      else if (fait === 'demi-finales') exploits += valeur * 0.36;
      else if (fait === 'quarts') exploits += valeur * 0.18;
      if (a.vainqueur === code) palmares ??= `vainqueur : ${a.nom}`;
      else if (a.finaliste === code) palmares ??= `finaliste : ${a.nom}`;
    }
    const d = {
      trophees: tasser(titres),
      resultats: borner((an.r / an.j) * 100 * 1.05),
      exploits: borner(exploits),
      surperformance: borner(50 + ((an.r - an.a) / an.j) * 170),
      difficulte: borner(40 + (an.adverse / an.j - 1450) / 9),
      progression: borner(50 + ((S.rangsAn?.[code] ?? S.rangs[code]) - S.rangs[code]) * 2.2),
      continuite: borner(45 + Math.min(40, (c.cohesion - 55) * 1.5)),
      humain: 60,
    };
    l.push({
      ...{ id: c.coach.id, nom: S.nomsCoachs[c.coach.id] ?? nomDe(m, c.coach.id) ?? 'Sélectionneur', nation: code },
      ...{ club: NATION.get(code).nom, matchs: an.j, bilan: palmares, merite: totaliser(d), detail: arrondir(d) },
    });
  }
  return trier(l);
}
/** Les cinq premiers, clubs et sélections réunis. */
export const reunir = (clubs, nations) => trier([...clubs, ...nations.slice(0, NOMMES)]).slice(0, NOMMES);
/** Le meilleur entraîneur de chaque championnat, avec les mêmes critères. */
export const coachsDesChampionnats = (m, finals) =>
  Object.entries(finals).flatMap(([ligue, classement]) => {
    const [x] = coachDeLaSaison(m, { [ligue]: classement });
    return x ? [{ ligue, nom: x.nom, id: x.id, club: x.club, clubId: x.clubId, rang: x.rang, points: x.points }] : [];
  });
