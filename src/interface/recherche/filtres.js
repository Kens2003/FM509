/**
 * Recherche de joueurs : critères, recherches prêtes et explication d'une liste vide. Aucun accès à la page. Une
 * recherche tient dans l'adresse : { cle: valeur en texte }.
 */
import { cle } from '../noyau/format.js';
import { LIGNES_POSTES, POSTES } from '../tactique/formations.js';
import { aptitude } from '../tactique/composition.js';

/** Un poste de liste : un code (« MC »), une ligne entière (« l1 »), ou plusieurs séparés par une virgule. */
const DEGRES = [
  [100, 'naturel', 'Poste principal'],
  [85, 'maitrise', 'Poste maîtrisé'],
  [60, 'depannage', 'Peut dépanner'],
  [0, 'inhabituel', 'Poste inhabituel'],
];
export const degre = (j, poste) => {
  const a = aptitude(j, poste);
  const [, id, nom] = DEGRES.find(([min]) => a >= min);
  return { id, nom };
};
const postesDe = (j) => [j.poste, ...(j.autresPostes ?? [])];
/** Le joueur peut-il tenir l'un de ces postes ? `strict` : son poste principal seulement. */
export function auPoste(j, p, strict = false) {
  if (!p) return true;
  return String(p)
    .split(',')
    .some((x) => {
      if (x[0] === 'l') return (strict ? [j.poste] : postesDe(j)).some((y) => LIGNES_POSTES[y] === +x[1]);
      return strict ? j.poste === x : aptitude(j, x) >= 60;
    });
}
const COTES = { gauche: ['DG', 'MG', 'AG'], droite: ['DD', 'MD', 'AD'], axe: ['G', 'DC', 'MDC', 'MC', 'MOC', 'BU'] };
const nombreDe = (v) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Part des minutes de son club déjà jouées, en pour cent, ou null avant quatre matchs. */
export const partJouee = (j) =>
  (j.matchsClub ?? 0) >= 4 ? Math.min(100, Math.round((100 * j.minutesClub) / (j.matchsClub * 90))) : null;
const moisRestants = (s, j) =>
  j.contrat?.fin
    ? (+j.contrat.fin.slice(0, 4) - +s.date.slice(0, 4)) * 12 + (+j.contrat.fin.slice(5, 7) - +s.date.slice(5, 7))
    : null;
const attributDe = (j, nom) => {
  for (const g of Object.values(j.attributs ?? {})) if (g && nom in g) return g[nom];
  return null;
};
/** Bornes chiffrées : [clé du minimum, clé du maximum, nom, unité, valeur du joueur, pas conseillé]. */
const BORNES = [
  ['age_min', 'age_max', 'l’âge', ' ans', (j) => j.age, 1],
  ['moy_min', 'moy_max', 'la MOY', '', (j) => j.moy, 1],
  ['taille_min', null, 'la taille', ' cm', (j) => j.taille, 1],
  ['part_min', 'part_max', 'le temps de jeu', ' % des minutes', (j) => partJouee(j), 5],
  ['minutes_min', 'minutes_max', 'les minutes', ' minutes', (j, s) => s.statsJoueur(j.id)?.minutes ?? 0, 50],
  ['buts_min', null, 'les buts', ' buts', (j, s) => s.statsJoueur(j.id)?.buts ?? 0, 1],
  ['passes_min', null, 'les passes décisives', ' passes décisives', (j, s) => s.statsJoueur(j.id)?.passes ?? 0, 1],
  ['mois_min', 'mois_max', 'la fin de contrat', ' mois', (j, s) => moisRestants(s, j), 1],
  ['min_v', 'max_v', 'la valeur', ' M€', (j) => (j.valeur === null ? null : j.valeur / 1e6), 0.5],
  ['sal_min', 'sal_max', 'le salaire', ' M€ par an', (j) => (j.contrat ? j.contrat.salaire / 1e6 : null), 0.1],
];
const LARGES = ['age_min', 'moy_min', 'part_min', 'minutes_min', 'mois_min', 'min_v', 'sal_min'];
/** Deux bornes à l'envers se remettent dans l'ordre, sans rien refuser. */
export function redresser(q) {
  const r = { ...q };
  for (const min of LARGES) {
    const max = BORNES.find((b) => b[0] === min)[1],
      a = nombreDe(r[min]),
      b = nombreDe(r[max]);
    if (a !== null && b !== null && a > b) [r[min], r[max]] = [r[max], r[min]];
  }
  return r;
}
/** Ce que coûte un joueur au regard de nos moyens : prix et salaire. */
export const dansNosMoyens = (s, j, { transfert, salaires }) => {
  const prix = j.clubId ? (s.observation?.(j.id)?.prix?.[0] ?? j.valeur ?? 0) : 0;
  return prix <= transfert && (j.contrat?.salaire ?? 0) <= salaires;
};
const compatiblePret = (s, j) => Boolean(j.clubId) && !j.enPret && j.age <= 24 && (partJouee(j) ?? 40) < 45;

