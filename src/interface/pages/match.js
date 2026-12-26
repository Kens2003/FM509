/**
 * Jour de match : avant, pendant et après. Le direct est la page match.html, inchangée,
 * affichée dans un cadre. L'interface la lit mais ne modifie jamais la simulation.
 */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { ABSENT, date, nombre, pluriel, ordinal } from '../noyau/format.js';
import { ecusson, drapeau, maillot, miniTerrain, trace } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  duel,
  onglets,
  ongletActif,
  panneau,
  condition,
  lienJoueur,
  forme,
  indisponible,
  statutMatch,
  filtres,
  choix,
  tableau,
  puce,
} from '../composants/elements.js';
import { bancDeMatch, versMoteur, compteRendu } from '../match/adaptateur.js';
import { controler, postesDe, inhabituel, STYLES } from '../tactique/composition.js';
import { compoCourante, compositionRapide, pointsFormation } from './tactique.js';
import { FRANCE } from '../../donnees/equipes/france.js';
import { BRESIL } from '../../donnees/equipes/bresil.js';
import { Match } from '../../moteur/match.js';
import { cadre } from './entree.js';

const NATIONS = [
  {
    nom: 'France',
    court: 'France',
    drapeau: 'FRA',
    tenue: { principale: FRANCE.couleurs.maillot, seconde: '#ffffff', motif: 'uni' },
  },
  {
    nom: 'Brésil',
    court: 'Brésil',
    drapeau: 'BRE',
    tenue: { principale: BRESIL.couleurs.maillot, seconde: '#1f7a3d', motif: 'uni' },
  },
];
const blason = (c, t) => (c.drapeau ? h`<span class="blason-nation">${drapeau(c.drapeau, t)}</span>` : ecusson(c, t));
/** Dernier compte rendu amical de cette visite : il n'appartient à aucune carrière. */
let amical = null;
/** Équipes du match amical ; l'écran du match permet d'en choisir deux autres. */
let affiche = { clubs: NATIONS, equipes: [FRANCE, BRESIL] };
const clubsDe = (equipes) =>
  equipes.map(
    (e) =>
      (!e.clubId && NATIONS.find((n) => n.nom === e.name)) || {
        nom: e.name,
        court: e.name,
        tenue: { principale: e.couleurs.maillot, seconde: e.couleurs.numero, motif: 'uni' },
        ecusson: { forme: 0, partition: 4, sigle: e.code },
      },
  );

/** Tout ce qu'il faut pour afficher une rencontre, quelle que soit son origine. */
function dossier(ctx, id) {
  const { s } = ctx;
  if (id === 'amical')
    return {
      id,
      amical: true,
      clubs: affiche.clubs,
      comp: 'Match amical',
      tour: 'Onze contre onze',
      quand: null,
      lieu: 'Terrain neutre',
      cr: amical,
      equipes: () => affiche.equipes,
    };
  const m = s?.match(id);
  if (!m) return null;
  const clubs = [s.club(m.dom), s.club(m.ext)],
    nous = m.dom === s.clubId ? 0 : m.ext === s.clubId ? 1 : -1;
  return {
    id,
    m,
    clubs,
    nous,
    comp: s.competition(m.comp).nom,
    tour: m.tour || `${ordinal(m.journee, 're')} journée`,
    quand: `${date(m.date, 'longue')}${m.heure ? `, ${m.heure}` : ''}`,
    lieu: m.neutre ? 'Terrain neutre' : clubs[0].stade ? `${clubs[0].stade.nom}, ${clubs[0].ville}` : null,
    cr: m.cr,
    tab: m.tab,
    equipes: () => {
      const de = (x) => s.joueur(x),
        n = compoCourante(s);
      if (s.equipesDuMatch) return s.equipesDuMatch(m, n);
      const a = s.compoAdverse(clubs[1 - nous].id),
        pareil = clubs[0].tenue.principale === clubs[1].tenue.principale;
      return [0, 1].map((i) =>
        versMoteur(
          clubs[i],
          i === nous ? n : a,
          de,
          i === nous ? n.consignes : undefined,
          i && pareil ? clubs[1].exterieur : null,
        ),
      );
    },
  };
}
const lienDe = (d, etape) =>
  d.amical ? lien(etape === 'match' ? 'amical' : `amical/${etape}`) : lien(`${etape}/${d.id}`);
const nomDe = (c) => (c.id ? h`<a href="${lien('club/' + c.id)}">${c.nom}</a>` : c.nom);

