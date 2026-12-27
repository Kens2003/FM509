/** Messagerie : réception uniquement. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { cle, date } from '../noyau/format.js';
import { nouvelle } from '../evenements.js';
import { lienJoueur, nomClub, bouton, vide, filtres, choix, recherche, riche, puce } from '../composants/elements.js';

const TYPES = {
  match: ['Matchs', 'faFutbol'],
  offre: ['Offres', 'faHandshake'],
  blessure: ['Santé', 'faKitMedical'],
  staff: ['Staff', 'faClipboardList'],
  club: ['Direction', 'faBuildingColumns'],
};
export function messagerie(ctx) {
  const { s, q } = ctx,
    t = cle(q.q || '');
  const l = s.messages
    .filter(
      (m) =>
        (!q.type || m.type === q.type) &&
        (!q.etat || (q.etat === 'nonlus' ? !m.lu : m.decision && !m.decision.reponse)) &&
        (!t || cle(m.objet + m.de).includes(t)),
    )
    .sort((a, b) => (q.ordre === 'ancien' ? 1 : -1) * (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));
  const m = ctx.id ? s.messages.find((x) => x.id === ctx.id) : null;
  if (m && !m.lu) queueMicrotask(() => ctx.agir('lire', { id: m.id }));
  const nb = new Map();
  for (const x of l) nb.set(x.date, [...(nb.get(x.date) || []), x]);
  return {
    titre: 'Messagerie',
    actionsTete: s.presse && bouton('Presse', { href: lien('presse'), icone: 'faComments' }),
    corps: s.messages.length
      ? h`${filtres(
          recherche('q', q.q, 'Rechercher un message'),
          choix('type', [['', 'Tous'], ...Object.entries(TYPES).map(([k, [n]]) => [k, n])], q.type, 'Type'),
          choix(
            'etat',
            [
              ['', 'Tous'],
              ['nonlus', 'Non lus'],
              ['decision', 'À décider'],
            ],
            q.etat,
            'État',
          ),
          choix(
            'ordre',
            [
              ['', 'Récents d’abord'],
              ['ancien', 'Anciens d’abord'],
            ],
            q.ordre,
            'Tri',
          ),
        )}<div class="courrier ${m ? 'lecture' : ''}"><div class="courrier-liste">${
          l.length
            ? [...nb].map(
                ([d, xs]) =>
                  h`<h2>${d === s.date ? 'Aujourd’hui' : date(d)}</h2><ul>${xs.map((x) => h`<li><a href="${lien(`messagerie/${x.id}${location.hash.includes('?') ? '?' + location.hash.split('?')[1] : ''}`)}" class="${x.lu ? '' : 'non-lu'}"${x === m ? h` aria-current="true"` : ''}>${icone(TYPES[x.type]?.[1] || 'faEnvelope')}<span><b>${x.objet}</b><small>${x.de}</small></span>${x.decision && !x.decision.reponse ? puce('À décider', 'accent') : !x.lu ? h`<i class="point" aria-label="Non lu"></i>` : ''}</a></li>`)}</ul>`,
              )
            : vide(
                'faMagnifyingGlass',
                'Aucun message avec ces filtres.',
                bouton('Effacer les filtres', { action: 'effacerFiltres' }),
              )
        }</div><article class="courrier-lecture">${m ? lecture(s, m) : vide('faEnvelopeOpen', 'Choisissez un message à lire.')}</article></div>`
      : vide(
          'faEnvelope',
          'Aucun message.',
          null,
          'Les rapports, les offres et les annonces des dirigeants arriveront ici.',
        ),
    actions: {
      repondre: async (b) => {
        const x = m.decision.options.find((o) => o.id === b.dataset.id);
        if (
          !(await ctx.confirmer({ titre: x.nom, texte: x.confirmer || 'Cette décision est définitive.', oui: x.nom }))
        )
          return;
        await ctx.agir('message', { id: m.id, reponse: x.id });
        ctx.avis('Décision enregistrée');
        ctx.redessiner();
      },
    },
  };
}
/** Une cible partie ailleurs depuis le message ne passe plus pour disponible. */
const perimees = (s, m) => {
  const l = s.ciblesPerimees?.(m.cibles) ?? [];
  return (
    l.length > 0 &&
    h`<ul class="cibles-perdues">${l.map(({ joueurId, clubId }) => h`<li>${icone('faCircleInfo')}<span>${lienJoueur(s.joueur(joueurId))} n’est plus dans cette situation : ${clubId === s.clubId ? 'il est chez nous' : clubId ? h`il joue à ${nomClub(s.club(clubId))}` : 'il n’a plus de club'}.</span></li>`)}</ul>`
  );
};
const lecture = (s, m) =>
  h`<a class="btn-ic mobile" href="${lien('messagerie')}" aria-label="Retour à la liste">${icone('faArrowLeft')}</a><header><h2>${m.objet}</h2><p class="doux">${m.de} · ${date(m.date, 'longue')}</p></header>${m.nouvelle ? nouvelle(s, m) : m.corps.map((p) => h`<p>${riche(s, p)}</p>`)}${perimees(s, m)}${m.lien && h`<p>${bouton('Ouvrir le dossier', { href: lien(m.lien), icone: 'faArrowRight' })}</p>`}${
    m.decision &&
    (m.decision.reponse
      ? h`<div class="decision close">${icone('faCheck')}<div><b>Décision prise</b><p>${m.decision.options.find((o) => o.id === m.decision.reponse)?.nom ?? (m.decision.reponse === 'expire' ? 'La proposition n’est plus valable' : 'Réponse donnée depuis le dossier')}</p></div></div>`
      : h`<div class="decision">${icone('faCircleExclamation')}<div><b>Décision attendue</b><p>${m.decision.bloquante ? 'Le calendrier attend votre réponse.' : 'Vous pouvez répondre plus tard.'} ${m.decision.echeance && `Échéance : ${date(m.decision.echeance)}.`}</p></div><div class="rang">${m.decision.options.map((o) => bouton(o.nom, { action: 'repondre', id: o.id, genre: o.id === 'accepter' ? 'fort' : '' }))}</div></div>`)
  }`;
