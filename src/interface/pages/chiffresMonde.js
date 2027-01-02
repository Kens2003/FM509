/**
 * Statistiques de toute l'Europe, puis des sélections. Un joueur transféré garde un seul total ; chaque filtre ne compte que
 * les matchs qui y répondent. Une mesure que le jeu n'a pas consignée est dite non disponible.
 */
import { h } from '../noyau/html.js';
import { nombre } from '../noyau/format.js';
import {
  choix,
  filtres,
  lienJoueur,
  ligneJoueur,
  nomClub,
  onglets,
  ongletActif,
  tableau,
} from '../composants/elements.js';
import { equipes, joueurs } from './chiffresLigue.js';

const QUI = [
    ['joueurs', 'Joueurs'],
    ['clubs', 'Clubs'],
  ],
  AGES = [
    ['', 'Tous'],
    ['21', '21 ans et moins'],
    ['23', '23 ans et moins'],
    ['30+', '30 ans et plus'],
  ],
  LIGNES = [
    ['', 'Tous'],
    ['GK', 'Gardiens'],
    ['DEF', 'Défenseurs'],
    ['MIL', 'Milieux'],
    ['ATT', 'Attaquants'],
  ],
  LIGNE = {
    ...{ G: 'GK', DD: 'DEF', DC: 'DEF', DG: 'DEF', MDC: 'MIL', MC: 'MIL', MD: 'MIL', MG: 'MIL', MOC: 'MIL' },
    ...{ AD: 'ATT', AG: 'ATT', BU: 'ATT' },
  };
const agePermis = (age, q) => !q || (q === '30+' ? age >= 30 : age <= +q);

export function europe(ctx) {
  const { s, q } = ctx,
    vue = ongletActif(ctx, QUI, 'qui'),
    saisons = s.saisonsArchivees ?? [],
    passee = saisons.find((a) => a.saison === q.saison),
    championnats = s.competitions.filter((c) => c.type === 'championnat'),
    toutes = s.competitions.filter(
      (c) => (!q.pays || c.pays === q.pays) && (!q.division || String(c.niveau) === q.division),
    ),
    /* sans choix, les championnats seuls : les coupes et l'Europe s'ajoutent sur demande */
    comps = q.comp
      ? toutes.filter((c) => c.id === q.comp)
      : toutes.filter((c) => q.genre === 'tout' || c.type === 'championnat'),
    ids = new Set(comps.map((c) => c.id)),
    clubs = [...new Set(championnats.filter((c) => !q.pays || c.pays === q.pays).flatMap((c) => c.clubs))]
      .map((id) => s.club(id))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    retenir = (x) =>
      (!q.club || (x.clubId ?? x.qui.clubId) === q.club) &&
      (!q.nat || x.qui.nationalite === q.nat) &&
      agePermis(x.qui.age, q.age) &&
      (!q.ligne || LIGNE[x.qui.poste] === q.ligne),
    nationalites = [...new Set(s.joueurs.map((j) => j.nationalite).filter(Boolean))],
    barre = h`${filtres(
      choix('saison', [['', s.saison], ...saisons.map((a) => [a.saison, a.saison])], q.saison, 'Saison'),
      choix('pays', [['', 'Tous'], ...s.pays.map((p) => [p.id, p.nom])], q.pays, 'Pays'),
      choix(
        'division',
        [
          ['', 'Toutes'],
          ['1', 'Première'],
          ['2', 'Deuxième'],
        ],
        q.division,
        'Division',
      ),
      choix(
        'genre',
        [
          ['', 'Championnats'],
          ['tout', 'Toutes compétitions'],
        ],
        q.genre,
        'Matchs',
      ),
      choix('comp', [['', 'Toutes'], ...toutes.map((c) => [c.id, c.nom])], q.comp, 'Compétition'),
    )}${
      vue === 'joueurs'
        ? filtres(
            choix('club', [['', 'Tous'], ...clubs.map((c) => [c.id, c.nom])], q.club, 'Club'),
            choix(
              'nat',
              [
                ['', 'Toutes'],
                ...nationalites.map((n) => [n, s.nomPays(n)]).sort((a, b) => a[1].localeCompare(b[1], 'fr')),
              ],
              q.nat,
              'Nationalité',
            ),
            choix('age', AGES, q.age, 'Âge'),
            choix('ligne', LIGNES, q.ligne, 'Poste'),
          )
        : ''
    }`,
    perimetre = {
      ...{ id: `europe-${[...ids].join('.')}`, clubs: comps.flatMap((c) => c.clubs), lire: s.lireMatch },
      ...{ dedans: (m) => ids.has(m.comp), retenir },
    };
  const corps = passee
    ? vue === 'joueurs'
      ? archives(ctx, passee, ids, retenir)
      : archivesClubs(ctx, passee, ids)
    : (vue === 'joueurs' ? joueurs : equipes)(ctx, perimetre);
  return h`${onglets(QUI, vue, 'qui', 'Joueurs ou clubs')}${barre}${corps}`;
}
const indisponible = h`<span class="doux" title="Non disponible pour une saison archivée">Non disponible</span>`;
/** Totaux individuels d'une saison terminée, tels qu'ils ont été archivés. */
function archives(ctx, a, ids, retenir) {
  const { s } = ctx,
    l = Object.entries(a.joueurs).flatMap(([id, lignes]) => {
      const qui = s.joueur(id),
        siennes = lignes.filter((x) => ids.has(x[1]));
      if (!qui || !siennes.length) return [];
      const t = { id, qui, clubId: siennes[0][0], m: 0, min: 0, b: 0, p: 0 };
      for (const x of siennes) {
        t.m += x[2];
        t.min += x[3];
        t.b += x[4];
        t.p += x[5];
      }
      return retenir(t) ? [t] : [];
    }),
    n = (id, nom, f, dec = 0) => ({ id, nom, num: true, val: f, rendu: (x) => nombre(f(x), dec) });
  return tableau(
    ctx,
    [
      {
        ...{ id: 'joueur', nom: 'Joueur', cls: 'fige', val: (x) => x.qui.nom },
        rendu: (x) => ligneJoueur(s, x.qui, { sous: s.club(x.clubId)?.court ?? '' }),
      },
      ...[n('b', 'Buts', (x) => x.b), n('p', 'Passes', (x) => x.p), n('bp', 'Total', (x) => x.b + x.p)],
      n('moy', 'Total par 90 min', (x) => (90 * (x.b + x.p)) / Math.max(90, x.min), 2),
      ...[n('m', 'Matchs', (x) => x.m), n('min', 'Minutes', (x) => x.min)],
      { id: 'tirs', nom: 'Tirs', rendu: () => indisponible },
    ],
    l,
    { defaut: 'b:desc', cleTri: 'tri_a', limite: 25, legende: `Saison ${a.saison}` },
  );
}
function archivesClubs(ctx, a, ids) {
  const { s } = ctx,
    l = Object.entries(a.classements)
      .filter(([ligue]) => ids.has(ligue))
      .flatMap(([, t]) => t.map(([id, pts, v, n, d, bp, bc]) => ({ id, pts, mj: v + n + d, bp, bc }))),
    c = (id, nom, f) => ({ id, nom, num: true, val: f, rendu: (x) => nombre(f(x), 2) });
  return tableau(
    ctx,
    [
      {
        id: 'club',
        nom: 'Club',
        cls: 'fige',
        val: (x) => s.club(x.id)?.nom ?? '',
        rendu: (x) => nomClub(s.club(x.id)),
      },
      c('pts', 'Points par match', (x) => x.pts / x.mj),
      c('bp', 'Marqués par match', (x) => x.bp / x.mj),
      c('bc', 'Encaissés par match', (x) => x.bc / x.mj),
      { id: 'poss', nom: 'Possession', rendu: () => indisponible },
    ],
    l,
    { defaut: 'pts:desc', cleTri: 'tri_ac', limite: 25, legende: `Clubs, saison ${a.saison}` },
  );
}

