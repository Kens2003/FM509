/** Un tour de négociation en tableau : offre, demande, réponse et statut, clause par clause. Aucune règle de jeu ici. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { argent, date, pluriel } from '../noyau/format.js';
import { STATUTS } from '../../carriere/manager/tours.js';
import { puce } from './elements.js';

/** Chaque statut a son texte, son symbole et sa couleur : la couleur n'est jamais seule à parler. */
const TONS = {
  acceptee: ['bon', 'faCheck'],
  modifiee: ['moyen', 'faPen'],
  refusee: ['mauvais', 'faXmark'],
  inchangee: ['', 'faMinus'],
  absente: ['', 'faCircleQuestion'],
};
const COMPTES = {
  acceptee: ['acceptée', 'acceptées'],
  modifiee: ['modifiée', 'modifiées'],
  refusee: ['refusée', 'refusées'],
  inchangee: ['inchangée', 'inchangées'],
  absente: ['non précisée', 'non précisées'],
};
export const ISSUES = {
  accord: ['Accord', 'bon', 'faCheck'],
  contre: ['Contre-offre', 'moyen', 'faPen'],
  refus: ['Refus global', 'mauvais', 'faXmark'],
  rupture: ['Refus global, discussions rompues', 'mauvais', 'faXmark'],
};
const MOTS = { saisons: ['saison'], mois: ['mois', 'mois'], jours: ['jour'] };
/** Une valeur dans son unité. Zéro se lit « Aucun » ou « 0 € » ; une valeur absente se dit. */
const valeur = (v, genre) => {
  if (v === null) return 'Non précisée';
  if (genre === 'argent') return argent(v);
  if (genre === 'date') return date(v);
  if (genre === 'choix') return v ? 'Oui' : 'Non';
  return v ? pluriel(v, ...MOTS[genre]) : genre === 'mois' ? 'Aucune' : 'Aucun';
};
/** L'écart avec la demande, quand la réponse est un nombre différent. */
const ecart = ({ ecart: e, genre, statut }) =>
  e && !['acceptee', 'inchangee'].includes(statut)
    ? `${valeur(Math.abs(e), genre)} de ${e < 0 ? 'moins' : 'plus'} que demandé`
    : null;
const resume = (compte) =>
  Object.entries(COMPTES)
    .filter(([k]) => compte[k])
    .map(([k, [un, plusieurs]]) => `${compte[k]} ${compte[k] > 1 ? plusieurs : un}`)
    .join(' · ');
const statut = (l) => puce(STATUTS[l.statut], ...TONS[l.statut]);

/**
 * `t` : un tour prêt à lire. `premier` : pas encore d'offre précédente à rappeler. `noms` : titres des deux premières
 * colonnes, pour une renégociation du contrat actuel.
 */
export function tableauTour(t, { premier = false, initiale = 'Offre initiale' } = {}) {
  if (!t.detail)
    return h`<p>${t.motif}</p><p class="doux">Cette discussion date d’avant l’enregistrement des chiffres : seuls la date, l’issue et le motif sont connus.</p>`;
  const { lignes, compte, global } = t.detail,
    /* ce qui a bougé d'abord : le reste se lit ensuite */
    ordre = [...lignes].sort((a, b) => (a.statut === 'inchangee') - (b.statut === 'inchangee')),
    cellule = (titre, v, l, plus) =>
      h`<td role="cell" data-titre="${titre}" class="num ${v === null ? 'doux' : ''}"><span>${valeur(v, l.genre)}${plus ? h`<small>${plus}</small>` : ''}</span></td>`;
  return h`<p class="tour-resume"><b>${resume(compte)}</b></p><p>${t.motif}</p>${
    global ? h`<p class="doux">Le club n’a pas répondu clause par clause.</p>` : ''
  }<div class="tableau-cadre" tabindex="0" role="region" aria-label="Demande et réponse, clause par clause"><table class="tableau tour" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Condition</th><th role="columnheader" scope="col" class="num">${initiale}</th>${premier ? '' : h`<th role="columnheader" scope="col" class="num">Offre précédente</th>`}<th role="columnheader" scope="col" class="num">Ma demande</th><th role="columnheader" scope="col" class="num">Réponse du club</th><th role="columnheader" scope="col">Statut</th></tr></thead><tbody role="rowgroup">${ordre.map(
    (l) =>
      h`<tr role="row" class="st-${l.statut}"><th role="rowheader" scope="row">${l.nom}</th>${cellule(initiale, l.initiale, l)}${premier ? '' : cellule('Offre précédente', l.avant, l)}${cellule('Ma demande', l.demande, l)}${cellule('Réponse du club', l.reponse, l, ecart(l))}<td role="cell" data-titre="Statut">${statut(l)}</td></tr>`,
  )}</tbody></table></div>`;
}
