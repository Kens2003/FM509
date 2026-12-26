/**
 * Séance de tirs au but. Cinq tirs chacun au plus, arrêt dès que l'écart ne peut plus être comblé, puis mort subite
 * par paire complète. Personne ne tire deux fois avant que tous les joueurs admissibles aient tiré. Le but d'une
 * séance n'entre ni dans le score ni dans les statistiques des buteurs.
 */
/** Vrai si la séance est finie. `t` : tirs de chaque équipe, des booléens. */
export function seanceFinie([a, b]) {
  const m = (l) => l.filter(Boolean).length;
  if (a.length >= 5 && b.length >= 5) return a.length === b.length && m(a) !== m(b);
  return m(a) + (5 - a.length) < m(b) || m(b) + (5 - b.length) < m(a);
}
/** À effectifs inégaux, l'équipe la plus nombreuse retire des tireurs pour égaliser. */
export function egaliser([a, b]) {
  const n = Math.min(a.length, b.length);
  return [a.slice(0, n), b.slice(0, n)];
}
/** `equipes` : [{ tireurs: [{ id, qualite }] dans l'ordre, gardien: qualité }] ; qualités sur 100. */
export function seance(equipes, R) {
  const l = egaliser(equipes.map((e) => e.tireurs)),
    tirs = [[], []],
    detail = [],
    premier = R() < 0.5 ? 0 : 1;
  for (let k = 0; !seanceFinie(tirs); k++) {
    const camp = (premier + k) % 2,
      x = l[camp][tirs[camp].length % l[camp].length],
      p = 0.76 + (x.qualite - 70) * 0.004 - (equipes[1 - camp].gardien - 75) * 0.004,
      but = R() < Math.max(0.5, Math.min(0.93, p));
    tirs[camp].push(but);
    detail.push({ camp, id: x.id, but });
  }
  return { score: tirs.map((t) => t.filter(Boolean).length), detail, premier };
}