/* ---------- Avant ---------- */
export function jourDeMatch(ctx, id = ctx.id) {
  const { s } = ctx,
    d = dossier(ctx, id);
  if (!d) return null;
  if (d.m?.score) return (ctx.remplacer(`rapport/${id}`), { titre: 'Rapport', corps: '' });
  let raison = null,
    c = null;
  if (d.m) {
    if (d.nous < 0) return (ctx.remplacer(`rencontre/${id}`), { titre: 'Rencontre', corps: '' });
    c = compoCourante(s);
    const { erreurs } = controler(c, (x) => s.joueur(x), indisponible);
    raison = erreurs[0] || (d.m.date !== s.date ? `Le coup d’envoi est prévu le ${date(d.m.date)}.` : null);
  }
  const camp = (x, i) =>
    h`<div class="jm-club jm-${i ? 'ext' : 'dom'}">${blason(x, x.drapeau ? 132 : 128)}<h2>${nomDe(x)}</h2>${d.m && forme(s.forme(x.id))}</div>`;
  const corps = h`<section class="jour-match"><svg class="jm-courbe" viewBox="0 0 1200 360" preserveAspectRatio="none" aria-hidden="true"><path d="M0 210Q600 380 1200 150V360H0Z" fill="var(--orange)"/><path d="M0 188Q600 358 1200 128" fill="none" stroke="var(--orange)" stroke-width="2"/></svg><p class="jm-comp">${icone('faTrophy')}${d.comp} · ${d.tour}${d.m && statutMatch(d.m)}</p><div class="jm-duel">${camp(d.clubs[0], 0)}<span class="jm-contre" aria-hidden="true">–</span>${camp(d.clubs[1], 1)}</div><p class="jm-infos">${[d.quand, d.lieu].filter(Boolean).map((x) => h`<span>${x}</span>`)}</p><footer>${d.m ? h`${bouton('Voir la composition', { action: 'voirCompo', icone: 'faShirt' })}${bouton('Préparer le match', { href: lien(`tactique?match=${id}`), icone: 'faChessBoard' })}` : ''}${bouton('Entrer sur le terrain', { href: lienDe(d, 'direct'), genre: 'fort grand', icone: 'faPlay', raison })}${d.m ? bouton('Résultat rapide', { action: 'simuler', icone: 'faForwardFast', genre: 'discret', raison }) : ''}</footer></section>${d.m ? avantMatch(ctx, d, c) : ''}`;
  return {
    titre: `${d.clubs[0].court} – ${d.clubs[1].court}`,
    plein: !s,
    entete: h`<h1 class="invisible" tabindex="-1">${d.clubs[0].nom} contre ${d.clubs[1].nom}</h1>`,
    corps: s ? corps : cadre('Match amical', corps),
    actions: {
      composer: async () => {
        await ctx.agir('compo', compositionRapide(s, c));
        ctx.redessiner();
      },
      voirCompo: () => document.querySelector('#composition')?.scrollIntoView({ behavior: 'smooth' }),
      simuler: async () => {
        const f = ctx.fenetre({
          titre: 'Match en cours',
          cls: 'patienter',
          boutons: [],
          corps: h`<div class="attente"><i class="rotor"></i><p>Veuillez patienter…</p></div>`,
        });
        const eq = d.equipes(),
          m = new Match(crypto.getRandomValues(new Uint32Array(1))[0], eq);
        while (m.phase !== 'end') {
          for (let k = 0; k < 900 && m.phase !== 'end'; k++) m.step();
          await new Promise((r) => setTimeout(r));
          if (!document.querySelector('.patienter')) return;
        }
        await ctx.agir('resultat', { id, cr: compteRendu(m, eq) });
        ctx.remplacer(`final/${id}?rapide=1`);
        await f;
      },
    },
  };
}
function avantMatch(ctx, d, c) {
  const { s } = ctx,
    adv = d.clubs[1 - d.nous],
    de = (id) => s.joueur(id),
    { avis } = controler(c, de, indisponible),
    postes = postesDe(c),
    cl = s.classement(d.m.comp)?.find((x) => x.clubId === adv.id),
    cles = s.meilleurs('note', { clubId: adv.id, n: 3 }),
    [a, b] = [s.statsClub(s.clubId), s.statsClub(adv.id)],
    f = b && Object.entries(b.formations).sort((x, y) => y[1] - x[1])[0]?.[0];
  return h`<div class="grille" id="composition"><div class="c8">${carte(
    'Votre composition',
    h`<div class="compo-avant">${miniTerrain(pointsFormation(c.formation, c, s), { titre: `Composition en ${c.formation}`, cls: 'moyen' })}<div><ol class="feuille">${c.xi.map(
      (id, i) => {
        const j = de(id);
        return h`<li><abbr title="Poste">${postes[i].poste}</abbr>${j ? h`${maillot(s.monClub.tenue, j.numero, { taille: 26 })}${lienJoueur(j)}${inhabituel(j, postes[i].poste) && h`<span class="ton-moyen" title="Poste inhabituel">${icone('faTriangleExclamation')}</span>`}${s.suitLaSante && condition(j)}` : h`<span class="ton-mauvais">Place vide</span>`}</li>`;
      },
    )}</ol></div><div><h3>Banc</h3><ul class="feuille">${bancDeMatch(c, de).map(
      (j) => h`<li><abbr>${j.poste}</abbr>${lienJoueur(j, j.court)}${s.suitLaSante && condition(j)}</li>`,
    )}</ul></div></div>${avis.length > 0 && h`<p class="alerte">${icone('faTriangleExclamation')}${pluriel(avis.length, 'joueur')} hors poste habituel. Le match peut se jouer.</p>`}<p class="doux">Consignes : ${STYLES[c.consignes.style]?.nom ?? 'personnalisées'}. En match, les onze titulaires se répartissent selon l’organisation en 4-2-3-1.</p><div class="rang">${c.xi.includes(null) ? bouton('Composition rapide', { action: 'composer', icone: 'faWandMagicSparkles' }) : ''}${bouton('Modifier la tactique', { href: lien(`tactique?match=${d.id}`), icone: 'faChessBoard' })}${bouton('Confirmer la composition', { href: lienDe(d, 'direct'), genre: 'fort', icone: 'faCheck', raison: d.m.date !== s.date ? `Le coup d’envoi est prévu le ${date(d.m.date)}.` : c.xi.includes(null) ? 'Une place reste vide.' : controler(c, de, indisponible).erreurs[0] })}</div>`,
    { ic: 'faShirt', sous: c.formation },
  )}</div>
  <div class="c4">${carte('L’adversaire', h`<div class="adversaire">${ecusson(adv, 54)}<div><b>${nomDe(adv)}</b><p>${cl?.mj ? `${ordinal(cl.place, 'er')}, ${pluriel(cl.pts, 'point')}` : s.competition(adv.comp)?.nom}</p>${forme(s.forme(adv.id))}</div></div><h3>Joueurs clés</h3>${cles.length ? h`<ul class="simple">${cles.map((x) => h`<li>${maillot(adv.tenue, x.j.numero, { taille: 26 })}${lienJoueur(x.j)}<small>${x.j.poste}</small><b class="note">${nombre(x.v, 2)}</b></li>`)}</ul>` : h`<p class="doux">Aucune note cette saison.</p>`}<h3>Formation habituelle</h3><p>${f || ABSENT}</p>${a && b && h`<h3>Par match</h3>${duel('Buts marqués', a.bp / a.mj, b.bp / b.mj, { dec: 1 })}${duel('Buts encaissés', a.bc / a.mj, b.bc / b.mj, { dec: 1 })}${duel('Tirs', a.tirs / a.mj, b.tirs / b.mj, { dec: 1 })}`}`, { ic: 'faBinoculars' })}</div></div>`;
}