/** Critères actifs : [{ cles, nom, test(j), mesure?, borne?, sens?, pas?, unite? }]. */
export function criteres(s, brut, moyens = null) {
  const q = redresser(brut),
    l = [];
  const si = (cles, nom, test) => [cles].flat().some((k) => q[k]) && l.push({ cles: [cles].flat(), nom, test });
  si('q', 'le nom', (j) => cle(`${j.nom} ${s.club(j.clubId)?.nom ?? ''}`).includes(cle(q.q)));
  si('poste', 'le poste', (j) => auPoste(j, q.poste, Boolean(q.strict)));
  si('cote', 'le côté', (j) => COTES[q.cote]?.some((p) => aptitude(j, p) >= 85));
  si('pied', 'le pied', (j) => j.pied === q.pied || j.pied === 'Les deux');
  si('pays', 'la nationalité', (j) => j.nationalite === q.pays);
  si('comp', 'le championnat', (j) => s.club(j.clubId)?.comp === q.comp);
  si('statut', 'la situation', (j) =>
    q.statut === 'fin'
      ? j.contrat?.fin?.slice(0, 4) === s.saison.slice(5)
      : q.statut === 'libre'
        ? !j.clubId
        : q.statut === 'suivi'
          ? Boolean(s.observation?.(j.id)?.suivi)
          : q.statut === 'pret'
            ? compatiblePret(s, j)
            : j.surListe,
  );
  for (const [min, max, nom, unite, mesure, pas] of BORNES)
    for (const [k, sens] of [
      [min, 1],
      [max, -1],
    ]) {
      const v = k && nombreDe(q[k]);
      if (v === null || v === undefined) continue;
      l.push({
        ...{ cles: [k], nom, unite, pas, sens, borne: v, mesure: (j) => mesure(j, s) },
        test(j) {
          const x = mesure(j, s);
          /* un fait inconnu suit le choix du manager */
          if (x === null || x === undefined) return Boolean(q.inconnus);
          return sens > 0 ? x >= v : x <= v;
        },
      });
    }
  for (const k of ['a1', 'a2', 'a3']) {
    if (!q[k]) continue;
    const v = nombreDe(q[`${k}_min`]) ?? 75;
    l.push({
      ...{ cles: [k, `${k}_min`], nom: q[k].toLowerCase(), unite: '', pas: 1, sens: 1, borne: v },
      mesure: (j) => attributDe(j, q[k]),
      test: (j) => (attributDe(j, q[k]) ?? 0) >= v,
    });
  }
  si('poly', 'le nombre de postes', (j) => postesDe(j).length >= 3);
  si('moyens', 'nos moyens', (j) => !moyens || dansNosMoyens(s, j, moyens));
  si('retour', 'le retour au pays', (j) => {
    const c = s.club(j.clubId),
      nous = s.monClub;
    return Boolean(nous) && j.nationalite === nous.pays && Boolean(c) && c.pays !== nous.pays;
  });
  si('baisse', 'la baisse de prix', (j) => (s.variationValeur?.(j.id) ?? 0) < 0);
  /* lectures plus longues : seulement sur ce qui reste */
  si('role', 'le rôle', (j) => s.signature(j.id)?.role === q.role);
  si('trait', 'le trait', (j) => Boolean(s.habitudes?.(j.id)?.liste.some((t) => t.id === q.trait)));
  si('interesses', 'l’intérêt', (j) => s.interet(j.id)?.etat === 'interesse');
  si('fiable', 'la disponibilité', (j) => !j.blessure && (j.condition ?? 100) >= 65);
  return l;
}
export const filtrer = (l, c) => l.filter((j) => c.every((x) => x.test(j)));

