/**
 * L'entraînement du club dirigé : une séance par jour de la semaine, choisie par le manager. Les jours de match, de
 * veille et de lendemain de match restent réservés. Chaque séance change la condition ; sur la saison, leur répartition
 * oriente la progression. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { deplier } from '../donnees/configuration/attributs.js';
import { generateur } from '../donnees/services/hasard.js';
import * as J from './joueurs.js';
import { effet } from './personnel.js';
import * as vie from './vie.js';

/** `cond` : effet du jour. `travail` : part consacrée au physique, à la technique et au mental. */
export const SEANCES = {
  match: { nom: 'Match', intensite: 3, ic: 'faFutbol', detail: 'Rencontre officielle.' },
  recup: {
    ...{ nom: 'Récupération', intensite: 1, ic: 'faHeartPulse', cond: 1.5 },
    detail: 'Soins et travail léger pour ceux qui ont joué, jeu réduit pour les autres.',
  },
  veille: {
    ...{ nom: 'Mise en place', intensite: 1, ic: 'faChessBoard', cond: 0 },
    detail: 'Organisation de l’équipe et coups de pied arrêtés.',
  },
  repos: { nom: 'Repos', intensite: 0, ic: 'faMugHot', cond: 2, detail: 'Journée libre : la condition remonte.' },
  physique: {
    ...{ nom: 'Travail physique', intensite: 3, ic: 'faDumbbell', cond: -3, travail: [1, 0, 0] },
    detail: 'Endurance et force. Fatigue le groupe.',
  },
  technique: {
    ...{ nom: 'Technique', intensite: 2, ic: 'faBullseye', cond: -1.5, travail: [0, 1, 0] },
    detail: 'Passe, contrôle et finition.',
  },
  tactique: {
    ...{ nom: 'Tactique', intensite: 1, ic: 'faChessBoard', cond: -0.5, travail: [0, 0, 1] },
    detail: 'Placement et lecture du jeu. Améliore la maîtrise du système.',
  },
  jeu: {
    ...{ nom: 'Jeu collectif', intensite: 2, ic: 'faPeopleGroup', cond: -1.5, travail: [0, 0.5, 0.5] },
    detail: 'Circulation, pressing et transitions.',
  },
};
export const AU_CHOIX = ['repos', 'recup', 'physique', 'technique', 'tactique', 'jeu'];
/** Du lundi au dimanche. Le premier est celui du staff, joué tant que rien n'est choisi. */
export const PROGRAMMES = {
  equilibre: { nom: 'Équilibré', jours: ['jeu', 'physique', 'physique', 'jeu', 'jeu', 'jeu', 'repos'] },
  physique: { nom: 'Physique', jours: ['physique', 'physique', 'jeu', 'physique', 'recup', 'physique', 'repos'] },
  technique: {
    nom: 'Technique',
    jours: ['technique', 'technique', 'physique', 'technique', 'jeu', 'technique', 'repos'],
  },
  tactique: { nom: 'Tactique', jours: ['tactique', 'jeu', 'physique', 'tactique', 'jeu', 'tactique', 'repos'] },
  allege: { nom: 'Allégé', jours: ['repos', 'jeu', 'recup', 'technique', 'recup', 'jeu', 'repos'] },
};
const TRAVAIL_MIN = 25;
/** 0 pour lundi. */
const rang = (date) => ((joursEntre('2026-06-29', date) % 7) + 7) % 7;
export const programme = (m) => m.programme ?? PROGRAMMES.equilibre.jours;

export function refusProgramme(m, jours) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  return Array.isArray(jours) && jours.length === 7 && jours.every((k) => AU_CHOIX.includes(k))
    ? null
    : 'Ce programme est incomplet.';
}
export function choisirProgramme(m, jours) {
  const non = refusProgramme(m, jours);
  if (non) throw new Error(non);
  m.programme = [...jours];
}
const datesDeMatch = (m) =>
  new Map(m.saison.matchs.filter((x) => x.dom === m.moi || x.ext === m.moi).map((x) => [x.date, x]));