/* ---------- Pendant ---------- */
const STATS = [
  ['Possession', 'possession', { suffixe: ' %' }],
  ['Tirs', 'tirs'],
  ['Tirs cadrés', 'cadres'],
  ['Buts attendus', 'xg', { dec: 2 }],
  ['Passes', 'passes'],
  ['Passes réussies', 'reussies'],
  ['Corners', 'corners'],
  ['Hors-jeu', 'horsJeu'],
  ['Fautes', 'fautes'],
  ['Cartons jaunes', 'jaunes'],
  ['Cartons rouges', 'rouges'],
];
const barresStats = (e) =>
  h`<div class="duels">${STATS.filter(([, k]) => e[0].stats[k] !== null && e[0].stats[k] !== undefined).map(([n, k, o]) => duel(n, e[0].stats[k], e[1].stats[k], o))}</div>`;
const FAITS = {
  goal: 'faFutbol',
  yellow: 'faSquare',
  red: 'faSquare',
  sub: 'faRightLeft',
  injury: 'faKitMedical',
  half: 'faFlag',
  end: 'faFlagCheckered',
};
const NOMS_FAITS = {
  goal: 'But',
  yellow: 'Carton jaune',
  red: 'Carton rouge',
  sub: 'Remplacement',
  injury: 'Blessure',
  half: 'Mi-temps',
  end: 'Fin du match',
};
const fil = (cr, clubs, types) => {
  const l = cr.faits.filter((x) => !types || types.includes(x.type));
  return l.length
    ? h`<ol class="faits">${l.map((x) => h`<li class="${x.type} ${x.camp === 0 ? 'dom' : x.camp === 1 ? 'ext' : 'centre'}"><time>${x.min}′</time><i title="${NOMS_FAITS[x.type] || ''}">${icone(FAITS[x.type] || 'faCircle')}</i><span>${x.camp >= 0 && h`<small>${clubs[x.camp].court}</small>`}${x.texte}</span></li>`)}</ol>`
    : vide('faListUl', 'Aucun fait marquant.');
};
const enJeu = (m, clubs) =>
  h`<div class="deux-listes">${m.T.map((t, i) => h`<div><h3>${clubs[i].court}</h3><ul class="feuille">${t.ps.map((p) => h`<li>${maillot(clubs[i].tenue, p.num, { taille: 24 })}<span>${p.name}</span></li>`)}</ul><small class="doux">${pluriel(t.subs, 'remplacement')}</small></div>`)}</div>`;

