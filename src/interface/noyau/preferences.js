/** Préférences de présentation, communes à toutes les carrières. */
import { ALERTES, ALERTES_DEFAUT, clePreference } from '../../carriere/alertes.js';
import { stockage } from './stockage.js';

export const DEFAUT = {
  theme: 'clair',
  intro: true,
  densite: 'normale',
  texte: 'normal',
  animations: 'completes',
  contraste: 'normal',
  legendes: false,
  sidebarReduite: false,
  raccourcis: true,
  apercusSurvol: true,
  formatDate: 'lettres',
  formatNombre: 'virgule',
  notifications: true,
  nouvelles: true,
  sauvegardeAuto: true,
  effetsLegers: false,
  maillot: 'numero',
  vitesseMatch: '1',
  avatar: 'silhouette',
  /* ce qui interrompt une longue avance : arretEmploi, arretBlessure… */
  ...Object.fromEntries(Object.entries(ALERTES_DEFAUT).map(([k, v]) => [clePreference(k), v])),
};
/** Valeurs acceptées ; une valeur inconnue revient au réglage par défaut. */
const CHOIX = {
  theme: ['clair', 'sombre', 'auto'],
  densite: ['normale', 'compacte'],
  texte: ['normal', 'grand', 'tres-grand'],
  animations: ['completes', 'reduites'],
  contraste: ['normal', 'renforce'],
  formatDate: ['lettres', 'chiffres'],
  formatNombre: ['virgule', 'point'],
  vitesseMatch: ['1', '1.25', '1.5', '2', '3', '4', '5'],
  maillot: ['numero', 'uni'],
  avatar: ['silhouette', 'initiales'],
};
export function valider(lu) {
  const p = { ...DEFAUT };
  if (lu && typeof lu === 'object')
    for (const c of Object.keys(DEFAUT))
      if (typeof lu[c] === typeof DEFAUT[c] && (!CHOIX[c] || CHOIX[c].includes(lu[c]))) p[c] = lu[c];
  return p;
}
function charger() {
  try {
    return valider(JSON.parse(stockage.lire('preferences')));
  } catch {
    return { ...DEFAUT };
  }
}
export const preferences = charger();

/** Alertes voulues par le joueur, au format attendu par la carrière. */
export const alertesChoisies = () =>
  Object.fromEntries(Object.keys(ALERTES).map((k) => [k, preferences[clePreference(k)]]));

const nuit = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
/** Le thème affiché : celui choisi, ou celui de l'appareil. */
export const themeActif = () =>
  preferences.theme === 'auto' ? (nuit?.matches ? 'sombre' : 'clair') : preferences.theme;
nuit?.addEventListener?.('change', () => preferences.theme === 'auto' && appliquer());
export function appliquer() {
  const d = document.documentElement.dataset;
  d.theme = themeActif();
  document
    .querySelector('meta[name=theme-color]')
    ?.setAttribute('content', d.theme === 'sombre' ? '#171614' : '#ffffff');
  d.densite = preferences.densite;
  d.texte = preferences.texte;
  d.animations = preferences.animations;
  d.contraste = preferences.contraste;
  d.effets = preferences.effetsLegers ? 'legers' : 'complets';
  d.sidebar = preferences.sidebarReduite ? 'reduite' : 'ouverte';
}
export function regler(cle, valeur) {
  Object.assign(preferences, valider({ ...preferences, [cle]: valeur }));
  try {
    stockage.ecrire('preferences', JSON.stringify(preferences));
  } catch {
    /* stockage plein : le réglage vaut pour cette visite */
  }
  appliquer();
}
export const reinitialiser = () => {
  for (const c of Object.keys(DEFAUT)) regler(c, DEFAUT[c]);
};
export const mouvementReduit = () =>
  preferences.animations === 'reduites' || matchMedia('(prefers-reduced-motion: reduce)').matches;
