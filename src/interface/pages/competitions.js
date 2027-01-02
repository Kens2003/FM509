/** Compétitions : catalogue, classement, coupe, statistiques et palmarès. */
import { equipes as chiffresEquipes, joueurs as chiffresJoueurs } from './chiffresLigue.js';
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, nombre, pluriel, signe, ordinal } from '../noyau/format.js';
import { drapeau, ecusson, nomPays, trace, trophee } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  onglets,
  ongletActif,
  panneau,
  choix,
  filtres,
  tableau,
  nomClub,
  forme,
  ligneMatch,
  ligneJoueur,
  puce,
} from '../composants/elements.js';
import { barres } from '../composants/graphiques.js';
import { badgeZone, legendeZones, zoneDe } from '../composants/zones.js';

export function competitions(ctx) {
  const { s, q } = ctx;
  if (!s.pays.length)
    return {
      titre: 'Compétitions',
      corps: vide(
        'faTrophy',
        'Aucune compétition disponible.',
        null,
        'Les championnats et les coupes apparaîtront ici.',
      ),
    };
  const mien = s.monClub?.pays,
    ouvert = q.pays || mien || s.pays[0].id;
  return {
    titre: 'Compétitions',
    actionsTete: s.international
      ? bouton('Sélections', { href: lien('selections?onglet=competitions'), icone: 'faFlagCheckered' })
      : '',
    corps: h`<div class="grille-pays" role="group" aria-label="Pays">${s.pays.map((p) => {
      const n = s.competitions.filter((c) => c.pays === p.id).length;
      return h`<button type="button" class="choix-carte" data-a="pays" data-id="${p.id}" aria-pressed="${p.id === ouvert}">${drapeau(p.id, 48)}<b>${p.nom}</b><small>${pluriel(n, 'compétition')}</small></button>`;
    })}</div><h2 class="titre-groupe">${nomPays(ouvert)}</h2><div class="grille-comp">${s.competitions
      .filter((c) => c.pays === ouvert)
      .map((c) => {
        const l = s.matchs.filter((m) => m.comp === c.id),
          j = l.filter((m) => m.score).length,
          tete = s.classement(c.id)?.[0];
        return h`<a class="carte comp" href="${lien('competition/' + c.id)}">${trophee(c.type, 56)}<div><b>${c.nom}</b><small>${{ coupe: 'Coupe', europe: 'Europe' }[c.type] ?? `Division ${c.niveau}`} · ${pluriel(c.clubs.length, 'club')}</small><small>${!j ? 'Pas commencée' : j === l.length ? 'Terminée' : tete ? `En tête : ${s.club(tete.clubId).nom}` : 'En cours'}</small></div>${c.clubs.includes(s.clubId) ? puce('Votre club', 'accent') : ''}${icone('faChevronRight')}</a>`;
      })}</div>`,
    actions: { pays: (b) => ctx.maj({ pays: b.dataset.id }) },
  };
}

