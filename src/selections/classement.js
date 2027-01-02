/**
 * Classement mondial FIFA, méthode « SUM » en vigueur depuis août 2018 : P = Pavant + I × (W − We), avec
 * We = 1 / (10^(−écart/600) + 1). Il mesure des résultats, jamais la force d'un effectif. Aucun accès à la page.
 */
/** Poids d'un match selon sa nature. */
export const IMPORTANCE = {
  ...{ amicalHorsFenetre: 5, amical: 10, ligueNations: 15, ligueNationsFinale: 25, qualification: 25 },
  ...{ continental: 35, continentalFinale: 40, mondial: 50, mondialFinale: 60 },
};
export const attendu = (a, b) => 1 / (10 ** (-(a - b) / 600) + 1);
/**
 * Points gagnés par chacun. `tab` : séance de tirs au but, le vainqueur compte 0,75 et le perdant 0,5. `elimination` : dans
 * une phase finale à élimination directe, personne ne perd de points.
 */
export function variation([pa, pb], score, { importance, tab = null, elimination = false }) {
  const w =
      score[0] > score[1]
        ? [1, 0]
        : score[0] < score[1]
          ? [0, 1]
          : !tab
            ? [0.5, 0.5]
            : tab[0] > tab[1]
              ? [0.75, 0.5]
              : [0.5, 0.75],
    we = [attendu(pa, pb), attendu(pb, pa)];
  return w.map((x, i) => {
    const v = importance * (x - we[i]);
    return Math.round((elimination ? Math.max(0, v) : v) * 100) / 100;
  });
}
/** Codes du mieux au moins bien classé. */
export const ordre = (points, codes = Object.keys(points)) =>
  [...codes].sort((a, b) => points[b] - points[a] || (a < b ? -1 : 1));
