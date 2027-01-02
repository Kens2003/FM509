/** Les chiffres de la saison : le club dirigé, puis toute sa compétition. Uniquement des matchs joués. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { ajouterJours, date, nombre, pluriel, signe } from '../noyau/format.js';
import { ecusson, maillot, miniTerrain } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  chiffre,
  choix,
  filtres,
  lienJoueur,
  ligneJoueur,
  riche,
  onglets,
  ongletActif,
} from '../composants/elements.js';
import { courbe, barres, repartition } from '../composants/graphiques.js';
import { equipes, joueurs } from './chiffresLigue.js';
import { europe, nations } from './chiffresMonde.js';
import { FORMATIONS } from '../tactique/formations.js';
import { affecter } from '../tactique/composition.js';

const ONGLETS = [
  ['club', 'Mon club'],
  ['equipes', 'Équipes'],
  ['joueurs', 'Joueurs'],
  ['europe', 'Europe'],
  ['nations', 'Sélections'],
];
export function chiffres(ctx) {
  const { s, q } = ctx,
    c = s.monClub,
    titre = 'Les chiffres de la saison';
  const large = ONGLETS.slice(c ? 0 : 3).filter(([id]) => id !== 'nations' || s.international),
    vaste = ongletActif(ctx, large);
  if (['europe', 'nations'].includes(vaste) && s.matchs.length)
    return { titre, corps: h`${onglets(large, vaste)}${vaste === 'europe' ? europe(ctx) : nations(ctx)}` };
  if (!c)
    return {
      titre,
      corps: vide(
        'faChartLine',
        'Vous n’avez pas encore de club.',
        null,
        'Vos statistiques commenceront au premier match.',
      ),
    };
  const o = vaste;
  if (o !== 'club') {
    const l = s.competitionsDe(c.id),
      comp = l.find((x) => x.id === q.comp) ?? l.find((x) => x.type === 'championnat') ?? l[0],
      quelle = choix(
        'comp',
        l.map((x) => [x.id, x.nom]),
        comp?.id,
        'Compétition',
      );
    return {
      titre,
      corps: h`${onglets(large, o)}${comp ? (o === 'equipes' ? equipes : joueurs)(ctx, comp, quelle) : vide('faChartSimple', 'Aucune compétition.')}`,
    };
  }
  const comp = q.comp || undefined,
    debut = q.periode ? ajouterJours(s.date, -Number(q.periode)) : undefined,
    opt = { comp, debut },
    st = s.statsClub(c.id, opt),
    comps = s.competitionsDe(c.id);
  const F = filtres(
    choix('comp', [['', 'Toutes'], ...comps.map((x) => [x.id, x.nom])], q.comp, 'Compétition'),
    choix(
      'periode',
      [
        ['', 'Toute la saison'],
        ['30', '30 derniers jours'],
        ['90', '90 derniers jours'],
      ],
      q.periode,
      'Période',
    ),
  );
  if (!st)
    return {
      titre,
      corps: h`${onglets(large, o)}${s.resultats(c.id).length ? F : ''}${vide('faChartLine', s.resultats(c.id).length ? 'Aucun match dans ce périmètre.' : 'Aucun match joué cette saison.', bouton('Voir le calendrier', { href: lien('calendrier') }))}`,
    };
  const l = s.resultats(c.id).filter((m) => (!comp || m.comp === comp) && (!debut || m.date >= debut)),
    i = (m) => (m.dom === c.id ? 0 : 1),
    dom = s.statsClub(c.id, { ...opt, lieu: 'dom' }),
    ext = s.statsClub(c.id, { ...opt, lieu: 'ext' }),
    ligue = comps.find((x) => x.type === 'championnat'),
    formes = Object.entries(st.formations).sort((a, b) => b[1] - a[1]),
    f = formes[0]?.[0];
  /* Place après chaque journée de championnat. */
  const jours = [
      ...new Set(
        s
          .resultats(c.id)
          .filter((m) => m.comp === ligue?.id)
          .map((m) => m.journee),
      ),
    ].sort((a, b) => a - b),
    places = jours.map((j) => s.classement(ligue.id, { journee: j }).find((x) => x.clubId === c.id).place);
  const bilan = (x, nom) =>
    x &&
    h`<div class="dom-ext"><h3>${nom}</h3>${repartition(
      [
        { nom: 'Victoires', v: x.v, cls: 'p-vert' },
        { nom: 'Nuls', v: x.n, cls: 'p-gris' },
        { nom: 'Défaites', v: x.d, cls: 'p-rouge' },
      ],
      { titre: nom },
    )}<p class="doux">Par match : ${nombre(x.bp / x.mj, 2)} marqués, ${nombre(x.bc / x.mj, 2)} encaissés</p></div>`;
  /* Les plus utilisés viennent des minutes réellement jouées dans le périmètre. */
  const minutes = new Map();
  for (const m of l)
    for (const x of m.cr.equipes[i(m)].joueurs)
      minutes.set(x.id, (minutes.get(x.id) || 0) + Math.max(0, (x.fin ?? 90) - x.debut));
  const utiles = [...minutes]
      .sort((a, b) => b[1] - a[1])
      .map(([id, v]) => ({ j: s.joueur(id), v }))
      .filter((x) => x.j?.clubId === c.id),
    onze =
      f &&
      affecter(
        utiles.slice(0, 16).map((x) => x.j),
        FORMATIONS[f].postes,
        (j) => minutes.get(j.id) / 12,
      ).map((id) => s.joueur(id));
  const leaders = (nom, cle, dec, ic) => {
    const r = new Map();
    for (const m of l)
      for (const x of m.cr.equipes[i(m)].joueurs) {
        const y = r.get(x.id) || { n: 0, v: 0 };
        y.n++;
        y.v += cle === 'buts' ? x.buts : cle === 'passes' ? x.passesD : Math.max(0, (x.fin ?? 90) - x.debut);
        r.set(x.id, y);
      }
    const t = [...r]
      .map(([id, y]) => ({ j: s.joueur(id), v: y.v, n: y.n }))
      .filter((x) => x.j?.clubId === c.id && x.v > 0)
      .sort((a, b) => b.v - a.v || a.n - b.n)
      .slice(0, 5);
    if (!t.length) return carte(nom, vide('faChartSimple', 'Rien à afficher.'), { ic });
    return carte(
      nom,
      h`<div class="premier" data-joueur="${t[0].j.id}">${maillot(c.tenue, t[0].j.numero, { taille: 68 })}<div>${lienJoueur(t[0].j)}<small>${t[0].j.poste} · ${pluriel(t[0].n, 'match', 'matchs')}</small></div><strong>${nombre(t[0].v, dec)}</strong></div><ol class="rang-liste" start="2">${t.slice(1).map((x, k) => h`<li><i>${k + 2}</i>${lienJoueur(x.j)}<small>${pluriel(x.n, 'match', 'matchs')}</small><b>${nombre(x.v, dec)}</b></li>`)}</ol>`,
      { ic },
    );
  };
  const etiq = l.map((m) => date(m.date, 'courte'));
  let bp = 0,
    bc = 0;
  const cumul = l.map((m) => [(bp += m.score[i(m)]), (bc += m.score[1 - i(m)])]);
  return {
    titre,
    entete: h`<header class="page-tete chiffres-tete"><div>${ecusson(c, 56)}<div><h1 tabindex="-1">${titre}</h1><p class="doux">${c.nom} · Saison ${s.saison}</p></div></div>${F}</header>`,
    corps: h`${onglets(large, o)}<div class="chiffres quatre vedettes">${chiffre('Points par match', (3 * st.v + st.n) / st.mj, { dec: 2, anime: true, ton: 'accent', sous: `${st.v} V, ${st.n} N, ${st.d} D` })}${chiffre('Buts marqués', st.bp, { anime: true, sous: `${nombre(st.bp / st.mj, 2)} par match` })}${chiffre('Buts encaissés', st.bc, { anime: true, sous: `${nombre(st.bc / st.mj, 2)} par match` })}${chiffre('Matchs sans but encaissé', st.inviole, { anime: true, sous: `sur ${st.mj} joués` })}</div>
    <div class="grille"><div class="c6">${carte(
      'Place au classement',
      places.length > 1
        ? courbe(
            jours.map((j) => `J${j}`),
            [{ nom: 'Place', valeurs: places }],
            {
              titre: 'Place après chaque journée',
              inverse: true,
              min: 1,
              max: ligue.clubs.length,
              fmt: (v) => nombre(v),
            },
          )
        : vide('faChartLine', 'Au moins deux journées sont nécessaires.'),
      { sous: `${ligue?.nom}, toute la saison` },
    )}</div><div class="c6">${carte(
      'Buts cumulés',
      courbe(
        etiq,
        [
          { nom: 'Marqués', valeurs: cumul.map((x) => x[0]) },
          { nom: 'Encaissés', valeurs: cumul.map((x) => x[1]) },
        ],
        { titre: 'Buts cumulés au fil des matchs', min: 0 },
      ),
      { sous: `Différence : ${signe(st.bp - st.bc)}` },
    )}</div></div>
    <div class="trois-cartes">${leaders('Buteurs', 'buts', 0, 'faFutbol')}${leaders('Passeurs', 'passes', 0, 'faShareNodes')}${leaders('Temps de jeu', 'minutes', 0, 'faStopwatch')}</div>
    <div class="grille"><div class="c4">${carte(
      'Onze le plus utilisé',
      f
        ? h`${miniTerrain(
            FORMATIONS[f].postes.map((p, k) => ({ x: p.x, y: p.y, r: 4.6, fort: true, texte: onze[k]?.numero })),
            { titre: `Onze le plus utilisé en ${f}`, cls: 'moyen' },
          )}<ol class="onze">${onze.map((j) => j && h`<li><b>${j.numero}</b>${lienJoueur(j, j.court)}</li>`)}</ol>`
        : vide('faChessBoard', 'Non disponible.'),
      { sous: f && `${f}, selon les minutes jouées` },
    )}</div>
    <div class="c4">${carte('Domicile et extérieur', h`${bilan(dom, 'À domicile')}${bilan(ext, 'À l’extérieur')}`)}${carte(
      'Formations',
      barres(
        formes.map(([nom, v], k) => ({ nom, v, fort: !k, texte: `${v} match${v > 1 ? 's' : ''}` })),
        { titre: 'Formations utilisées' },
      ),
    )}${carte('Jeu', h`<dl class="fiche"><div><dt>Possession moyenne</dt><dd>${st.possession} %</dd></div><div><dt>Tirs par match</dt><dd>${nombre(st.tirs / st.mj, 1)}</dd></div><div><dt>Tirs cadrés par match</dt><dd>${nombre(st.cadres / st.mj, 1)}</dd></div><div><dt>Buts pour cent tirs</dt><dd>${nombre((100 * st.bp) / Math.max(1, st.tirs), 1)}</dd></div><div><dt>Passes réussies</dt><dd>${nombre((100 * st.reussies) / Math.max(1, st.passes))} %</dd></div></dl>`)}</div>
    <div class="c4">${carte('Les plus utilisés', h`<ol class="rang-liste">${utiles.slice(0, 5).map((x, k) => h`<li><i>${k + 1}</i>${ligneJoueur(s, x.j, { taille: 26 })}<b>${nombre(x.v)} min</b></li>`)}</ol>`)}${s.conseils.length ? carte('Conseils du staff', h`<ul class="conseils simples">${s.conseils.slice(0, 3).map((x) => h`<li>${icone(x.ic)}<div><b>${x.titre}</b><p>${riche(s, x.texte)}</p></div></li>`)}</ul>`) : ''}</div></div>`,
  };
}
