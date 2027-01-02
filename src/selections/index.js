/**
 * Le football international d'une carrière, branché sur la même journée que les clubs : ouverture, rassemblements, matchs,
 * classement mondial, fédérations, archives et sauvegarde. Sans données de sélections, tout le reste du jeu fonctionne comme
 * avant. Aucun accès à la page.
 */
import { ASSOCIATIONS, NATION } from '../donnees/configuration/associations.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { Saison } from '../saison/saison.js';
import * as ballonOr from '../carriere/recompenses/ballonOr.js';
import { forceClub } from '../carriere/force.js';
import { completer, identite, personne, vivier as vivierDe } from './viviers.js';
import * as A from './appels.js';
import * as C from './convocations.js';
import { IMPORTANCE, attendu, ordre, variation } from './classement.js';
import * as E from './editions.js';
import * as F from './federations.js';
import { noter } from './journal.js';
import * as poste from './poste.js';
import * as K from './reglages.js';

export const VERSION_SELECTIONS = 1;
/** Tout ce qui se sauvegarde ; le reste se recalcule. */
const GARDES = [
  ...[
    'points',
    'rangs',
    'reputation',
    'coachs',
    'nomsCoachs',
    'compteurCoachs',
    'bancs',
    'echecs',
    'editions',
    'archives',
  ],
  ...[
    'ligues',
    'hotes',
    'stats',
    'liens',
    'suspensions',
    'jaunes',
    'absents',
    'retraites',
    'blesses',
    'appels',
    'forces',
  ],
  ...[
    'journal',
    'attente',
    'exercice',
    'conflits',
    'poste',
    'amicaux',
    'mondiaux',
    'saisonJoueurs',
    'propositions',
    'deplacements',
    'rangsAn',
    'propositionsPoste',
    'parcours',
  ],
];
const neuf = () => ({
  ...{ points: {}, rangs: {}, reputation: {}, coachs: {}, nomsCoachs: {}, compteurCoachs: 0, bancs: {}, echecs: {} },
  ...{
    editions: {},
    archives: [],
    ligues: {},
    hotes: {},
    stats: {},
    liens: {},
    suspensions: {},
    jaunes: {},
    absents: {},
  },
  ...{ retraites: {}, blesses: [], appels: {}, forces: {}, journal: [], attente: [], exercice: null, conflits: [] },
  ...{
    poste: null,
    amicaux: {},
    mondiaux: [],
    saisonJoueurs: {},
    propositions: [],
    deplacements: [],
    rangsAn: {},
    propositionsPoste: [],
    parcours: [],
  },
});
/** L'exercice international va d'août à juillet : aucune phase finale n'est coupée en deux. */
const exerciceDu = (date) => +date.slice(0, 4) - (date.slice(5) < '08-01' ? 1 : 0);

/* ---------- Ouverture ---------- */
/**
 * `donnees` : contenu de selections.json, ou null. `etat` : ce que donnait `enregistrer`. Une ancienne carrière commence
 * aujourd'hui, sans passé inventé : les éliminatoires déjà entamées ailleurs sont remplacées par le classement mondial.
 */
