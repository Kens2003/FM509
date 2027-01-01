/**
 * Choisir onze joueurs pour une formation : commun aux coachs, au calcul rapide, au direct et aux écrans.
 * Un joueur est ici { id, poste, secondaires, notes, moy }, avec les postes de la base. Aucun accès à la page.
 */
import { maitrises, POSTES as POSTES_BASE } from '../donnees/configuration/postes.js';
import { qualitePoste } from '../donnees/services/calculNiveau.js';
import { moyenneBrute } from '../donnees/services/calculMoyenne.js';
import { CLES_ATTRIBUTS } from '../donnees/configuration/attributs.js';
import { FORMATIONS } from './formations.js';

/** Poste d'une formation → postes de la base, du plus naturel au moins naturel. */
export const VERS_BASE = {
  G: ['GK'],
  DD: ['RB', 'RWB'],
  DC: ['CB'],
  DG: ['LB', 'LWB'],
  MDC: ['DM'],
  MC: ['CM'],
  MD: ['RM', 'RW', 'RWB'],
  MG: ['LM', 'LW', 'LWB'],
  MOC: ['AM', 'SS'],
  AD: ['RW', 'RM'],
  AG: ['LW', 'LM'],
  BU: ['ST', 'SS'],
};
/** Les notes ne changent qu'en bloc : le tableau lui-même sert de clé. */
const memoire = new WeakMap(),
  cleMaitrise = new Map();
const maitrisesDe = (j) => {
  const k = `${j.poste}|${(j.secondaires ?? []).join()}`;
  if (!cleMaitrise.has(k)) cleMaitrise.set(k, maitrises(j.poste, j.secondaires ?? []));
  return cleMaitrise.get(k);
};
/** Habitude d'un poste de formation, de 0 à 100. */
export const familiarite = (j, poste) => {
  const m = maitrisesDe(j);
  return Math.max(...VERS_BASE[poste].map((p, i) => m[p] - (i ? 2 : 0)));
};
/** Rendement sur 100 à un poste de formation : qualités pour ce poste, réduites s'il n'y est pas habitué. */
export function aptitudeAu(j, poste) {
  const cle = `${j.poste}|${(j.secondaires ?? []).join()}`;
  let t = memoire.get(j.notes);
  if (!t || t.cle !== cle) memoire.set(j.notes, (t = { cle, v: {} }));
  if (poste in t.v) return t.v[poste];
  const m = maitrisesDe(j);
  let v = 0;
  for (const p of VERS_BASE[poste]) {
    if ((p === 'GK') !== (j.poste === 'GK')) continue;
    /* moitié attributs du poste, moitié moyenne publique : les deux échelles restent liées */
    const q = 0.5 * (qualitePoste(j.notes, p) ?? 0) + 0.5 * (moyenneBrute(j.notes, p) ?? 0);
    v = Math.max(v, q * (0.55 + 0.45 * Math.max(0, (m[p] - 22) / 78)));
  }
  return (t.v[poste] = v);
}

const COURSES = [
  ['endurance', 0.3],
  ['vitesse', 0.2],
  ['centres', 0.2],
  ['acceleration', 0.15],
  ['placementDefensif', 0.15],
].map(([c, p]) => [CLES_ATTRIBUTS.indexOf(c), p]);
/**
 * Un latéral peut devenir piston s'il court et centre presque aussi bien qu'il joue. L'exception tient à ses qualités :
 * trop peu d'endurance, de vitesse ou de centres pour tenir seul tout un couloir.
 */
export const pistonCompatible = (j) =>
  !j.notes?.length || COURSES.reduce((s, [i, p]) => s + p * (j.notes[i] ?? 0), 0) >= (j.moy ?? 0) - 0.4;