export function direct(ctx, id = ctx.id) {
  const d = dossier(ctx, id);
  if (!d) return null;
  if (d.m && (d.m.score || d.nous < 0 || d.m.date !== ctx.s.date))
    return (ctx.remplacer(d.m.score ? `rapport/${id}` : `rencontre/${id}`), { titre: 'Match', corps: '' });
  let ecran = null,
    ouvert = null,
    minuterie,
    equipes;
  try {
    equipes = d.equipes();
  } catch (e) {
    ctx.avis(e.message, 'mauvais');
    return (ctx.remplacer(`match/${id}`), { titre: 'Match', corps: '' });
  }
  const noms = () =>
    h`${blason(d.clubs[0], 26)}<b>${d.clubs[0].court}</b> – <b>${d.clubs[1].court}</b>${blason(d.clubs[1], 26)}`;
  /** Deux autres équipes ont été choisies sur l'écran du match amical. */
  function choisies(nouvelles) {
    equipes = nouvelles;
    affiche = { clubs: clubsDe(nouvelles), equipes: nouvelles };
    amical = null;
    d.clubs = affiche.clubs;
    document.querySelector('.direct-noms').innerHTML = noms();
    maj();
  }
  const lire = () => compteRendu(ecran.match, equipes);
  function maj() {
    const p = document.querySelector('.direct-panneau');
    if (!p || !ouvert || !ecran) return;
    const y = p.scrollTop;
    p.innerHTML =
      ouvert === 'stats'
        ? h`<header><h2>Statistiques</h2><button type="button" class="btn-ic" data-a="fermer" aria-label="Fermer">${icone('faXmark')}</button></header><div class="duel-noms"><b>${d.clubs[0].court}</b><b>${d.clubs[1].court}</b></div>${barresStats(lire().equipes)}`
        : h`<header><h2>Tactique</h2><button type="button" class="btn-ic" data-a="fermer" aria-label="Fermer">${icone('faXmark')}</button></header><p class="doux">Joueurs actuellement sur le terrain. Les remplacements sont gérés par le staff.</p>${enJeu(ecran.match, d.clubs)}`;
    p.scrollTop = y;
  }
  const basculer = (nom) => {
    ouvert = ouvert === nom ? null : nom;
    const z = document.querySelector('.direct');
    z.classList.toggle('avec-panneau', Boolean(ouvert));
    z.querySelectorAll('[aria-expanded]').forEach((b) =>
      b.setAttribute('aria-expanded', String(b.dataset.a === ouvert)),
    );
    maj();
  };
  async function mitemps() {
    const cr = lire();
    let vue = 'resume';
    const vues = {
      resume: () => fil(cr, d.clubs, ['goal', 'yellow', 'red', 'sub', 'injury']),
      stats: () => barresStats(cr.equipes),
      compo: () => enJeu(ecran.match, d.clubs),
    };
    const tetes = () =>
      h`<div class="segments">${[
        ['resume', 'Résumé'],
        ['stats', 'Statistiques'],
        ['compo', 'Tactique'],
      ].map(
        ([k, n]) => h`<button type="button" data-vue="${k}" aria-pressed="${k === vue}">${n}</button>`,
      )}</div><div class="mt-corps">${vues[vue]()}</div>`;
    await ctx.fenetre({
      titre: 'Mi-temps',
      large: true,
      cls: 'mitemps',
      corps: h`${score(d, cr, 56)}<div class="mt">${tetes()}</div>`,
      boutons: [{ id: 'oui', nom: 'Reprendre le match', genre: 'fort' }],
      monter: (el) =>
        el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-vue]');
          if (!b) return;
          vue = b.dataset.vue;
          el.querySelector('.mt').innerHTML = tetes();
          el.querySelector(`[data-vue=${vue}]`).focus();
        }),
    });
    ecran?.reprendre();
    document.querySelector('.direct iframe')?.focus();
  }
  async function fin() {
    const cr = lire();
    if (d.amical) amical = cr;
    else await ctx.agir('resultat', { id, cr });
    ctx.remplacer(lienDe(d, 'final'));
  }
  return {
    titre: `${d.clubs[0].court} – ${d.clubs[1].court}, en direct`,
    plein: true,
    corps: h`<div class="direct"><h1 class="invisible" tabindex="-1">Match en direct</h1><iframe title="Match en direct" src="match.html"></iframe><aside class="direct-panneau" aria-label="Informations du match"></aside><footer class="direct-barre">${bouton('Quitter', { action: 'quitterMatch', icone: 'faArrowLeft', genre: 'discret' })}<span class="direct-noms">${noms()}</span>${bouton('Statistiques', { action: 'stats', icone: 'faChartSimple', attrs: { 'aria-expanded': 'false' } })}${bouton('Tactique', { action: 'tactique', icone: 'faChessBoard', attrs: { 'aria-expanded': 'false' } })}</footer></div>`,
    actions: {
      stats: () => basculer('stats'),
      tactique: () => basculer('tactique'),
      fermer: () => basculer(ouvert),
      quitterMatch: async () => {
        const joue = ecran?.commence && ecran.match.phase !== 'end';
        if (joue) {
          ecran.suspendre();
          if (
            !(await ctx.confirmer({
              titre: 'Quitter le match',
              texte: 'Le match en cours sera perdu. Aucun résultat ne sera enregistré.',
              oui: 'Quitter',
              non: 'Continuer à jouer',
              danger: true,
            }))
          )
            return ecran?.reprendre();
        }
        ctx.remplacer(lienDe(d, 'match'));
      },
    },
    monter() {
      window.fm509Match = {
        equipes,
        choisies: d.amical ? choisies : null,
        suivi: { mitemps, fin },
        pret: (e) => {
          ecran = e;
          maj();
        },
      };
      minuterie = setInterval(maj, 1000);
    },
    quitter() {
      clearInterval(minuterie);
      ecran = null;
      delete window.fm509Match;
    },
  };
}

