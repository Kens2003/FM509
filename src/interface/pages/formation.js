/**
 * Formation : l'équipe des jeunes, conduite par son entraîneur. L'écran se consulte. Le manager y décide seulement de
 * son propre groupe : rappeler un joueur écarté, ou appeler un jeune.
 */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { icone } from '../noyau/icones.js';
import { date, joursDepuis, pluriel } from '../noyau/format.js';
import { avatar } from '../composants/dessins.js';
import {
  bouton,
  carte,
  chiffre,
  lettre,
  lienJoueur,
  ligneJoueur,
  nomClub,
  onglets,
  ongletActif,
  panneau,
  puce,
  vide,
} from '../composants/elements.js';
import { reintegrer } from '../composants/menuJoueur.js';
import { tableauEffectif } from './effectif.js';

const ONGLETS = [
  ['effectif', 'Effectif'],
  ['matchs', 'Matchs'],
  ['classement', 'Classement'],
  ['ecartes', 'Joueurs écartés'],
];
const issue = (x, id) => {
  const [a, b] = x.tab && x.score[0] === x.score[1] ? x.tab : x.score,
    e = x.dom === id ? a - b : b - a;
  return e > 0 ? 'V' : e < 0 ? 'D' : 'N';
};
const nom = (s, id) => s.club(id)?.court ?? 'Club';
/** Une rencontre des jeunes : elle n'a pas de fiche, son récit tient dans la liste des buteurs. */
const rencontre = (s, x) =>
  h`<li class="rencontre-jeunes ${x.score ? '' : 'a-venir'}"><time datetime="${x.date}">${date(x.date, 'courte')}</time><span class="rj-tour">${x.tour ?? `Journée ${x.j}`}</span><span class="rj-affiche"><b class="${x.dom === s.clubId ? 'nous' : ''}">${nom(s, x.dom)}</b><strong>${x.score ? x.score.join(' – ') : 'à jouer'}</strong><b class="${x.ext === s.clubId ? 'nous' : ''}">${nom(s, x.ext)}</b></span>${x.score && [x.dom, x.ext].includes(s.clubId) ? lettre(issue(x, s.clubId)) : ''}${x.buts?.length ? h`<small>${icone('faFutbol')}${x.buts.map(([id, min]) => h`<span>${lienJoueur(s.joueur(id), s.joueur(id)?.court)} ${min}’</span>`)}</small>` : ''}${x.tab && h`<small>Tirs au but : ${x.tab.join(' à ')}</small>`}</li>`;

export function formation(ctx) {
  const { s } = ctx,
    f = s.formation;
  if (!f)
    return {
      titre: 'Formation',
      corps: s.academie.length
        ? tableauEffectif(ctx, s.academie, { legende: 'Équipe des jeunes', marche: false })
        : vide('faSeedling', 'Aucune équipe de jeunes à consulter.', null, 'Elle apparaîtra avec votre club.'),
    };
  const L = ONGLETS.map(([k, n]) => [k, n, k === 'ecartes' ? f.ecartes.length : 0]),
    o = ongletActif(ctx, L),
    l = f.joueurs.map((id) => s.joueur(id)),
    nous = f.matchs.filter((x) => [x.dom, x.ext].includes(s.clubId)),
    rang = f.classement.findIndex((x) => x.clubId === s.clubId) + 1,
    prochain = nous.find((x) => !x.score),
    buteur = [...l].sort((a, b) => (b.statsJeunes?.b ?? 0) - (a.statsJeunes?.b ?? 0))[0];
  const vues = {
    effectif: () => tableauEffectif(ctx, l, { legende: 'Équipe des jeunes', marche: false }),
    matchs: () =>
      nous.length
        ? h`<ol class="liste-jeunes">${[...nous].map((x) => rencontre(s, x))}</ol>`
        : vide('faCalendarDays', 'Le championnat des jeunes n’a pas encore de calendrier.'),
    classement: () =>
      h`<div class="tableau-cadre" tabindex="0" role="region" aria-label="Classement des jeunes"><table class="tableau"><thead><tr><th class="num">#</th><th>Équipe</th><th class="num">J</th><th class="num">V</th><th class="num">N</th><th class="num">D</th><th class="num">Buts</th><th class="num">Pts</th></tr></thead><tbody>${f.classement.map((x, i) => h`<tr class="${x.clubId === s.clubId ? 'nous' : ''}"><td class="num">${i + 1}</td><td>${nomClub(s.club(x.clubId), { court: true })}</td><td class="num">${x.mj}</td><td class="num">${x.v}</td><td class="num">${x.n}</td><td class="num">${x.d}</td><td class="num">${x.bp}–${x.bc}</td><td class="num"><b>${x.pts}</b></td></tr>`)}</tbody></table></div><p class="doux">Les quatre premiers jouent les demi-finales, puis la finale.</p>`,
    ecartes: () =>
      f.ecartes.length
        ? h`<ul class="ecartes">${f.ecartes.map((x) => {
            const j = s.joueur(x.joueurId),
              m = s.motifsEcart.find((y) => y.id === x.motif);
            return h`<li class="carte">${ligneJoueur(s, j, { sous: `${m?.nom ?? 'Écarté'}, depuis ${pluriel(joursDepuis(x.depuis, s.date), 'jour')}`, taille: 44 })}<span>${pluriel(j.statsJeunes?.m ?? 0, 'match joué', 'matchs joués')} avec les jeunes</span>${bouton('Le réintégrer', { action: 'reintegrer', id: j.id, genre: 'fort', icone: 'faRotateLeft', raison: s.refus('revenirPro', { joueurId: j.id }) })}</li>`;
          })}</ul>`
        : vide(
            'faSeedling',
            'Aucun joueur du groupe n’est écarté.',
            bouton('Voir l’effectif', { href: lien('effectif') }),
            'Depuis le menu d’un joueur, vous pouvez l’envoyer avec les jeunes, pour le sanctionner ou pour qu’il retrouve du rythme.',
          ),
  };
  return {
    titre: 'Formation',
    corps: h`<section class="carte carte-centre"><div class="centre-coach">${avatar({ id: f.coach.nom, nom: f.coach.nom }, 56)}<div><b>${f.coach.nom}</b><small>Entraîneur des jeunes</small><p>${f.coach.texte}</p></div></div><div class="chiffres quatre">${chiffre('Place', f.classement[rang - 1]?.mj ? `${rang}${rang === 1 ? 're' : 'e'}` : '–', { sous: `sur ${f.classement.length}` })}${chiffre('Prochain match', prochain ? nom(s, prochain.dom === s.clubId ? prochain.ext : prochain.dom) : '–', { sous: prochain ? date(prochain.date, 'jour') : 'Saison terminée' })}${chiffre('Meilleur buteur', buteur?.statsJeunes?.b ? buteur.court : '–', { sous: buteur?.statsJeunes?.b ? pluriel(buteur.statsJeunes.b, 'but') : 'Pas encore de but' })}${chiffre('Montés cette saison', f.monte.length)}</div>${f.titre === s.clubId ? puce('Champions des jeunes', 'bon', 'faTrophy') : ''}<p class="doux">${icone('faEye')} L’entraîneur choisit l’équipe et la fait jouer. Il vous signale les jeunes prêts à monter.</p></section>${onglets(L, o)}${panneau(vues[o](), o)}`,
    actions: { reintegrer: (b) => reintegrer(ctx, s.joueur(b.dataset.id)) },
  };
}