/** Affectation optimale (algorithme hongrois) : une ligne par place, une colonne par joueur, somme maximale. */
export function affecter(valeurs) {
  const n = valeurs.length,
    m = valeurs[0].length,
    u = new Float64Array(n + 1),
    v = new Float64Array(m + 1),
    p = new Int32Array(m + 1),
    chemin = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = new Float64Array(m + 1).fill(Infinity),
      vu = new Uint8Array(m + 1);
    do {
      vu[j0] = 1;
      let d = Infinity,
        j1 = 0;
      for (let j = 1; j <= m; j++)
        if (!vu[j]) {
          const c = -valeurs[p[j0] - 1][j - 1] - u[p[j0]] - v[j];
          if (c < min[j]) {
            min[j] = c;
            chemin[j] = j0;
          }
          if (min[j] < d) {
            d = min[j];
            j1 = j;
          }
        }
      for (let j = 0; j <= m; j++)
        if (vu[j]) {
          u[p[j]] += d;
          v[j] -= d;
        } else min[j] -= d;
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = chemin[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const r = Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1;
  return r;
}

export class OnzeImpossible extends Error {
  name = 'OnzeImpossible';
}
/**
 * Meilleur onze d'une formation. `valeur(joueur, poste)` : aptitude par défaut ; un coach y ajoute la fraîcheur, la
 * forme et ses choix. Rend [{ poste, j, v }], dans l'ordre de la formation, gardien d'abord.
 */
export function meilleurOnze(joueurs, formation, valeur = aptitudeAu) {
  const places = FORMATIONS[formation]?.postes;
  if (!places) throw new Error(`Formation inconnue : ${formation}`);
  const gardiens = joueurs.filter((j) => j.poste === 'GK'),
    champ = joueurs.filter((j) => j.poste !== 'GK');
  if (!gardiens.length || champ.length < 10)
    throw new OnzeImpossible(`Effectif incomplet : ${gardiens.length} gardien(s), ${champ.length} joueurs de champ.`);
  const g = gardiens.reduce((a, b) => (valeur(b, 'G') > valeur(a, 'G') ? b : a)),
    postes = places.slice(1).map((p) => p.poste),
    uniques = [...new Set(postes)],
    parPoste = Object.fromEntries(uniques.map((p) => [p, champ.map((j) => valeur(j, p))])),
    choix = affecter(postes.map((p) => parPoste[p]));
  return [
    { poste: 'G', j: g, v: valeur(g, 'G') },
    ...postes.map((poste, i) => ({ poste, j: champ[choix[i]], v: parPoste[poste][choix[i]] })),
  ];
}
/** Banc : un gardien, puis de quoi couvrir chaque ligne et chaque côté, puis les meilleurs restants. */
export function choisirBanc(joueurs, onze, n = 12, valeur = null) {
  const pris = new Set(onze.map((x) => x.j.id)),
    note = valeur ?? ((j) => j.moy ?? 0),
    reste = joueurs.filter((j) => !pris.has(j.id)).sort((a, b) => note(b) - note(a) || (a.id < b.id ? -1 : 1)),
    banc = [],
    prendre = (j) => {
      if (j && banc.length < n && !banc.includes(j)) banc.push(j);
    };
  prendre(reste.find((j) => j.poste === 'GK'));
  for (const p of ['CB', 'CM', 'ST', 'LB', 'RB', 'RW', 'LW', 'DM', 'AM'])
    if (!banc.some((j) => j.poste === p || j.secondaires?.includes(p)))
      prendre(reste.find((j) => !banc.includes(j) && (j.poste === p || j.secondaires?.includes(p))));
  for (const j of reste) if (j.poste !== 'GK') prendre(j);
  return banc;
}
export const ligneDe = (poste) => POSTES_BASE[poste].ligne;

/** Places retirées en premier quand il manque un homme : on garde la défense et un point d'appui devant. */
const RETRAITS = ['MOC', 'BU', 'AG', 'AD', 'MC', 'MG', 'MD', 'MDC', 'DC', 'DG', 'DD'];
/** Places d'une formation pour `n` joueurs de champ au plus, gardien compris dans le total. */
export function placesPour(formation, n = 11) {
  const l = FORMATIONS[formation].postes.map((p, rang) => ({ ...p, rang }));
  while (l.length > n) {
    const compte = (p) => l.filter((x) => x.poste === p).length,
      /* le dernier buteur et le dernier central ne partent qu'à la fin */
      p = RETRAITS.find((x) => compte(x) > (x === 'BU' ? 1 : x === 'DC' ? 2 : 0));
    const i = l.findIndex((x) => x.poste === p);
    l.splice(i < 0 ? l.length - 1 : i, 1);
  }
  return l;
}
/** Répartit des joueurs déjà sur le terrain dans une formation, sans en ajouter ni en perdre. */
export function redistribuer(joueurs, formation, valeur = aptitudeAu) {
  const places = placesPour(formation, joueurs.length),
    gardien = joueurs.find((j) => j.poste === 'GK') ?? joueurs[0],
    champ = joueurs.filter((j) => j !== gardien),
    champPlaces = places.filter((p) => p.poste !== 'G');
  if (!champ.length) return [{ ...places[0], j: gardien }];
  const c = affecter(champPlaces.map((p) => champ.map((j) => valeur(j, p.poste) + familiarite(j, p.poste) / 10)));
  return [
    { ...places.find((p) => p.poste === 'G'), j: gardien },
    ...champPlaces.map((p, i) => ({ ...p, j: champ[c[i]] })),
  ];
}
