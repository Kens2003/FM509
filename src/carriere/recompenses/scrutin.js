/**
 * Scrutin du Ballon d'or : cent jurés anonymes, dix noms distincts par bulletin. Fonction pure de la graine, de la
 * saison et des mérites figés : la relancer donne toujours les mêmes bulletins. Aucun accès à la page.
 */
import { empreinte } from '../../donnees/services/hasard.js';

export const BAREME = [15, 12, 10, 8, 7, 5, 4, 3, 2, 1];
export const JURES = 100;
/** Un juré ne s'écarte jamais de plus de 4 % du mérite. */
export const ECART = 0.04;

const tirage = (...cle) => (empreinte(cle.join('|')) / 2 ** 32) * 2 - 1;
/** `candidats` : [{ id, merite }]. Rend cent listes de dix identifiants, dans l'ordre de préférence. */
export function bulletins(candidats, graine, saison) {
  return Array.from({ length: JURES }, (_, jure) =>
    candidats
      .map((c) => ({ id: c.id, v: c.merite * (1 + ECART * tirage(graine, saison, jure, c.id)) }))
      .sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1))
      .slice(0, BAREME.length)
      .map((c) => c.id),
  );
}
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
