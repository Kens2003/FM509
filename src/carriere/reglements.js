/**
 * Valeurs du règlement, à part du contrôle qui les applique. Les surcharges précisent une règle par pays, association,
 * championnat ou saison, dans cet ordre : la plus précise l'emporte. Ce sont des règles de jeu, pas les textes réels.
 */
export const DEFAUT = {
  /* prêts en cours dans chaque sens (jusqu'à `ageLibre`, ils ne comptent pas) et entre deux mêmes clubs */
  prets: { sens: 6, entreDeux: 3, ageLibre: 21 },
  /* un mineur change de pays à partir de `ageMin`, hors des pays sans dérogation */
  mineurs: { majorite: 18, ageMin: 16, sansDerogation: ['ENG'] },
  /* clubs pour lesquels on peut jouer dans une saison */
  maillots: 3,
  /* indemnité par année de formation, selon la division de celui qui recrute, en centimes */
  formation: { 1: 9_000_000, 2: 6_000_000, 3: 3_000_000 },
  /* mois de trésorerie négative avant l'alerte, puis avant l'interdiction d'acheter */
  tresorerie: { alerte: 2, interdiction: 4 },
};
/** Association de chaque pays du jeu. */
export const ASSOCIATIONS = { ENG: 'UEFA', ESP: 'UEFA', FRA: 'UEFA', ITA: 'UEFA', GER: 'UEFA', DEU: 'UEFA' };
/** Exemple : { pays: { FRA: { prets: { sens: 7 } } }, saisons: { 2030: { maillots: 2 } } }. Vide : règles par défaut. */
export const SURCHARGES = { pays: {}, associations: {}, competitions: {}, saisons: {} };

const fusion = (a, b) => {
  if (!b) return a;
  const r = { ...a };
  for (const [k, v] of Object.entries(b))
    r[k] = v && typeof v === 'object' && !Array.isArray(v) ? fusion(a[k] ?? {}, v) : v;
  return r;
};
export function reglementDe({ pays, competition, saison } = {}, surcharges = SURCHARGES) {
  return [
    surcharges.pays?.[pays],
    surcharges.associations?.[ASSOCIATIONS[pays]],
    surcharges.competitions?.[competition],
    surcharges.saisons?.[saison],
  ].reduce(fusion, DEFAUT);
}
