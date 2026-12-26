/**
 * Force d'un club, calculée seulement à partir de ses joueurs : aucun bonus lié au nom. Sur 100 : 65 % le meilleur
 * onze, 20 % les doublures par poste, 10 % la couverture des rôles, 5 % la maîtrise du dispositif.
 * Elle reste interne : les écrans montrent des faits (MOY du onze, classement), jamais ces coefficients.
 */
import { choisirBanc, familiarite, meilleurOnze } from '../tactique/onze.js';

export const PARTS_FORCE = { onze: 0.65, doublures: 0.2, couverture: 0.1, maitrise: 0.05 };
const moyenne = (l) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length);

/** `joueurs` : effectif utilisable. `maitrise` : habitude collective du dispositif, de 0 à 100. */
export function forceClub(joueurs, formation = '4-3-3', maitrise = 70) {
  const onze = meilleurOnze(joueurs, formation),
    pris = new Set(onze.map((x) => x.j.id)),
    reste = joueurs.filter((j) => !pris.has(j.id));
  let doublures = onze.map(({ poste }) => {
    const l = reste.filter((j) => (j.poste === 'GK') === (poste === 'G'));
    return l.length ? Math.max(...l.map((j) => (j.moy * familiarite(j, poste)) / 100)) : 40;
  });
  /* deux postes identiques ne comptent pas deux fois le même remplaçant */
  doublures = moyenne(doublures) - Math.max(0, 11 - reste.length) * 1.5;
  const postes = new Set(onze.map((x) => x.poste)),
    couverture = moyenne(
      [...postes].map((p) => Math.min(100, 50 * joueurs.filter((j) => familiarite(j, p) >= 85).length)),
    ),
    titulaires = moyenne(onze.map((x) => x.v));
  return {
    force:
      PARTS_FORCE.onze * titulaires +
      PARTS_FORCE.doublures * doublures +
      PARTS_FORCE.couverture * couverture +
      PARTS_FORCE.maitrise * maitrise,
    titulaires,
    doublures,
    couverture,
    moyOnze: moyenne(onze.map((x) => x.j.moy)),
    moyBanc: moyenne(choisirBanc(joueurs, onze).map((j) => j.moy)),
  };
}
/** Un championnat : 70 % la médiane de ses clubs, 30 % la moyenne de son premier quart. */
export function forceChampionnat(forces) {
  const l = [...forces].sort((a, b) => b - a),
    m = l.length / 2;
  if (!l.length) return 0;
  const mediane = l.length % 2 ? l[Math.floor(m)] : (l[m - 1] + l[m]) / 2;
  return 0.7 * mediane + 0.3 * moyenne(l.slice(0, Math.max(1, Math.round(l.length / 4))));
}