/** Internationaux : totaux de carrière avec leur pays, jamais mélangés à ceux des clubs. */
export function nations(ctx) {
  const { s, q } = ctx,
    zones = s.international.zones,
    l = s.international
      .records()
      .filter((x) => (!q.zone || s.club(x.nation).zone === q.zone) && (!q.pays || x.nation === q.pays)),
    n = (id, nom, f, dec = 0) => ({
      id,
      nom,
      num: true,
      val: f,
      rendu: (x) => (f(x) === null ? 'Non disponible' : nombre(f(x), dec)),
    });
  return h`${filtres(
    choix('zone', [['', 'Monde entier'], ...Object.entries(zones)], q.zone, 'Confédération'),
    choix(
      'pays',
      [
        ['', 'Toutes'],
        ...[...new Set(s.international.records().map((x) => x.nation))]
          .map((c) => [c, s.club(c).nom])
          .sort((a, b) => a[1].localeCompare(b[1], 'fr')),
      ],
      q.pays,
      'Sélection',
    ),
  )}${tableau(
    ctx,
    [
      {
        id: 'joueur',
        nom: 'Joueur',
        cls: 'fige',
        val: (x) => x.nom,
        rendu: (x) => (x.j ? lienJoueur(x.j, x.nom) : x.nom),
      },
      { id: 'nation', nom: 'Sélection', val: (x) => s.club(x.nation).nom, rendu: (x) => nomClub(s.club(x.nation)) },
      n('sel', 'Sélections', (x) => x.selections),
      n('buts', 'Buts', (x) => x.buts),
      n('passes', 'Passes', (x) => x.passes),
      n('moy', 'Buts par match', (x) => x.buts / Math.max(1, x.selections), 2),
    ],
    l,
    { defaut: 'buts:desc', cleTri: 'tri_n', limite: 25, legende: 'Internationaux' },
  )}`;
}
