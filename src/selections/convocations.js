/**
 * Convocations et matchs des sélections : liste équilibrée, absences en club, plan de match, fatigue, blessures, cartons et
 * statistiques. Un appelé garde sa fiche et son contrat ; seul son agenda change. Aucun accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';
import { moyennes } from '../donnees/services/calculMoyenne.js';
import { generateur } from '../donnees/services/hasard.js';
import * as J from '../carriere/joueurs.js';
import { preparer } from '../tactique/coach.js';
import { familiarite } from '../tactique/onze.js';
import { completer, eligibilite, estExterieur, lienDe, personne, vivier } from './viviers.js';

/** Listes : vingt-trois pour une fenêtre, vingt-six pour une phase finale, trois gardiens dans les deux cas. */
export const TAILLES = { fenetre: 23, tournoi: 26 };
export const MIN_LISTE = 23;
export const GARDIENS = 3;
/** Un remplacement médical reste possible jusqu'à la veille du premier match. */
export const DELAI_REMPLACEMENT = 1;
const borner = (v, a, b) => Math.max(a, Math.min(b, v));
/** Rôles à couvrir avant toute autre considération : [place du terrain, nombre]. */
const ROLES = [
  ['DC', 4],
  ['DD', 2],
  ['DG', 2],
  ['MDC', 2],
  ['MC', 3],
  ['MOC', 2],
  ['AG', 1],
  ['AD', 1],
  ['BU', 2],
];
/** Poids d'une convocation, sur 100. */
export const POIDS = {
  ...{ niveau: 0.3, forme: 0.2, tactique: 0.15, experience: 0.1, physique: 0.1, complement: 0.1, progression: 0.05 },
};

export const capesDe = (m, id) => m.sel.stats[id] ?? m.sel.capesDepart.get(id) ?? [0, 0, 0];
/** Pourquoi un joueur ne peut pas être appelé aujourd'hui, ou null. */
export function indisponible(m, j, code, comp = null) {
  const S = m.sel;
  if (j.retraite) return 'Retraité.';
  if (S.retraites[j.id]) return 'A mis fin à sa carrière internationale.';
  if (j.blessure) return `Blessé jusqu’au ${j.blessure.fin.split('-').reverse().join('/')}.`;
  if (S.absents[j.id] > m.date) return 'Blessé.';
  if (j.appel && j.appel.nation !== code) return 'Déjà appelé par une autre sélection.';
  if (comp && S.suspensions[j.id]?.[familleDe(comp)] > 0) return 'Suspendu dans cette compétition.';
  const e = eligibilite(m, j.id, code);
  return e.etat === 'eligible' ? null : e.raison;
}
/** Les suspensions suivent une famille de compétitions, jamais le championnat du club. */
export const familleDe = (comp) => comp.replace(/-\d{4}.*$/, '');

/** Note de convocation et ses raisons. `ref` : niveau moyen du groupe ; `coach` : sélectionneur. */
export function noter(m, j, { ref, coach }) {
  const caps = capesDe(m, j.id)[0],
    age = j.exterieur ? j.age : J.ageDe(j, m.date),
    joue = j.exterieur ? 0.7 : j.matchsEquipe ? Math.min(1, j.minutes / (90 * j.matchsEquipe)) : 0.6,
    d = {
      /* sans plancher : un joueur très en dessous du groupe ne rattrape pas son retard par la fraîcheur */
      niveau: borner(50 + (j.moy - ref) * 7, -200, 130),
      forme: borner((j.forme ?? 60) * 0.7 + joue * 42, 0, 100),
      /* un pressing haut demande des jambes, un jeu de possession des pieds */
      tactique: borner(50 + (affinite(j, coach) - j.moy) * 3, 10, 95),
      experience: Math.min(100, 25 + caps * 1.4),
      physique: borner((j.cond ?? 92) - (j.reprise ? 25 : 0), 0, 100),
      progression: borner(age <= 23 ? 60 + ((j.potentiel ?? j.moy) - j.moy) * 5 : 60 - (age - 28) * 6, 0, 100),
    },
    note = Object.entries(d).reduce((s, [k, v]) => s + v * POIDS[k], 0);
  return { note, d };
}
const AFFINITES = new WeakMap();
function affinite(j, coach) {
  /* un joueur extérieur n'a ses notes qu'une fois appelé : elles ne doivent pas changer l'avis sur lui */
  if (j.exterieur || !j.notes) return j.moy;
  if (!AFFINITES.has(j.notes)) AFFINITES.set(j.notes, moyennes(j.notes, j.poste));
  const x = AFFINITES.get(j.notes),
    presse = ['chasse', 'reconquete', 'medianActif'].includes(coach?.defense);
  return ((presse ? x.PHY : x.PAS) ?? j.moy) * 0.5 + j.moy * 0.5;
}
const RAISONS = {
  niveau: 'niveau',
  forme: 'forme et temps de jeu',
  tactique: 'profil adapté au projet',
  experience: 'expérience internationale',
  physique: 'fraîcheur',
  progression: 'progression',
};
/**
 * Liste d'une nation : couverture des postes d'abord, meilleure note ensuite. Rend les joueurs retenus, avec leurs deux
 * raisons principales, et les suivants, prêts à remplacer un blessé.
 */
