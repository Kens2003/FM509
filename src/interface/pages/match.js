/**
 * Jour de match : avant, pendant et après. Le direct est la page match.html, inchangée,
 * affichée dans un cadre. L'interface la lit mais ne modifie jamais la simulation.
 */
import { appliquerDelta } from '../../tactique/coach.js';
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { ABSENT, date, nombre, pluriel, ordinal, majuscule } from '../noyau/format.js';
import { direBut } from '../noyau/buts.js';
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
import { faitDeLaSaison, faitDuMatch, poidsDuMatch } from '../composants/actions.js';
import { bancDeMatch, compteRendu, creerMatch } from '../match/adaptateur.js';
import { changements } from '../match/changements.js';
import { styleAttaque, styleDefense } from '../../tactique/styles.js';
import { controler, postesDe, inhabituel } from '../tactique/composition.js';
import { compoDuMatch, compositionRapide, pointsFormation } from './tactique.js';
import { FRANCE } from '../../donnees/equipes/france.js';
import { BRESIL } from '../../donnees/equipes/bresil.js';
import { matchsDuJour } from './quartier.js';
import { cadre } from './entree.js';
import { resultatRapide } from './rapide.js';
import { preferences, regler } from '../noyau/preferences.js';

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
/**
 * Matchs hors carrière de cette visite : équipes, réglages et dernier compte rendu. Ils n'appartiennent à aucune
 * sauvegarde. L'écran du match amical permet de choisir deux autres équipes.
 */
const libres = {
  amical: { page: 'amical', comp: 'Match amical', clubs: NATIONS, equipes: [FRANCE, BRESIL], nous: -1, cr: null },
  test: null,
};
export const preparerTest = (x) => (libres.test = { page: 'match-test', comp: 'Match test', cr: null, ...x });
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
  if (id in libres) {
    const l = libres[id];
    return (
      l && {
        ...{ id, amical: true, page: l.page, clubs: l.clubs, nous: l.nous, comp: l.comp, tour: 'Onze contre onze' },
        ...{ quand: null, lieu: 'Terrain neutre', cr: l.cr, regle: l.regle, graine: l.graine, rejouer: l.rejouer },
        equipes: () => l.equipes,
      }
    );
  }
  const m = s?.match(id);
  if (!m) return null;
  const clubs = [s.club(m.dom), s.club(m.ext)],
    nous = m.dom === s.equipeId ? 0 : m.ext === s.equipeId ? 1 : -1;
  return {
    id,
    m,
    clubs,
    nous,
    comp: s.competition(m.comp).nom,
    rivalite: Boolean(s.estRival?.(m.dom, m.ext)),
    tour: m.tour || `${ordinal(m.journee, 're')} journée`,
    quand: `${date(m.date, 'longue')}${m.heure ? `, ${m.heure}` : ''}`,
    lieu: m.neutre ? 'Terrain neutre' : clubs[0].stade ? `${clubs[0].stade.nom}, ${clubs[0].ville}` : null,
    cr: m.cr,
    tab: m.tab,
    regle: s.regleDuMatch?.(m) ?? {},
    equipes: () => s.equipesDuMatch(m, compoDuMatch(s, m)),
  };
}
const lienDe = (d, etape) =>
  d.amical ? lien(etape === 'match' ? d.page : `${d.page}/${etape}`) : lien(`${etape}/${d.id}`);
