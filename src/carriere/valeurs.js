/**
 * Le cours d'un joueur. Son niveau, son âge et son contrat donnent la base ; chaque mois, ce qu'il a vraiment fait la
 * corrige un peu : minutes, forme, blessure. Un joueur que l'on ne voit plus se vend moins cher. Aucun accès à la page.
 */
import { valeurDe } from './joueurs.js';

const borner = (v, a, b) => Math.max(a, Math.min(b, v));
/** Raisons lisibles d'un mouvement, dans l'ordre de leur numéro enregistré. */
export const RAISONS = [
  'il joue beaucoup et bien',
  'il joue régulièrement',
  'il ne joue presque plus',
  'il traverse une mauvaise période',
  'il est blessé',
  'son cours reste stable',
];
/** `j.cours` : [minutes, matchs du club, variation du mois en %, raison, variation de la saison en %]. */
export function reviser(m) {
  for (const j of m.joueurs.values()) {
    if (!j.clubId || j.retraite || j.equipe === 'jeunes') continue;
    let [minutes, matchs, , , saison] = j.cours ?? [0, 0, 0, 5, 0];
    /* les compteurs repartent de zéro avec la saison ou un nouveau club */
    if (j.matchsEquipe < matchs) [minutes, matchs] = [0, 0];
    if (m.date.slice(5, 7) === '08') saison = 0;
    const joues = j.matchsEquipe - matchs;
    if (joues < 2) continue;
    const part = borner((j.minutes - minutes) / (90 * joues), 0, 1),
      d = borner((part - 0.42) * 2.4 + (j.forme - 56) * 0.045 - (j.blessure ? 0.8 : 0), -3, 3),
      avant = j.cote ?? 1,
      apres = Math.round(borner(avant * (1 + d / 100), 0.5, 2.2) * 1000) / 1000,
      pct = Math.round((apres / avant - 1) * 1000) / 10,
      raison = Math.abs(pct) < 0.4 ? 5 : pct > 0 ? (j.forme > 62 ? 0 : 1) : j.blessure ? 4 : part < 0.25 ? 2 : 3;
    j.cote = apres;
    j.cours = [j.minutes, j.matchsEquipe, pct, raison, Math.round((saison + pct) * 10) / 10];
  }
}
export const lireCours = (j) =>
  j.cours ? { mois: j.cours[2], raison: RAISONS[j.cours[3]], saison: j.cours[4] } : null;
/** Plus fortes hausses et baisses de la saison, avec leur raison. */
export function mouvements(m, n = 5) {
  const l = [...m.joueurs.values()]
      .filter((j) => j.cours && j.clubId && !j.retraite && valeurDe(j, m.date) >= 1e9)
      .sort((a, b) => b.cours[4] - a.cours[4] || (a.id < b.id ? -1 : 1)),
    /* un dernier mois calme n'explique pas toute une saison */
    vu = (j) => {
      const c = lireCours(j),
        calme = j.cours[3] === 5 || c.mois * c.saison < 0;
      if (calme) c.raison = c.saison > 0 ? 'sa saison a convaincu' : 'il a perdu du terrain au fil de la saison';
      return { joueurId: j.id, valeur: valeurDe(j, m.date), ...c };
    };
  return { hausses: l.slice(0, n).map(vu), baisses: l.slice(-n).reverse().map(vu) };
}
