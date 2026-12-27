/**
 * Ce que le directeur sportif lit dans un effectif : candidats à un poste, postes peu fournis et formation qui convient
 * le mieux aux joueurs disponibles. Aucun accès à la page.
 */
import * as C from './composition.js';
import { FORMATIONS, POSTES } from './formations.js';

export const ROLES = ['G', 'DD', 'DC', 'DG', 'MDC', 'MC', 'MD', 'MG', 'MOC', 'AD', 'AG', 'BU'];
/** Rendement attendu d'un joueur à une place, sur l'échelle de sa moyenne. */
const RENDEMENT = (a) => (a >= 100 ? 1 : a >= 92 ? 0.985 : a >= 85 ? 0.97 : a >= 60 ? 0.86 : 0.7);
const valeur = (j, place) => (j.moy ?? 50) * RENDEMENT(C.aptitude(j, place));
const connait = (j, place) => !C.inhabituel(j, place);

/** Les meilleurs joueurs qui connaissent ce poste, du plus fort au moins fort : jamais de remplissage. */
export const candidats = (joueurs, poste, n = 3) =>
  joueurs
    .filter((j) => connait(j, poste))
    .sort((a, b) => valeur(b, poste) - valeur(a, poste))
    .slice(0, n);
/** Ses trois points forts parmi ses notes affichées. */
export const qualites = (j, n = 3) =>
  Object.entries(j.attributs ?? {})
    .filter(([g]) => (g === 'gardien') === (j.poste === 'G'))
    .flatMap(([, l]) => Object.entries(l ?? {}))
    .filter(([, v]) => v !== null)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);

/** Postes d'une formation où un titulaire et un remplaçant ne sont pas assurés. */
export function manques(joueurs, formation) {
  const places = {};
  for (const p of FORMATIONS[formation].postes) places[p.poste] = (places[p.poste] ?? 0) + 1;
  return Object.entries(places)
    .map(([poste, besoin]) => ({ poste, besoin, nb: joueurs.filter((j) => connait(j, poste)).length }))
    .filter((x) => x.nb < x.besoin * 2)
    .sort((a, b) => a.nb / a.besoin - b.nb / b.besoin);
}

/**
 * Formation conseillée pour ces joueurs. `habituelle` : celle que le groupe joue déjà, un peu favorisée parce qu'elle ne
 * demande aucun apprentissage. Rend { formation, xi, raisons, reserve }, ou null sans onze complet.
 */
export function recommander(joueurs, habituelle = null) {
  if (joueurs.length < 11) return null;
  const parId = new Map(joueurs.map((j) => [j.id, j])),
    cadres = new Set([...joueurs].sort((a, b) => (b.moy ?? 0) - (a.moy ?? 0)).slice(0, 11));
  let mieux = null;
  for (const [formation, { postes }] of Object.entries(FORMATIONS)) {
    const xi = C.affecter(joueurs, postes, (j) => (j.moy ?? 50) * 4),
      onze = xi.map((id) => parId.get(id));
    if (onze.some((j) => !j)) continue;
    const pris = new Set(xi),
      reste = joueurs.filter((j) => !pris.has(j.id)),
      titulaires = onze.reduce((t, j, i) => t + valeur(j, postes[i]), 0) / 11,
      /* un remplaçant ne sert qu'une place à la fois, mais il suffit de savoir s'il existe */
      doublures = postes.reduce((t, p) => t + Math.max(0, ...reste.map((j) => valeur(j, p))), 0) / 11,
      note = titulaires + doublures * 0.12 + (formation === habituelle ? 0.5 : 0);
    if (!mieux || note > mieux.note) mieux = { formation, xi, onze, postes, note };
  }
  if (!mieux) return null;
  const { formation, xi, onze, postes } = mieux,
    naturels = onze.filter((j, i) => connait(j, postes[i])).length,
    gardes = onze.filter((j) => cadres.has(j)).length,
    [faible] = manques(joueurs, formation),
    forts = [...onze]
      .sort((a, b) => (b.moy ?? 0) - (a.moy ?? 0))
      .slice(0, 3)
      .map((j) => j.court || j.nom);
  return {
    ...{ formation, xi },
    raisons: [
      naturels === 11
        ? 'Les onze titulaires y jouent à un poste qu’ils connaissent.'
        : `${naturels} titulaires sur 11 y jouent à un poste qu’ils connaissent.`,
      `Elle fait jouer ensemble ${gardes} de vos onze meilleurs joueurs, dont ${forts.join(', ')}.`,
      ...(formation === habituelle ? ['Le groupe la pratique déjà : aucun temps d’adaptation.'] : []),
    ],
    reserve: faible
      ? `Point à surveiller : ${POSTES[faible.poste].toLowerCase()}, ${faible.nb} joueur${faible.nb > 1 ? 's' : ''} pour ${faible.besoin} place${faible.besoin > 1 ? 's' : ''}.`
      : null,
  };
}