export function selectionner(m, code, n = TAILLES.fenetre, comp = null) {
  const coach = m.sel.coachs[code]?.coach ?? null,
    tous = vivier(m, code).filter((j) => !indisponible(m, j, code, comp)),
    niveaux = tous.map((j) => j.moy).sort((a, b) => b - a),
    ref = niveaux.slice(0, 26).reduce((s, v) => s + v, 0) / Math.max(1, Math.min(26, niveaux.length)),
    /* inutile de regarder tout un vivier : les mieux notés de chaque poste suffisent */
    notes = new Map(tous.map((j) => [j, noter(m, j, { ref, coach })])),
    tri = [...tous].sort((a, b) => notes.get(b).note - notes.get(a).note || (a.id < b.id ? -1 : 1)),
    pris = new Set(),
    /* la saison garde au plus 90 noms par équipe dans ses feuilles de match */
    connus = m.sel.saison.effectifs.get(code),
    plein = (connus?.length ?? 0) >= 80,
    permis = (j) => !plein || connus.includes(j.id);
  const prendre = (f, k) => {
    for (const j of tri) {
      if (!k) return;
      if (pris.has(j) || !permis(j) || !f(j)) continue;
      pris.add(j);
      k--;
    }
  };
  prendre((j) => j.poste === 'GK', GARDIENS);
  for (const [place, k] of ROLES) {
    const deja = [...pris].filter((j) => familiarite(vue(j), place) >= 92).length;
    prendre((j) => j.poste !== 'GK' && familiarite(vue(j), place) >= 92, Math.max(0, k - deja));
  }
  /* la complémentarité : pas de sixième avant-centre tant qu'un autre profil se vaut */
  const compte = {};
  for (const j of pris) compte[j.poste] = (compte[j.poste] ?? 0) + 1;
  while (pris.size < n) {
    let mieux = null;
    for (const j of tri) {
      if (pris.has(j) || j.poste === 'GK' || !permis(j)) continue;
      const v = notes.get(j).note - 100 * POIDS.complement * 0.35 * Math.max(0, (compte[j.poste] ?? 0) - 1);
      if (!mieux || v > mieux.v) mieux = { j, v };
      /* la liste est triée : plus rien ne peut dépasser le meilleur trouvé */
      if (notes.get(j).note < mieux.v) break;
    }
    if (!mieux) break;
    pris.add(mieux.j);
    compte[mieux.j.poste] = (compte[mieux.j.poste] ?? 0) + 1;
  }
  const raisons = (j) =>
    Object.entries(notes.get(j).d)
      .map(([k, v]) => [k, (v - 50) * POIDS[k]])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k]) => RAISONS[k]);
  return {
    liste: [...pris].map((j) => ({ id: j.id, raisons: raisons(j) })),
    suivants: tri
      .filter((j) => !pris.has(j))
      .slice(0, 12)
      .map((j) => j.id),
  };
}
const vue = (j) => ({ poste: j.poste, secondaires: j.secondaires ?? [], notes: j.notes });