export const tableClassement = (ctx, comp, l) => {
  const { s } = ctx;
  return h`${tableau(
    ctx,
    [
      {
        id: 'place',
        nom: 'Place',
        val: (x) => x.place,
        rendu: (x) => h`<span class="place-zone">${badgeZone(zoneDe(s, comp, x))}${x.mj ? x.place : '–'}</span>`,
      },
      {
        id: 'club',
        nom: 'Club',
        cls: 'fige',
        val: (x) => s.club(x.clubId).nom,
        rendu: (x) => nomClub(s.club(x.clubId)),
      },
      ...[
        ['mj', 'MJ', 'Matchs joués'],
        ['v', 'V', 'Victoires'],
        ['n', 'N', 'Nuls'],
        ['d', 'D', 'Défaites'],
        ['bp', 'BP', 'Buts pour'],
        ['bc', 'BC', 'Buts contre'],
      ].map(([k, n, t]) => ({ id: k, nom: n, titre: t, num: true, val: (x) => x[k], rendu: (x) => x[k] })),
      { id: 'diff', nom: 'Diff.', num: true, val: (x) => x.diff, rendu: (x) => signe(x.diff) },
      { id: 'pts', nom: 'Points', num: true, val: (x) => x.pts, rendu: (x) => h`<b>${x.pts}</b>` },
      { id: 'forme', nom: 'Forme', rendu: (x) => (x.mj ? forme(x.forme) : h`<span class="doux">–</span>`) },
    ],
    l,
    {
      defaut: 'place:asc',
      legende: `Classement, ${comp.nom}`,
      attrsLigne: (x) => ({ class: x.clubId === s.clubId ? 'nous' : null }),
    },
  )}${legendeZones(l.map((x) => zoneDe(s, comp, x)))}`;
};
const tableauCoupe = (s, c) => {
  const camp = (m, id, i) => {
    const g = m.score && s.issue(m, id) === 'V';
    return h`<span class="${g ? 'gagne' : m.score ? 'perdu' : ''} ${id === s.clubId ? 'nous' : ''}">${ecusson(s.club(id), 24)}<b>${s.club(id).court}</b><em>${m.score ? m.score[i] : ''}${m.tab && h`<small>(${m.tab[i]})</small>`}</em></span>`;
  };
  return h`<div class="tableau-cadre coupe-cadre" tabindex="0" role="region" aria-label="Tableau de la compétition"><div class="coupe">${s.parcours(c.id).map((t) => h`<section><h3>${t.nom}<small>${date(t.date)}</small></h3><div>${t.matchs.map((m) => (m ? h`<a class="affrontement ${m.dom === s.clubId || m.ext === s.clubId ? 'nous' : ''}" href="${lien((m.score ? 'rapport/' : 'rencontre/') + m.id)}">${camp(m, m.dom, 0)}${camp(m, m.ext, 1)}</a>` : h`<div class="affrontement attente-tirage"><span>À désigner</span><span>À désigner</span></div>`))}</div></section>`)}</div></div>`;
};
export const meilleursListe = (s, titre, cle, opt, { dec = 0, ic } = {}) => {
  const l = s.meilleurs(cle, { n: 8, ...opt });
  return carte(
    titre,
    l.length
      ? h`<ol class="rang-liste">${l.map((x, i) => h`<li class="${x.j.clubId === s.clubId ? 'nous' : ''}"><i>${i + 1}</i>${ligneJoueur(s, x.j, { sous: s.club(x.j.clubId)?.court })}<b>${nombre(x.v, dec)}</b></li>`)}</ol>`
      : vide('faChartSimple', 'Aucun match joué dans ce périmètre.'),
    { ic },
  );
};

