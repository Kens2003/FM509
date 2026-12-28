/** Dates, montants et nombres affichés. Les dates du jeu sont des textes AAAA-MM-JJ. */
import { preferences } from './preferences.js';

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
/** Abréviations d'usage, trop irrégulières pour être coupées au même endroit. */
export const MOIS_COURTS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const ABSENT = 'Non disponible';

const enTemps = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const ajouterJours = (iso, n) => new Date(enTemps(iso) + n * 864e5).toISOString().slice(0, 10);
export const joursDepuis = (a, b) => Math.max(0, ecartJours(a, b));
export const ecartJours = (a, b) => Math.round((enTemps(b) - enTemps(a)) / 864e5);
/** 0 = lundi. */
export const jourSemaine = (iso) => (new Date(enTemps(iso)).getUTCDay() + 6) % 7;
export const lundiDe = (iso) => ajouterJours(iso, -jourSemaine(iso));

const jourDuMois = (iso) => {
  const n = +iso.slice(8, 10);
  return n === 1 ? '1er' : String(n);
};
export function date(iso, forme = 'moyenne') {
  if (!iso) return ABSENT;
  if (iso.length === 4) return iso;
  if (iso.length === 7) return `${MOIS[+iso.slice(5) - 1]} ${iso.slice(0, 4)}`;
  const m = MOIS[+iso.slice(5, 7) - 1],
    a = iso.slice(0, 4);
  if (preferences.formatDate === 'chiffres' && forme !== 'jour') return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${a}`;
  if (forme === 'jour') return `${majuscule(JOURS[jourSemaine(iso)])} ${jourDuMois(iso)} ${m}`;
  if (forme === 'longue') return `${majuscule(JOURS[jourSemaine(iso)])} ${jourDuMois(iso)} ${m} ${a}`;
  if (forme === 'courte') return `${jourDuMois(iso)} ${MOIS_COURTS[+iso.slice(5, 7) - 1]}`;
  return `${jourDuMois(iso)} ${m} ${a}`;
}
/** Instant réel (dernière sauvegarde), seul usage de l'horloge de l'ordinateur. */
export const instant = (ms) =>
  ms ? new Date(ms).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ABSENT;
export const duree = (s) => {
  const m = Math.floor(s / 60);
  return m < 1
    ? 'moins d’une minute'
    : m < 60
      ? `${m} min`
      : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
};

export function nombre(v, decimales = 0) {
  if (v === null || v === undefined || Number.isNaN(v)) return ABSENT;
  const [e, d] = Math.abs(v).toFixed(decimales).split('.'),
    point = preferences.formatNombre === 'point';
  const entier = e.replace(/\B(?=(\d{3})+$)/g, point ? ',' : '\u202f');
  return (v < 0 && +v.toFixed(decimales) !== 0 ? '−' : '') + entier + (d ? (point ? '.' : ',') + d : '');
}
export const signe = (v, d = 0) => (v > 0 ? '+' : '') + nombre(v, d);
export function euros(v) {
  if (v === null || v === undefined) return ABSENT;
  const a = Math.abs(v);
  if (a >= 1e6) return `${nombre(v / 1e6, Math.round(a / 1e5) % 10 === 0 ? 0 : 1)}\u00a0M€`;
  if (a >= 1e4) return `${nombre(Math.round(v / 1e3))}\u00a0k€`;
  return `${nombre(v)}\u00a0€`;
}
/** Âge d'une personne ; un âge inconnu n'est jamais remplacé par une estimation. */
export const ans = (p) => (p.age === null || p.age === undefined ? 'âge inconnu' : `${p.age} ans`);
export const moyenneAge = (l) => {
  const a = l.map((j) => j.age).filter((x) => x !== null && x !== undefined);
  return a.length ? a.reduce((t, x) => t + x, 0) / a.length : null;
};
export const salaire = (v) => (v === null || v === undefined ? ABSENT : `${euros(v)} par an`);
export const pluriel = (n, mot, pl = mot + 's') => `${nombre(n)} ${Math.abs(n) > 1 ? pl : mot}`;
/** 1re, 1er, 2e… `premier` : « re » ou « er ». */
export const ordinal = (n, premier) => (n === 1 ? `1${premier}` : `${n}e`);
/** Texte sans accents ni casse, pour chercher. */
export const cle = (t) =>
  String(t)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** Argent personnel : au centime près, jamais arrondi au millier. */
export const argent = (v) =>
  v === null || v === undefined ? ABSENT : `${nombre(v, Number.isInteger(v) ? 0 : 2)}\u00a0€`;