export function ouvrir(m, donnees, etat = null) {
  if (!donnees) return (m.sel = null);
  if (etat?.version > VERSION_SELECTIONS) throw new Error('Cette carrière vient d’une version plus récente du jeu.');
  const S = (m.sel = {
    ...{ version: VERSION_SELECTIONS, donnees, graine: m.graine, suspendues: K.SUSPENDUES },
    ...neuf(),
    ...structuredClone(etat?.etat ?? {}),
    ...{ places: new Map(), noms: new Map(), viviers: new Map(), fiches: new Map(), index: new Map(), indexDu: null },
    ...{ parComp: new Map(), agenda: new Map() },
  });
  S.identite = (code, R) => identite(m, code, R);
  S.finMandat = (motif) => poste.finir(m, motif);
  S.horsClubs = new Map(donnees.joueurs.filter((j) => !m.joueurs.has(j[0])).map((j) => [j[0], j[3]]));
  S.appelesDepart = new Map();
  S.capesDepart = new Map();
  for (const [code, n] of Object.entries(donnees.nations))
    for (const [id, caps, buts, mondial] of n.appeles) {
      S.appelesDepart.set(id, { code, caps, mondial });
      S.capesDepart.set(id, [caps, buts, 0]);
    }
  S.saison = new Saison({
    ...{ competitions: [], stadeDe: () => null, graine: (m.graine ^ 0x5e1ec7) >>> 0, debut: '2026-07-01' },
    etat: etat?.saison ?? null,
  });
  for (const x of S.saison.autres) E.inscrire(S, x);
  if (etat) return S;
  for (const { code } of ASSOCIATIONS) {
    S.points[code] = donnees.nations[code].points;
    S.reputation[code] = Math.round(Math.max(1, Math.min(100, (donnees.nations[code].points - 700) / 13)));
  }
  S.rangs = Object.fromEntries(ordre(S.points).map((c, i) => [c, i + 1]));
  S.rangsAn = { ...S.rangs };
  S.exercice = exerciceDu(m.date);
  F.installer(m);
  /* une carrière ouverte au milieu d'une année rattrape seulement ce qui peut encore se jouer */
  if (m.date > '2026-08-01')
    S.attente = E.programme(+m.date.slice(0, 4)).filter((x) => x.le < m.date && joursEntre(x.le, m.date) < 40);
  return S;
}
export function enregistrer(m) {
  const S = m.sel;
  if (!S) return null;
  return {
    version: VERSION_SELECTIONS,
    etat: Object.fromEntries(GARDES.map((k) => [k, S[k]])),
    saison: S.saison.enregistrer(),
  };
}