/* ---------- Rassemblement et retour ---------- */
/** Ouvre un rassemblement : chaque joueur des clubs du jeu quitte son club jusqu'au retour. */
export function appeler(m, code, { debut, fin, objet, tournoi = false, comp = null, ids = null }) {
  const S = m.sel,
    avant = S.appels[code];
  if (avant && avant.fin >= debut) return avant;
  const choix = ids ? { liste: ids.map((id) => ({ id, raisons: [] })), suivants: [] } : null,
    { liste, suivants } = choix ?? selectionner(m, code, tournoi ? TAILLES.tournoi : TAILLES.fenetre, comp);
  const a = (S.appels[code] = { debut, fin, objet, tournoi, comp, liste, suivants });
  liste.forEach((x, i) => {
    x.numero = i + 1;
    retenir(m, code, x.id, a);
  });
  return a;
}
function retenir(m, code, id, a) {
  const j = m.joueurs.get(id);
  if (j) j.appel = { nation: code, debut: a.debut, retour: ajouterJours(a.fin, 1), objet: a.objet };
}
/** Fin du rassemblement, prévue ou après une élimination : les joueurs rentrent, avec leur fatigue et leurs blessures. */
export function rentrer(m, code) {
  const a = m.sel.appels[code];
  if (!a) return;
  for (const { id } of a.liste) {
    const j = m.joueurs.get(id);
    if (j?.appel?.nation === code) delete j.appel;
  }
  delete m.sel.appels[code];
}
/** Un blessé est remplacé par le premier suivant disponible de sa ligne. Rend la nouvelle ligne, ou null. */
export function remplacer(m, code, id) {
  const a = m.sel.appels[code],
    i = a?.liste.findIndex((x) => x.id === id) ?? -1;
  if (i < 0) return null;
  const sort = personne(m, id),
    gardien = sort?.poste === 'GK',
    k = a.suivants.findIndex((y) => {
      const j = personne(m, y);
      return j && (j.poste === 'GK') === gardien && !indisponible(m, j, code, a.comp);
    });
  if (k < 0) return null;
  const [nouveau] = a.suivants.splice(k, 1),
    j = m.joueurs.get(id);
  if (j) delete j.appel;
  a.liste[i] = { id: nouveau, raisons: ['remplace un blessé'], numero: a.liste[i].numero };
  retenir(m, code, nouveau, a);
  return a.liste[i];
}

