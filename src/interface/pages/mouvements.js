/** Onglet « Mouvements » des Transferts : les réactions en chaîne et ce qui a bloqué les clubs. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { date, euros, pluriel } from '../noyau/format.js';
import { carte, lienJoueur, nomClub, vide } from '../composants/elements.js';

/** Raisons qui arrêtent un dossier, telles que le directeur sportif les entend sur le marché. */
const BLOCAGES = [
  ['prix', 'Désaccord sur le prix'],
  ['salaire', 'Salaire trop élevé'],
  ['interet', 'Joueur pas intéressé'],
  ['budget', 'Pas assez d’argent'],
  ['surenchere', 'Devancé par un autre club'],
  ['reglement', 'Contraire au règlement'],
];
const SUITES = {
  interne: (j) => h`fait confiance à ${j ?? 'un joueur de l’effectif'}, déjà au club`,
  attente: () => 'n’a trouvé personne et garde son argent pour la suite',
  surenchere: (j, x, s) => h`perd ${j}, parti à ${nomClub(s.club(x.rival))} pour ${euros(x.montant)}`,
  pret: (j) => h`se rabat sur un prêt : ${j}`,
};
const nom = (s, id) => {
  const j = id && s.joueur(id);
  return j ? lienJoueur(j) : null;
};
export function mouvements(s) {
  const { chaines, reactions, blocages, dossiers } = s.mouvements,
    max = Math.max(1, ...Object.values(blocages));
  return h`<div class="grille"><div class="c7">${carte(
    'Réactions en chaîne',
    chaines.length
      ? h`<ul class="chaines">${chaines.map((l) => h`<li><ol>${l.map((t) => h`<li><b>${nom(s, t.joueurId) ?? 'Joueur inconnu'}</b><span>${nomClub(s.club(t.de), { court: true })}${icone('faArrowRight')}${nomClub(s.club(t.vers), { court: true })}</span><small>${date(t.date, 'courte')} · ${t.montant ? euros(t.montant) : t.type}</small></li>`)}</ol></li>`)}</ul>`
      : vide('faRightLeft', 'Aucun départ n’en a encore entraîné un autre cette saison.'),
    { sous: 'Un départ, puis le remplaçant choisi' },
  )}</div><div class="c5">${carte(
    'Ce qui bloque les clubs',
    dossiers
      ? h`<ul class="blocages">${BLOCAGES.filter(([k]) => blocages[k])
          .sort((a, b) => blocages[b[0]] - blocages[a[0]])
          .map(
            ([k, n]) => h`<li><span>${n}</span><b>${blocages[k]}</b><i style="--part:${blocages[k] / max}"></i></li>`,
          )}</ul>`
      : vide('faHandshake', 'Le marché n’a pas encore ouvert.'),
    { sous: dossiers ? pluriel(dossiers, 'piste refermée', 'pistes refermées') : undefined },
  )}${
    reactions.length > 0 &&
    carte(
      'Après un départ ou un refus',
      h`<ul class="demandes">${reactions.map((x) => h`<li><header><time>${date(x.date, 'courte')}</time>${nomClub(s.club(x.clubId))}</header><p>${x.issue === 'surenchere' ? '' : h`Après le départ de ${nom(s, x.joueurId) ?? 'son joueur'}, le club `}${SUITES[x.issue](nom(s, x.issue === 'surenchere' ? x.joueurId : x.choisi), x, s)}.</p></li>`)}</ul>`,
    )
  }</div></div>`;
}
