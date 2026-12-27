/**
 * Rôle et habitudes d'un joueur, déduits de ses qualités et de son poste. Rien n'est écrit à la main pour un joueur
 * précis : deux joueurs aux mêmes qualités ont la même signature. Aucun accès à la page.
 */
import { CLES_ATTRIBUTS } from '../donnees/configuration/attributs.js';

const CENTRAL = [
    ['Relanceur', ['passesLongues', 'passesCourtes', 'vision'], 8],
    ['Gardien de la surface', ['tete', 'force', 'marquage'], -2],
    ['Couvreur', ['vitesse', 'anticipation', 'acceleration'], 2],
  ],
  LATERAL = [
    ['Latéral intérieur', ['passesCourtes', 'decision', 'interceptions'], 0],
    ['Latéral de débordement', ['vitesse', 'centres', 'endurance'], -2],
    ['Latéral de contrôle', ['marquage', 'placementDefensif', 'taclesDebout'], 0],
  ],
  BAS = [
    ['Architecte bas', ['passesLongues', 'vision', 'sangFroid'], 0],
    ['Coupeur de lignes', ['interceptions', 'anticipation', 'taclesDebout'], -1],
    ['Relais de surface à surface', ['endurance', 'appels', 'puissanceFrappe'], 3],
  ],
  COTE = [
    ['Ailier de débordement', ['vitesse', 'acceleration', 'centres'], 0],
    ['Ailier rentrant', ['finition', 'dribble', 'tirsLoin'], 2],
    ['Ailier créateur', ['vision', 'passesCourtes', 'technique'], 1],
  ],
  AXE = [
    ['Meneur entre les lignes', ['vision', 'creativite', 'passesCourtes'], 0],
    ['Second attaquant', ['appels', 'finition', 'sangFroid'], 2],
  ],
  POINTE = [
    ['Pointe d’appui', ['force', 'tete', 'controle'], -1],
    ['Attaquant de profondeur', ['vitesse', 'appels', 'acceleration'], 0],
    ['Attaquant de liaison', ['passesCourtes', 'vision', 'technique'], 5],
  ];
/** [rôle, qualités, ajustement] par poste ; l'ajustement compense les qualités naturellement hautes ou basses au poste. */
export const ROLES = {
  GK: [
    ['Gardien relanceur', ['jeuPied', 'sortiesHorsSurface', 'relanceMain'], 5],
    ['Gardien de ligne', ['reflexes', 'placement', 'plongeon'], 0],
  ],
  ...{ CB: CENTRAL, LB: LATERAL, RB: LATERAL, LWB: LATERAL, RWB: LATERAL, DM: BAS, CM: BAS, AM: AXE },
  ...{ LM: COTE, RM: COTE, LW: COTE, RW: COTE, SS: AXE, ST: POINTE },
};
const HABITUDES = {
  vitesse: 'attaque la profondeur',
  dribble: 'provoque balle au pied',
  finition: 'cherche la zone de finition',
  tirsLoin: 'frappe de loin',
  centres: 'centre dès qu’il a l’espace',
  vision: 'trouve la passe entre les lignes',
  passesLongues: 'renverse le jeu',
  endurance: 'répète les courses',
  tete: 'domine dans les airs',
  force: 'protège son ballon',
  interceptions: 'lit les passes adverses',
  marquage: 'colle à son adversaire',
  jeuPied: 'relance au pied',
  reflexes: 'réagit très vite sur sa ligne',
  sortiesAeriennes: 'sort sur les ballons hauts',
};
/** Ce qui se voit d'abord à un poste, à qualités voisines. */
const DE_POSTE = {
  ...{ ST: { finition: 6, vitesse: 5 }, SS: { finition: 4, vision: 4 }, AM: { vision: 5, dribble: 3 } },
  ...{ LW: { dribble: 5, vitesse: 3 }, RW: { dribble: 5, vitesse: 3 }, LM: { centres: 4 }, RM: { centres: 4 } },
  ...{ LB: { vitesse: 3, centres: 4 }, RB: { vitesse: 3, centres: 4 }, CB: { marquage: 4, tete: 3 } },
  ...{ DM: { interceptions: 4, passesLongues: 4 }, CM: { vision: 4, endurance: 3 } },
};
const CHAMP = Object.keys(HABITUDES).filter((k) => !['jeuPied', 'reflexes', 'sortiesAeriennes'].includes(k)),
  GARDIEN = ['jeuPied', 'reflexes', 'sortiesAeriennes'];

/** `notes` : liste compacte des 58 caractéristiques. Rend { role, habitudes }, ou null sans notes. */
export function signature(notes, poste) {
  const roles = ROLES[poste];
  if (!roles || !notes?.length) return null;
  const v = (k) => notes[CLES_ATTRIBUTS.indexOf(k)] ?? 0,
    note = ([, l, plus]) => l.reduce((s, k) => s + v(k), 0) / l.length + plus,
    [role] = [...roles].sort((a, b) => note(b) - note(a))[0],
    habitudes = (poste === 'GK' ? GARDIEN : CHAMP)
      .filter((k) => v(k) >= 72)
      .sort((a, b) => v(b) + (DE_POSTE[poste]?.[b] ?? 0) - v(a) - (DE_POSTE[poste]?.[a] ?? 0))
      .slice(0, 3)
      .map((k) => HABITUDES[k]);
  return { role, habitudes };
}
