/**
 * Chiffres d'une compétition, équipe par équipe et joueur par joueur. Tout vient des matchs joués : ce qu'aucun match
 * n'a consigné n'est pas affiché.
 */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { ajouterJours, date, euros, nombre, pluriel } from '../noyau/format.js';
import {
  carte,
  chiffre,
  choix,
  filtres,
  ligneJoueur,
  nomClub,
  onglets,
  ongletActif,
  panneau,
  tableau,
  vide,
} from '../composants/elements.js';
import { barres } from '../composants/graphiques.js';

export const VUES_EQUIPES = [
  ['generale', 'Vue générale'],
  ['attaque', 'Attaque'],
  ['construction', 'Construction'],
  ['defense', 'Défense'],
  ['transitions', 'Transitions'],
  ['arretees', 'Phases arrêtées'],
  ['moments', 'Moments du match'],
];
export const VUES_JOUEURS = [
  ['buteurs', 'Buteurs'],
  ['passeurs', 'Passeurs'],
  ['createurs', 'Créateurs'],
  ['gardiens', 'Gardiens'],
  ['discipline', 'Discipline'],
  ['minutes', 'Minutes et rotation'],
  ['jeunes', 'Jeunes'],
  ['blessures', 'Blessures'],
  ['prets', 'Prêts'],
  ['contrats', 'Mercato et contrats'],
  ['records', 'Records'],
];
const PERIODES = [
    ['', 'Toute la saison'],
    ['30', '30 derniers jours'],
    ['90', '90 derniers jours'],
  ],
  LIEUX = [
    ['', 'Partout'],
    ['dom', 'À domicile'],
    ['ext', 'À l’extérieur'],
  ],
  LANCES = ['corner', 'freekick', 'throw', 'penalty'];

