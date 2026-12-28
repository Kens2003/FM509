/**
 * Évolution des caractéristiques de jeu. Les habitudes naturelles viennent du joueur (src/tactique/traits.js) ; ici, le
 * travail individuel, l'expérience et le style de l'entraîneur les renforcent, les effacent ou en font naître. Une
 * habitude change en plusieurs mois. Seul l'écart est gardé dans la sauvegarde. Aucun accès à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { PROTOTYPES_ATTAQUE, PROTOTYPES_DEFENSE } from '../tactique/styles.js';
import { LISTE, TRAITS, compatibles, habitudesDe, naturels, niveauDe, refusTravail } from '../tactique/traits.js';
import { ageDe } from './joueurs.js';
import { ecart } from './manager/personne.js';
import { effet } from './personnel.js';
import * as vie from './vie.js';

const PLAFOND = 110,
  /** Joueurs que le staff peut suivre un par un. */
  TRAVAUX = 5,
  NIVEAUX = ['', 'parfois', 'souvent', 'très souvent'];
const anneeDe = (j) => +j.naissance.slice(0, 4) || null;
/** Habitudes du jour, les plus marquées d'abord. */
export const habitudesDuJoueur = (j) =>
  habitudesDe(j.notes, j.poste, j.id, { annee: anneeDe(j), acquis: j.habits ?? null });
/** Points d'une habitude, même trop faible pour se voir : part naturelle et part acquise. */
const points = (j, id) =>
  (naturels(j.notes, j.poste, j.id, anneeDe(j)).find(([k]) => k === id)?.[1] ?? 0) + (j.habits?.[id] ?? 0);

/** Ajoute des points à une habitude. Rend [niveau avant, niveau après]. */
function pousser(j, id, n) {
  const avant = Math.max(0, points(j, id)),
    apres = Math.max(0, Math.min(PLAFOND, avant + n)),
    ecart = Math.round(((j.habits?.[id] ?? 0) + apres - avant) * 10) / 10,
    h = { ...j.habits };
  if (Math.abs(ecart) < 0.1) delete h[id];
  else h[id] = ecart;
  j.habits = Object.keys(h).length ? h : null;
  return [niveauDe(avant), niveauDe(apres)];
}

