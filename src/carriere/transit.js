/**
 * Entre la signature et le premier match : l'accord, l'inscription, le voyage. Le lendemain dans un même pays, deux à
 * trois jours pour un transfert international. Rien ne se perd ni ne se refuse au hasard. Aucun accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';
import { empreinte } from '../donnees/services/hasard.js';
import * as vie from './vie.js';

/** Met une recrue en route. `de` : club quitté, ou null pour un joueur libre. */
export function partir(m, j, de) {
  const international = Boolean(de) && m.paysDuClub(de) !== m.paysDuClub(j.clubId),
    route = international ? 1 + (empreinte(`${m.graine}|${j.id}|${m.date}|route`) % 2) : 1;
  j.transit = {
    ...{ accord: m.date, de, international },
    arrivee: ajouterJours(m.date, route),
    disponible: ajouterJours(m.date, international ? route + 1 : 1),
  };
}
/** Chaque matin : les arrivées du jour. Une recrue prête le devient une fois pour toutes. */
export function jour(m) {
  const prets = [];
  for (const j of m.joueurs.values()) {
    if (!j.transit || j.transit.disponible > m.date) continue;
    j.transit = null;
    if (j.clubId && j.clubId === m.moi) prets.push(j);
  }
  if (!prets.length) return prets;
  vie.poster(m, {
    ...{ type: 'staff', de: 'Direction sportive', lien: 'effectif' },
    objet: prets.length === 1 ? `${prets[0].nom} est disponible` : `${prets.length} recrues sont disponibles`,
    corps: [
      `${prets.map((j) => `[[j:${j.id}]]`).join(', ')} : l’inscription est terminée.`,
      prets.length > 1 ? 'Vous pouvez les aligner dès aujourd’hui.' : 'Vous pouvez l’aligner dès aujourd’hui.',
    ],
  });
  return prets;
}
/** État lisible d'une arrivée, ou null pour un joueur déjà installé. */
export function etat(j, date) {
  const t = j.transit;
  if (!t) return null;
  return t.arrivee > date
    ? { cle: 'route', nom: 'En transit', texte: 'Arrivée prévue', date: t.arrivee, disponible: t.disponible }
    : {
        cle: 'inscription',
        nom: 'Inscription en cours',
        texte: 'Au club, disponible',
        date: t.disponible,
        disponible: t.disponible,
      };
}
