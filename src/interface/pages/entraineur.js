/** Fiche d'un entraîneur : son club, son jeu et ses passages. Un entraîneur sans poste reste consultable. */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { date, ordinal, salaire } from '../noyau/format.js';
import { avatar } from '../composants/dessins.js';
import { bouton, carte, fiche, nomClub, puce, vide } from '../composants/elements.js';
import { gradeCoach } from './club.js';

export function entraineur(ctx) {
  const { s } = ctx,
    e = s.entraineur?.(ctx.id);
  if (!e) return null;
  const c = e.clubId && s.club(e.clubId),
    matchs = (x) => (x.v ?? 0) + (x.n ?? 0) + (x.d ?? 0);
  return {
    titre: e.nom,
    fil: c ? [[c.nom, `club/${c.id}`]] : [['Monde du football', 'monde']],
    entete: h`<header class="bandeau-club">${avatar({ id: e.id, nom: e.nom }, 72)}<div><h1 tabindex="-1">${e.nom}</h1><p>${c ? h`${e.interim ? 'Assure l’intérim à' : 'Entraîneur de'} ${nomClub(c)}` : puce('Sans club', 'accent')}</p></div></header>`,
    corps: h`<div class="grille"><div class="c4">${carte(
      'Son jeu',
      fiche([
        ['Grade', e.grade ? gradeCoach(e.grade) : null],
        ['Avec le ballon', e.jeu?.attaque],
        ['Sans le ballon', e.jeu?.defense],
        ['Système préféré', e.formation],
        ...(e.variante && e.variante !== e.formation ? [['Autre système', e.variante]] : []),
        ...(e.motif ? [['Dernier changement', e.motif]] : []),
      ]),
      { ic: 'faChessBoard' },
    )}</div><div class="c4">${carte(
      'Son poste',
      c
        ? h`${fiche([
            ...(e.depuis && e.depuis > '2026-07-01' ? [['Depuis le', date(e.depuis)]] : []),
            ...(e.contrat
              ? [
                  ['Contrat jusqu’au', date(e.contrat.fin)],
                  ['Salaire', salaire(Math.round(e.contrat.salaire / 100))],
                ]
              : []),
            ...(e.bilan
              ? [
                  ['Dernier bilan', `${ordinal(e.bilan.rang, 're')} place`],
                  ['Place attendue', ordinal(e.bilan.attendu, 're')],
                ]
              : []),
          ])}${bouton('Voir le club', { href: lien('club/' + c.id), icone: 'faShieldHalved' })}`
        : vide('faBriefcase', 'Il est libre et peut être nommé par un club.'),
      { ic: 'faBriefcase' },
    )}</div><div class="c4">${carte(
      'Ses passages',
      e.passages.length
        ? h`<ul class="simple passages">${e.passages.map((x) => h`<li><div>${nomClub(s.club(x.clubId))}<small>${date(x.debut, 'courte')} – ${date(x.fin)}${matchs(x) ? ` · ${x.v} V, ${x.n} N, ${x.d} D` : ''}</small>${x.motif && h`<small>Départ : ${x.motif}</small>`}</div></li>`)}</ul>`
        : vide('faClockRotateLeft', 'Aucun autre poste depuis le début de la carrière.'),
      { ic: 'faClockRotateLeft' },
    )}</div></div>`,
  };
}
