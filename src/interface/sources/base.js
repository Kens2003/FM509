/**
 * Point de raccordement de la base de données du jeu. Elle est ouverte au premier besoin, puis gardée.
 * Le format attendu est décrit dans docs/contrat-interface.md.
 */
import * as R from './raccordement.js';
import { nation, nomsNations } from './selections.js';

/** Catalogue vide : l'état honnête tant que la base n'est pas ouverte. */
export const VIDE = { pays: [], competitions: [], clubs: [] };
export let BASE = VIDE;
let ouverture = null;

/** Clubs, championnats et pays, sans les joueurs. */
export async function cataloguer(base) {
  const [stades, pays] = await Promise.all([base.lire('stades.json'), base.lire('pays.json')]),
    parId = new Map(stades.map((x) => [x.id, x])),
    competitions = [...base.championnats.values()].map((c) => R.competition(c, base.editions.get(c.id))),
    clubs = [...base.clubs.values()].map((c) => R.club(c, parId));
  const noms = {
    ...nomsNations,
    ...Object.fromEntries(pays.map((p) => [R.codePays(p.code), p.nom])),
  };
  return {
    noms,
    competitions,
    clubs,
    pays: [...new Set(competitions.map((c) => c.pays))].map((id) => ({ id, nom: noms[id] ?? id })),
  };
}
/** Données du football international : lues seulement par une carrière ou le choix d'une sélection, jamais par le menu. */
export const ouvrirSelections = async () => (await import('../../donnees/selections/selections.json')).default;
/** Nations à diriger, de la mieux classée à la dernière. */
export async function nationsADiriger() {
  const { nations } = await ouvrirSelections();
  return Object.entries(nations)
    .map(([id, x]) => ({ ...nation(id), rang: x.rang }))
    .sort((a, b) => a.rang - b.rang);
}
/** Une ouverture ratée n'est pas gardée : le prochain essai recommence. */
export function ouvrir() {
  ouverture ??= (async () => {
    const [{ ouvrirBase }, { default: profils }] = await Promise.all([
        import('../../donnees/services/lecteurNavigateur.js'),
        import('../../donnees/coachs/profils.json'),
      ]),
      base = await ouvrirBase(),
      catalogue = await cataloguer(base);
    BASE = catalogue;
    return { base, catalogue, profils, selections: ouvrirSelections };
  })().catch((e) => {
    ouverture = null;
    throw e;
  });
  return ouverture;
}