/* ---------- Travail individuel ---------- */
/** Habitudes qu'il peut travailler : à prendre ou à renforcer, puis à perdre. */
export function travaillables(j) {
  const l = habitudesDuJoueur(j),
    a = new Map(l.map((x) => [x.id, x]));
  return {
    apprendre: LISTE.filter((t) => (a.get(t.id)?.niveau ?? 0) < 3 && !refusTravail(l, j.poste, t.id)).map((t) => ({
      ...{ id: t.id, nom: t.nom, famille: t.famille, niveau: a.get(t.id)?.niveau ?? 0 },
    })),
    oublier: l.map(({ id, nom, famille, niveau }) => ({ id, nom, famille, niveau })),
  };
}
export const enTravail = (m) => (m.moi ? m.effectif(m.moi).filter((j) => j.apprend) : []);
/** `x` : { id, sens: 'apprendre' | 'oublier' }, ou sans `id` pour arrêter le travail en cours. */
export function refusHabitude(m, j, x = {}) {
  if (!m.moi || !j || j.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
  if (j.blessure) return 'Il est blessé.';
  if (!j.apprend && enTravail(m).length >= TRAVAUX) return `Le staff suit déjà ${TRAVAUX} joueurs.`;
  if (!x.id) return null;
  if (x.sens === 'oublier')
    return habitudesDuJoueur(j).some((y) => y.id === x.id) ? null : 'Il n’a pas cette habitude.';
  if (points(j, x.id) >= 100) return 'Cette habitude est déjà bien ancrée.';
  return refusTravail(habitudesDuJoueur(j), j.poste, x.id);
}
export function travailler(m, j, x = {}) {
  const non = refusHabitude(m, j, x);
  if (non) throw new Error(non);
  j.apprend = x.id ? { id: x.id, sens: x.sens === 'oublier' ? 'oublier' : 'apprendre', depuis: m.date } : null;
}
/** Points gagnés en une semaine : l'âge, le caractère, l'adjoint et la forme du corps comptent. */
export function rythme(m, j) {
  const age = ageDe(j, m.date);
  return (
    2.6 *
    (age <= 21 ? 1.3 : age <= 25 ? 1.1 : age <= 30 ? 0.9 : 0.65) *
    (0.75 + (j.perso?.ambition ?? 50) / 200) *
    (1 + effet(m, 'adjoint') * 2) *
    (age <= 21 ? 1 + ecart(m, 'jeunes') * 0.25 : 1) *
    (j.cond < 60 ? 0.6 : 1)
  );
}
/** Semaines avant le palier suivant, pour l'écran. */
export function semainesRestantes(m, j) {
  if (!j.apprend) return null;
  const { id, sens } = j.apprend,
    v = Math.max(0, points(j, id)),
    vise =
      sens === 'oublier' ? ([99.9, 61.9, 24.9].find((p) => p < v) ?? 0) : ([25, 62, 100].find((p) => p > v) ?? PLAFOND);
  return Math.max(1, Math.ceil(Math.abs(vise - v) / rythme(m, j)));
}
function semaine(m, j) {
  const { id, sens } = j.apprend,
    [avant, apres] = pousser(j, id, sens === 'oublier' ? -rythme(m, j) : rythme(m, j));
  if (avant === apres) return;
  vie.habitude(m, j, TRAITS[id].nom, apres ? NIVEAUX[apres] : null, sens);
  if (apres === 3 || !apres) j.apprend = null;
}

/* ---------- Expérience et entraîneur ---------- */
/** Habitudes qu'un style de jeu encourage, puis celles qu'il décourage. */
const STYLES = {
  possession: ['courtes passesSures troisiemeHomme recycle relanceCourte gRelanceCourte', 'longues degageVite'],
  transitions: ['accelereJeu versAvant profondeur dansLeDos partEnContre gContre', 'temporise recycle'],
  ailes: ['centreVite dedouble changeAile ligneDeBut tetes secondPoteau', 'repique'],
  direct: ['longues versAvant duelsAeriens secondsBallons gDegageLong gAttaquants', 'recycle temporise'],
  equilibre: ['', ''],
  chasse: ['sortPresser anticipePasses tacleSouvent', 'temporiseDef'],
  reconquete: ['sortPresser interceptions revientDefendre', 'temporiseDef'],
  blocBas: ['couverture protegeAxe enPosition revientDefendre', 'monte sortPresser'],
  blocMedian: ['couverture interceptions', ''],
};
const principal = (style) =>
  (PROTOTYPES_ATTAQUE[style] ?? PROTOTYPES_DEFENSE[style])?.famille ?? (STYLES[style] ? style : null);
/** Ce qu'un entraîneur demande à ce joueur : { id: 1 ou -1 }. */
export function demandes(coach, j) {
  const r = {},
    l = habitudesDuJoueur(j);
  for (const style of [coach?.attaque, coach?.defense]) {
    const [plus, moins] = STYLES[principal(style)] ?? ['', ''];
    for (const id of plus.split(' ')) if (id && !refusTravail(l, j.poste, id)) r[id] = 1;
    for (const id of moins.split(' ')) if (id && l.some((x) => x.id === id)) r[id] = -1;
  }
  return r;
}
/** Une fois par mois, les joueurs du club dirigé qui jouent prennent un peu du style de l'équipe. */
function mois(m) {
  const coach = m.clubs.get(m.moi).coach;
  for (const j of m.effectif(m.moi)) {
    const part = j.matchsEquipe ? j.minutes / (90 * j.matchsEquipe) : 0;
    if (part < 0.4 || j.blessure) continue;
    const l = Object.entries(demandes(coach, j));
    if (!l.length) continue;
    const R = generateur(m.graine, j.id, m.date, 'habitudes'),
      [id, sens] = l[Math.floor(R() * l.length)];
    pousser(j, id, sens * (1.5 + R() * 1.5) * (ageDe(j, m.date) < 24 ? 1.3 : 1));
  }
}
/** Chaque jour. Le lundi, le travail individuel avance. */
export function jour(m) {
  if (!m.moi) return;
  if (new Date(`${m.date}T00:00:00Z`).getUTCDay() === 1) for (const j of enTravail(m)) if (!j.blessure) semaine(m, j);
  if (m.date.endsWith('-01')) mois(m);
}
/**
 * Fin de saison, partout : un cadre prend de l'expérience et du style de son entraîneur. Une seule habitude bouge, pour
 * un joueur sur quatre : la sauvegarde reste légère et le joueur reste lui-même.
 */
export function saison(m, j, part) {
  j.apprend = null;
  if (part < 0.55 || !j.clubId || j.fictif) return;
  const R = generateur(m.graine, j.id, m.annee, 'experience');
  if (R() > 0.25) return;
  const l = habitudesDuJoueur(j),
    age = ageDe(j, m.date),
    voulues = Object.entries(demandes(m.clubs.get(j.clubId)?.coach, j)),
    /* l'âge : la prudence vient avec les années, l'élan s'use */
    metier = l.filter((x) => TRAITS[x.id].age).map((x) => [x.id, Math.sign(TRAITS[x.id].age) * (age >= 29 ? 1 : -1)]),
    choix = [...voulues, ...metier].filter(([id]) => l.every((x) => x.niveau < 2 || compatibles(id, x.id)));
  if (!choix.length) return;
  const [id, sens] = choix[Math.floor(R() * choix.length)];
  pousser(j, id, sens * (10 + R() * 16));
}
