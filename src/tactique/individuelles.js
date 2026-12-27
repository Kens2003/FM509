/**
 * Consignes données à un seul joueur. Elles renforcent ou effacent, le temps d'un match, des caractéristiques de
 * jeu : le joueur garde ses qualités, il en fait un autre usage. Aucun accès à la page.
 */
import { habitudesDe } from './traits.js';

/** [nom, effet attendu, points par caractéristique]. */
export const CONSIGNES_JOUEUR = {
  offensif: [
    'Se projeter',
    'Il rejoint l’attaque plus souvent.',
    { projection: 80, monte: 70, dedouble: 45, enPosition: -90, revientDefendre: -40 },
  ],
  prudent: [
    'Rester derrière',
    'Il garde sa place et couvre ses partenaires.',
    { enPosition: 85, couverture: 50, revientDefendre: 60, projection: -90, monte: -90, partEnContre: -90 },
  ],
  dribbler: [
    'Provoquer balle au pied',
    'Il cherche davantage le duel.',
    { provoque: 75, unContreUn: 70, porteBallon: 40, evite: -90, porteRarement: -90 },
  ],
  simple: [
    'Jouer simple',
    'Il garde le ballon par des passes sûres.',
    { passesSures: 80, courtes: 55, recycle: 40, audacieuses: -90, porteBallon: -70, provoque: -60 },
  ],
  creer: [
    'Prendre des risques à la passe',
    'Il cherche la passe qui ouvre la défense.',
    { audacieuses: 70, profondeur: 70, entreLignes: 60, passesSures: -90, recycle: -90 },
  ],
  tirer: [
    'Tenter sa chance',
    'Il frappe plus vite et de plus loin.',
    { frappeLoin: 75, tireVite: 60, frappePeuLoin: -90, attendOccasion: -80, sertPartenaire: -50 },
  ],
  servir: [
    'Servir les autres',
    'Il préfère la dernière passe au tir.',
    { sertPartenaire: 80, attendOccasion: 50, frappeLoin: -80, tireVite: -80 },
  ],
  presser: [
    'Presser son adversaire',
    'Il sort plus vite sur le porteur du ballon.',
    { sortPresser: 85, interceptions: 40, temporiseDef: -90, partEnContre: -70 },
  ],
  ligne: ['Rester sur la ligne', 'Il garde la largeur.', { colleLigne: 85, repique: -90, alterne: -60 }],
  interieur: [
    'Rentrer à l’intérieur',
    'Il quitte la ligne pour l’axe.',
    { repique: 85, sousDedouble: 45, colleLigne: -90 },
  ],
  relanceCourte: [
    'Relancer court',
    'Il repart de derrière au sol.',
    { gRelanceCourte: 85, gCentraux: 50, gDegageLong: -90, gAttaquants: -70 },
  ],
  relanceLongue: [
    'Relancer long',
    'Il cherche directement les attaquants.',
    { gDegageLong: 85, gAttaquants: 60, gRelanceCourte: -90, gCentraux: -70 },
  ],
};
/** Habitudes acquises du joueur, augmentées de sa consigne. */
export function avecConsigne(acquis, id) {
  const x = CONSIGNES_JOUEUR[id];
  if (!x) return acquis ?? null;
  const r = { ...acquis };
  for (const [k, n] of Object.entries(x[2])) r[k] = (r[k] ?? 0) + n;
  return r;
}
/** Consignes qui changent vraiment quelque chose pour ce joueur : { id, nom, effet }. */
export function consignesPour({ notes, poste, id, annee, acquis = null }) {
  const forces = (a) => new Map(habitudesDe(notes, poste, id, { annee, acquis: a }).map((h) => [h.id, h.niveau])),
    avant = forces(acquis);
  return Object.entries(CONSIGNES_JOUEUR).flatMap(([cle, [nom, effet, traits]]) => {
    const [principal] = Object.keys(traits),
      apres = forces(avecConsigne(acquis, cle));
    return (apres.get(principal) ?? 0) > (avant.get(principal) ?? 0) ? [{ id: cle, nom, effet }] : [];
  });
}
export const consigneConnue = (id) => Object.hasOwn(CONSIGNES_JOUEUR, id);