/* ---------- La journée ---------- */
export const matchsDuJour = (m) => (m.sel ? m.sel.saison.aJouer(m.date) : []);
/** Match du manager humain aujourd'hui, ou null. */
export function notreMatch(m) {
  const n = m.sel?.poste?.nation;
  return n ? (matchsDuJour(m).find((x) => x.dom === n || x.ext === n) ?? null) : null;
}
/** Joue les rencontres de la date. À appeler avant de passer au lendemain. */
export function jouer(m) {
  const l = matchsDuJour(m),
    nous = notreMatch(m);
  if (nous) throw new Error('Un match international vous attend aujourd’hui.');
  for (const x of l) simuler(m, x);
  return l;
}
const importanceDe = (m, x) => {
  const e = m.sel.editions[x.comp];
  if (!e) return K.fenetreDu(x.date) ? IMPORTANCE.amical : IMPORTANCE.amicalHorsFenetre;
  const haut = /^(Quarts|Demi|Finale|Trois)/.test(x.tour);
  if (e.type === 'CDM') return haut ? IMPORTANCE.mondialFinale : IMPORTANCE.mondial;
  if (E.PHASES_FINALES.has(e.type)) return haut ? IMPORTANCE.continentalFinale : IMPORTANCE.continental;
  if (['LDN', 'CNL'].includes(e.type)) return haut ? IMPORTANCE.ligueNationsFinale : IMPORTANCE.ligueNations;
  return IMPORTANCE.qualification;
};
export function plans(m, x) {
  const e = m.sel.editions[x.comp],
    importance = !e ? 0.3 : E.PHASES_FINALES.has(e.type) ? 1 : 0.8;
  return [x.dom, x.ext].map((c) => C.plan(m, x, c, { importance }));
}
/** Résultat rapide d'une rencontre, puis toutes ses conséquences. */
export function simuler(m, x, prevus = null) {
  const [a, b] = prevus ?? plans(m, x),
    r = m.sel.saison.simuler(x, (id) => (id === x.dom ? a : b), E.regleDe(m, x));
  if (!r) return null;
  consequences(
    m,
    x,
    r.feuilles.map((l) =>
      l.map((y) => ({
        ...{ id: y.j.id, debut: y.debut, minutes: y.fin - y.debut, note: y.note, jaunes: y.jaunes, rouge: y.rouge },
        ...{ buts: y.buts, passes: y.passesD },
      })),
    ),
  );
  return r;
}
/** Compte rendu d'un match dirigé par le manager. */
export function noterMatch(m, x, cr) {
  const regle = E.regleDe(m, x);
  if (regle.tab && !cr.tab) {
    const [a, b] = regle.cumul ?? [0, 0];
    if (cr.score[0] + a === cr.score[1] + b) throw new Error('Cette rencontre doit désigner un vainqueur.');
  }
  if (!m.sel.saison.noter(x.id, cr)) return false;
  consequences(
    m,
    x,
    cr.equipes.map((e) =>
      e.joueurs.map((y) => ({
        ...{
          id: y.id,
          debut: y.debut,
          minutes: (y.fin ?? 90) - y.debut,
          note: y.note,
          jaunes: y.jaunes,
          rouge: y.rouge,
        },
        ...{ buts: y.buts ?? 0, passes: y.passesD ?? 0 },
      })),
    ),
  );
  return true;
}
function consequences(m, x, feuilles) {
  const S = m.sel,
    e = S.editions[x.comp],
    P = [S.points[x.dom], S.points[x.ext]],
    elimination = Boolean(e) && E.PHASES_FINALES.has(e.type) && !e.groupes?.[x.tour],
    v = variation(P, x.score, { importance: importanceDe(m, x), tab: x.manche ? null : x.tab, elimination });
  [x.dom, x.ext].forEach((c, i) => {
    S.points[c] = Math.round((S.points[c] + v[i]) * 100) / 100;
    /* la réputation bouge lentement : un titre compte, un amical presque pas */
    S.reputation[c] = Math.round(Math.max(1, Math.min(100, S.reputation[c] + v[i] * 0.02)) * 100) / 100;
  });
  C.apresMatch(m, x, feuilles, null, Boolean(e));
  F.apresMatch(m, x, [attendu(P[0], P[1]), attendu(P[1], P[0])]);
  A.merites(m, x, e, feuilles, P);
  if (e && P[0] && Math.abs(P[0] - P[1]) > 260) {
    const i = P[0] < P[1] ? 0 : 1;
    if (x.score[i] > x.score[1 - i] && (E.PHASES_FINALES.has(e.type) || Math.max(...P) > 1650))
      noter(m, {
        ...{
          cle: `surprise-${x.id}`,
          genre: 'surprise',
          nations: [[x.dom, x.ext][i], [x.dom, x.ext][1 - i]],
          match: x.id,
        },
        poids: E.PHASES_FINALES.has(e.type) ? 3 : 1,
        texte: `${NATION.get([x.dom, x.ext][i]).nom} bat ${NATION.get([x.dom, x.ext][1 - i]).nom} ${Math.max(...x.score)}-${Math.min(...x.score)} (${e.nom}).`,
      });
  }
}
/** Le lendemain : tirages, appels, retours, fédérations. `m.date` est déjà la nouvelle date. */
export function jour(m) {
  const S = m.sel;
  if (!S) return;
  const an = +m.date.slice(0, 4);
  for (const x of E.programme(an)) if (x.le === m.date) S.attente.push(x);
  for (const x of S.attente.splice(0)) E.creer(m, x);
  const { finies, ouvertes } = E.avancer(m);
  for (const e of ouvertes) A.annoncer(m, e);
  for (const e of finies) terminer(m, e);
  rassembler(m);
  A.amicaux(m);
  liberer(m);
  for (const b of S.blesses.splice(0)) A.blessure(m, b);
  poste.jour(m);
  const f = K.fenetreDu(ajouterJours(m.date, -1));
  /* le classement mondial se publie après chaque fenêtre et après chaque phase finale */
  if ((f && !K.fenetreDu(m.date)) || finies.some((e) => e.dates)) publierClassement(m);
  if (new Date(`${m.date}T00:00:00Z`).getUTCDay() === 1) F.suivre(m);
  if (m.date.endsWith('-08-01')) changerExercice(m);
}
function publierClassement(m) {
  const S = m.sel,
    avant = S.rangs;
  S.rangs = Object.fromEntries(ordre(S.points).map((c, i) => [c, i + 1]));
  const [un] = ordre(S.points);
  if (avant[un] !== 1)
    noter(m, {
      genre: 'premier',
      nations: [un],
      poids: 2,
      texte: `${NATION.get(un).nom} prend la tête du classement mondial.`,
    });
  const n = S.poste?.nation;
  if (n) S.poste.rangs = [...(S.poste.rangs ?? []), [m.date, S.rangs[n]]].slice(-40);
}