/** Un seul passage sur les matchs : totaux par équipe et par joueur. */
export function totaux(matchs, { lieu, lire = (m) => m.cr } = {}) {
  const equipes = new Map(),
    joueurs = new Map();
  const vide_ = () => ({
    ...{ mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, inviole: 0, muet: 0, possession: 0, tirs: 0, cadres: 0, passes: 0 },
    ...{ reussies: 0, corners: 0, fautes: 0, horsJeu: 0, tirsC: 0, cadresC: 0, origine: {}, encaisse: {}, premier: 0 },
    ...{ menes: 0, repris: 0, menants: 0, laches: 0, fin: 0, entrants: 0, assistes: 0, jaunes: 0, rouges: 0 },
  });
  for (const m of matchs) {
    const { buts, equipes: E } = lire(m);
    for (const i of [0, 1]) {
      if (lieu && (i === 0) !== (lieu === 'dom')) continue;
      const id = i ? m.ext : m.dom,
        e = E[i].stats,
        a = E[1 - i].stats;
      if (!equipes.has(id)) equipes.set(id, { id, ...vide_() });
      const t = equipes.get(id),
        diff = m.score[i] - m.score[1 - i];
      t.mj++;
      t[diff > 0 ? 'v' : diff < 0 ? 'd' : 'n']++;
      t.bp += m.score[i];
      t.bc += m.score[1 - i];
      if (!m.score[1 - i]) t.inviole++;
      if (!m.score[i]) t.muet++;
      for (const k of ['possession', 'tirs', 'cadres', 'passes', 'reussies', 'corners', 'fautes', 'horsJeu'])
        t[k] += e[k] ?? 0;
      t.tirsC += a.tirs ?? 0;
      t.cadresC += a.cadres ?? 0;
      let ecart = 0,
        bas = 0,
        haut = 0;
      buts.forEach((b, k) => {
        const nous = b.camp === i;
        ecart += nous ? 1 : -1;
        bas = Math.min(bas, ecart);
        haut = Math.max(haut, ecart);
        if (!k && nous) t.premier++;
        const o = b.pen ? 'penalty' : (b.origine ?? 'construit'),
          ou = nous ? t.origine : t.encaisse;
        ou[o] = (ou[o] ?? 0) + 1;
        if (nous && parseInt(b.min, 10) >= 76) t.fin++;
        if (nous && b.passeur) t.assistes++;
        if (nous && !b.csc && E[i].joueurs.find((x) => x.id === b.id)?.debut > 0) t.entrants++;
      });
      if (bas < 0) {
        t.menes++;
        if (diff >= 0) t.repris++;
      }
      if (haut > 0) {
        t.menants++;
        if (diff <= 0) t.laches++;
      }
      E[i].joueurs.forEach((x, rang) => {
        if (!joueurs.has(x.id))
          joueurs.set(x.id, {
            ...{ id: x.id, m: 0, tit: 0, min: 0, b: 0, p: 0, av: 0, pen: 0, j: 0, r: 0, dec: 0, inv: 0, enc: 0 },
            ...{ sorti: 0, clubId: id },
          });
        const y = joueurs.get(x.id),
          duree = Math.max(0, (x.fin ?? 90) - x.debut);
        y.m++;
        y.min += duree;
        if (!x.debut) y.tit++;
        if (!x.debut && (x.fin ?? 90) < 90 && !x.rouge) y.sorti++;
        y.b += x.buts;
        y.p += x.passesD;
        y.j += x.jaunes;
        y.r += x.rouge ? 1 : 0;
        t.jaunes += x.jaunes;
        t.rouges += x.rouge ? 1 : 0;
        /* le gardien ouvre la feuille ; seul un match entier compte comme sans but encaissé */
        if (!rang && !x.debut) {
          y.gardien = (y.gardien ?? 0) + 1;
          y.enc += m.score[1 - i];
          if (!m.score[1 - i] && duree >= 90) y.inv++;
        }
      });
      for (const b of buts)
        if (b.camp === i && !b.csc) {
          const y = joueurs.get(b.id),
            av = joueurs.get(b.avant?.id);
          if (y && b.pen) y.pen++;
          if (av) av.av++;
          /* but qui donne la victoire ou le nul */
          if (y && Math.abs(diff) <= 1 && diff >= 0 && buts.filter((z) => z.camp === i).at(-1) === b) y.dec++;
        }
    }
  }
  return { equipes, joueurs };
}
/** Filtres communs, puis les matchs qui y répondent. */
function perimetre(ctx, comp, avant) {
  const { s, q } = ctx,
    debut = q.periode ? ajouterJours(s.date, -Number(q.periode)) : null,
    /* un périmètre large (toute l'Europe) donne sa propre règle, et une lecture qui ne garde rien en mémoire */
    dedans = comp.dedans ?? ((m) => m.comp === comp.id),
    l = s.matchs.filter((m) => m.score && dedans(m) && (!debut || m.date >= debut));
  return {
    l,
    t: s.memo(`totaux${comp.id}|${debut ?? ''}|${q.lieu ?? ''}`, () => totaux(l, { lieu: q.lieu, lire: comp.lire })),
    barre: filtres(
      avant,
      choix('periode', PERIODES, q.periode, 'Période'),
      choix('lieu', LIEUX, q.lieu, 'Lieu'),
      choix(
        'base',
        [
          ['', 'Totaux'],
          ['match', 'Par match ou par 90 minutes'],
        ],
        q.base,
        'Mesure',
      ),
    ),
  };
}
const somme = (o, cles) => cles.reduce((t, k) => t + (o[k] ?? 0), 0),
  pct = (a, b) => (b ? (100 * a) / b : null);