/* ---------- Après ---------- */
const buteurs = (cr, i) => cr.buts.filter((b) => b.camp === i);
function score(d, cr, t = 88) {
  return h`<div class="tableau-score"><div>${blason(d.clubs[0], t)}<b>${nomDe(d.clubs[0])}</b></div><strong>${cr.score[0]}<i>–</i>${cr.score[1]}${d.tab && h`<small>${d.tab.join(' – ')} aux tirs au but</small>`}</strong><div>${blason(d.clubs[1], t)}<b>${nomDe(d.clubs[1])}</b></div></div>`;
}
const listeButs = (ctx, d, cr) =>
  h`<div class="liste-buts">${[0, 1].map((i) => h`<ul>${buteurs(cr, i).map((b) => h`<li>${icone('faFutbol')}${ctx.s?.joueur(b.id) ? lienJoueur(ctx.s.joueur(b.id), b.nom) : b.nom} <small>${b.min}′${b.pen ? ' (pen.)' : ''}${b.csc ? ' (c.s.c.)' : ''}</small></li>`)}</ul>`)}</div>`;

export function final(ctx, id = ctx.id) {
  const { s } = ctx,
    d = dossier(ctx, id);
  if (!d) return null;
  const cr = d.cr;
  if (!cr) return (ctx.remplacer(lienDe(d, 'match')), { titre: 'Match', corps: '' });
  const r = d.m && s.issue(d.m, s.clubId),
    titre = r === 'V' && d.m.comp && s.competition(d.m.comp).type === 'coupe' && d.m.tour === 'Finale',
    cl = d.m && s.classement(d.m.comp)?.find((x) => x.clubId === s.clubId);
  const corps = h`<section class="final ${r === 'V' ? 'victoire' : ''}">${trace()}<p class="jm-comp">${d.comp} · ${d.tour}</p><h1 tabindex="-1">${r ? { V: 'Victoire', N: 'Match nul', D: 'Défaite' }[r] : 'Score final'}</h1>${score(d, cr, d.amical ? 84 : 96)}${listeButs(ctx, d, cr)}${cl && h`<p class="final-cl">${s.monClub.nom} est ${cl.place}${cl.place === 1 ? 'er' : 'e'} avec ${pluriel(cl.pts, 'point')}.</p>`}<footer>${bouton('Rapport complet', { href: lienDe(d, 'rapport'), icone: 'faFileLines' })}${titre ? bouton('Célébrer', { href: lien('celebration/titre'), icone: 'faTrophy' }) : ''}${d.amical ? h`${bouton('Rejouer', { href: lienDe(d, 'direct'), icone: 'faRotateLeft' })}${bouton('Terminer', { href: s ? lien('quartier') : '#/', genre: 'fort' })}` : bouton('Continuer', { href: lien('quartier'), genre: 'fort', icone: 'faForward' })}</footer></section><div class="grille"><div class="c6">${carte('Faits marquants', fil(cr, d.clubs, ['goal', 'yellow', 'red', 'injury']), { ic: 'faListUl' })}</div><div class="c6">${carte('Statistiques', barresStats(cr.equipes), { ic: 'faChartSimple' })}</div></div>`;
  return { titre: 'Score final', plein: !s, entete: brutVide, corps: s ? corps : cadre('Match amical', corps) };
}
const brutVide = h``;