const seanceDu = (m, date, dates) =>
  dates.has(date)
    ? 'match'
    : dates.has(ajouterJours(date, -1))
      ? 'recup'
      : dates.has(ajouterJours(date, 1))
        ? 'veille'
        : programme(m)[rang(date)];
/** Les sept prochains jours : la charge dépend de la distance au match précédent et au suivant. */
export function semaine(m) {
  if (!m.moi) return null;
  const dates = datesDeMatch(m);
  return Array.from({ length: 7 }, (_, k) => {
    const date = ajouterJours(m.date, k),
      cle = seanceDu(m, date, dates),
      { nom, intensite, ic, detail } = SEANCES[cle];
    return {
      ...{ date, type: nom, intensite, ic, detail, matchId: dates.get(date)?.id ?? null },
      /* jour imposé par un match : le programme ne s'y applique pas */
      reserve: [-1, 0, 1].some((n) => dates.has(ajouterJours(date, n))),
    };
  });
}
/** Effets de la séance du jour sur le club dirigé. */
export function jour(m) {
  if (!m.moi) return;
  const dates = datesDeMatch(m),
    cle = seanceDu(m, m.date, dates);
  if (cle === 'match') return;
  const s = SEANCES[cle],
    prepa = effet(m, 'physique'),
    R = generateur(m.graine, m.moi, m.date, 'seance'),
    danger = { 2: 0.00012, 3: 0.0004 }[s.intensite] ?? 0;
  for (const j of m.effectif(m.moi)) {
    if (j.blessure) continue;
    j.cond = Math.min(99, Math.max(30, Math.round((j.cond + s.cond + prepa * 5) * 10) / 10));
    const tirage = R();
    if (tirage < danger * (1 + Math.max(0, 80 - j.cond) / 20) * (1 - prepa * 2)) {
      vie.blessure(m, j, J.blesser(j, m.date, R, soins(m, m.moi)));
    }
  }
  if (![-1, 1].some((n) => dates.has(ajouterJours(m.date, n)))) m.travail.libres++;
  if (!s.travail) return;
  s.travail.forEach((v, k) => (m.travail.parts[k] += v));
  if (cle === 'tactique') {
    const c = m.clubs.get(m.moi).coach;
    c.maitrise = Math.min(95, c.maitrise + 0.1 * (1 + effet(m, 'adjoint') * 2));
  }
}
export const travailNeuf = () => ({ parts: [0, 0, 0], libres: 0 });
/** Durée d'une absence, multipliée par le travail du médecin et du kinésithérapeute. */
export const soins = (m, club) => 1 - (effet(m, 'medecin', club) + effet(m, 'kine', club)) * 0.6;

const GROUPES = Object.values(deplier(Array.from({ length: 58 }, (_, i) => i)))
  .slice(0, 3)
  .map((g) => Object.values(g));
/**
 * Ce que la saison d'entraînement change à la progression d'un joueur : un rythme, et un décalage par attribut. Travailler
 * davantage un domaine se fait toujours au détriment des deux autres.
 */
export function progression(m, j) {
  if (j.clubId !== m.moi) return {};
  const { parts, libres } = m.travail,
    total = parts[0] + parts[1] + parts[2],
    staff = effet(m, 'adjoint') * 0.5 + (j.poste === 'GK' ? effet(m, 'gardiens') * 0.8 : 0);
  if (total < TRAVAIL_MIN) return { rythme: 1 + staff };
  const decalage = [];
  GROUPES.forEach((g, k) => {
    const d = Math.max(-1, Math.min(1, (parts[k] / total - 1 / 3) * 2));
    for (const i of g) decalage[i] = d;
  });
  return { rythme: 0.85 + 0.15 * Math.min(1.1, total / libres / 0.857) + staff, decalage };
}
