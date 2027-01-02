/**
 * Scrutin du Ballon d'or : cent jurés anonymes, dix noms distincts par bulletin. Chaque juré a son regard : l'un suit les
 * grands matchs, l'autre la constance, un autre les défenseurs. Tous partent du même mérite et des mêmes faits. Fonction
 * pure de la graine, de la saison et des mérites figés : la relancer donne toujours les mêmes bulletins. Aucun accès à la
 * page.
 */
import { empreinte } from '../../donnees/services/hasard.js';
import { FAMILLES, POIDS } from './notation.js';

export const BAREME = [15, 12, 10, 8, 7, 5, 4, 3, 2, 1];
export const JURES = 100;
/** Hésitation d'un juré, en part du mérite ; elle ne renverse pas un grand écart. */
export const ECART = 0.04;
/** Part du regard personnel dans un bulletin ; le reste est le mérite commun. */
export const REGARD = 0.5;
/**
 * Profils de jurés et leur nombre. `f` : coefficients appliqués aux critères du mérite ; `derriere` : attention portée aux
 * gardiens, défenseurs et récupérateurs, sans point gratuit : leurs critères comptent plus, pas leur poste.
 */
export const PROFILS = [
  { nom: 'analyste', n: 22, f: { qualite: 1.7, regularite: 1.3, titres: 0.5, role: 0.5 } },
  { nom: 'jeu offensif', n: 16, f: { impact: 2, decisif: 1.2, titres: 0.6, role: 0.6 }, devant: 1.05 },
  { nom: 'observateur défensif', n: 12, f: { qualite: 1.4, regularite: 1.3, titres: 0.8 }, derriere: 1.06 },
  { nom: 'international', n: 18, f: { decisif: 1.3, titres: 0.7 }, international: 1.9 },
  { nom: 'grands matchs', n: 18, f: { decisif: 2.2, titres: 1.3, regularite: 0.6 } },
  { nom: 'constance', n: 14, f: { regularite: 2.3, qualite: 1.2, decisif: 0.6, titres: 0.7 } },
];
const JURY = PROFILS.flatMap((p) => Array.from({ length: p.n }, () => p));
const DERRIERE = new Set(['gardien', 'central', 'lateral', 'recuperateur']);

const tirage = (...cle) => (empreinte(cle.join('|')) / 2 ** 32) * 2 - 1;
/** Note d'un candidat pour un profil, sur la même échelle que le mérite. Sans détail connu : le mérite seul. */
function regard(c, p) {
  if (!c.detail) return c.merite;
  let v = 0,
    max = 0;
  for (const [k, w] of Object.entries(POIDS)) {
    const f = p.f[k] ?? 1;
    max += w * f;
    v += Math.min(w, c.detail[k] ?? 0) * f;
  }
  v *= 100 / max;
  if (c.international) {
    const w = Math.min(0.6, c.international.poids * (p.international ?? 1));
    v = v * (1 - w) + c.international.note * w;
  }
  const famille = FAMILLES[c.poste] ?? 'relayeur';
  return v * (DERRIERE.has(famille) ? (p.derriere ?? 1) : famille === 'relayeur' ? 1 : (p.devant ?? 1));
}
/**
 * `candidats` : [{ id, merite, detail, international, poste, club }]. Rend cent listes de dix identifiants, dans l'ordre de
 * préférence. Un juré qui a déjà cité plusieurs coéquipiers regarde un peu mieux ailleurs à mérite presque égal : ce n'est
 * ni un quota, ni une exclusion.
 */
export function bulletins(candidats, graine, saison) {
  const notes = new Map(PROFILS.map((p) => [p, new Map(candidats.map((c) => [c.id, regard(c, p)]))]));
  return Array.from({ length: JURES }, (_, jure) => {
    const p = JURY[jure],
      l = candidats
        .map((c) => ({
          id: c.id,
          club: c.club,
          v:
            (c.merite * (1 - REGARD) + notes.get(p).get(c.id) * REGARD) *
            (1 + ECART * tirage(graine, saison, jure, c.id)),
        }))
        .sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)),
      cites = new Map(),
      r = [];
    while (r.length < BAREME.length && l.length) {
      let k = 0;
      const valeur = (x) => x.v * (1 - LASSITUDE * Math.max(0, (cites.get(x.club) ?? 0) - 1));
      for (let i = 1; i < l.length && l[i].v > valeur(l[k]); i++) if (valeur(l[i]) > valeur(l[k])) k = i;
      const [x] = l.splice(k, 1);
      if (x.club) cites.set(x.club, (cites.get(x.club) ?? 0) + 1);
      r.push(x.id);
    }
    return r;
  });
}
/** À partir du troisième coéquipier cité : deux pour cent de mérite par nom déjà inscrit. */
const LASSITUDE = 0.02;
/** Classement complet. Égalité : nombre de premières places, de deuxièmes, etc., puis mérite, puis identifiant. */
export function depouiller(candidats, votes) {
  const r = new Map(
    candidats.map((c) => [c.id, { id: c.id, merite: c.merite, points: 0, places: BAREME.map(() => 0) }]),
  );
  for (const b of votes)
    b.forEach((id, i) => {
      const x = r.get(id);
      x.points += BAREME[i];
      x.places[i]++;
    });
  return [...r.values()]
    .sort((a, b) => {
      if (a.points !== b.points) return b.points - a.points;
      for (let i = 0; i < BAREME.length; i++) if (a.places[i] !== b.places[i]) return b.places[i] - a.places[i];
      return b.merite - a.merite || (a.id < b.id ? -1 : 1);
    })
    .map((x, i) => ({ id: x.id, position: i + 1, points: x.points, premieres: x.places[0] }));
}