/** Tableau des équipes d'une compétition. */
export function equipes(ctx, comp, avant) {
  const { s, q } = ctx,
    vue = ongletActif(ctx, VUES_EQUIPES, 'vue'),
    { l, t, barre } = perimetre(ctx, comp, avant),
    lignes = [...t.equipes.values()].filter((x) => !comp.club || x.id === comp.club);
  const parMatch = q.base === 'match',
    n = (id, nom, f, titre) => ({
      ...{ id, nom, titre, num: true },
      val: (x) => (parMatch ? f(x) / x.mj : f(x)),
      rendu: (x) => (parMatch ? nombre(f(x) / x.mj, 2) : nombre(f(x))),
    }),
    p = (id, nom, f, titre) => ({
      ...{ id, nom, titre, num: true, val: f },
      rendu: (x) => (f(x) === null ? '–' : `${nombre(f(x), 1)} %`),
    }),
    club = {
      id: 'club',
      nom: 'Équipe',
      cls: 'fige',
      val: (x) => s.club(x.id).nom,
      rendu: (x) => nomClub(s.club(x.id), { court: true }),
    },
    mj = { id: 'mj', nom: 'J', titre: 'Matchs joués', num: true, val: (x) => x.mj, rendu: (x) => x.mj },
    C = {
      generale: [
        n('pts', 'Points', (x) => x.v * 3 + x.n),
        n('v', 'V', (x) => x.v, 'Victoires'),
        n('n', 'N', (x) => x.n, 'Nuls'),
        n('d', 'D', (x) => x.d, 'Défaites'),
        n('bp', 'Marqués', (x) => x.bp),
        n('bc', 'Encaissés', (x) => x.bc),
        p('poss', 'Possession', (x) => x.possession / x.mj),
      ],
      attaque: [
        n('bp', 'Buts', (x) => x.bp),
        n('tirs', 'Tirs', (x) => x.tirs),
        n('cadres', 'Cadrés', (x) => x.cadres),
        p('conv', 'Tirs convertis', (x) => pct(x.bp, x.tirs)),
        p('ass', 'Buts sur passe', (x) => pct(x.assistes, x.bp)),
        n('entrants', 'Buts des entrants', (x) => x.entrants, 'Marqués par un joueur entré en jeu'),
        n('muet', 'Sans marquer', (x) => x.muet),
      ],
      construction: [
        p('poss', 'Possession', (x) => x.possession / x.mj),
        n('passes', 'Passes', (x) => x.passes),
        p('reuss', 'Réussite', (x) => pct(x.reussies, x.passes)),
        n('construit', 'Buts construits', (x) => x.origine.construit ?? 0, 'Après une attaque placée'),
        n('hj', 'Hors-jeu', (x) => x.horsJeu),
      ],
      defense: [
        n('bc', 'Encaissés', (x) => x.bc),
        n('inv', 'Sans encaisser', (x) => x.inviole),
        n('tirsC', 'Tirs subis', (x) => x.tirsC),
        n('cadresC', 'Cadrés subis', (x) => x.cadresC),
        p('arrets', 'Tirs cadrés arrêtés', (x) => pct(Math.max(0, x.cadresC - x.bc), x.cadresC)),
        n('fautes', 'Fautes', (x) => x.fautes),
        n('jaunes', 'Jaunes', (x) => x.jaunes),
        n('rouges', 'Rouges', (x) => x.rouges),
      ],
      transitions: [
        n('contre', 'Buts en contre', (x) => x.origine.contre ?? 0),
        n('pressing', 'Buts sur récupération haute', (x) => x.origine.pressing ?? 0),
        p('part', 'Part des buts', (x) => pct(somme(x.origine, ['contre', 'pressing']), x.bp)),
        n('contreC', 'Encaissés en contre', (x) => x.encaisse.contre ?? 0),
        n('pressingC', 'Encaissés après une perte', (x) => x.encaisse.pressing ?? 0),
      ],
      arretees: [
        n('corners', 'Corners', (x) => x.corners),
        n('surC', 'Buts sur corner', (x) => x.origine.corner ?? 0),
        n('surF', 'Sur coup franc', (x) => x.origine.freekick ?? 0),
        n('surT', 'Sur touche', (x) => x.origine.throw ?? 0),
        n('surP', 'Penalties', (x) => x.origine.penalty ?? 0),
        p('part', 'Part des buts', (x) => pct(somme(x.origine, LANCES), x.bp)),
        n('subis', 'Encaissés arrêtés', (x) => somme(x.encaisse, LANCES), 'Buts encaissés sur phase arrêtée'),
      ],
      moments: [
        n('premier', 'Ouvre le score', (x) => x.premier),
        n('menes', 'Matchs menés au score', (x) => x.menes, 'A été mené au moins une fois'),
        n('repris', 'Points sauvés', (x) => x.repris, 'Mené, puis victoire ou nul'),
        n('laches', 'Avances perdues', (x) => x.laches, 'A mené sans gagner'),
        n('fin', 'Buts après la 75e', (x) => x.fin),
      ],
    }[vue];
  const g = l.reduce((r, m) => r + m.score[0] + m.score[1], 0);
  return h`${barre}${onglets(VUES_EQUIPES, vue, 'vue', 'Thèmes des équipes')}${panneau(
    l.length
      ? h`${vue === 'generale' ? h`<div class="chiffres quatre">${chiffre('Rencontres jouées', l.length)}${chiffre('Buts', g, { sous: `${nombre(g / l.length, 2)} par match` })}${chiffre('Victoires à domicile', (100 * l.filter((m) => m.score[0] > m.score[1]).length) / l.length, { dec: 0, suffixe: ' %' })}${chiffre('Matchs sans but', l.filter((m) => m.score[0] + m.score[1] === 0).length)}</div>` : ''}${tableau(ctx, [club, mj, ...C], lignes, { defaut: `${C[0].id}:desc`, cleTri: `tri_${vue}`, legende: VUES_EQUIPES.find(([k]) => k === vue)[1], attrsLigne: (x) => ({ class: x.id === s.clubId ? 'nous' : null }) })}<p class="doux">Calculé sur ${pluriel(l.length, 'match joué', 'matchs joués')}.</p>`
      : vide('faChartSimple', 'Aucun match joué dans ce périmètre.'),
    vue,
    'vue',
  )}`;
}

