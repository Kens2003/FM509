/**
 * Où un entraîneur accepte d'aller. Trois questions : est-ce un club qu'il ne dirigera jamais, le poste est-il à sa
 * mesure, a-t-il envie de venir maintenant ? Les refus sont des phrases que l'on peut montrer. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { GRADES } from '../tactique/coach.js';

/** Clubs qu'un entraîneur ne dirigera pas : grand rival de sa vie de joueur ou d'entraîneur. Choix du jeu. */
const JAMAIS = {
  E000047: ['C000060', 'C000048'], // Simeone : Real Madrid, Barcelone
  X23483682: ['C000060', 'C000016', 'C000052'], // Guardiola : Real Madrid, Manchester United, Espanyol
  X66816846: ['C000016', 'C000009', 'C000179', 'C000177'], // Klopp
  E000060: ['C000048'], // Mourinho : Barcelone
  X48465683: ['C000048'], // Ancelotti : Barcelone
  X09694452: ['C000048', 'C000100', 'C000047'], // Zidane
  E000100: ['C000060', 'C000052'], // Luis Enrique
  E000048: ['C000060', 'C000166'], // Flick
  X55828458: ['C000060', 'C000052'], // Xavi
  E000006: ['C000048', 'C000016', 'C000009'], // Xabi Alonso
  E000001: ['C000020'], // Arteta : Tottenham
  E000126: ['C000020', 'C000060'], // Fàbregas
  E000177: ['C000016', 'C000166'], // Kompany
  E000130: ['C000131', 'C000134'], // Chivu
  E000134: ['C000015', 'C000014'], // Amorim
  E000046: ['C000179'], // Terzić : Schalke
  E000002: ['C000021'], // Emery : Birmingham
  E000009: ['C000014'], // Moyes : Liverpool
  X56906815: ['C000046'], // Alguacil : Bilbao
  E000014: ['C000061'], // Iraola : Real Sociedad
  X56661738: ['C000060'], // Valverde
  X07699228: ['C000060'], // Koeman
  X21420321: ['C000019', 'C000037'], // Howe
  X61919312: ['C000180'], // Streich
  X06288429: ['C000009', 'C000016'], // Rodgers
};
/** Derniers clubs quittés juste avant le début du jeu : un retour ne se fait ni vite ni facilement. */
const ANCIENS = {
  X23483682: { clubId: 'C000015', date: '2026-06-30' },
  X82808075: { clubId: 'C000014', date: '2026-06-30' },
  X66816846: { clubId: 'C000014', date: '2024-06-30' },
};
/** Une longue histoire vient de finir : ils ne reprennent pas avant cette date, sauf l'été d'après. */
const PAUSES = { X23483682: '2027-06-01', X66816846: '2027-06-01' };
/** Sélectionneurs en poste : ils ne quittent leur équipe nationale que par exception. */
const SELECTIONS = new Set([
  ...['X24936732', 'X44311839', 'X74025157', 'X75392404', 'X93325968', 'X48465683', 'X65705176', 'X73225574'],
  ...['X67094432', 'X29289803', 'X07699228', 'X08998961'],
]);
/** Niveau de club sous lequel un entraîneur de ce grade ne descend pas. */
const PLANCHER = { 'A+': 81, A: 76, 'B+': 71, B: 67 };
const jours = (a, b) => joursEntre(a, b);

/** Raison définitive, ou null : elle ne dépend ni de l'humeur ni du jour. */
export function impossible(m, c, p) {
  if (JAMAIS[p.id]?.includes(c.id)) return 'Il ne dirigera jamais ce club';
  if (c.niveau < (PLANCHER[p.grade] ?? 0) && p.pays !== c.pays) return 'Le projet est trop modeste pour lui';
  if (c.niveau < (PLANCHER[p.grade] ?? 0) - 5) return 'Le projet est trop modeste pour lui';
  if (c.niveau >= 83 && GRADES.indexOf(p.grade) < GRADES.indexOf('B')) return 'Il n’a pas encore dirigé à ce niveau';
  const passages = [
    ...(c.bancs ?? []).filter((b) => b.id === p.id).map((b) => b.fin),
    ...(ANCIENS[p.id]?.clubId === c.id ? [ANCIENS[p.id].date] : []),
  ];
  return passages.some((fin) => jours(fin, m.date) < 3 * 365) ? 'Son départ est encore trop récent' : null;
}
/** Il est approché : dit-il oui ? Rend { oui, raison }. La réponse reste la même pendant un mois. */
export function repondre(m, c, p) {
  const fixe = impossible(m, c, p);
  if (fixe) return { oui: false, raison: fixe };
  const R = generateur(m.graine, c.id, p.id, m.date.slice(0, 7), 'approche'),
    grand = GRADES.indexOf(p.grade) >= GRADES.indexOf('A'),
    mois = +m.date.slice(5, 7),
    ete = mois >= 5 && mois <= 7,
    recents = (c.bancs ?? []).filter((b) => jours(b.fin, m.date) < 420).length,
    retour = (c.bancs ?? []).some((b) => b.id === p.id) || ANCIENS[p.id]?.clubId === c.id;
  if (PAUSES[p.id] > m.date) return { oui: false, raison: 'Il veut souffler avant de reprendre un club' };
  if (SELECTIONS.has(p.id) && m.date < '2028-07-15' && R() < 0.93)
    return { oui: false, raison: 'Il reste avec sa sélection' };
  const freins = [
    [retour ? 0.7 : 0, 'Il ne souhaite pas revenir si tôt'],
    [grand && !ete ? 0.5 : 0, 'Il préfère commencer en été, avec une préparation complète'],
    [recents >= 2 ? (grand ? 0.75 : 0.4) : 0, 'Le club change trop souvent d’entraîneur'],
    [c.fin.caisse < 0 ? 0.4 : 0, 'La situation financière l’inquiète'],
    [0.08, 'Il attend un autre projet'],
  ];
  for (const [chance, raison] of freins) if (R() < chance) return { oui: false, raison };
  return { oui: true, raison: retour ? 'Il connaît la maison et croit au nouveau projet' : null };
}
