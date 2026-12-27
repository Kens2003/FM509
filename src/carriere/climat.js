/**
 * Le climat d'un club : le doute que laissent des saisons sous le niveau de l'effectif, et la confiance que rendent les
 * résultats. Même calcul pour tous les clubs, à partir de leurs classements réels puis de ceux de la partie ; aucun nom
 * n'est avantagé. De 0, serein, à 0,7, en crise. Il reste interne : l'écran ne montre que des faits. Aucun accès à la
 * page.
 */
const MAX = 0.7,
  POIDS = [0.5, 0.35, 0.15],
  borner = (v) => Math.round(Math.max(0, Math.min(MAX, v)) * 1000) / 1000;
/** Places perdues, en moyenne pondérée des trois dernières saisons, par rapport à celle que l'effectif permet. */
const ecart = (rangs, attendu) => {
  const l = rangs.map((r, k) => [r, POIDS[k]]);
  return (
    l.reduce((s, [r, p]) => s + r * p, 0) /
      Math.max(
        0.01,
        l.reduce((s, [, p]) => s + p, 0),
      ) -
    attendu
  );
};
const PLACES = 7;
/** Au premier jour d'une carrière. Un club qui a changé de division repart sans passif. */
export function ouvrir(m) {
  for (const [ligue, ids] of Object.entries(m.divisions)) {
    const force = [...ids].sort((a, b) => m.clubs.get(b).force - m.clubs.get(a).force || (a < b ? -1 : 1));
    for (const id of ids) {
      const c = m.clubs.get(id),
        rangs = Object.entries(c.fiche.historiqueDivisions ?? {})
          .sort(([a], [b]) => (a < b ? 1 : -1))
          .slice(0, 3)
          .filter(([, x]) => x.championnatId === ligue)
          .map(([, x]) => x.rang);
      c.doute = rangs.length < 3 ? 0 : borner(ecart(rangs, force.indexOf(id) + 1) / PLACES);
    }
  }
}
/** Après chaque match : une victoire éclaircit le ciel, une défaite pèse, davantage quand elle n'était pas attendue. */
export function apresMatch(m, x) {
  if (!x.score) return;
  const c = [x.dom, x.ext].map((id) => m.clubs.get(id));
  c.forEach((club, i) => {
    if (!club?.ligue || club.doute === undefined) return;
    const [a, b] = i ? [x.score[1], x.score[0]] : x.score,
      attendu = Math.max(0.15, Math.min(0.85, 0.5 + (club.force - c[1 - i].force) * 0.05)),
      pris = a > b ? 1 : a === b ? 0.5 : 0;
    club.doute = borner(club.doute + (attendu - pris) * 0.035 - 0.002);
  });
}
/** Un nouvel entraîneur apporte un peu d'air. */
export const relancer = (c) => (c.doute = borner((c.doute ?? 0) - 0.08));
/** Points d'efficacité perdus par l'équipe, sur l'échelle des notes. */
export const poids = (c) => (c.doute ?? 0) * 2.6;