const ONGLETS = [
  ['ensemble', 'Vue d’ensemble'],
  ['joueurs', 'Joueurs'],
  ['stats', 'Statistiques'],
  ['faits', 'Événements'],
];
export function rapport(ctx, id = ctx.id) {
  const { s } = ctx,
    d = dossier(ctx, id);
  if (!d) return null;
  const cr = d.cr;
  if (!cr) return (ctx.remplacer(lienDe(d, 'match')), { titre: 'Match', corps: '' });
  const o = ongletActif(ctx, ONGLETS),
    j = (x, texte) => (s?.joueur(x.id) ? lienJoueur(s.joueur(x.id), texte || x.nom) : texte || x.nom);
  const lignes = cr.equipes.flatMap((e, camp) => e.joueurs.map((x) => ({ ...x, camp })));
  const min = (x) => Math.max(0, (x.fin ?? 90) - x.debut);
  const n = (v) => (v === null || v === undefined ? h`<span class="doux">–</span>` : v);
  const vues = {
    ensemble: () =>
      h`<div class="grille"><div class="c7">${carte('Déroulement', fil(cr, d.clubs, ['goal', 'red', 'half', 'end']))}${carte('Résumé', h`<p>${resume(d, cr)}</p>`)}</div><div class="c5">${cr.homme && carte('Joueur du match', h`<div class="homme">${maillot(d.clubs[cr.homme.camp].tenue, lignes.find((x) => x.nom === cr.homme.nom && x.camp === cr.homme.camp)?.num, { taille: 84 })}<div><b>${j(cr.homme)}</b><p>${d.clubs[cr.homme.camp].nom}</p><strong>${nombre(cr.homme.note, 1)}</strong></div></div>`)}${carte('Formations', h`<div class="deux-listes">${[0, 1].map((i) => h`<div><h3>${d.clubs[i].court}</h3><p class="gros-texte">${cr.formations?.[i] || ABSENT}</p></div>`)}</div>`)}</div></div>`,
    joueurs: () =>
      h`${filtres(
        choix(
          'camp',
          [
            ['', 'Les deux'],
            ['0', d.clubs[0].court],
            ['1', d.clubs[1].court],
          ],
          ctx.q.camp,
          'Équipe',
        ),
      )}${tableau(
        ctx,
        [
          {
            id: 'nom',
            nom: 'Joueur',
            cls: 'fige',
            val: (x) => x.nom,
            rendu: (x) =>
              h`<span class="qui">${maillot(d.clubs[x.camp].tenue, x.num, { taille: 30 })}<span>${j(x)}</span></span>`,
          },
          { id: 'club', nom: 'Équipe', val: (x) => x.camp, rendu: (x) => d.clubs[x.camp].court },
          { id: 'min', nom: 'Minutes', num: true, val: min, rendu: min },
          { id: 'buts', nom: 'Buts', num: true, val: (x) => x.buts, rendu: (x) => x.buts },
          { id: 'pd', nom: 'Passes d.', num: true, val: (x) => x.passesD, rendu: (x) => x.passesD },
          { id: 'tirs', nom: 'Tirs', num: true, val: (x) => x.tirs, rendu: (x) => n(x.tirs) },
          {
            id: 'passes',
            nom: 'Passes',
            num: true,
            val: (x) => x.passes,
            rendu: (x) => (x.passes === null ? n(null) : `${x.reussies}/${x.passes}`),
          },
          {
            id: 'cartons',
            nom: 'Cartons',
            val: (x) => x.jaunes + (x.rouge ? 5 : 0),
            rendu: (x) =>
              h`${x.jaunes ? h`<i class="carton jaune" title="Carton jaune"></i>` : ''}${x.rouge ? h`<i class="carton rouge" title="Carton rouge"></i>` : ''}`,
          },
          {
            id: 'note',
            nom: 'Note',
            num: true,
            val: (x) => x.note,
            rendu: (x) => h`<b class="note">${nombre(x.note, 1)}</b>`,
          },
        ],
        lignes.filter((x) => !ctx.q.camp || x.camp === +ctx.q.camp),
        { defaut: 'note:desc', legende: 'Notes des joueurs' },
      )}`,
    stats: () =>
      carte(
        null,
        h`<div class="duel-noms"><b>${d.clubs[0].nom}</b><b>${d.clubs[1].nom}</b></div>${barresStats(cr.equipes)}`,
      ),
    faits: () =>
      carte(
        null,
        h`${filtres(
          choix(
            'fait',
            [
              ['', 'Tous'],
              ['goal', 'Buts'],
              ['yellow', 'Cartons jaunes'],
              ['red', 'Cartons rouges'],
              ['sub', 'Remplacements'],
              ['injury', 'Blessures'],
            ],
            ctx.q.fait,
            'Événement',
          ),
        )}${fil(cr, d.clubs, ctx.q.fait ? [ctx.q.fait] : null)}`,
      ),
  };
  const corps = h`<header class="rapport-tete">${trace()}<p class="jm-comp">${d.comp} · ${d.tour}${d.quand && h` · ${d.quand}`}${d.amical ? '' : puce('Terminé')}</p>${score(d, cr, 72)}${listeButs(ctx, d, cr)}</header>${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`;
  return {
    titre: 'Rapport de match',
    plein: !s,
    fil: d.m
      ? [
          ['Calendrier', 'calendrier'],
          [d.comp, `journee/${d.m.comp}/${d.m.journee}`],
        ]
      : null,
    entete: h`<h1 class="invisible" tabindex="-1">Rapport : ${d.clubs[0].nom} ${cr.score.join(' – ')} ${d.clubs[1].nom}</h1>`,
    corps: s ? corps : cadre('Match amical', corps, { retour: '#/amical/final' }),
  };
}
/** Résumé composé uniquement avec les chiffres du compte rendu. */
function resume(d, cr) {
  const [a, b] = cr.score,
    g = a >= b ? 0 : 1,
    e = cr.equipes,
    N = (i) => d.clubs[i].nom;
  const debut =
    a === b
      ? `${N(0)} et ${N(1)} se quittent sur un score de ${a} à ${b}.`
      : `${N(g)} l’emporte ${Math.max(a, b)} à ${Math.min(a, b)} face à ${N(1 - g)}.`;
  const p = e[0].stats.possession >= e[1].stats.possession ? 0 : 1;
  return `${debut} ${N(p)} a eu le ballon ${e[p].stats.possession} % du temps. Tirs : ${e[0].stats.tirs} pour ${N(0)}, ${e[1].stats.tirs} pour ${N(1)}.`;
}

/** Match amical France – Brésil, depuis le menu ou une carrière. */
export const pageAmical = (ctx) => ({ direct, final, rapport })[ctx.id]?.(ctx, 'amical') ?? jourDeMatch(ctx, 'amical');