const CHIFFRES = [
  ['equipes', 'Équipes'],
  ['joueurs', 'Joueurs'],
];
export function competition(ctx) {
  const { s, q } = ctx,
    c = s.competition(ctx.id);
  if (!c) return null;
  if (c.international)
    return (ctx.remplacer(c.id.startsWith('AM-') ? 'selections' : `selections/${c.id}`), { titre: c.nom, corps: '' });
  const coupe = c.type === 'coupe',
    europe = c.type === 'europe',
    O = [
      ['tableau', coupe ? 'Tableau' : europe ? 'Phase de ligue' : 'Classement'],
      ...(europe ? [['phase', 'Phase finale']] : []),
      ['calendrier', 'Calendrier'],
      ['resultats', 'Résultats'],
      ['statistiques', 'Chiffres de la saison'],
      ...(!coupe && !europe && s.pronostic?.(c.id) ? [['pronostics', 'Pronostics']] : []),
      ['clubs', 'Clubs'],
      ['historique', 'Historique'],
    ],
    o = ongletActif(ctx, O),
    tous = s.matchs.filter((m) => m.comp === c.id),
    joues = tous.filter((m) => m.score);
  const parJournee = (l) => {
    const g = new Map();
    for (const m of l) g.set(m.journee, [...(g.get(m.journee) || []), m]);
    return h`<div class="journees">${[...g].slice(0, Number(q.max) || 6).map(([n, ms]) => carte(ms[0].tour || `${ordinal(n, 're')} journée`, h`<div class="liste-matchs">${ms.map((m) => ligneMatch(s, m))}</div>`, { action: h`<a class="lien-carte" href="${lien(`journee/${c.id}/${n}`)}">Ouvrir${icone('faChevronRight')}</a>` }))}</div>${g.size > (Number(q.max) || 6) && h`<div class="suite">${bouton('Afficher plus', { action: 'plus', id: (Number(q.max) || 6) + 6 })}</div>`}`;
  };
  const vues = {
    tableau: () => {
      if (coupe) return tableauCoupe(s, c);
      const max = Math.max(0, ...joues.filter((m) => !europe || !m.tour).map((m) => m.journee)),
        l = s.classement(c.id, { journee: q.journee ? +q.journee : undefined, lieu: q.lieu || undefined });
      return l
        ? h`${filtres(
            choix(
              'journee',
              [
                ['', 'Actuelle'],
                ...Array.from({ length: max }, (_, i) => [max - i, `${ordinal(max - i, 're')} journée`]),
              ],
              q.journee,
              'Après la',
            ),
            choix(
              'lieu',
              [
                ['', 'Tous les matchs'],
                ['dom', 'À domicile'],
                ['ext', 'À l’extérieur'],
              ],
              q.lieu,
              'Lieu',
            ),
          )}${!joues.length && h`<p class="doux">La saison n’a pas commencé.</p>`}${tableClassement(ctx, c, l)}`
        : vide('faTableList', 'Classement non disponible.');
    },
    phase: () => tableauCoupe(s, c),
    calendrier: () => {
      const l = tous.filter((m) => !m.score).sort((a, b) => a.journee - b.journee || (a.date < b.date ? -1 : 1));
      return l.length
        ? parJournee(l)
        : tous.length
          ? vide('faCalendarCheck', 'Toutes les rencontres sont jouées.')
          : vide('faCalendarDays', 'Calendrier non disponible.');
    },
    resultats: () =>
      joues.length
        ? parJournee([...joues].sort((a, b) => b.journee - a.journee))
        : vide('faFutbol', 'Aucune rencontre jouée.'),
    statistiques: () => {
      const vue = ongletActif(ctx, CHIFFRES, 'de'),
        corps = vue === 'joueurs' ? chiffresJoueurs(ctx, c) : chiffresEquipes(ctx, c);
      return h`${onglets(CHIFFRES, vue, 'de', 'Équipes ou joueurs')}${corps}`;
    },
    pronostics: () => {
      const p = s.pronostic(c.id),
        l = c.clubs.map((id) => ({ id, ...p[id] })),
        pct = (v) => (v > 0 && v < 0.01 ? 'moins de 1 %' : `${nombre(100 * v)} %`),
        col = (id, nom, f, rendu) => ({ id, nom, num: true, val: f, rendu });
      return h`${tableau(
        ctx,
        [
          ...[
            { id: 'club', nom: 'Club', cls: 'fige', val: (x) => s.club(x.id).nom, rendu: (x) => nomClub(s.club(x.id)) },
          ],
          col(
            'points',
            'Points attendus',
            (x) => x.points,
            (x) => x.points,
          ),
          ...[
            ['titre', 'Titre'],
            ['haut', c.niveau === 1 ? 'Places européennes' : 'Montée directe'],
            ['descente', 'Descente'],
          ].map(([k, nom]) =>
            col(
              k,
              nom,
              (x) => x[k],
              (x) => h`<span class="chance"><i style="--v:${100 * x[k]}%"></i>${pct(x[k])}</span>`,
            ),
          ),
        ],
        l,
        {
          defaut: 'points:desc',
          cleTri: 'tri_p',
          legende: 'Pronostics',
          attrsLigne: (x) => ({ class: x.id === s.clubId ? 'nous' : null }),
        },
      )}<p class="doux">Le reste du calendrier est rejoué trois cents fois. Regarder ce tableau ne change rien à la saison.</p>`;
    },
    clubs: () =>
      h`<div class="grille-clubs">${c.clubs
        .map((id) => s.club(id))
        .sort((a, b) => a.nom.localeCompare(b.nom))
        .map(
          (x) =>
            h`<a class="choix-carte club ${x.id === s.clubId ? 'nous' : ''}" href="${lien('club/' + x.id)}">${ecusson(x, 48)}<span><b>${x.nom}</b><small>${x.ville}</small></span></a>`,
        )}</div>`,
    historique: () => {
      const l = s.palmares.filter((p) => p.comp === c.id);
      return l.length
        ? h`<ol class="frise-palmares">${l.map((p) => h`<li><time>${p.saison}</time>${trophee(c.type, 40)}<div>${nomClub(s.club(p.clubId), { taille: 28 })}<small>${coupe || europe ? 'Finaliste' : 'Deuxième'} : ${s.club(p.finalisteId)?.nom ?? 'inconnu'}</small></div></li>`)}</ol>`
        : vide('faTrophy', 'Aucun vainqueur enregistré.');
    },
  };
  return {
    titre: c.nom,
    fil: [['Compétitions', `competitions?pays=${c.pays}`]],
    entete: h`<header class="bandeau-club">${trace()}${trophee(c.type, 80)}<div><h1 tabindex="-1">${c.nom}</h1><p>${drapeau(c.pays)} ${nomPays(c.pays)} · Saison ${c.saison} · ${!joues.length ? 'Pas commencée' : joues.length === tous.length && (!(coupe || europe) || tous.some((m) => m.tour === 'Finale')) ? 'Terminée' : 'En cours'}</p></div></header>`,
    corps: h`${onglets(O, o)}${panneau(vues[o](), o)}`,
  };
}