/** Tableaux des joueurs d'une compétition. */
export function joueurs(ctx, comp, avant) {
  const { s, q } = ctx,
    vue = ongletActif(ctx, VUES_JOUEURS, 'vue'),
    { l, t, barre } = perimetre(ctx, comp, avant),
    par90 = q.base === 'match',
    /* une moyenne par 90 minutes n'a de sens qu'avec du temps de jeu */
    seuil = par90 ? Math.min(450, Math.max(90, ...[...t.equipes.values()].map((x) => x.mj * 25))) : 0,
    tous = [...t.joueurs.values()]
      .map((x) => ({ ...x, qui: s.joueur(x.id) }))
      .filter((x) => x.qui && (!comp.retenir || comp.retenir(x)));
  const J = {
      id: 'joueur',
      nom: 'Joueur',
      cls: 'fige',
      val: (x) => x.qui.court,
      rendu: (x) =>
        ligneJoueur(s, x.qui, { sous: `${x.qui.poste} · ${s.club(x.clubId ?? x.qui.clubId)?.court ?? 'Sans club'}` }),
    },
    n = (id, nom, f, titre) => ({
      ...{ id, nom, titre, num: true },
      val: (x) => (par90 ? (90 * f(x)) / x.min : f(x)),
      rendu: (x) => (par90 ? nombre((90 * f(x)) / x.min, 2) : nombre(f(x))),
    }),
    /* un total qui ne se ramène jamais à 90 minutes */
    fixe = (id, nom, f, rendu = (x) => nombre(f(x)), titre) => ({ id, nom, titre, num: true, val: f, rendu }),
    m = fixe('m', 'Matchs', (x) => x.m),
    min = fixe('min', 'Minutes', (x) => x.min),
    age = fixe('age', 'Âge', (x) => x.qui.age);
  const tab = (C, liste, defaut, vides = 'Personne dans ce périmètre.') =>
    tableau(ctx, C, liste, {
      ...{ defaut, cleTri: `tri_${vue}`, limite: 25, legende: VUES_JOUEURS.find(([k]) => k === vue)[1] },
      ...{ videTexte: vides, attrsLigne: (x) => ({ class: x.qui.clubId === s.clubId ? 'nous' : null }) },
    });
  const clubs = new Set(comp.clubs),
    ici = () => s.joueurs.filter((j) => clubs.has(j.clubId)).map((qui) => ({ qui, clubId: qui.clubId }));
  const V = {
    buteurs: () =>
      tab(
        [
          ...[J, n('b', 'Buts', (x) => x.b), n('pen', 'Dont penalties', (x) => x.pen)],
          ...[n('dec', 'Décisifs', (x) => x.dec, 'But qui donne la victoire ou le nul'), m, min],
          fixe(
            'freq',
            'Un but toutes les',
            (x) => x.min / x.b,
            (x) => `${nombre(x.min / x.b)} min`,
          ),
        ],
        tous.filter((x) => x.b && x.min >= seuil),
        'b:desc',
      ),
    passeurs: () =>
      tab(
        [J, n('p', 'Passes décisives', (x) => x.p), n('av', 'Avant-dernières passes', (x) => x.av), m, min],
        tous.filter((x) => (x.p || x.av) && x.min >= seuil),
        'p:desc',
      ),
    createurs: () =>
      tab(
        [
          ...[
            J,
            n('total', 'Buts provoqués', (x) => x.b + x.p + x.av, 'Buts, passes décisives, avant-dernières passes'),
          ],
          ...[n('b', 'Buts', (x) => x.b), n('p', 'Passes', (x) => x.p), n('av', 'Avant-dernières', (x) => x.av), min],
        ],
        tous.filter((x) => x.b + x.p + x.av && x.min >= seuil),
        'total:desc',
      ),
    gardiens: () =>
      tab(
        [
          ...[J, fixe('inv', 'Sans encaisser', (x) => x.inv), n('enc', 'Buts encaissés', (x) => x.enc)],
          fixe(
            'part',
            'Matchs préservés',
            (x) => (100 * x.inv) / x.gardien,
            (x) => `${nombre((100 * x.inv) / x.gardien)} %`,
          ),
          ...[fixe('gm', 'Titularisations', (x) => x.gardien), min],
        ],
        tous.filter((x) => x.gardien && x.min >= seuil),
        'inv:desc',
      ),
    discipline: () =>
      tab(
        [J, n('j', 'Jaunes', (x) => x.j), n('r', 'Rouges', (x) => x.r), m, min],
        tous.filter((x) => (x.j || x.r) && x.min >= seuil),
        'j:desc',
      ),
    minutes: () =>
      tab(
        [
          ...[J, min, m, fixe('tit', 'Titularisations', (x) => x.tit)],
          fixe('entree', 'Entrées', (x) => x.m - x.tit),
          fixe('sorti', 'Remplacé', (x) => x.sorti),
          fixe(
            'part',
            'Temps de jeu',
            (x) => x.min / ((t.equipes.get(x.clubId)?.mj ?? x.m) * 90),
            (x) => `${nombre(Math.min(100, (100 * x.min) / ((t.equipes.get(x.clubId)?.mj ?? x.m) * 90)))} %`,
          ),
        ],
        tous,
        'min:desc',
      ),
    jeunes: () =>
      tab(
        [J, age, min, m, n('b', 'Buts', (x) => x.b), n('p', 'Passes', (x) => x.p)],
        tous.filter((x) => x.qui.age <= 21 && x.min >= seuil),
        'min:desc',
        'Aucun joueur de 21 ans ou moins n’a encore joué.',
      ),
    blessures: () =>
      tab(
        [
          J,
          {
            id: 'mal',
            nom: 'Blessure',
            val: (x) => x.qui.blessure.type ?? '',
            rendu: (x) => x.qui.blessure.type,
          },
          {
            id: 'retour',
            nom: 'Retour prévu',
            val: (x) => x.qui.blessure.retourMin ?? '9999',
            rendu: (x) => (x.qui.blessure.retourMin ? date(x.qui.blessure.retourMin) : 'Inconnu'),
          },
        ],
        ici().filter((x) => x.qui.blessure),
        'retour:asc',
        'Aucun blessé dans ces clubs.',
      ),
    prets: () =>
      tab(
        [
          J,
          {
            id: 'de',
            nom: 'Appartient à',
            val: (x) => s.club(x.qui.proprietaireId)?.nom ?? '',
            rendu: (x) => (x.qui.proprietaireId ? nomClub(s.club(x.qui.proprietaireId), { court: true }) : '–'),
          },
          fixe('min', 'Minutes', (x) => t.joueurs.get(x.qui.id)?.min ?? 0),
          fixe('b', 'Buts', (x) => t.joueurs.get(x.qui.id)?.b ?? 0),
          fixe('p', 'Passes', (x) => t.joueurs.get(x.qui.id)?.p ?? 0),
        ],
        ici().filter((x) => x.qui.enPret),
        'min:desc',
        'Aucun joueur prêté dans ces clubs.',
      ),
    contrats: () =>
      tab(
        [
          J,
          age,
          fixe(
            'valeur',
            'Valeur',
            (x) => x.qui.valeur ?? 0,
            (x) => (x.qui.valeur ? euros(x.qui.valeur) : '–'),
          ),
          fixe('min', 'Minutes', (x) => t.joueurs.get(x.qui.id)?.min ?? 0),
          {
            id: 'fin',
            nom: 'Fin de contrat',
            val: (x) => x.qui.contrat.fin,
            rendu: (x) => date(x.qui.contrat.fin.slice(0, 7)),
          },
        ],
        ici().filter((x) => x.qui.contrat && !x.qui.enPret && x.qui.contrat.fin <= ajouterJours(s.date, 365)),
        'valeur:desc',
        'Aucun contrat ne se termine dans l’année.',
      ),
    records: () => records(s, l, tous, comp.lire),
  };
  return h`${barre}${onglets(VUES_JOUEURS, vue, 'vue', 'Thèmes des joueurs')}${panneau(
    l.length
      ? h`${V[vue]()}${seuil ? h`<p class="doux">Au moins ${seuil} minutes jouées pour figurer dans ces moyennes.</p>` : ''}`
      : vide('faChartSimple', 'Aucun match joué dans ce périmètre.'),
    vue,
    'vue',
  )}`;
}
function records(s, l, tous, lire = (m) => m.cr) {
  const affiche = (m) =>
      h`<a href="${lien(`rapport/${m.id}`)}">${s.club(m.dom).court} <b>${m.score.join(' – ')}</b> ${s.club(m.ext).court}</a><small>${date(m.date, 'courte')}</small>`,
    haut = (f, n = 5) => [...l].sort((a, b) => f(b) - f(a) || (a.date < b.date ? -1 : 1)).slice(0, n),
    liste = (nom, ms) =>
      carte(nom, h`<ol class="rang-liste">${ms.map((m, i) => h`<li><i>${i + 1}</i>${affiche(m)}</li>`)}</ol>`);
  const exploits = l
    .flatMap((m) => lire(m).equipes.flatMap((e) => e.joueurs.filter((x) => x.buts >= 3).map((x) => ({ m, x }))))
    .sort((a, b) => b.x.buts - a.x.buts)
    .slice(0, 6);
  return h`<div class="trois-cartes">${liste(
    'Les plus prolifiques',
    haut((m) => m.score[0] + m.score[1]),
  )}${liste(
    'Les plus larges victoires',
    haut((m) => Math.abs(m.score[0] - m.score[1])),
  )}${carte('Triplés et plus', exploits.length ? h`<ol class="rang-liste">${exploits.map(({ m, x }) => h`<li>${s.joueur(x.id) ? ligneJoueur(s, s.joueur(x.id), { sous: date(m.date, 'courte') }) : x.nom}<b>${x.buts}</b></li>`)}</ol>` : vide('faFutbol', 'Aucun triplé pour l’instant.'))}${carte(
    'Buts selon l’âge',
    barres(
      [
        ['21 ans et moins', (a) => a <= 21],
        ['22 à 25 ans', (a) => a > 21 && a < 26],
        ['26 à 29 ans', (a) => a > 25 && a < 30],
        ['30 ans et plus', (a) => a > 29],
      ].map(([nom, f]) => ({ nom, v: tous.filter((x) => f(x.qui.age)).reduce((r, x) => r + x.b, 0) })),
      { titre: 'Buts selon l’âge', fmt: (v) => nombre(v) },
    ),
  )}</div>`;
}
