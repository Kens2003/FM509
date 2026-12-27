/**
 * Ce que nos recruteurs savent d'un joueur d'un autre club. Sans observation, son intérêt est inconnu, ce qui n'est pas
 * un refus. Chaque match observé resserre l'estimation du prix ; les notes cachées ne sortent jamais d'ici. Aucun accès
 * à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { effet } from './personnel.js';
import { avisDuJoueur, prixDemande, salaireAttendu, statutPour } from './marche.js';

export const SUIVIS_MAX = 15;
/** Matchs observés nécessaires pour passer au niveau suivant, et marge d'erreur du prix à chaque niveau. */
const PALIERS = [1, 3, 6],
  MARGES = [0.45, 0.3, 0.16, 0.06];
export const NIVEAUX = ['Aucune observation', 'Premier avis', 'Bien suivi', 'Dossier complet'];

export function refusSuivi(m, id) {
  const j = m.joueurs.get(id);
  if (!m.moi) return 'Vous n’avez pas de club.';
  if (!j || j.retraite) return 'Ce joueur n’est plus disponible.';
  if (j.clubId === m.moi) return 'Ce joueur est déjà dans votre club.';
  if (j.fictif) return 'Ce club n’est pas couvert par nos recruteurs.';
  return !m.suivis[id] && Object.keys(m.suivis).length >= SUIVIS_MAX
    ? `Nos recruteurs suivent déjà ${SUIVIS_MAX} joueurs. Retirez-en un.`
    : null;
}
/** Commence ou arrête le suivi d'un joueur. */
export function suivre(m, id) {
  const non = refusSuivi(m, id);
  if (non) throw new Error(non);
  if (m.suivis[id]) delete m.suivis[id];
  else m.suivis[id] = m.date;
}
/** { suivi, vus, niveau } : matchs de son club joués depuis le début du suivi, et matchs joués contre nous. */
export function renseignement(m, j) {
  const debut = m.suivis[j.id] ?? null;
  let vus = 0;
  if (j.clubId && (debut || m.adversaires().has(j.clubId)))
    for (const x of m.saison.matchs) {
      if (!x.score || (x.dom !== j.clubId && x.ext !== j.clubId)) continue;
      if ((debut && x.date >= debut) || x.dom === m.moi || x.ext === m.moi) vus++;
    }
  /* un joueur libre ou à vendre fait connaître sa position */
  if (!vus && (!j.clubId || j.liste)) vus = 1;
  /* de meilleurs recruteurs complètent un dossier en moins de matchs */
  const vitesse = 1 + (effet(m, 'recrutement') + effet(m, 'recruteur')) * 1.5;
  return { suivi: Boolean(debut), vus, niveau: PALIERS.filter((n) => (n === 1 ? vus : vus * vitesse) >= n).length };
}
/** Estimation du prix demandé, [bas, haut] en centimes. Les intervalles s'emboîtent quand le suivi avance. */
export function fourchette(m, j) {
  if (!j.clubId) return [0, 0];
  const prix = prixDemande(m, j),
    marge = MARGES[renseignement(m, j).niveau],
    biais = 0.35 + generateur(m.graine, j.id, 'recruteur')() * 0.3;
  return [arrondirMontant(prix * (1 - marge * biais * 2 * 0.7)), arrondirMontant(prix * (1 + marge * (1 - biais) * 2))];
}
/** { etat: 'inconnu' | 'interesse' | 'hesite' | 'refuse', motif }. */
export function interetConnu(m, j) {
  if (!m.moi || !renseignement(m, j).niveau) return { etat: 'inconnu', motif: 'Aucune observation : à suivre.' };
  const a = avisDuJoueur(m, j, m.moi, { statut: statutPour(m, j, m.moi), salaire: salaireAttendu(m, j, m.moi) });
  return {
    oui: { etat: 'interesse', motif: 'Il est ouvert à une discussion.' },
    contre: { etat: 'hesite', motif: a.motif },
    non: { etat: 'refuse', motif: a.motif },
  }[a.reponse];
}