/* ---------- Rassemblements ---------- */
/** Force d'une liste, mesurée comme celle d'un club : onze, doublures, couverture. */
export function mesurer(m, code) {
  const a = m.sel.appels[code],
    l = (a?.liste ?? []).map((x) => personne(m, x.id)).filter((j) => j && !j.blessure);
  if (l.filter((j) => j.poste !== 'GK').length < 10 || !l.some((j) => j.poste === 'GK')) return;
  const c = m.sel.coachs[code],
    f = forceClub(
      l.map((j) => (j.exterieur ? completer(j) : j)),
      c.coach.formation,
      c.cohesion ?? 60,
    );
  m.sel.forces[code] = Math.round(f.force * 100) / 100;
}
function completerListe(m, code, ids, o) {
  if (ids.length >= C.MIN_LISTE && ids.filter((id) => personne(m, id).poste === 'GK').length >= C.GARDIENS) return ids;
  const r = [...ids];
  for (const { id } of C.selectionner(m, code, C.TAILLES.tournoi, o.comp ?? null).liste) {
    const gardiens = r.filter((x) => personne(m, x).poste === 'GK').length,
      gardien = personne(m, id).poste === 'GK';
    if (r.includes(id) || (gardien ? gardiens >= C.GARDIENS : r.length >= C.MIN_LISTE)) continue;
    r.push(id);
  }
  return r;
}
function rassembler(m) {
  const S = m.sel,
    f = K.fenetresDe(+m.date.slice(0, 4)).find((x) => x.debut === m.date);
  const appeler = (code, o) => {
    if (S.appels[code]) return;
    /* le sélectionneur humain choisit lui-même ; sans liste à temps, l'adjoint en dépose une */
    const choix = (S.poste?.nation === code && S.poste.liste) || null,
      /* un blessé ou un retraité de dernière minute sort de la liste ; elle se complète si elle devient trop courte */
      valables = choix?.filter((id) => personne(m, id) && !C.indisponible(m, personne(m, id), code, o.comp ?? null));
    C.appeler(m, code, { ...o, ids: valables?.length ? completerListe(m, code, valables, o) : null });
    mesurer(m, code);
    if (S.poste?.nation === code) S.poste.liste = null;
  };
  if (f) {
    const jouent = new Set();
    for (let d = f.debut; d <= ajouterJours(f.fin, 1); d = ajouterJours(d, 1))
      for (const x of S.saison.parDate.get(d) ?? [])
        if (!x.score && !S.editions[x.comp]?.dates) jouent.add(x.dom).add(x.ext);
    const tard = [...jouent];
    for (const code of tard) {
      const siens = [...S.agenda.get(code)].filter((d) => d >= f.debut && d <= ajouterJours(f.fin, 1)).sort();
      appeler(code, { debut: m.date, fin: siens.at(-1), objet: `Fenêtre de ${K.NOMS_FENETRES[f.nom]}` });
    }
  }
  for (const e of Object.values(S.editions))
    if (e.dates && e.participants && e.etat === 'cours' && !e.rassemblee && m.date >= ajouterJours(e.dates[0], -7)) {
      e.rassemblee = true;
      e.objectifs ??= Object.fromEntries(e.participants.map((c) => [c, F.objectifPour(m, e, c)]));
      for (const code of e.participants) {
        if (S.appels[code]) C.rentrer(m, code);
        appeler(code, { debut: m.date, fin: e.dates[1], objet: e.nom, tournoi: true, comp: e.id });
      }
    }
}
/**
 * Encore en lice : un match à jouer, ou un tour gagné dont la suite n'est pas encore connue. Les demi-finalistes restent
 * tous : il peut y avoir un match pour la troisième place.
 */
export function enLice(m, e, code) {
  const l = E.matchsDe(m, e),
    siens = l.filter((x) => x.dom === code || x.ext === code);
  if (siens.some((x) => !x.score)) return true;
  const dernier = siens.reduce((a, x) => (!a || x.date > a.date ? x : a), null);
  if (!dernier || e.groupes?.[dernier.tour]) return false;
  if (!l.some((x) => x.tour === dernier.tour && !x.score)) return false;
  return dernier.tour === 'Demi-finales' || E.vainqueurDe(m, dernier) === code;
}
/** Une équipe éliminée rentre le lendemain ; une fenêtre finie libère tout le monde. */
function liberer(m) {
  const S = m.sel;
  for (const [code, a] of Object.entries(S.appels)) {
    if (a.fin < m.date) {
      C.rentrer(m, code);
      continue;
    }
    if (!a.tournoi) continue;
    const e = S.editions[a.comp];
    if (!e || e.etat === 'fini') C.rentrer(m, code);
    else if (e.tour && !enLice(m, e, code)) C.rentrer(m, code);
    else {
      /* un blessé de longue durée quitte le groupe ; avant le premier match, il est remplacé */
      const commence = m.date > ajouterJours(e.dates[0], -C.DELAI_REMPLACEMENT);
      if (!commence)
        for (const { id } of [...a.liste]) {
          const j = personne(m, id);
          if (j?.blessure?.fin > ajouterJours(e.dates[0], 10) || S.absents[id] > ajouterJours(e.dates[0], 10))
            C.remplacer(m, code, id);
        }
    }
  }
  /* aucun joueur ne reste marqué absent sans rassemblement */
  if (m.date.endsWith('-01'))
    for (const j of m.joueurs.values())
      if (j.appel && !S.appels[j.appel.nation]?.liste.some((x) => x.id === j.id)) delete j.appel;
}

