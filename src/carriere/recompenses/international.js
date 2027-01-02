/**
 * Part des sélections dans les prix d'une saison. La période va d'août à juillet : une finale de Coupe du monde compte donc
 * dans l'édition qui suit. Tout vient des feuilles de match internationales ; un joueur resté chez lui reçoit une valeur
 * neutre, jamais un zéro. Aucun accès à la page.
 */
import { NATION } from '../../donnees/configuration/associations.js';

/** Poids du bloc international dans la note finale, selon ce qui s'est joué dans l'année. */
export const PARTS = { mondial: 0.36, continental: 0.2, ordinaire: 0.06 };
/** Note neutre de celui qui n'a pas joué ; note d'un participant sans relief. */
const NEUTRE = 36,
  PLANCHER = 26;
/** Phases finales terminées pendant la période, lues dans les archives. */
export const tournoisDe = (m, annee) =>
  (m.sel?.archives ?? []).filter((a) => a.le > `${annee}-08-01` && a.le <= `${annee + 1}-08-01`);
/** { poids, note, faits, titres } d'un joueur pour la saison `annee`, ou null sans sélections. */
export function bilanInternational(m, annee, { id, nationalite }) {
  if (!m.sel) return null;
  const s = m.sel.saisonJoueurs[id],
    l = tournoisDe(m, annee),
    nation = m.sel.liens[id]?.nation ?? nationalite,
    zone = NATION.get(nation)?.zone,
    mondial = l.some((a) => a.type === 'CDM'),
    continental = l.some((a) => ['EURO', 'CAN', 'ASIE', 'COPA', 'GOLD'].includes(a.type) && zoneDuTournoi(a) === zone),
    poids = mondial ? PARTS.mondial : continental ? PARTS.continental : PARTS.ordinaire;
  if (!s?.[0]) return { poids, note: NEUTRE, faits: null, titres: [] };
  /* la somme des mérites croît avec les tours joués ; elle se tasse, pour ne pas compter deux fois le même exploit */
  const echelle = mondial ? 17 : continental ? 11 : 5,
    titres = [];
  let note = PLANCHER + (96 - PLANCHER) * (1 - Math.exp(-Math.max(0, s[4]) / echelle));
  for (const a of l) {
    const rang = a.vainqueur === nation ? 'vainqueur' : a.finaliste === nation ? 'finaliste' : null,
      e = m.sel.editions[a.id];
    if (!rang || !e?.joueurs?.[id]) continue;
    /* le titre ajoute peu : les matchs qui l'ont donné sont déjà comptés */
    if (['CDM', 'EURO', 'COPA', 'CAN', 'ASIE'].includes(a.type)) note += rang === 'vainqueur' ? 4 : 1.5;
    titres.push({ comp: a.id, nom: a.nom, rang });
  }
  return {
    ...{ poids, note: Math.min(100, note), titres },
    faits: { nation, matchs: s[0], buts: s[2], passes: s[3], phaseFinale: s[6], butsPhaseFinale: s[7] },
  };
}
const ZONES = { EURO: 'UEFA', CAN: 'CAF', ASIE: 'AFC', COPA: 'CONMEBOL', GOLD: 'CONCACAF' };
const zoneDuTournoi = (a) => ZONES[a.type];
/** Mérite final : le club et la sélection se partagent cent points, sans s'additionner. */
export const combiner = (merite, i) => (i ? merite * (1 - i.poids) + i.note * i.poids : merite);