const nomDe = (c) => (c.id ? h`<a href="${lien((c.nation ? 'selections/' : 'club/') + c.id)}">${c.nom}</a>` : c.nom);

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
    c = compoDuMatch(s, d.m);
    const { erreurs } = controler(c, (x) => s.joueur(x), indisponible);
    raison = erreurs[0] || (d.m.date !== s.date ? `Le coup d’envoi est prévu le ${date(d.m.date)}.` : null);
  }
  const camp = (x, i) =>
    h`<div class="jm-club jm-${i ? 'ext' : 'dom'}">${blason(x, x.drapeau ? 132 : 128)}<h2>${nomDe(x)}</h2>${d.m && forme(s.forme(x.id))}</div>`;
  const corps = h`<section class="jour-match"><svg class="jm-courbe" viewBox="0 0 1200 360" preserveAspectRatio="none" aria-hidden="true"><path d="M0 210Q600 380 1200 150V360H0Z" fill="var(--orange)"/><path d="M0 188Q600 358 1200 128" fill="none" stroke="var(--orange)" stroke-width="2"/></svg><p class="jm-comp">${icone('faTrophy')}${d.comp} · ${d.tour}${d.m && statutMatch(d.m)}${d.rivalite && puce('Rivalité', 'alerte')}</p><div class="jm-duel">${camp(d.clubs[0], 0)}<span class="jm-contre" aria-hidden="true">–</span>${camp(d.clubs[1], 1)}</div><p class="jm-infos">${[d.quand, d.lieu].filter(Boolean).map((x) => h`<span>${x}</span>`)}</p><footer>${d.m ? h`${bouton('Voir la composition', { action: 'voirCompo', icone: 'faShirt' })}${bouton('Préparer le match', { href: lien(`tactique?match=${id}`), icone: 'faChessBoard' })}` : ''}${bouton('Entrer sur le terrain', { href: lienDe(d, 'direct'), genre: 'fort grand', icone: 'faPlay', raison })}${d.m ? bouton('Résultat rapide', { action: 'simuler', icone: 'faForwardFast', genre: 'discret', raison }) : ''}</footer></section>${d.m ? avantMatch(ctx, d, c) : ''}`;
  return {
    titre: `${d.clubs[0].court} – ${d.clubs[1].court}`,
    plein: !s,
    entete: h`<h1 class="invisible" tabindex="-1">${d.clubs[0].nom} contre ${d.clubs[1].nom}</h1>`,
    corps: s ? corps : cadre(d.comp, corps),
    actions: {
      composer: async () => {
        const n = compositionRapide(s, c);
        await ctx.agir(...(s.planMatch?.matchId === id ? ['planMatch', { matchId: id, compo: n }] : ['compo', n]));
        ctx.redessiner();
      },
      suggestion: async (b) => {
        const x = s.rapportAdverse(d.clubs[1 - d.nous].id).suggestions.find((y) => y.id === b.dataset.id);
        if (!x) return;
        if (avantSuggestion?.matchId !== id) avantSuggestion = { matchId: id, plan: s.planMatch };
        await ctx.agir('planMatch', {
          matchId: id,
          compo: { ...structuredClone(c), consignes: appliquerDelta(c.consignes, x.delta) },
        });
        ctx.avis('Consigne appliquée pour ce match');
        ctx.redessiner();
      },
      annulerSuggestion: async () => {
        if (avantSuggestion?.matchId !== id) return;
        await ctx.agir('planMatch', avantSuggestion.plan);
        avantSuggestion = null;
        ctx.redessiner();
      },
      voirCompo: () => document.querySelector('#composition')?.scrollIntoView({ behavior: 'smooth' }),
      simuler: () => resultatRapide(ctx, d, id),
    },
  };
}
/** Le plan d'avant la dernière suggestion appliquée, pour pouvoir revenir en arrière. */
let avantSuggestion = null;
/** Rapport de l'analyste : faits, tendances, inconnues et réglages proposés. */
function analyste(s, d, adv) {
  if (!s.rapportAdverse || d.nous < 0) return '';
  const r = s.rapportAdverse(adv.id),
    liste = (titre, l) =>
      l.length ? h`<h3>${titre}</h3><ul class="simple">${l.map((x) => h`<li>${x}</li>`)}</ul>` : '';
  return carte(
    'Rapport de l’analyste',
    h`${liste('Faits', r.faits)}${liste('Tendances', r.tendances)}${liste('Inconnu', r.inconnues)}${r.suggestions.length ? h`<div class="rang">${r.suggestions.map((x) => bouton(x.texte, { action: 'suggestion', id: x.id, genre: 'petit' }))}${avantSuggestion?.matchId === d.id ? bouton('Annuler', { action: 'annulerSuggestion', genre: 'petit discret', icone: 'faRotateLeft' }) : ''}</div>` : ''}`,
    { ic: 'faMagnifyingGlass', sous: `Fiabilité ${r.fiabilite}` },
  );
}
function avantMatch(ctx, d, c) {
  const { s } = ctx,
    adv = d.clubs[1 - d.nous],
    de = (id) => s.joueur(id),
    { avis } = controler(c, de, indisponible),
    postes = postesDe(c),
    cl = s.classement(d.m.comp)?.find((x) => x.clubId === adv.id),
    cles = s.meilleurs('decisif', { clubId: adv.id, n: 3 }),
    [a, b] = [s.statsClub(s.equipeId), s.statsClub(adv.id)],
    f = b && Object.entries(b.formations).sort((x, y) => y[1] - x[1])[0]?.[0];
  return h`<div class="grille" id="composition"><div class="c8">${carte(
    'Votre composition',
    h`<div class="compo-avant">${miniTerrain(pointsFormation(c.formation, c, s), { titre: `Composition en ${c.formation}`, cls: 'moyen' })}<div><ol class="feuille">${c.xi.map(
      (id, i) => {
        const j = de(id);
        return h`<li><abbr title="Poste">${postes[i].poste}</abbr>${j ? h`${maillot(s.monEquipe.tenue, j.numero, { taille: 26 })}${lienJoueur(j)}${inhabituel(j, postes[i]) && h`<span class="ton-moyen" title="Poste inhabituel">${icone('faTriangleExclamation')}</span>`}${s.suitLaSante && condition(j)}` : h`<span class="ton-mauvais">Place vide</span>`}</li>`;
      },
    )}</ol></div><div><h3>Banc</h3><ul class="feuille">${bancDeMatch(c, de).map(
      (j) => h`<li><abbr>${j.poste}</abbr>${lienJoueur(j, j.court)}${s.suitLaSante && condition(j)}</li>`,
    )}</ul></div></div>${avis.length > 0 && h`<p class="alerte">${icone('faTriangleExclamation')}${pluriel(avis.length, 'joueur')} hors poste habituel. Le match peut se jouer.</p>`}<p class="doux">Avec le ballon : ${styleAttaque(c.consignes).nom}. Sans le ballon : ${styleDefense(c.consignes).nom}.</p><div class="rang">${c.xi.includes(null) ? bouton('Composition rapide', { action: 'composer', icone: 'faWandMagicSparkles' }) : ''}${bouton('Modifier la tactique', { href: lien(`tactique?match=${d.id}`), icone: 'faChessBoard' })}${bouton('Confirmer la composition', { href: lienDe(d, 'direct'), genre: 'fort', icone: 'faCheck', raison: d.m.date !== s.date ? `Le coup d’envoi est prévu le ${date(d.m.date)}.` : c.xi.includes(null) ? 'Une place reste vide.' : controler(c, de, indisponible).erreurs[0] })}</div>`,
    { ic: 'faShirt', sous: c.formation },
  )}</div>
  <div class="c4">${carte('L’adversaire', h`<div class="adversaire">${ecusson(adv, 54)}<div><b>${nomDe(adv)}</b><p>${cl?.mj ? `${ordinal(cl.place, 'er')}, ${pluriel(cl.pts, 'point')}` : (s.competition(adv.comp)?.nom ?? '')}</p>${forme(s.forme(adv.id))}</div></div><h3>Joueurs clés</h3>${cles.length ? h`<ul class="simple">${cles.map((x) => h`<li>${maillot(adv.tenue, x.j.numero, { taille: 26 })}${lienJoueur(x.j)}<small>${x.j.poste}</small><small>${faitDeLaSaison(x)}</small></li>`)}</ul>` : h`<p class="doux">Personne ne s’est encore signalé.</p>`}<h3>Formation habituelle</h3><p>${f || ABSENT}</p>${a && b && h`<h3>Par match</h3>${duel('Buts marqués', a.bp / a.mj, b.bp / b.mj, { dec: 1 })}${duel('Buts encaissés', a.bc / a.mj, b.bc / b.mj, { dec: 1 })}${duel('Tirs', a.tirs / a.mj, b.tirs / b.mj, { dec: 1 })}`}`, { ic: 'faBinoculars' })}${analyste(s, d, adv)}</div></div>`;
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
  eclair: 'faWandMagicSparkles',
  var: 'faVideo',
  ligne: 'faShieldHalved',
  filet: 'faBullseye',
  poteau: 'faBullseye',
  yellow: 'faSquare',
  red: 'faSquare',
  sub: 'faRightLeft',
  injury: 'faKitMedical',
  forme: 'faChessBoard',
  tab: 'faBullseye',
  tir: 'faBullseye',
  half: 'faFlag',
  end: 'faFlagCheckered',
};
const NOMS_FAITS = {
  goal: 'But',
  eclair: 'Inspiration',
  var: 'Vidéo',
  ligne: 'Sauvé sur la ligne',
  filet: 'Petit filet extérieur',
  poteau: 'Montant touché',
  yellow: 'Carton jaune',
  red: 'Carton rouge',
  sub: 'Remplacement',
  injury: 'Blessure',
  forme: 'Changement de système',
  tab: 'Tirs au but',
  tir: 'Tir au but',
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
  h`<div class="deux-listes">${m.T.map((t, i) => h`<div><h3>${clubs[i].court}</h3><ul class="feuille">${t.ps.map((p) => h`<li>${maillot(clubs[i].tenue, p.num, { taille: 24 })}<span>${p.name}</span></li>`)}</ul><small class="doux">${pluriel(t.subs, 'remplacement')}${t.formations.length > 0 && h` · ${t.formations.map((f) => (f.min ? `${f.formation} (${f.min}′)` : f.formation)).join(', ')}`}</small></div>`)}</div>`;

export function direct(ctx, id = ctx.id) {
  const d = dossier(ctx, id);
  if (!d) return null;
  if (d.m && (d.m.score || d.nous < 0 || d.m.date !== ctx.s.date))
    return (ctx.remplacer(d.m.score ? `rapport/${id}` : `rencontre/${id}`), { titre: 'Match', corps: '' });
  let ecran = null,
    ouvert = null,
    minuterie,
    equipes,
    volet = null,
    aReprendre = false;
  const options = () => ({ regle: d.regle, cle: [id] });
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
    d.clubs = clubsDe(nouvelles);
    Object.assign(libres.amical, { clubs: d.clubs, equipes: nouvelles, cr: null });
    document.querySelector('.direct-noms').innerHTML = noms();
    maj();
  }
  const lire = () => compteRendu(ecran.match, equipes);
  function maj() {
    const p = document.querySelector('.direct-panneau');
    if (!p || !ouvert || !ecran) return;
    /* le panneau des changements garde les choix en cours : il ne se redessine pas tout seul */
    if (ouvert === 'tactique' && d.nous >= 0 && equipes[d.nous].places) return (volet ??= ouvrirChangements(p));
    const y = p.scrollTop;
    p.innerHTML =
      ouvert === 'stats'
        ? h`<header><h2>Statistiques</h2><button type="button" class="btn-ic" data-a="fermer" aria-label="Fermer">${icone('faXmark')}</button></header><div class="duel-noms"><b>${d.clubs[0].court}</b><b>${d.clubs[1].court}</b></div>${barresStats(lire().equipes)}`
        : h`<header><h2>Tactique</h2><button type="button" class="btn-ic" data-a="fermer" aria-label="Fermer">${icone('faXmark')}</button></header><p class="doux">Joueurs actuellement sur le terrain. Les remplacements sont gérés par le staff.</p>${enJeu(ecran.match, d.clubs)}`;
    p.scrollTop = y;
  }
  const ouvrirChangements = (p) =>
    changements(p, {
      ...{ match: ecran.match, camp: d.nous, tenue: d.clubs[d.nous].tenue, avis: ctx.avis },
      fermer: () => basculer('tactique'),
    });
  const basculer = (nom) => {
    ouvert = ouvert === nom ? null : nom;
    volet = null;
    /* choisir un remplaçant demande du temps : le match attend, puis repart s'il jouait */
    if (d.nous >= 0 && ecran?.commence) {
      if (ouvert === 'tactique') {
        aReprendre ||= ecran.enCours;
        ecran.suspendre();
      } else if (aReprendre) {
        aReprendre = false;
        ecran.reprendre();
      }
    }
    const z = document.querySelector('.direct');
    z.classList.toggle('avec-panneau', Boolean(ouvert));
    z.querySelectorAll('[aria-expanded]').forEach((b) =>
      b.setAttribute('aria-expanded', String(b.dataset.a === ouvert)),
    );
    maj();
  };
  async function mitemps(periode = 1) {
    const cr = lire();
    let vue = 'resume';
    const vues = {
      resume: () => fil(cr, d.clubs, ['goal', 'yellow', 'red', 'sub', 'injury', 'forme']),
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
    const suite = await ctx.fenetre({
      titre: ['Mi-temps', 'Prolongation à jouer', 'Mi-temps de la prolongation'][periode - 1],
      large: true,
      cls: 'mitemps',
      corps: h`${score(d, cr, 56)}<div class="mt">${tetes()}</div>`,
      boutons: [
        ...(d.nous >= 0 ? [{ id: 'changer', nom: 'Faire des changements' }] : []),
        { id: 'oui', nom: 'Reprendre le match', genre: 'fort' },
      ],
      monter: (el) =>
        el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-vue]');
          if (!b) return;
          vue = b.dataset.vue;
          el.querySelector('.mt').innerHTML = tetes();
          el.querySelector(`[data-vue=${vue}]`).focus();
        }),
    });
    if (!ecran) return;
    if (suite === 'changer') {
      /* les changements faits à la pause ne coûtent aucun arrêt ; fermer le panneau relance le match */
      aReprendre = true;
      if (ouvert !== 'tactique') basculer('tactique');
      return;
    }
    ecran.reprendre();
    document.querySelector('.direct iframe')?.focus();
  }
  async function fin() {
    const cr = lire();
    if (d.amical) libres[id].cr = cr;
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
      validerChangements: () => volet?.valider(),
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
    clavier(e) {
      if (e.key !== 'Escape' || !ouvert) return false;
      basculer(ouvert);
      return true;
    },
    monter() {
      window.fm509Match = {
        equipes,
        choisies: id === 'amical' ? choisies : null,
        suivi: {
          ...{ mitemps, fin, graine: d.graine },
          vitesse: { depart: Number(preferences.vitesseMatch), retenir: (v) => regler('vitesseMatch', String(v)) },
          creer: (g, eq, ordres = []) => creerMatch(g, eq, { ...options(), ordres }),
        },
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
  return h`<div class="tableau-score"><div>${blason(d.clubs[0], t)}<b>${nomDe(d.clubs[0])}</b></div><strong>${cr.score[0]}<i>–</i>${cr.score[1]}${(d.tab ?? cr.tab) && h`<small>${(d.tab ?? cr.tab).join(' – ')} aux tirs au but</small>`}${cr.prolongation && !(d.tab ?? cr.tab) && h`<small>Après prolongation</small>`}</strong><div>${blason(d.clubs[1], t)}<b>${nomDe(d.clubs[1])}</b></div></div>`;
}
const listeButs = (ctx, d, cr) =>
  h`<div class="liste-buts">${[0, 1].map((i) => h`<ul>${buteurs(cr, i).map((b) => h`<li>${icone('faFutbol')}${ctx.s?.joueur(b.id) ? lienJoueur(ctx.s.joueur(b.id), b.nom) : b.nom} <small>${b.min}′${b.pen ? ' (pen.)' : ''}${b.csc ? ' (c.s.c.)' : ''}</small>${direBut(b) && h`<small class="but-detail">${majuscule(direBut(b))}</small>`}</li>`)}</ul>`)}</div>`;

export function final(ctx, id = ctx.id) {
  const { s } = ctx,
    d = dossier(ctx, id);
  if (!d) return null;
  const cr = d.cr;
  /* un match d'une saison internationale passée ne garde que son score */
  if (!cr && d.m?.score)
    return {
      titre: `${d.clubs[0].nom} ${d.m.score.join('–')} ${d.clubs[1].nom}`,
      corps: vide('faFileLines', 'Le détail de ce match n’est plus conservé.'),
    };
  if (!cr) return (ctx.remplacer(lienDe(d, 'match')), { titre: 'Match', corps: '' });
  const r = d.m && s.issue(d.m, s.equipeId),
    titre = r === 'V' && d.m.comp && s.competition(d.m.comp).type === 'coupe' && d.m.tour === 'Finale',
    cl = d.m && s.classement(d.m.comp)?.find((x) => x.clubId === s.equipeId);
  const corps = h`<section class="final ${r === 'V' ? 'victoire' : ''}">${trace()}<p class="jm-comp">${d.comp} · ${d.tour}</p><h1 tabindex="-1">${r ? { V: 'Victoire', N: 'Match nul', D: 'Défaite' }[r] : 'Score final'}</h1>${score(d, cr, d.amical ? 84 : 96)}${listeButs(ctx, d, cr)}${cl && h`<p class="final-cl">${s.monEquipe.nom} est ${cl.place}${cl.place === 1 ? 'er' : 'e'} avec ${pluriel(cl.pts, 'point')}.</p>`}<footer>${bouton('Rapport complet', { href: lienDe(d, 'rapport'), icone: 'faFileLines' })}${titre ? bouton('Célébrer', { href: lien('celebration/titre'), icone: 'faTrophy' }) : ''}${d.amical ? h`${d.rejouer ? h`${bouton('Rejouer le même match', { action: 'memeMatch', icone: 'faRotateLeft' })}${bouton('Rejouer autrement', { action: 'autreMatch', icone: 'faDice' })}${bouton('Changer les équipes', { href: lienDe(d, 'match'), icone: 'faSliders' })}` : bouton('Rejouer', { href: lienDe(d, 'direct'), icone: 'faRotateLeft' })}${bouton('Terminer', { href: s ? lien('quartier') : '#/', genre: 'fort' })}` : bouton('Continuer', { href: lien('quartier'), genre: 'fort', icone: 'faForward' })}</footer></section><div class="grille"><div class="c6">${carte('Faits marquants', fil(cr, d.clubs, ['goal', 'yellow', 'red', 'injury']), { ic: 'faListUl' })}</div><div class="c6">${carte('Statistiques', barresStats(cr.equipes), { ic: 'faChartSimple' })}</div></div>${s?.monde && d.m?.date === s.date ? matchsDuJour(s, { sauf: d.m.id }) : ''}`;
  return {
    ...{ titre: 'Score final', plein: !s, entete: brutVide, corps: s ? corps : cadre(d.comp, corps) },
    actions: { memeMatch: () => d.rejouer(false), autreMatch: () => d.rejouer(true) },
  };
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
  const min = (x) => Math.max(0, (x.fin ?? (cr.prolongation ? 120 : 90)) - x.debut);
  const n = (v) => (v === null || v === undefined ? h`<span class="doux">–</span>` : v);
  const vues = {
    ensemble: () =>
      h`<div class="grille"><div class="c7">${carte('Déroulement', fil(cr, d.clubs, ['goal', 'eclair', 'ligne', 'red', 'half', 'end']))}${carte('Résumé', h`<p>${resume(d, cr)}</p>`)}</div><div class="c5">${cr.homme && carte('Joueur du match', h`<div class="homme">${maillot(d.clubs[cr.homme.camp].tenue, lignes.find((x) => x.nom === cr.homme.nom && x.camp === cr.homme.camp)?.num, { taille: 84 })}<div><b>${j(cr.homme)}</b><p>${d.clubs[cr.homme.camp].nom}</p><strong class="fait">${faitDuMatch(lignes.find((x) => x.nom === cr.homme.nom && x.camp === cr.homme.camp) ?? { debut: 0, buts: 0, passesD: 0 }, 3)}</strong></div></div>`)}${carte('Formations', h`<div class="deux-listes">${[0, 1].map((i) => h`<div><h3>${d.clubs[i].court}</h3><p class="gros-texte">${cr.formations?.[i] || ABSENT}</p>${cr.faits.filter((x) => x.type === 'forme' && x.camp === i).map((x) => h`<small>${x.min}′ : ${x.texte}</small>`)}</div>`)}</div>`)}</div></div>`,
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
            id: 'fait',
            nom: 'À retenir',
            titre: 'Ce qu’il a fait de plus parlant à son poste',
            val: poidsDuMatch,
            rendu: (x) => faitDuMatch(x),
          },
        ],
        lignes.filter((x) => !ctx.q.camp || x.camp === +ctx.q.camp),
        { defaut: 'fait:desc', legende: 'Joueurs de la rencontre' },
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
    corps: s ? corps : cadre(d.comp, corps, { retour: `#/${d.page}/final` }),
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
export const pageAmical = (ctx) => matchLibre(ctx, 'amical') ?? jourDeMatch(ctx, 'amical');
/** Étapes d'un match hors carrière. Sans match préparé, retour à sa première page. */
export function matchLibre(ctx, id) {
  const page = { direct, final, rapport }[ctx.id];
  if (page && !libres[id]) return (ctx.remplacer('#/match-test'), { titre: 'Match test', corps: '' });
  return page?.(ctx, id) ?? null;
}
