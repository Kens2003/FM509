/** Fiche d'un club. */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { date, nombre, pluriel, salaire, signe } from '../noyau/format.js';
import { ecusson, maillot, drapeau, nomPays, trace, trophee } from '../composants/dessins.js';
import {
  carte,
  lienJoueur,
  lienCoach,
  vide,
  fiche,
  onglets,
  ongletActif,
  panneau,
  tableau,
  chiffre,
  forme,
  ligneMatch,
} from '../composants/elements.js';
import { COLONNES, attrsJoueur, filtrePoste, auPoste } from './effectif.js';

/** Dix grades, de E à A+ : la lettre et le mot disent la même chose que la couleur. */
const MOTS = { E: 'à confirmer', D: 'modeste', C: 'solide', B: 'reconnu', A: 'd’élite' };
export const gradeCoach = (g) => h`<span class="grade g-${g[0].toLowerCase()}"><b>${g}</b> ${MOTS[g[0]]}</span>`;
const ONGLETS = [
  ['presentation', 'Présentation'],
  ['effectif', 'Effectif'],
  ['calendrier', 'Calendrier'],
  ['resultats', 'Résultats'],
  ['statistiques', 'Statistiques'],
  ['palmares', 'Palmarès'],
  ['banc', 'Entraîneurs'],
];
export function club(ctx) {
  const { s } = ctx,
    c = s.club(ctx.id);
  if (!c || c.reference) return null;
  if (c.nation) return (ctx.remplacer(`selections/${c.id}`), { titre: c.nom, corps: '' });
  const o = ongletActif(ctx, ONGLETS),
    comp = s.competition(c.comp),
    cl = comp && s.classement(comp.id)?.find((x) => x.clubId === c.id),
    C = COLONNES(s),
    titres = s.palmares.filter((p) => p.clubId === c.id),
    prix = s.prixDuClub?.(c.id) ?? [],
    connus = c.titres?.(s.date) ?? null,
    nb = connus ? connus.reduce((t, x) => t + x.saisons.length, 0) : titres.length,
    st = s.statsClub(c.id),
    aVenir = s.prochains(c.id, 60);
  const vues = {
    presentation: () =>
      h`<div class="grille"><div class="c4">${carte(
        'Le club',
        fiche([
          [
            'Entraîneur',
            c.entraineur
              ? h`${lienCoach(c.entraineurId, c.entraineur)}${c.interim ? ' (intérim)' : ''}`
              : c.interim
                ? 'Intérim'
                : null,
          ],
          ...(c.grade ? [['Grade de l’entraîneur', gradeCoach(c.grade)]] : []),
          ...(c.jeu
            ? [
                ['Avec le ballon', c.jeu.attaque],
                ['Sans le ballon', c.jeu.defense],
                ['Système', c.jeu.formation],
              ]
            : []),
          ['Fondation', c.fondation],
          ['Ville', c.ville],
          ['Stade', c.stade ? `${c.stade.nom}${c.stade.capacite ? `, ${nombre(c.stade.capacite)} places` : ''}` : null],
        ]),
      )}</div><div class="c4">${carte(
        'Situation',
        cl
          ? h`${fiche([
              ['Championnat', h`<a href="${lien('competition/' + comp.id)}">${comp.nom}</a>`],
              ['Place', cl.mj ? `${cl.place} sur ${comp.clubs.length}` : 'Pas commencé'],
              ['Points', cl.mj ? cl.pts : null],
              ['Forme', forme(cl.forme)],
            ])}`
          : vide('faTableList', 'Classement non disponible.'),
      )}</div><div class="c4">${carte('Maillots', h`<div class="tenues"><figure>${maillot(c.tenue, 10, { taille: 92 })}<figcaption>Domicile</figcaption></figure>${c.exterieur && h`<figure>${maillot(c.exterieur, 10, { taille: 92 })}<figcaption>Extérieur</figcaption></figure>`}</div>`)}</div>
      ${c.precedentes?.length > 0 && h`<div class="c12">${carte('Saisons précédentes', h`<div class="tableau-cadre"><table class="tableau"><thead><tr><th>Saison</th><th>Championnat</th><th class="num">Place</th><th class="num">Matchs</th><th class="num">Points</th></tr></thead><tbody>${c.precedentes.filter((x) => x.saison < s.saison).map((x) => h`<tr><td class="nowrap">${x.saison}</td><td>${s.competition(x.comp)?.nom ?? 'Autre division'}</td><td class="num">${x.rang ?? '–'}</td><td class="num">${x.matchs ?? '–'}</td><td class="num"><b>${x.points ?? '–'}</b></td></tr>`)}</tbody></table></div>`)}</div>`}
      <div class="c6">${carte(
        'Derniers résultats',
        h`<div class="liste-matchs">${s
          .resultats(c.id, 5)
          .reverse()
          .map((m) => ligneMatch(s, m))}${!s.resultats(c.id, 1).length && vide('faFutbol', 'Aucun match joué.')}</div>`,
      )}</div><div class="c6">${carte('Prochaines rencontres', h`<div class="liste-matchs">${aVenir.slice(0, 5).map((m) => ligneMatch(s, m))}${!aVenir.length && vide('faCalendarDays', 'Aucun match à venir.')}</div>`)}</div></div>`,
    effectif: () =>
      h`<div class="filtres">${filtrePoste(ctx.q)}</div>${tableau(
        ctx,
        [C.joueur, C.poste, C.moy, C.age, C.nat, C.valeur, C.temps, C.buts, C.contrat, C.menu],
        s.effectif(c.id).filter((j) => auPoste(j, ctx.q.poste)),
        { defaut: 'poste:asc', attrsLigne: attrsJoueur, legende: `Effectif de ${c.nom}` },
      )}`,
    calendrier: () =>
      carte(
        null,
        aVenir.length
          ? h`<div class="liste-matchs deux">${aVenir.map((m) => ligneMatch(s, m))}</div>`
          : vide('faCalendarDays', 'Aucun match à venir.'),
      ),
    resultats: () =>
      carte(
        null,
        s.resultats(c.id).length
          ? h`<div class="liste-matchs deux">${s
              .resultats(c.id)
              .reverse()
              .map((m) => ligneMatch(s, m))}</div>`
          : vide('faFutbol', 'Aucun match joué cette saison.'),
      ),
    statistiques: () =>
      st
        ? h`<div class="chiffres">${chiffre('Matchs', st.mj)}${chiffre('Bilan', `${st.v} V ${st.n} N ${st.d} D`)}${chiffre('Buts pour', st.bp)}${chiffre('Buts contre', st.bc)}${chiffre('Différence', signe(st.bp - st.bc))}${chiffre('Matchs sans but encaissé', st.inviole)}${chiffre('Possession moyenne', st.possession, { suffixe: ' %' })}${chiffre('Tirs par match', st.tirs / st.mj, { dec: 1 })}</div>`
        : vide('faChartSimple', 'Aucun match joué cette saison.'),
    banc: () => {
      const b = s.bancsDuClub?.(c.id);
      if (!b) return vide('faClipboardList', 'Historique disponible dans une carrière.');
      return h`<div class="grille"><div class="c6">${carte(
        b.interim ? 'Recherche en cours' : 'En poste',
        b.interim
          ? h`<p>Un adjoint assure l’intérim. Départ de l’ancien entraîneur : ${b.interim.motif}. Décision attendue vers le ${date(b.interim.jusque)}.</p>${
              b.interim.candidats.length
                ? h`<h3>Profils étudiés</h3><ul class="simple candidats">${b.interim.candidats.map((x) => h`<li><div><b>${x.nom}</b><small>${x.jeu}, ${x.formation}</small><small>${x.atout}. Environ ${salaire(x.salaire)}</small></div>${gradeCoach(x.grade)}</li>`)}</ul>`
                : ''
            }`
          : h`${fiche([
              ['Entraîneur', c.entraineur && lienCoach(c.entraineurId, c.entraineur)],
              ['Grade', c.grade ? gradeCoach(c.grade) : null],
              ...(b.depuis ? [['Depuis le', date(b.depuis)]] : []),
              ...(b.contrat
                ? [
                    ['Contrat jusqu’au', date(b.contrat.fin)],
                    ['Salaire', salaire(b.contrat.salaire)],
                  ]
                : []),
            ])}`,
      )}</div><div class="c6">${carte(
        'Avant lui',
        b.passes.length
          ? h`<ul class="simple candidats">${b.passes.map((x) => h`<li><div><b>${x.nom ?? 'Entraîneur'}</b><small>Jusqu’au ${date(x.fin)}${x.v + x.n + x.d ? ` · ${x.v} V, ${x.n} N, ${x.d} D` : ''}</small><small>${x.motif.charAt(0).toUpperCase() + x.motif.slice(1)}</small></div></li>`)}</ul>`
          : vide('faClipboardList', 'Aucun changement depuis le début de la carrière.'),
      )}</div></div>`;
    },
    palmares: () =>
      h`${
        connus?.length
          ? h`<div class="vitrine">${connus.map((t) => h`<div class="carte titre-gagne">${trophee('coupe', 72)}<b>${t.nom}</b><small>${pluriel(t.saisons.length, 'titre')} · dernier : ${t.saisons.at(-1)}</small></div>`)}</div>`
          : titres.length
            ? h`<div class="vitrine">${titres.map((p) => h`<a class="carte titre-gagne" href="${lien('competition/' + p.comp + '?onglet=historique')}">${trophee(s.competition(p.comp).type, 72)}<b>${s.competition(p.comp).nom}</b><small>${p.saison}</small></a>`)}</div>`
            : vide('faTrophy', 'Aucun titre enregistré.')
      }${prix.length > 0 && carte('Ballon d’or', h`<ul class="simple">${prix.map((x) => h`<li>${lienJoueur(s.joueur(x.joueurId))}<span>${x.prix}</span><small>${x.saison}</small></li>`)}</ul>`, { ic: 'faMedal' })}`,
  };
  return {
    titre: c.nom,
    fil: [['Compétitions', 'competitions'], ...(comp ? [[comp.nom, 'competition/' + comp.id]] : [])],
    entete: h`<header class="bandeau-club" style="--club:${c.tenue.principale}">${trace()}${ecusson(c, 84)}<div><h1 tabindex="-1">${c.nom}</h1><p>${drapeau(c.pays)} ${nomPays(c.pays)} · ${comp?.nom ?? 'Sans championnat'}${nb ? ` · ${pluriel(nb, 'titre')}` : ''}</p></div></header>`,
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
  };
}
