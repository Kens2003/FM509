/**
 * Quel diplôme ouvre quel banc. Une seule règle, lue par les candidatures, les invitations, les agents, le secours, les
 * entretiens et la signature. Un contrat déjà signé n'est jamais remis en cause : la règle vaut pour le poste suivant.
 * Un défi garde ses propres règles. Aucun accès à la page.
 */
import * as K from './reglages.js';

const ORDRE = ['aucun', ...Object.keys(K.DIPLOMES)],
  DIVISIONS = { 1: 'première division', 2: 'deuxième division' };
export const nomDiplome = (id) => (id === 'aucun' ? 'aucun diplôme' : `diplôme ${id === 'PRO' ? 'Pro' : id}`);
/** Vrai si la carrière suit la règle des diplômes : toutes, sauf celles nées d'un défi. */
export const suivie = (m) => Boolean(m.carriere) && !m.defi;

/* ---------- Les petits clubs ---------- */
/** Les clubs les moins réputés de chaque championnat, départagés par identifiant. La réputation d'un club est son niveau. */
function classer(m) {
  return Object.values(m.divisions).flatMap((l) =>
    [...l]
      .sort((a, b) => m.clubs.get(a).niveau - m.clubs.get(b).niveau || (a < b ? -1 : 1))
      .slice(0, Math.ceil(l.length * K.PETITS_CLUBS.part)),
  );
}
/** Fige la liste pour la saison en cours ; refaite après les montées et les descentes. Sans effet si elle est à jour. */
export function figer(m) {
  if (m.carriere && m.carriere.petits?.annee !== m.annee) m.carriere.petits = { annee: m.annee, clubs: classer(m) };
}
const petits = (m) => (m.carriere?.petits?.annee === m.annee ? m.carriere.petits.clubs : classer(m));
export const estPetit = (m, c) => petits(m).includes(c.id);
export const categorie = (m, c) =>
  c.ligue
    ? `${estPetit(m, c) ? 'Petit club' : 'Club'} de ${DIVISIONS[c.division] ?? 'division inférieure'}`
    : 'Hors des championnats du jeu';

/* ---------- L'accès ---------- */
const ouvre = (diplome, division, petit) => {
  const x = K.ACCES[diplome]?.[division];
  return x === 'tous' || (x === 'petits' && petit);
};
/** Le plus petit diplôme qui donne accès à ce banc. */
export const requis = (m, c) => ORDRE.find((d) => ouvre(d, c.division, estPetit(m, c))) ?? null;
/** Raison pour laquelle ce banc est fermé au manager, ou null. */
export function refus(m, c) {
  if (!suivie(m) || !c?.ligue) return null;
  const { diplome } = m.carriere.personne,
    d = requis(m, c);
  if (ORDRE.indexOf(diplome) >= ORDRE.indexOf(d)) return null;
  return `${categorie(m, c)} : il faut le ${nomDiplome(d)}. Vous avez ${diplome === 'aucun' ? '' : 'le '}${nomDiplome(diplome)}.`;
}
/** Ce que l'écran dit d'un banc : catégorie, diplôme demandé et raison d'un refus. */
export const acces = (m, c) => ({
  ...{ categorie: categorie(m, c), refus: refus(m, c) },
  requis: suivie(m) && c.ligue ? requis(m, c) : null,
});
/** Vrai si au moins un banc est ouvert au manager, occupé ou non. */
export const peutTravailler = (m) => !suivie(m) || Object.hasOwn(K.ACCES, m.carriere.personne.diplome);
/** Clubs accessibles avec un diplôme, en une phrase. */
export const DEBOUCHES = {
  aucun: 'Aucun poste d’entraîneur principal',
  C: 'Petits clubs de deuxième division',
  B: 'Toute la deuxième division',
  A: 'Toute la deuxième division et les petits clubs de première division',
  PRO: 'Tous les clubs',
};
