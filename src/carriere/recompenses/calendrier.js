/**
 * Dates du Ballon d'or, dans le calendrier du jeu : nommés le premier jeudi de septembre, cérémonie le dernier lundi
 * d'octobre. C'est une convention du jeu, pas la date d'un événement réel. Aucun accès à la page.
 */
import { ajouterJours } from '../../donnees/services/calculAge.js';

const jourSemaine = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
export function datesDuPrix(annee) {
  let nomination = `${annee}-09-01`,
    ceremonie = `${annee}-10-31`;
  while (jourSemaine(nomination) !== 4) nomination = ajouterJours(nomination, 1);
  while (jourSemaine(ceremonie) !== 1) ceremonie = ajouterJours(ceremonie, -1);
  return { nomination, ceremonie };
}
