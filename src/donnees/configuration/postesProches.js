/**
 * Postes qu'un joueur peut vraiment occuper. La base ne cite souvent que le poste le plus fréquent : un meneur n'y
 * dépannait jamais au milieu, un ailier jamais sur l'aile d'un 4-4-2. Les fichiers de la base ne changent pas ; cette
 * lecture s'ajoute à eux, d'après les qualités de chacun.
 */
import { CLES_ATTRIBUTS } from './attributs.js';

/** Poste principal corrigé : joueurs rangés à un poste qu'ils n'occupent pas dans leur club. */
export const POSTE_PRINCIPAL_REFERENCE = {
  P00000480: 'LW', // Bradley Barcola : ailier gauche, avant-centre à l'occasion
  P00000016: 'CM', // Mikel Merino : milieu, avant-centre de secours
  P00001618: 'CB', // Eric Garcia : défenseur central, milieu ou latéral à l'occasion
};
/** Postes ajoutés pour les joueurs les plus connus ; ils remplacent la règle générale, jamais les postes de la base. */
export const POSTES_REFERENCE = {
  P00001614: ['CM', 'RM', 'LM', 'SS'], // Dani Olmo
  P00001942: ['CM', 'RM'], // Arda Güler
  P00001932: ['CM', 'SS'], // Jude Bellingham
  P00000187: ['CM', 'RM', 'SS'], // Cole Palmer
  P00003089: ['CM', 'LM', 'RM'], // Désiré Doué
  P00005628: ['CM', 'RM'], // Michael Olise
  P00000536: ['CM', 'RM'], // Bruno Fernandes
  P00001602: [], // Pedri : la base cite déjà le milieu central et la sentinelle
  P00004220: ['CM', 'SS'], // Kevin De Bruyne
  P00004303: ['RW', 'SS'], // Paulo Dybala
  P00005625: ['CM', 'LW', 'RW', 'SS'], // Jamal Musiala
  P00000008: ['CM', 'RW', 'RM'], // Martin Ødegaard
  P00000506: ['CM'], // Enzo Fernández
  P00000517: ['CM', 'RW', 'LW', 'SS'], // Phil Foden
  P00001601: ['CM', 'SS'], // Fermín López
  P00003870: ['CM', 'RW', 'SS'], // Nico Paz
  P00000467: ['CM', 'LW', 'SS'], // Florian Wirtz
  P00000468: ['RW', 'RM', 'RB'], // Dominik Szoboszlai
  P00000503: ['CM', 'RM'], // Rayan Cherki
  P00000538: ['ST', 'SS'], // Matheus Cunha
  P00000587: ['ST', 'SS'], // Nick Woltemade
  P00005634: ['CM', 'ST', 'SS'], // Ismael Saibari
  P00001605: ['LW', 'RW', 'AM'], // Raphinha
  P00001937: ['SS'], // Kylian Mbappé
  P00001934: ['ST', 'LM'], // Vinícius Júnior
  P00003086: ['ST', 'LW', 'AM'], // Ousmane Dembélé
  P00001604: ['RM', 'AM'], // Lamine Yamal
  P00000007: ['RM', 'LW'], // Bukayo Saka
  P00003083: ['LM', 'RW'], // Khvicha Kvaratskhelia
  P00000480: ['ST', 'RW', 'LM'], // Bradley Barcola
  P00000016: ['ST', 'DM', 'AM'], // Mikel Merino
  P00001618: ['DM', 'CM', 'RB'], // Eric Garcia
  P00003091: ['DM', 'AM'], // Vitinha
  P00001615: ['DM'], // Frenkie de Jong
  P00001610: ['CM'], // Rodri
  P00000022: ['CM'], // Declan Rice
  P00000470: ['CM', 'AM'], // Alexis Mac Allister
  P00000483: ['CM'], // Ryan Gravenberch
  P00000476: ['LW'], // Hugo Ekitike
  P00000469: ['LW'], // Alexander Isak
};

const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
const groupe =
  (...cles) =>
  (n) =>
    cles.reduce((s, c) => s + n[RANG[c]], 0) / cles.length;
const RELANCE = groupe('passesCourtes', 'vision', 'controle'),
  VOLUME = groupe('endurance', 'interceptions', 'placementDefensif'),
  PERCUSSION = groupe('vitesse', 'acceleration', 'dribble'),
  COULOIR = groupe('endurance', 'vitesse', 'centres'),
  BUT = groupe('finition', 'tirsLoin', 'vision');

/**
 * Règle générale : poste → [poste voisin, condition]. Les écarts se lisent par rapport au niveau du joueur : un
 * bon meneur de deuxième division peut reculer comme un grand. `a` : postes déjà connus.
 */
const REGLES = {
  AM: [
    ['CM', (q) => q(RELANCE) > -1 && q(VOLUME) > -19],
    ['RM', (q, a) => a.includes('RW') || q(PERCUSSION) > -3],
    ['LM', (q, a) => a.includes('LW') || q(PERCUSSION) > -3],
    ['RW', (q, a) => !a.includes('LW') && q(PERCUSSION) > -1.7],
    ['LW', (q, a) => !a.includes('RW') && q(PERCUSSION) > -1.7],
  ],
  CM: [
    ['DM', (q) => q(VOLUME) > -3],
    ['AM', (q) => q(BUT) > -5],
  ],
  DM: [['CM', (q) => q(RELANCE) > -1.8]],
  RW: [
    ['RM', () => true],
    ['LW', (q) => q(PERCUSSION) > 4],
    ['AM', (q) => q(RELANCE) > 0],
  ],
  LW: [
    ['LM', () => true],
    ['RW', (q) => q(PERCUSSION) > 4],
    ['AM', (q) => q(RELANCE) > 0],
  ],
  RM: [['RW', () => true]],
  LM: [['LW', () => true]],
  RB: [
    ['RWB', () => true],
    ['RM', (q) => q(COULOIR) > 2.5],
  ],
  LB: [
    ['LWB', () => true],
    ['LM', (q) => q(COULOIR) > 2.5],
  ],
  RWB: [['RB', () => true]],
  LWB: [['LB', () => true]],
  SS: [['ST', () => true]],
  ST: [
    ['SS', (q) => q(RELANCE) > -4.5],
    ['LW', (q) => q(PERCUSSION) > 0.7],
    ['RW', (q) => q(PERCUSSION) > 0.7],
  ],
};
/** Postes secondaires complets : ceux de la base d'abord, puis les postes proches que ses qualités lui permettent. */
export function postesJouables(id, principal, connus = [], notes = null) {
  const r = connus.filter((p) => p !== principal);
  if (!principal || principal === 'GK' || !notes?.every(Number.isFinite)) return r;
  const l = [...notes].sort((a, b) => b - a),
    /* niveau du joueur : le milieu de ses vingt meilleures notes, sans dépendre de son poste */
    niveau = (l[9] + l[10]) / 2,
    plus =
      POSTES_REFERENCE[id] ??
      (REGLES[principal] ?? []).filter(([, si]) => si((g) => g(notes) - niveau, r)).map(([p]) => p);
  for (const p of plus) if (p !== principal && !r.includes(p)) r.push(p);
  return r;
}