/* ---------- Fins et archives ---------- */
function terminer(m, e) {
  const S = m.sel;
  if (e.dates || ['LDN', 'CNL'].includes(e.type)) A.sacrer(m, e);
  e.resultats = E.matchsDe(m, e)
    .filter((x) => !e.groupes?.[x.tour] || e.dates)
    .map((x) => ({ date: x.date, tour: x.tour, dom: x.dom, ext: x.ext, score: x.score, tab: x.tab ?? null }));
  F.juger(m, e);
  if (e.type === 'CDM') S.mondiaux.push(A.bilanMondial(m, e));
  if (e.dates || ['LDN', 'CNL'].includes(e.type))
    S.archives.push({
      ...{ id: e.id, nom: e.nom, type: e.type, annee: e.annee, vainqueur: e.vainqueur, finaliste: e.finaliste },
      ...{ troisieme: e.troisieme ?? null, hotes: e.hotes, prix: e.prix ?? null, le: m.date },
    });
}
/**
 * Le 1er août : les feuilles de l'exercice passé quittent la sauvegarde, sauf celles des compétitions en cours. Les scores,
 * classements et palmarès restent dans les éditions et les archives.
 */
function changerExercice(m) {
  const S = m.sel,
    an = exerciceDu(m.date);
  if (S.exercice === an) return;
  S.exercice = an;
  /* les prix de la saison attendent la dernière finale de l'été, puis la nouvelle année internationale commence */
  ballonOr.consolider(m);
  S.saisonJoueurs = {};
  S.rangsAn = { ...S.rangs };
  for (const c of Object.values(S.coachs)) c.an = null;
  const garde = (x) => !x.score || (S.editions[x.comp] && S.editions[x.comp].etat !== 'fini');
  const restent = S.saison.autres
    .filter(garde)
    .map((x) => ({ ...x, brut: x.score && { resume: true, score: x.score, tab: x.tab ?? null } }));
  S.saison = new Saison({
    ...{ competitions: [], stadeDe: () => null, graine: S.saison.graine, debut: S.saison.debut },
    etat: { graine: S.saison.graine, debut: S.saison.debut, effectifs: {}, championnats: {}, autres: [] },
  });
  S.parComp = new Map();
  S.agenda = new Map();
  for (const x of restent) {
    const { score, tab } = x;
    E.ajouter(m, [Object.assign(x, { score, tab })]);
  }
  /* éditions trop anciennes pour servir encore : leur palmarès est déjà aux archives */
  for (const [id, e] of Object.entries(S.editions))
    if (e.etat === 'fini' && e.annee < an - 3) delete S.editions[id];
    else if (e.etat === 'fini' && !e.dates) delete e.resultats;
  S.suspensions = Object.fromEntries(
    Object.entries(S.suspensions).filter(([, s]) => Object.values(s).some((v) => v > 0)),
  );
  S.jaunes = {};
  S.absents = Object.fromEntries(Object.entries(S.absents).filter(([, d]) => d > m.date));
  S.conflits = S.conflits.slice(-50);
  A.retraites(m);
  /* seuls les internationaux encore actifs, ou les meilleurs de l'histoire, gardent une ligne */
  const grands = new Set(
    Object.entries(S.stats)
      .sort((a, b) => b[1][0] + 2 * b[1][1] - a[1][0] - 2 * a[1][1])
      .slice(0, 400)
      .map(([id]) => id),
  );
  for (const id of Object.keys(S.stats)) {
    const j = personne(m, id);
    if (!grands.has(id) && (!j || j.retraite || j.ancien)) {
      delete S.stats[id];
      delete S.liens[id];
    }
  }
}
export { A as appels, C as convocations, E as editions, F as federations, K as reglages, personne, poste, vivierDe };
