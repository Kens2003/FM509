/** Clubs qui cherchent un entraîneur : montré à un manager sans club comme à un manager en poste. */
import { h } from '../noyau/html.js';
import { date } from '../noyau/format.js';
import { bouton, nomClub, puce, vide } from './elements.js';

const REPONSES = {
  oui: ['Le club vous propose le poste', 'bon'],
  non: ['Candidature refusée', 'mauvais'],
  pourvu: ['Poste pourvu', ''],
};
const TONS = { Bonnes: 'bon', Moyennes: 'moyen', Faibles: 'mauvais' };
export const postesOuverts = (s, max = 12) =>
  s.opportunites.length
    ? h`<ul class="postes-ouverts">${s.opportunites.slice(0, max).map((o) => {
        const c = s.club(o.clubId),
          x = o.candidature;
        return h`<li>${nomClub(c, { taille: 36 })}<p>${s.competition(c.comp)?.nom ?? ''}<small>Départ : ${o.motif}. Choix attendu vers le ${date(o.jusque, 'courte')}</small></p>${puce(`Chances : ${o.chances.toLowerCase()}`, TONS[o.chances])}${
          x
            ? puce(...(REPONSES[x.reponse] ?? ['Candidature envoyée', 'accent']))
            : bouton('Postuler', {
                ...{ action: 'postuler', id: o.clubId, genre: 'petit', icone: 'faPaperPlane' },
                raison: s.refus('postuler', { clubId: o.clubId }),
              })
        }</li>`;
      })}</ul>`
    : vide(
        'faBriefcase',
        'Aucun club ne cherche d’entraîneur aujourd’hui.',
        null,
        'La liste change au fil des semaines.',
      );
/** Action commune aux écrans qui montrent cette liste. */
export const postuler = (ctx) => async (b) => {
  await ctx.agir('postuler', { clubId: b.dataset.id });
  ctx.avis('Candidature envoyée');
  ctx.redessiner();
};