/**
 * Trop peu de résultats : quel critère écarte le plus, et de combien faut-il le desserrer pour revoir trois profils ?
 */
export function conseil(l, c) {
  if (c.length < 1) return null;
  const seuls = c.map(() => []);
  for (const j of l) {
    let rate = -1;
    for (let i = 0; i < c.length; i++)
      if (!c[i].test(j)) {
        if (rate >= 0) {
          rate = -2;
          break;
        }
        rate = i;
      }
    if (rate >= 0) seuls[rate].push(j);
  }
  const i = seuls.reduce((m, x, k) => (x.length > seuls[m].length ? k : m), 0),
    x = c[i],
    rend = seuls[i];
  if (!rend.length) return null;
  if (x.sens) {
    const v = rend
        .map((j) => x.mesure(j))
        .filter((y) => y !== null && y !== undefined)
        .sort((a, b) => (x.sens > 0 ? b - a : a - b)),
      cible = v[Math.min(2, v.length - 1)];
    if (cible === undefined) return { cles: x.cles, nom: x.nom, n: rend.length };
    const vers = Math.round((x.sens > 0 ? Math.floor(cible / x.pas) : Math.ceil(cible / x.pas)) * x.pas * 10) / 10;
    return {
      ...{ cles: x.cles, nom: x.nom, unite: x.unite, de: x.borne, vers },
      n: v.filter((y) => (x.sens > 0 ? y >= vers : y <= vers)).length,
    };
  }
  return { cles: x.cles, nom: x.nom, n: rend.length };
}

/** Recherches prêtes : [id, nom, critères]. Aucune ne parle d'avenir caché, seulement de faits visibles. */
export const PRETES = [
  ['pepites', 'Jeunes pépites', { age_max: '20', moy_min: '72', tri: 'moy:desc' }],
  ['prets', 'Prêts accessibles', { statut: 'pret', tri: 'moy:desc' }],
  ['libres', 'Libres maintenant', { statut: 'libre', tri: 'moy:desc' }],
  ['six', 'Contrat sous six mois', { mois_max: '6', moy_min: '70', tri: 'moy:desc' }],
  ['remplacants', 'Remplaçants en manque de minutes', { part_max: '35', moy_min: '74', tri: 'moy:desc' }],
  ['titulaires', 'Titulaires abordables', { part_min: '65', moyens: '1', tri: 'moy:desc' }],
  ['retour', 'Retour au pays', { retour: '1', tri: 'moy:desc' }],
  ['polyvalents', 'Polyvalents', { poly: '1', tri: 'moy:desc' }],
  ['baisse', 'Joueurs suivis en baisse de prix', { statut: 'suivi', baisse: '1', tri: 'moy:desc' }],
  ['pistons', 'Pistons endurants', { poste: 'DD,DG', strict: '1', a1: 'Endurance', a1_min: '80', tri: 'moy:desc' }],
  [
    'profondeur',
    '9 de profondeur',
    { poste: 'BU', strict: '1', a1: 'Vitesse', a1_min: '80', a2: 'Appels de balle', a2_min: '78', tri: 'moy:desc' },
  ],
  [
    'createurs',
    'Créateurs entre les lignes',
    { poste: 'MOC,MC', a1: 'Vision du jeu', a1_min: '80', a2: 'Contrôle du ballon', a2_min: '80', tri: 'moy:desc' },
  ],
];
export const nomPoste = (p) => (p[0] === 'l' ? null : POSTES[p]);