/* ---------- Le match ---------- */
const QUALITES = new WeakMap();
const qualites = (j) => {
  if (!QUALITES.has(j.notes)) {
    const x = moyennes(j.notes, j.poste);
    QUALITES.set(j.notes, { defense: x.DEF, vitesse: x.VIT });
  }
  return QUALITES.get(j.notes);
};
/** Joueurs utilisables pour un match, au format des entraîneurs. */
export function disponibles(m, code, comp) {
  const a = m.sel.appels[code],
    l = (a?.liste ?? selectionner(m, code, TAILLES.fenetre, comp).liste).map((x) => personne(m, x.id)).filter(Boolean),
    libre = l.filter(
      (j) => !j.blessure && !(m.sel.absents[j.id] > m.date) && !(m.sel.suspensions[j.id]?.[familleDe(comp)] > 0),
    ),
    /* trop d'absents : les blessés légers et les suspendus ne jouent toujours pas, on appelle du renfort */
    renfort =
      libre.length < 16 || !libre.some((j) => j.poste === 'GK')
        ? vivier(m, code).filter((j) => !l.includes(j) && !indisponible(m, j, code, comp))
        : [];
  const r = [...libre];
  if (!r.some((j) => j.poste === 'GK')) r.push(...renfort.filter((j) => j.poste === 'GK').slice(0, 1));
  for (const j of renfort) if (r.length < 18 && j.poste !== 'GK' && !r.includes(j)) r.push(j);
  return r.map((j) => {
    const x = estExterieur(j.id) || j.exterieur ? completer(j) : j;
    return {
      ...{
        id: x.id,
        poste: x.poste,
        secondaires: x.secondaires,
        notes: x.notes,
        moy: x.moy,
        cond: x.cond,
        forme: x.forme,
      },
      ...{ age: x.exterieur ? x.age : J.ageDe(x, m.date), limite: x.reprise?.limite ?? null },
      charge: x.exterieur ? 20 : Math.min(100, J.charge(x, m.date, 14) / 4.2),
      ...qualites(x),
    };
  });
}
/** Plan d'une nation : même entraîneur de jeu que les clubs, avec une cohésion propre aux rassemblements courts. */
export function plan(m, x, code, { importance = 0.7 } = {}) {
  const S = m.sel,
    c = S.coachs[code],
    autre = x.dom === code ? x.ext : x.dom,
    forces = { nous: S.forces[code] ?? 70, eux: S.forces[autre] ?? 70 },
    l = disponibles(m, code, x.comp);
  return {
    ...preparer(c.coach, l, { importance, cle: [S.graine, x.id], forces }),
    coach: c.coach,
    /* peu de vécu commun : l'équipe joue un peu sous la somme de ses joueurs */
    doute: borner((70 - (c.cohesion ?? 60)) / 40, 0, 1),
  };
}
/** Effets d'un match sur les joueurs : charge, blessures, cartons, sélections. Une seule fois par match. */
export function apresMatch(m, x, feuilles, faits, officiel) {
  const S = m.sel,
    R = generateur(S.graine, x.id, 'suites'),
    famille = familleDe(x.comp);
  [x.dom, x.ext].forEach((code, camp) => {
    const joue = new Map(feuilles[camp].map((y) => [y.id, y])),
      c = S.coachs[code];
    if (c) c.cohesion = Math.min(88, (c.cohesion ?? 60) + 1.2);
    for (const { id } of S.appels[code]?.liste ?? []) {
      const s = S.suspensions[id];
      if (s?.[famille] > 0 && !joue.has(id) && !--s[famille]) delete s[famille];
    }
    for (const y of feuilles[camp]) {
      const j = personne(m, y.id);
      if (!j || y.minutes <= 0) continue;
      const st = (S.stats[y.id] ??= [...capesDe(m, y.id)]);
      st[0]++;
      st[1] += y.buts;
      st[2] += y.passes;
      if (!j.exterieur) {
        /* le temps de jeu en club reste celui du club : seules la charge et la forme changent */
        j.charges.push([x.date, y.minutes]);
        j.cond = Math.max(30, Math.round(j.cond - y.minutes * 0.3));
        if (Number.isFinite(y.note)) j.forme = Math.round(j.forme * 0.8 + borner((y.note - 4.5) * 24, 0, 100) * 0.2);
        const l = (S.liens[y.id] ??= lienDe(m, y.id) ?? { nation: code, officiels: 0 });
        if (l.nation !== code && !l.officiels) Object.assign(l, { nation: code });
        if (officiel) {
          l.officiels++;
          l.derniere = x.date;
          if (J.ageDe(j, x.date) >= 21) l.avant21 = false;
          if (/^(CDM|EURO|CAN|ASIE|COPA|GOLD|OFC)-/.test(x.comp)) l.tournoi = true;
        }
      }
      if (y.rouge || y.jaunes) carton(S, y, famille);
      const risque = j.exterieur ? 0.011 * (y.minutes / 90) : J.risque(j, x.date, y.minutes);
      if (j.blessure || R() >= risque) continue;
      if (j.exterieur) S.absents[y.id] = ajouterJours(x.date, 8 + Math.floor(R() * R() * 150));
      else {
        J.blesser(j, x.date, R);
        S.blesses.push({ id: y.id, nation: code, date: x.date });
      }
    }
  });
}
function carton(S, y, famille) {
  const s = (S.suspensions[y.id] ??= {}),
    jaunes = (S.jaunes[y.id] ??= {});
  if (y.rouge) s[famille] = (s[famille] ?? 0) + 1;
  else {
    jaunes[famille] = (jaunes[famille] ?? 0) + y.jaunes;
    if (jaunes[famille] >= 2) {
      jaunes[famille] = 0;
      s[famille] = (s[famille] ?? 0) + 1;
    }
  }
  if (!Object.keys(s).length) delete S.suspensions[y.id];
}
