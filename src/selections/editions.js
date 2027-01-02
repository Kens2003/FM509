/**
 * Les compétitions de sélections, phase après phase. Chaque édition garde sa règle, son tirage et ses résultats ; une phase
 * s'ouvre seulement quand la précédente est entièrement jouée. Aucune équipe n'entre dans un tableau sans l'avoir gagné, ou
 * sans une règle écrite qui le dit. Aucun accès à la page.
 */
import { ASSOCIATIONS, NATION } from '../donnees/configuration/associations.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { empreinte, generateur } from '../donnees/services/hasard.js';
import { classer } from '../saison/classement.js';
import { melanger } from '../saison/calendrier.js';
import { ordre } from './classement.js';
import * as K from './reglages.js';
import { chapeauxDe, journees, placerTroisiemes, rencontresPartielles, tirerGroupes } from './tirage.js';

const LETTRES = 'ABCDEFGHIJKL';
const zoneDe = (c) => NATION.get(c).zone;
/** Associations d'une confédération, sans les suspendues. */
export const membres = (m, zone) =>
  ASSOCIATIONS.filter((a) => a.zone === zone && !m.sel.suspendues.includes(a.code)).map((a) => a.code);
const classes = (m, codes) => ordre(m.sel.points, codes);

/* ---------- Départages ---------- */
const DIRECTE = [
  'points',
  'confrontations directes : points',
  'confrontations directes : différence de buts',
  'différence de buts',
  'buts marqués',
];
const GENERALE = [
  'points',
  'différence de buts',
  'buts marqués',
  'confrontations directes : points',
  'confrontations directes : différence de buts',
];
const DEPARTAGE = { UEFA: DIRECTE, CAF: DIRECTE, AFC: DIRECTE };
const departageDe = (e) => (e.type === 'CDM' ? DIRECTE : (DEPARTAGE[e.zone] ?? GENERALE));

/* ---------- Matchs d'une édition ---------- */
export const matchsDe = (m, e) => m.sel.parComp.get(e.id) ?? [];
const duTour = (m, e, tour) => matchsDe(m, e).filter((x) => x.tour === tour);
/** Jour d'un match dans sa fenêtre : trois jours de repos au moins pour les deux équipes, et un calendrier étalé. */
function jourLibre(m, date, a, b) {
  const S = m.sel,
    libre = (d) => [a, b].every((c) => [...(S.agenda.get(c) ?? [])].every((x) => Math.abs(joursEntre(x, d)) >= 3)),
    charge = (d) => S.saison.parDate.get(d)?.length ?? 0,
    l = [date, ajouterJours(date, 1)].filter(libre).sort((x, y) => charge(x) - charge(y));
  if (l.length) return l[0];
  const secours = [2, -1, 3].map((k) => ajouterJours(date, k)).find((d) => d >= m.date && libre(d));
  if (!secours) S.conflits.push({ date, equipes: [a, b] });
  return secours ?? date;
}
export function inscrire(S, x) {
  if (!S.parComp.has(x.comp)) S.parComp.set(x.comp, []);
  S.parComp.get(x.comp).push(x);
  for (const c of [x.dom, x.ext]) {
    if (!S.agenda.has(c)) S.agenda.set(c, new Set());
    S.agenda.get(c).add(x.date);
  }
}
/**
 * Libère des équipes entre deux dates : leurs matchs de groupe prévus à ce moment-là vont sur un autre créneau FIFA de la
 * même phase, libre pour les deux adversaires. Borné, sans effet sur un calendrier déjà valable ; un match joué ne bouge
 * jamais. Un match impossible à placer reste à sa date et le conflit est noté.
 */
export function degager(m, equipes, debut, fin) {
  const S = m.sel,
    bouges = [];
  for (const c of equipes)
    for (const d of [...(S.agenda.get(c) ?? [])].filter((x) => x >= debut && x <= fin))
      for (const x of (S.saison.parDate.get(d) ?? []).filter((y) => !y.score && (y.dom === c || y.ext === c))) {
        const e = S.editions[x.comp];
        if (e && !e.groupes?.[x.tour]) continue;
        const terme = e ? duTour(m, e, x.tour).reduce((a, y) => (y.date > a ? y.date : a), x.date) : x.date;
        for (const y of [x.dom, x.ext]) S.agenda.get(y).delete(x.date);
        const libre = (q) =>
            (q < debut || q > fin) &&
            q > m.date &&
            [x.dom, x.ext].every((y) => [...S.agenda.get(y)].every((z) => Math.abs(joursEntre(z, q)) >= 3)),
          cases = K.fenetresDe(+d.slice(0, 4))
            .flatMap((f) => f.creneaux)
            .flatMap((q) => [q.date, ajouterJours(q.date, 1)])
            .filter((q) => q <= ajouterJours(terme, 2)),
          nouveau = cases.find(libre) ?? null;
        if (nouveau) {
          S.saison.deplacer(x, nouveau, x.heure);
          bouges.push({ id: x.id, de: d, vers: nouveau });
        } else S.conflits.push({ date: d, equipes: [x.dom, x.ext] });
        for (const y of [x.dom, x.ext]) S.agenda.get(y).add(x.date);
      }
  S.deplacements = [...(S.deplacements ?? []), ...bouges].slice(-60);
  return bouges;
}
/** Ajoute des rencontres ; un identifiant déjà présent n'est jamais ajouté deux fois. */
export function ajouter(m, l) {
  for (const x of l)
    if (!m.sel.saison.parId.has(x.id) && !x.score && x.date < m.date)
      throw new Error(`${x.id} : date déjà passée (${x.date}, nous sommes le ${m.date}).`);
  for (const x of m.sel.saison.ajouter(l)) inscrire(m.sel, x);
}
const base = (e, cle, tour, plus) => ({
  ...{ id: `${e.id}-${cle}`, comp: e.id, journee: null, tour, manche: null, aller: null, fixe: true },
  /* l'heure vient de l'affiche, jamais de l'ordre de création : une partie relue retrouve la même */
  heure: ['15:00', '18:00', '21:00'][empreinte(`${e.id}-${cle}`) % 3],
  neutre: false,
  ...plus,
});
/** Un groupe étalé sur des créneaux de fenêtres FIFA. `tours` : journées, chacune une liste d'affiches. */
function poserGroupe(m, e, nom, tours, cases) {
  if (tours.length > cases.length)
    throw new Error(`${e.nom}, ${nom} : ${tours.length} journées, ${cases.length} dates.`);
  tours.forEach((j, k) => {
    for (const [a, b] of j)
      /* un groupe posé en deux fois garde ses premières rencontres */
      if (!m.sel.saison.parId.has(`${e.id}-${nom}-J${k + 1}-${a}${b}`))
        ajouter(m, [
          base(e, `${nom}-J${k + 1}-${a}${b}`, nom, {
            ...{ journee: k + 1, date: jourLibre(m, cases[k].date, a, b), dom: a, ext: b },
          }),
        ]);
  });
  (e.groupes ??= {})[nom] = [...new Set(tours.flat(2))];
}
/** Affiches à une ou deux manches. Le mieux classé reçoit au retour, ou le match unique. */
function poserDuels(m, e, tour, paires, cases, { neutre = false, prefixe = '' } = {}) {
  paires.forEach(([a, b], i) => {
    const cle = `${tour.replaceAll(' ', '')}${prefixe}-${i + 1}`;
    if (cases.length === 1)
      return ajouter(m, [
        base(e, cle, tour, { date: jourLibre(m, cases[0].date, a, b), dom: a, ext: b, neutre, journee: i + 1 }),
      ]);
    const [x, y] = m.sel.points[a] >= m.sel.points[b] ? [b, a] : [a, b];
    ajouter(m, [
      base(e, `${cle}a`, tour, { date: jourLibre(m, cases[0].date, x, y), dom: x, ext: y, manche: 1, journee: i + 1 }),
    ]);
    ajouter(m, [
      base(e, `${cle}r`, tour, {
        ...{ date: jourLibre(m, cases[1].date, x, y), dom: y, ext: x, manche: 2, journee: i + 1 },
        aller: `${e.id}-${cle}a`,
      }),
    ]);
  });
}
/** Vainqueur d'une affiche décisive. */
export function vainqueurDe(m, x) {
  const a = x.aller ? m.sel.saison.parId.get(x.aller).score : [0, 0],
    d = x.score[0] + a[1] - (x.score[1] + a[0]) || (x.tab ? x.tab[0] - x.tab[1] : 0);
  if (!d) throw new Error(`Aucun qualifié : ${x.id}`);
  return d > 0 ? x.dom : x.ext;
}
const perdantDe = (m, x) => (vainqueurDe(m, x) === x.dom ? x.ext : x.dom);
/** Gagnants d'un tour, dans l'ordre des affiches. */
const gagnants = (m, e, tour) =>
  duTour(m, e, tour)
    .filter((x) => x.manche !== 1)
    .sort((a, b) => a.journee - b.journee)
    .map((x) => vainqueurDe(m, x));

/* ---------- Classements ---------- */
export function tableDe(m, e, nom) {
  if (e.tables?.[nom]) return e.tables[nom];
  return classer(
    e.groupes[nom],
    duTour(m, e, nom).filter((x) => x.score),
    { departage: departageDe(e) },
  ).map((x) => ({
    ...{ code: x.clubId, mj: x.mj, v: x.v, n: x.n, d: x.d, bp: x.bp, bc: x.bc, pts: x.pts },
  }));
}
const COMPARER = (m) => (a, b) =>
  a.pts / Math.max(1, a.mj) - b.pts / Math.max(1, b.mj)
    ? b.pts / Math.max(1, b.mj) - a.pts / Math.max(1, a.mj)
    : (b.bp - b.bc) / Math.max(1, b.mj) - (a.bp - a.bc) / Math.max(1, a.mj) ||
      b.bp - a.bp ||
      m.sel.points[b.code] - m.sel.points[a.code];
/** Les n-ièmes de plusieurs groupes, du meilleur au moins bon. `sans` : rang dont les matchs ne comptent pas. */
function niemes(m, e, noms, place, sans = null) {
  return noms
    .map((g) => {
      const t = tableDe(m, e, g),
        x = t[place - 1];
      if (!x || !sans || place >= sans || !t[sans - 1]) return x && { ...x, groupe: g };
      /* groupes inégaux : les résultats contre le dernier ne comptent pas */
      const l = duTour(m, e, g).filter((y) => y.score && y.dom !== t[sans - 1].code && y.ext !== t[sans - 1].code),
        y = classer(
          t.slice(0, sans - 1).map((z) => z.code),
          l,
          { departage: departageDe(e) },
        ).find((z) => z.clubId === x.code);
      return { ...x, mj: y.mj, pts: y.pts, bp: y.bp, bc: y.bc, groupe: g };
    })
    .filter(Boolean)
    .sort(COMPARER(m));
}
const codes = (l) => l.map((x) => x.code);
const noms = (e, debut) => Object.keys(e.groupes ?? {}).filter((g) => g.startsWith(debut));

/* ---------- Hôtes et qualifiés d'autres épreuves ---------- */
/** Hôtes officiels, ou désignation fictive tirée une seule fois et gardée. */
export function hotesDe(m, famille, annee) {
  const id = `${famille}-${annee}`,
    S = m.sel;
  if (K.HOTES[id]) return K.HOTES[id];
  if (!S.hotes[id]) {
    const R = generateur(S.graine, id, 'hote'),
      recents = Object.entries({ ...K.HOTES, ...S.hotes })
        .filter(([k]) => k.startsWith(`${famille}-`) && +k.split('-')[1] > annee - 24)
        .flatMap(([, l]) => l),
      zones = new Set(recents.filter((c) => famille === 'CDM' && c).map(zoneDe)),
      l = (K.CANDIDATS[id] ?? K.CANDIDATS[famille]).filter((c) => !S.suspendues.includes(c)),
      /* le Mondial tourne entre les confédérations ; ailleurs, un hôte récent attend */
      neufs = l.filter((c) => !recents.includes(c)),
      tournants = neufs.filter((c) => !zones.has(zoneDe(c))),
      choix = tournants.length ? tournants : neufs.length ? neufs : l;
    S.hotes[id] = [choix[Math.floor(R() * choix.length)]];
  }
  return S.hotes[id];
}
export const hoteFictif = (famille, annee) => !K.HOTES[`${famille}-${annee}`];
/** Édition achevée, `undefined` si elle n'a jamais existé dans cette carrière, `null` si elle n'est pas finie. */
function finie(m, id) {
  const e = m.sel.editions[id];
  return e ? (e.etat === 'fini' ? e : null) : undefined;
}
/** Une carrière ouverte au milieu d'un cycle n'a pas ses éliminatoires : le classement mondial les remplace. */
function qualifies(m, id, secours) {
  const e = finie(m, id);
  return e === undefined ? secours() : (e?.qualifies ?? null);
}

/* ---------- Phases finales ---------- */
const C = (t) => t.split(' ').map((x) => x.split('-'));
/** Affiches du premier tour à élimination, dans l'ordre du tableau : deux affiches voisines se rejoignent au tour suivant. */
const FORMATS = {
  48: {
    groupes: 12,
    meilleurs: 8,
    tableau: C(
      '1E-3ABCDF 1I-3CDFGH 2A-2B 1F-2C 2K-2L 1H-2J 1D-3BEFIJ 1G-3AEHIJ 1C-2F 2E-2I 1A-3CEFHI 1L-3EHIJK 1J-2H 2D-2G 1B-3EFGIJ 1K-3DEIJL',
    ),
  },
  24: { groupes: 6, meilleurs: 4, tableau: C('1B-3ADEF 1A-2C 1F-3ABC 2D-2E 1E-3ABCD 1D-2F 1C-3DEF 2A-2B') },
  16: { groupes: 4, meilleurs: 0, tableau: C('1A-2B 1D-2C 1B-2A 1C-2D') },
  8: { groupes: 2, meilleurs: 0, tableau: C('1A-2B 1B-2A') },
  /* deux groupes de huit, quatre matchs chacun : Gold Cup à partir de 2027 */
  GOLD: { groupes: 2, meilleurs: 0, tableau: C('1A-4B 2B-3A 1B-4A 2A-3B') },
};
const TOURS = {
  32: 'Seizièmes de finale',
  16: 'Huitièmes de finale',
  8: 'Quarts de finale',
  4: 'Demi-finales',
  2: 'Finale',
};
/**
 * Rythme d'une phase finale : `pas`, jours entre deux journées de groupe ; puis, pour chaque tour, les jours qui le séparent
 * de la finale et sa durée. Trois jours de repos au moins entre deux matchs d'une même équipe.
 */
const RYTHMES = {
  48: { pas: 6, parJour: 2, 32: [23, 6], 16: [17, 4], 8: [11, 3], 4: [6, 2], 2: [0, 1] },
  24: { pas: 4, parJour: 2, 16: [14, 4], 8: [9, 2], 4: [5, 2], 2: [0, 1] },
  16: { pas: 5, parJour: 1, 8: [10, 2], 4: [5, 2], 2: [0, 1] },
  GOLD: { pas: 4, parJour: 1, 8: [8, 2], 4: [4, 2], 2: [0, 1] },
  8: { pas: 3, parJour: 1, 4: [3, 1], 2: [0, 1] },
};
function ouvrirPhaseFinale(m, e, participants, { chapeaux, permis, places } = {}) {
  const f = FORMATS[e.format],
    R = generateur(m.sel.graine, e.id, 'tirage');
  if (new Set(participants).size !== participants.length) throw new Error(`${e.nom} : équipe en double.`);
  let groupes = e.tirageOfficiel;
  if (!groupes) {
    const hotes = e.hotes.filter((h) => participants.includes(h)),
      tri = [
        ...hotes,
        ...classes(
          m,
          participants.filter((c) => !hotes.includes(c)),
        ),
      ],
      P = chapeaux ?? chapeauxDe(tri, f.groupes);
    /* chaque hôte ouvre un groupe différent */
    groupes = tirerGroupes(P, f.groupes, R, {
      places: places ?? Object.fromEntries(hotes.slice(0, f.groupes).map((h, i) => [h, i])),
      permis,
    });
  }
  e.participants = participants;
  e.groupes = {};
  const [debut] = e.dates,
    { pas, parJour } = RYTHMES[e.format];
  groupes.forEach((g, i) => {
    const nom = `Groupe ${LETTRES[i]}`,
      tours = e.format === 'GOLD' ? rencontresPartielles(classes(m, g), R) : journees(g);
    e.groupes[nom] = g;
    tours.forEach((j, k) =>
      j.forEach(([a, b], n) =>
        ajouter(m, [
          base(e, `${LETTRES[i]}-J${k + 1}-${n + 1}`, nom, {
            ...{ date: ajouterJours(debut, k * pas + Math.floor(i / parJour)), journee: k + 1 },
            /* un hôte joue chez lui : il est toujours l'équipe qui reçoit */
            ...(e.hotes.includes(b) ? { dom: b, ext: a } : { dom: a, ext: b }),
            neutre: !e.hotes.includes(a) && !e.hotes.includes(b),
          }),
        ]),
      ),
    );
  });
}
/** Joue la suite du tableau : rend vrai tant qu'un tour vient d'être ouvert. */
function tourSuivant(m, e) {
  const f = FORMATS[e.format],
    gs = Object.keys(e.groupes),
    fin = e.dates[1],
    R = RYTHMES[e.format],
    tiers = (b) => f.meilleurs && b[0] === '3';
  let paires;
  if (!e.tour) {
    e.tables = Object.fromEntries(gs.map((g) => [g, tableDe(m, e, g)]));
    const de = (code) => e.tables[`Groupe ${code[1]}`][+code[0] - 1].code;
    let places = {};
    if (f.meilleurs) {
      const l = niemes(m, e, gs, 3).slice(0, f.meilleurs),
        cases = f.tableau.filter(([, b]) => tiers(b)).map(([a, b]) => ({ id: a, permis: [...b.slice(1)] }));
      e.troisiemes = codes(l);
      places = placerTroisiemes(cases, l.map((x) => x.groupe.at(-1)).sort());
    }
    paires = f.tableau.map(([a, b]) => [de(a), tiers(b) ? de(`3${places[a]}`) : de(b)]);
  } else if (e.tour === 'Finale') return false;
  else {
    const g = gagnants(m, e, e.tour);
    paires = g.length > 1 ? chapeauxDe(g, 2) : [];
    if (e.tour === TOURS[4] && e.petiteFinale)
      poserTour(
        m,
        e,
        'Troisième place',
        [
          duTour(m, e, TOURS[4])
            .sort((a, b) => a.journee - b.journee)
            .map((x) => perdantDe(m, x)),
        ],
        ajouterJours(fin, -1),
        1,
      );
  }
  e.tour = TOURS[paires.length * 2];
  const [avant, etale] = R[paires.length * 2];
  poserTour(m, e, e.tour, paires, ajouterJours(fin, -avant), etale);
  return true;
}
function poserTour(m, e, tour, paires, debut, etale) {
  const parJour = Math.ceil(paires.length / etale);
  ajouter(
    m,
    paires.map(([a, b], i) => {
      const [x, y] = e.hotes.includes(b) && !e.hotes.includes(a) ? [b, a] : [a, b];
      return base(e, `${tour.slice(0, 4)}${paires.length}-${i + 1}`, tour, {
        ...{ date: ajouterJours(debut, Math.floor(i / parJour)), journee: i + 1, dom: x, ext: y },
        neutre: !e.hotes.includes(x),
      });
    }),
  );
}
function conclure(m, e) {
  const [f] = duTour(m, e, 'Finale');
  e.vainqueur = vainqueurDe(m, f);
  e.finaliste = perdantDe(m, f);
  const p = duTour(m, e, 'Troisième place')[0];
  if (p) e.troisieme = vainqueurDe(m, p);
}
const PHASE_FINALE = [
  (m, e) => {
    const p = e.participants ?? PARTICIPANTS[e.type](m, e);
    if (!p) return false;
    ouvrirPhaseFinale(m, e, p, OPTIONS[e.type]?.(m, e, p));
  },
  /* tours successifs, puis la fin */
  (m, e) => (tourSuivant(m, e) ? 'encore' : void conclure(m, e)),
];
/** Au Mondial : une équipe par confédération et par groupe, deux au plus pour l'Europe. */
const permisMondial = (groupe, c) => {
  const z = zoneDe(c);
  return groupe.filter((x) => zoneDe(x) === z).length < (z === 'UEFA' ? 2 : 1);
};
const OPTIONS = {
  CDM: () => ({ permis: permisMondial }),
  /* seize équipes, huit chapeaux de deux : une par chapeau dans chaque groupe */
  GOLD: (m, e, p) => ({ chapeaux: chapeauxDe(classes(m, p), 2), places: {} }),
};
const PARTICIPANTS = {
  CDM(m, e) {
    const Y = e.annee,
      r = [...e.hotes],
      manque = [];
    for (const [zone, n] of Object.entries(K.QUOTAS)) {
      const h = e.hotes.filter((c) => zoneDe(c) === zone).length,
        l = qualifies(m, `QCDM-${zone}-${Y}`, () =>
          classes(
            m,
            membres(m, zone).filter((c) => !e.hotes.includes(c)),
          ).slice(0, n - h),
        );
      if (!l) return null;
      r.push(...l);
      manque.push(...membres(m, zone).filter((c) => !l.includes(c) && !e.hotes.includes(c)));
    }
    const b = qualifies(m, `BARRAGES-${Y}`, () => classes(m, manque).slice(0, 2));
    if (!b) return null;
    r.push(...b);
    if (r.length !== 48 || new Set(r).size !== 48) throw new Error(`Mondial ${Y} : ${new Set(r).size} équipes sur 48.`);
    return r;
  },
  EURO: (m, e) =>
    qualifies(m, `QEURO-${e.annee}`, () => {
      const l = classes(m, membres(m, 'UEFA'));
      return [...new Set([...e.hotes, ...l])].slice(0, 24);
    }),
  CAN: (m, e) =>
    qualifies(m, `QCAN-${e.annee}`, () => [...new Set([...e.hotes, ...classes(m, membres(m, 'CAF'))])].slice(0, 24)),
  ASIE: (m, e) =>
    qualifies(m, `QASIE-${e.annee}`, () => [...new Set([...e.hotes, ...classes(m, membres(m, 'AFC'))])].slice(0, 24)),
  GOLD: (m, e) => qualifies(m, `QGOLD-${e.annee}`, () => classes(m, membres(m, 'CONCACAF')).slice(0, 16)),
  COPA(m, e) {
    /* six invitées de la Concacaf, choisies par leur parcours à la Gold Cup précédente */
    const g = finie(m, `GOLD-${e.annee - 1}`);
    if (g === null) return null;
    const invites = g ? g.copa : classes(m, membres(m, 'CONCACAF')).slice(0, 6);
    return [...membres(m, 'CONMEBOL'), ...invites];
  },
  OFC: (m, e) => qualifies(m, `QOFC-${e.annee}`, () => classes(m, membres(m, 'OFC')).slice(0, 8)),
};

/* ---------- Éliminatoires ---------- */
const RESERVE = /^[WL]\d$/;
/**
 * Groupes des éliminatoires de l'Euro : dix créneaux pour cinq équipes, six pour quatre. Un perdant de quart de finale est
 * exempt en mars. Les matchs d'une place réservée attendent son titulaire : `noms` les donne, { W1: 'FRA', … }.
 */
function poserQualifEuro(m, e, noms) {
  const Y = e.annee - 1,
    cinq = ['mars', 'juin', 'automne', 'novembre'].flatMap((f) => K.creneaux(`${Y}-${f}`));
  e.tirage.forEach((g, i) => {
    const nom = `Groupe ${LETTRES[i]}`,
      reserve = g.find((c) => RESERVE.test(c)),
      tours = journees(g, true);
    /* premier passage : sans la place réservée ; second : ses matchs seulement */
    if (!noms[reserve] && e.groupes?.[nom]) return;
    if (g.length === 5 && reserve)
      tours.sort((a, b) => (a.flat().includes(reserve) ? 1 : 0) - (b.flat().includes(reserve) ? 1 : 0));
    const vrai = (c) => noms[c] ?? c;
    poserGroupe(
      ...[m, e, nom],
      tours.map((j) => j.filter((p) => !p.some((c) => RESERVE.test(vrai(c)))).map((p) => p.map(vrai))),
      g.length === 5 ? cinq : cinq.slice(4),
    );
    e.groupes[nom] = g.map(vrai).filter((c) => !RESERVE.test(c));
  });
}
const TYPES = {
  /* ----- UEFA ----- */
  LDN: [
    (m, e) => {
      const A = e.annee,
        cases = [...K.creneaux(`${A}-automne`), ...K.creneaux(`${A}-novembre`)],
        R = generateur(m.sel.graine, e.id, 'tirage');
      const L = A === 2026 ? K.LIGUE_NATIONS_2026 : null,
        ligues = L ?? m.sel.ligues.UEFA ?? parLigues(classes(m, membres(m, 'UEFA')), [18, 18, 18]);
      for (const [l, x] of Object.entries(ligues)) {
        const gs = L ? x : tirerGroupes(chapeauxDe(classes(m, x), 3), 3, R);
        gs.forEach((g, i) => {
          const tours = journees(g, g.length < 6);
          /* six équipes, six matchs : cinq adversaires, dont un rencontré deux fois */
          if (g.length === 6) tours.push(tours[0].map(([a, b]) => [b, a]));
          poserGroupe(m, e, `${l}${i + 1}`, tours, cases);
        });
      }
    },
    (m, e) => {
      e.rangs = [];
      for (const l of 'ABCD') {
        const gs = noms(e, l);
        for (let k = 1; gs.length && k <= 6; k++) e.rangs.push(...codes(niemes(m, e, gs, k)));
      }
      const A = noms(e, 'A'),
        un = codes(niemes(m, e, A, 1)),
        deux = codes(niemes(m, e, A, 2)),
        trois = codes(niemes(m, e, A, 3)),
        groupe = (c) => A.find((g) => e.groupes[g].includes(c)),
        hauts = [...un, ...deux, ...trois].slice(0, 4),
        bas = [...un, ...deux, ...trois].slice(4, 8),
        paires = [];
      /* un vainqueur de groupe n'affronte pas son dauphin */
      const poser = (i, libres) => {
        if (i === 4) return true;
        for (const c of libres)
          if (groupe(c) !== groupe(hauts[i])) {
            paires[i] = [hauts[i], c];
            if (
              poser(
                i + 1,
                libres.filter((x) => x !== c),
              )
            )
              return true;
          }
        return false;
      };
      if (!poser(0, [...bas].reverse())) bas.forEach((c, i) => (paires[i] = [hauts[i], c]));
      e.quarts = paires.flat();
      poserDuels(m, e, TOURS[8], paires, K.creneaux(`${e.annee + 1}-mars`));
    },
    (m, e) => {
      const g = gagnants(m, e, TOURS[8]),
        juin = K.fenetre(e.annee + 1, 'juin');
      e.hotes = [classes(m, g)[0]];
      /* les quatre finalistes ne jouent pas d'éliminatoires en juin */
      degager(m, g, juin.debut, juin.fin);
      poserDuels(m, e, TOURS[4], chapeauxDe(g, 2), K.creneaux(`${e.annee + 1}-juin`, 1), { neutre: true });
    },
    (m, e) => {
      poserDuels(m, e, 'Finale', [gagnants(m, e, TOURS[4])], K.creneaux(`${e.annee + 1}-juin`, 1, 1), { neutre: true });
    },
    (m, e) => {
      conclure(m, e);
      m.sel.ligues.UEFA = monteesEurope(m, e);
    },
  ],
  QEURO: [
    (m, e) => {
      const Y = e.annee,
        ldn = m.sel.editions[`LDN-${Y - 2}`];
      /* il faut connaître les quarts de finalistes de la Ligue des nations : ils jouent en mars */
      if (ldn && !ldn.quarts) return false;
      const rangs = ldn?.rangs ?? classes(m, membres(m, 'UEFA')),
        /* comme au tirage de l'UEFA, ils occupent huit places réservées : vainqueurs W1 à W4, perdants L1 à L4 */
        places = ldn ? [1, 2, 3, 4].flatMap((i) => [`W${i}`, `L${i}`]) : [],
        R = generateur(m.sel.graine, e.id, 'tirage');
      if (Y === 2028 && ldn) {
        const fixes = K.EURO_2028.flat().filter((c) => !RESERVE.test(c)),
          ailleurs = classes(
            m,
            fixes.filter((c) => ldn.quarts.includes(c)),
          ),
          libres = classes(
            m,
            K.AFFICHES_2027.flat().filter((c) => !ldn.quarts.includes(c)),
          ),
          /* un quart de finaliste de cette carrière cède sa place fixe à une équipe qui, elle, n'y est pas arrivée */
          echange = new Map(ailleurs.map((c, i) => [c, libres[i]]));
        e.tirage = K.EURO_2028.map((g) => g.map((c) => echange.get(c) ?? c));
      } else {
        const l = [...places, ...rangs.filter((c) => !ldn?.quarts.includes(c))];
        /* les hôtes ne se croisent pas ; un vainqueur de quart rejoint un groupe de quatre, un seul perdant par groupe */
        e.tirage = tirerGroupes(chapeauxDe(l, 12), 12, R, {
          permis: (g, c) =>
            !(e.hotes.includes(c) && g.some((x) => e.hotes.includes(x))) &&
            !(g.length === 4 && g.some((x) => /^W\d$/.test(x))) &&
            g.filter((x) => RESERVE.test(x)).length + (RESERVE.test(c) ? 1 : 0) < 2,
        }).sort((a, b) => a.length - b.length);
      }
      poserQualifEuro(m, e, {});
    },
    (m, e) => {
      const ldn = m.sel.editions[`LDN-${e.annee - 2}`];
      if (!ldn) return;
      const q = duTour(m, ldn, TOURS[8]);
      if (!q.length || q.some((x) => !x.score)) return false;
      const noms = {};
      for (const x of q.filter((y) => y.manche === 2))
        Object.assign(noms, { [`W${x.journee}`]: vainqueurDe(m, x), [`L${x.journee}`]: perdantDe(m, x) });
      poserQualifEuro(m, e, noms);
    },
    (m, e) => {
      const gs = Object.keys(e.groupes),
        un = codes(niemes(m, e, gs, 1, 5)),
        deux = codes(niemes(m, e, gs, 2, 5)),
        directs = [...un, ...deux.slice(0, 8)],
        rangGeneral = [1, 2, 3, 4, 5].flatMap((k) => codes(niemes(m, e, gs, k, 5))),
        hotes = e.hotes
          .filter((h) => !directs.includes(h))
          .sort((a, b) => rangGeneral.indexOf(a) - rangGeneral.indexOf(b))
          .slice(0, 2),
        places = 4 - hotes.length,
        besoin = hotes.length ? places * 4 : 8,
        ldn = m.sel.editions[`LDN-${e.annee - 2}`],
        vainqueurs = ldn ? ldn.rangs.filter((c) => estPremier(m, ldn, c)) : [],
        file = [...deux.slice(8), ...vainqueurs, ...(ldn?.rangs ?? classes(m, membres(m, 'UEFA')))],
        dedans = new Set([...directs, ...hotes]),
        l = [...new Set(file)].filter((c) => !dedans.has(c)).slice(0, besoin),
        mars = K.creneaux(`${e.annee}-mars`);
      Object.assign(e, { directs: [...directs, ...hotes], hotesReserves: hotes, places });
      const t = classes(m, l);
      if (!hotes.length)
        poserDuels(
          m,
          e,
          'Barrages',
          t.slice(0, 4).map((c, i) => [c, t[7 - i]]),
          mars,
        );
      else
        /* des voies de quatre : deux demi-finales, puis une finale */
        poserDuels(
          ...[m, e, 'Demi-finales de barrage'],
          Array.from({ length: places }, (_, v) => [
            [t[v], t[besoin - 1 - v]],
            [t[2 * places - 1 - v], t[2 * places + v]],
          ]).flat(),
          mars.slice(0, 1),
        );
    },
    (m, e) => {
      if (e.hotesReserves.length)
        poserDuels(
          m,
          e,
          'Finales de barrage',
          chapeauxDe(gagnants(m, e, 'Demi-finales de barrage'), 2),
          K.creneaux(`${e.annee}-mars`, 1, 1),
        );
    },
    (m, e) => {
      e.qualifies = [...e.directs, ...gagnants(m, e, e.hotesReserves.length ? 'Finales de barrage' : 'Barrages')];
    },
  ],
  /* ----- Mondial, zone Europe : deux ligues, six matchs, puis cinq voies de barrages ----- */
  'QCDM-UEFA': [
    (m, e) => {
      const Y = e.annee,
        ldn = m.sel.editions[`LDN-${Y - 2}`],
        rangs = ldn?.rangs ?? classes(m, membres(m, 'UEFA')),
        R = generateur(m.sel.graine, e.id, 'tirage'),
        cases = [...K.creneaux(`${Y - 1}-automne`), ...K.creneaux(`${Y - 1}-novembre`)],
        un = tirerGroupes(chapeauxDe(rangs.slice(0, 36), 3), 3, R),
        deux = tirerGroupes(chapeauxDe(rangs.slice(36), 3), 3, R);
      un.forEach((g, i) => poserGroupe(m, e, `Ligue 1-${i + 1}`, rencontresPartielles(g, R), cases));
      deux.forEach((g, i) => {
        const t = journees(g);
        poserGroupe(m, e, `Ligue 2-${i + 1}`, [...t, t[0].map(([a, b]) => [b, a])], cases);
      });
    },
    (m, e) => {
      const hotes = e.hotes.filter((c) => zoneDe(c) === 'UEFA'),
        directs = K.QUOTAS.UEFA - hotes.length,
        un = Array.from({ length: 12 }, (_, k) => codes(niemes(m, e, noms(e, 'Ligue 1'), k + 1)))
          .flat()
          .filter((c) => !hotes.includes(c)),
        bas = [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'Ligue 2'), k))).filter((c) => !hotes.includes(c)),
        d = directs - 5,
        l = [...un.slice(d + 1, d + 21 - bas.length), ...bas];
      Object.assign(e, { directs: un.slice(0, d), barragistes: [un[d]] });
      poserDuels(
        ...[m, e, 'Demi-finales de barrage'],
        Array.from({ length: 5 }, (_, v) => [
          [l[v], l[19 - v]],
          [l[9 - v], l[10 + v]],
        ]).flat(),
        K.creneaux(`${e.annee}-mars`, 1),
      );
    },
    (m, e) =>
      poserDuels(
        m,
        e,
        'Finales de barrage',
        chapeauxDe(gagnants(m, e, 'Demi-finales de barrage'), 2),
        K.creneaux(`${e.annee}-mars`, 1, 1),
      ),
    (m, e) => void (e.qualifies = [...e.directs, ...gagnants(m, e, 'Finales de barrage')]),
  ],
  /* ----- CAF ----- */
  QCAN: [
    (m, e) => {
      const Y = e.annee;
      if (Y === 2027) return;
      const l = classes(m, membres(m, 'CAF')),
        bas = l.slice(42);
      e.exemptes = l.slice(0, 42);
      poserDuels(
        m,
        e,
        'Tour préliminaire',
        bas.slice(0, 6).map((c, i) => [c, bas[11 - i]]),
        K.creneaux(`${Y - 1}-juin`),
      );
    },
    (m, e) => {
      const Y = e.annee,
        R = generateur(m.sel.graine, e.id, 'tirage'),
        cases =
          Y === 2027
            ? [...K.creneaux('2026-automne', 2), ...K.creneaux('2026-novembre'), ...K.creneaux('2027-mars')]
            : [...K.creneaux(`${Y - 1}-automne`), ...K.creneaux(`${Y - 1}-novembre`)],
        groupes =
          Y === 2027
            ? K.CAN_2027
            : tirerGroupes(chapeauxDe(classes(m, [...e.exemptes, ...gagnants(m, e, 'Tour préliminaire')]), 12), 12, R, {
                permis: (g, c) => !(e.hotes.includes(c) && g.some((x) => e.hotes.includes(x))),
              });
      groupes.forEach((g, i) => poserGroupe(m, e, `Groupe ${LETTRES[i]}`, journees(g, true), cases));
    },
    (m, e) => {
      /* deux places par groupe ; un hôte en prend une, quel que soit son rang */
      e.qualifies = Object.keys(e.groupes).flatMap((g) => {
        const t = codes(tableDe(m, e, g)),
          h = t.filter((c) => e.hotes.includes(c));
        return [...h, ...t.filter((c) => !h.includes(c))].slice(0, 2);
      });
    },
  ],
  'QCDM-CAF': [
    (m, e) => {
      const Y = e.annee,
        l = classes(
          m,
          membres(m, 'CAF').filter((c) => !e.hotes.includes(c)),
        ),
        R = generateur(m.sel.graine, e.id, 'tirage'),
        cases = ['automne', 'novembre']
          .flatMap((f) => K.creneaux(`${Y - 2}-${f}`))
          .concat(...['mars', 'juin'].map((f) => K.creneaux(`${Y - 1}-${f}`)));
      tirerGroupes(chapeauxDe(l, 9), 9, R).forEach((g, i) =>
        poserGroupe(m, e, `Groupe ${LETTRES[i]}`, journees(g, true), cases),
      );
    },
    (m, e) => {
      const gs = Object.keys(e.groupes),
        n = K.QUOTAS.CAF - e.hotes.filter((c) => zoneDe(c) === 'CAF').length,
        l = [1, 2].flatMap((k) => codes(niemes(m, e, gs, k, 6)));
      e.qualifies = l.slice(0, n);
      const b = l.slice(n, n + 4);
      poserDuels(
        m,
        e,
        'Barrages',
        [
          [b[0], b[3]],
          [b[1], b[2]],
        ],
        K.creneaux(`${e.annee - 1}-novembre`),
      );
    },
    (m, e) => void (e.barragistes = gagnants(m, e, 'Barrages')),
  ],
  /* ----- AFC ----- */
  'QCDM-AFC': [
    (m, e) => {
      const l = classes(
          m,
          membres(m, 'AFC').filter((c) => !e.hotes.includes(c)),
        ),
        n = 72 - l.length,
        bas = l.slice(n);
      e.exemptes = l.slice(0, n);
      poserDuels(
        ...[m, e, 'Premier tour'],
        bas.slice(0, bas.length / 2).map((c, i) => [c, bas[bas.length - 1 - i]]),
        K.creneaux(`${e.annee - 3}-mars`),
      );
    },
    (m, e) => {
      const Y = e.annee,
        R = generateur(m.sel.graine, e.id, 'deuxieme'),
        l = classes(m, [...e.exemptes, ...gagnants(m, e, 'Premier tour')]);
      tirerGroupes(chapeauxDe(l, 9), 9, R).forEach((g, i) =>
        poserGroupe(m, e, `Tour 2-${LETTRES[i]}`, journees(g, true), [
          ...K.creneaux(`${Y - 3}-automne`, 2),
          ...K.creneaux(`${Y - 3}-novembre`),
          ...K.creneaux(`${Y - 2}-mars`),
        ]),
      );
    },
    (m, e) => {
      const Y = e.annee,
        R = generateur(m.sel.graine, e.id, 'troisieme'),
        l = classes(
          m,
          [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'Tour 2'), k))),
        );
      e.troisiemeTour = l;
      tirerGroupes(chapeauxDe(l, 3), 3, R).forEach((g, i) =>
        poserGroupe(m, e, `Tour 3-${LETTRES[i]}`, journees(g, true), [
          ...['juin', 'automne', 'novembre'].flatMap((f) => K.creneaux(`${Y - 2}-${f}`)),
          ...K.creneaux(`${Y - 1}-mars`),
        ]),
      );
    },
    (m, e) => {
      const gs = noms(e, 'Tour 3'),
        R = generateur(m.sel.graine, e.id, 'quatrieme');
      e.directs = [1, 2].flatMap((k) => codes(niemes(m, e, gs, k)));
      const l = classes(
        m,
        [3, 4].flatMap((k) => codes(niemes(m, e, gs, k))),
      );
      tirerGroupes(chapeauxDe(l, 2), 2, R).forEach((g, i) =>
        poserGroupe(m, e, `Tour 4-${LETTRES[i]}`, journees(g), K.creneaux(`${e.annee - 1}-automne`, 3)),
      );
    },
    (m, e) => {
      const n = K.QUOTAS.AFC - e.hotes.filter((c) => zoneDe(c) === 'AFC').length - e.directs.length,
        l = [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'Tour 4'), k)));
      e.qualifies = [...e.directs, ...l.slice(0, n)];
      poserDuels(m, e, 'Barrage', [l.slice(n, n + 2)], K.creneaux(`${e.annee - 1}-novembre`));
    },
    (m, e) => void (e.barragistes = gagnants(m, e, 'Barrage')),
  ],
  QASIE: [
    (m, e) => {
      const q = m.sel.editions[`QCDM-AFC-${e.annee - 1}`];
      e.directs = [...new Set([...e.hotes, ...(q?.troisiemeTour ?? classes(m, membres(m, 'AFC')).slice(0, 18))])];
      const n = 24 - e.directs.length,
        l = classes(
          m,
          membres(m, 'AFC').filter((c) => !e.directs.includes(c)),
        ).slice(0, 2 * n);
      poserDuels(
        m,
        e,
        'Barrages',
        l.slice(0, n).map((c, i) => [c, l[2 * n - 1 - i]]),
        K.creneaux(`${e.annee - 1}-automne`, 2),
      );
    },
    (m, e) => void (e.qualifies = [...e.directs, ...gagnants(m, e, 'Barrages')]),
  ],
  /* ----- Concacaf ----- */
  CNL: [
    (m, e) => {
      const A = e.annee,
        tous = classes(m, membres(m, 'CONCACAF')),
        /* les territoires hors FIFA n'existent pas dans le jeu : leurs places reviennent au classement */
        depart = () => {
          const a = [...new Set([...K.CONCACAF_A, ...tous])].slice(0, 16),
            r = tous.filter((c) => !a.includes(c));
          return { A: a, B: r.slice(0, 12), C: r.slice(12) };
        },
        L = (e.ligues = m.sel.ligues.CONCACAF ?? depart()),
        R = generateur(m.sel.graine, e.id, 'tirage'),
        quatre = K.creneaux(`${A}-automne`),
        six = [...quatre, ...K.creneaux(`${A}-novembre`)],
        a = classes(m, L.A);
      e.exemptes = a.slice(0, 4);
      tirerGroupes(chapeauxDe(a.slice(4), 2), 2, R).forEach((g, i) =>
        poserGroupe(m, e, `A${i + 1}`, melanger(journees(g), R).slice(0, 4), quatre),
      );
      tirerGroupes(chapeauxDe(classes(m, L.B), 3), 3, R).forEach((g, i) =>
        poserGroupe(m, e, `B${i + 1}`, journees(g, true), six),
      );
      tirerGroupes(chapeauxDe(classes(m, L.C), 2), 2, R).forEach((g, i) =>
        poserGroupe(m, e, `C${i + 1}`, journees(g, true), six),
      );
    },
    (m, e) => {
      const gs = noms(e, 'A'),
        l = [1, 2].flatMap((k) => codes(niemes(m, e, gs, k)));
      poserDuels(
        m,
        e,
        TOURS[8],
        l.map((c, i) => [e.exemptes[3 - i], c]),
        K.creneaux(`${e.annee}-novembre`),
      );
    },
    (m, e) => {
      const g = classes(m, gagnants(m, e, TOURS[8])),
        q = duTour(m, e, TOURS[8]).filter((x) => x.manche === 2),
        b = [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'B'), k))),
        A = noms(e, 'A');
      /* qualifiés directs et participants au tour préliminaire de la Gold Cup suivante */
      e.goldDirects = [...g, ...b.slice(0, 4)];
      e.goldPreliminaire = [
        ...q.map((x) => perdantDe(m, x)),
        ...[3, 4].flatMap((k) => codes(niemes(m, e, A, k))),
        ...b.slice(4),
      ];
      poserDuels(
        m,
        e,
        TOURS[4],
        [
          [g[0], g[3]],
          [g[1], g[2]],
        ],
        K.creneaux(`${e.annee + 1}-mars`, 1),
        { neutre: true },
      );
    },
    (m, e) =>
      poserDuels(m, e, 'Finale', [gagnants(m, e, TOURS[4])], K.creneaux(`${e.annee + 1}-mars`, 1, 1), { neutre: true }),
    (m, e) => {
      conclure(m, e);
      const bas = [5, 6].flatMap((k) => codes(niemes(m, e, noms(e, 'A'), k))),
        monte = [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'B'), k))).slice(0, 4),
        chute = codes(niemes(m, e, noms(e, 'B'), 4)),
        remonte = [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'C'), k))).slice(0, 3),
        L = e.ligues;
      m.sel.ligues.CONCACAF = {
        A: [...L.A.filter((c) => !bas.includes(c)), ...monte],
        B: [...L.B.filter((c) => !monte.includes(c) && !chute.includes(c)), ...bas, ...remonte],
        C: [...L.C.filter((c) => !remonte.includes(c)), ...chute],
      };
    },
  ],
  QGOLD: [
    (m, e) => {
      const c = m.sel.editions[`CNL-${e.annee - 1}`];
      if (c && !c.goldDirects) return false;
      const tous = classes(m, membres(m, 'CONCACAF'));
      e.invitee = e.annee === 2027 ? ['KSA'] : [];
      e.directs = [...(c?.goldDirects ?? tous.slice(0, 8)), ...e.invitee];
      const n = 16 - e.directs.length,
        l = classes(
          m,
          [...new Set([...(c?.goldPreliminaire ?? []), ...tous])].filter((x) => !e.directs.includes(x)).slice(0, 2 * n),
        );
      poserDuels(
        m,
        e,
        'Tour préliminaire',
        l.slice(0, n).map((x, i) => [x, l[2 * n - 1 - i]]),
        K.creneaux(`${e.annee}-mars`),
      );
    },
    (m, e) => void (e.qualifies = [...e.directs, ...gagnants(m, e, 'Tour préliminaire')]),
  ],
  'QCDM-CONCACAF': [
    (m, e) => {
      const l = classes(
          m,
          membres(m, 'CONCACAF').filter((c) => !e.hotes.includes(c)),
        ),
        n = 48 - l.length,
        bas = l.slice(n);
      e.exemptes = l.slice(0, n);
      poserDuels(
        ...[m, e, 'Premier tour'],
        bas.slice(0, bas.length / 2).map((c, i) => [c, bas[bas.length - 1 - i]]),
        K.creneaux(`${e.annee - 3}-automne`, 2),
      );
    },
    (m, e) => {
      const Y = e.annee,
        R = generateur(m.sel.graine, e.id, 'deuxieme'),
        l = classes(m, [...e.exemptes, ...gagnants(m, e, 'Premier tour')]);
      tirerGroupes(chapeauxDe(l, 6), 6, R).forEach((g, i) =>
        poserGroupe(m, e, `Tour 2-${LETTRES[i]}`, journees(g, true), [
          ...K.creneaux(`${Y - 3}-automne`, 2, 2),
          ...K.creneaux(`${Y - 3}-novembre`),
          ...K.creneaux(`${Y - 2}-mars`),
        ]),
      );
    },
    (m, e) => {
      const Y = e.annee,
        R = generateur(m.sel.graine, e.id, 'final'),
        l = classes(
          m,
          [1, 2].flatMap((k) => codes(niemes(m, e, noms(e, 'Tour 2'), k))),
        );
      tirerGroupes(chapeauxDe(l, 3), 3, R).forEach((g, i) =>
        poserGroupe(m, e, `Tour final-${LETTRES[i]}`, journees(g, true), [
          ...K.creneaux(`${Y - 2}-juin`),
          ...K.creneaux(`${Y - 1}-automne`),
        ]),
      );
    },
    (m, e) => {
      const n = K.QUOTAS.CONCACAF - e.hotes.filter((c) => zoneDe(c) === 'CONCACAF').length,
        l = [1, 2, 3].flatMap((k) => codes(niemes(m, e, noms(e, 'Tour final'), k)));
      e.qualifies = l.slice(0, n);
      poserDuels(m, e, 'Barrage', [l.slice(n, n + 2)], K.creneaux(`${e.annee - 1}-novembre`));
    },
    (m, e) => void (e.barragistes = gagnants(m, e, 'Barrage')),
  ],
  /* ----- CONMEBOL : un championnat aller-retour ----- */
  'QCDM-CONMEBOL': [
    (m, e) => {
      const Y = e.annee,
        l = melanger(
          membres(m, 'CONMEBOL').filter((c) => !e.hotes.includes(c)),
          generateur(m.sel.graine, e.id, 'tirage'),
        ),
        cases = [
          ...['automne', 'novembre'].flatMap((f) => K.creneaux(`${Y - 3}-${f}`)),
          ...['mars', 'automne', 'novembre'].flatMap((f) => K.creneaux(`${Y - 2}-${f}`)),
          ...['mars', 'juin'].flatMap((f) => K.creneaux(`${Y - 1}-${f}`)),
        ];
      poserGroupe(m, e, 'Classement', journees(l, true), cases);
    },
    (m, e) => {
      const t = codes(tableDe(m, e, 'Classement')),
        n = K.QUOTAS.CONMEBOL - e.hotes.filter((c) => zoneDe(c) === 'CONMEBOL').length;
      Object.assign(e, { qualifies: t.slice(0, n), barragistes: t.slice(n, n + 2) });
    },
  ],
  /* ----- OFC ----- */
  QOFC: [
    (m, e) => {
      const l = classes(m, membres(m, 'OFC'));
      e.directs = l.slice(0, 5);
      const b = l.slice(5);
      poserDuels(
        m,
        e,
        'Tour préliminaire',
        [
          [b[0], b[5]],
          [b[1], b[4]],
          [b[2], b[3]],
        ],
        K.creneaux(`${e.annee - 1}-automne`, 2),
      );
    },
    (m, e) => void (e.qualifies = [...e.directs, ...gagnants(m, e, 'Tour préliminaire')]),
  ],
  'QCDM-OFC': [
    (m, e) => {
      const l = classes(m, membres(m, 'OFC'));
      e.exemptes = l.slice(0, 5);
      const b = l.slice(5);
      poserDuels(
        m,
        e,
        'Premier tour',
        [
          [b[0], b[5]],
          [b[1], b[4]],
          [b[2], b[3]],
        ],
        K.creneaux(`${e.annee - 2}-automne`, 2),
      );
    },
    (m, e) => {
      const l = classes(m, [...e.exemptes, ...gagnants(m, e, 'Premier tour')]);
      tirerGroupes(chapeauxDe(l, 2), 2, generateur(m.sel.graine, e.id, 'tirage')).forEach((g, i) =>
        poserGroupe(m, e, `Groupe ${LETTRES[i]}`, journees(g), [
          ...K.creneaux(`${e.annee - 2}-automne`, 2, 2),
          ...K.creneaux(`${e.annee - 2}-novembre`, 1),
        ]),
      );
    },
    (m, e) => {
      const [a, b] = ['Groupe A', 'Groupe B'].map((g) => codes(tableDe(m, e, g)));
      poserDuels(
        m,
        e,
        TOURS[4],
        [
          [a[0], b[1]],
          [b[0], a[1]],
        ],
        K.creneaux(`${e.annee - 1}-mars`, 1),
      );
    },
    (m, e) => poserDuels(m, e, 'Finale', [gagnants(m, e, TOURS[4])], K.creneaux(`${e.annee - 1}-mars`, 1, 1)),
    (m, e) => {
      conclure(m, e);
      Object.assign(e, { qualifies: [e.vainqueur], barragistes: [e.finaliste] });
    },
  ],
  /* ----- Barrages intercontinentaux : huit équipes, deux voies, terrain neutre ----- */
  BARRAGES: [
    (m, e) => {
      const l = [];
      for (const [zone, n] of Object.entries(K.BARRAGISTES)) {
        const q = finie(m, `QCDM-${zone}-${e.annee}`),
          /* l'Europe désigne son barragiste avant ses propres barrages de mars */
          b = m.sel.editions[`QCDM-${zone}-${e.annee}`]?.barragistes;
        if (q === null && !b) return false;
        l.push(
          ...(b ??
            classes(
              m,
              membres(m, zone).filter((c) => !e.hotes.includes(c)),
            ).slice(K.QUOTAS[zone], K.QUOTAS[zone] + n)),
        );
      }
      const t = classes(m, l),
        voies = tirerGroupes(chapeauxDe(t, 2), 2, generateur(m.sel.graine, e.id, 'tirage'), {
          places: { [t[0]]: 0, [t[1]]: 1 },
          permis: (g, c) => !g.some((x) => zoneDe(x) === zoneDe(c)),
        });
      e.voies = voies;
      poserDuels(
        ...[m, e, TOURS[4]],
        voies.flatMap((v) => [
          [v[0], v[3]],
          [v[1], v[2]],
        ]),
        K.creneaux(`${e.annee}-mars`, 1),
        { neutre: true },
      );
    },
    (m, e) =>
      poserDuels(m, e, 'Finales', chapeauxDe(gagnants(m, e, TOURS[4]), 2), K.creneaux(`${e.annee}-mars`, 1, 1), {
        neutre: true,
      }),
    (m, e) => void (e.qualifies = gagnants(m, e, 'Finales')),
  ],
  ...Object.fromEntries(['CDM', 'EURO', 'CAN', 'ASIE', 'COPA', 'GOLD', 'OFC'].map((t) => [t, PHASE_FINALE])),
};
/** Groupes à attendre avant d'ouvrir une phase, quand ce n'est pas tous. */
const ATTENTES = { CNL: { 1: (x) => x.tour.startsWith('A') }, QEURO: { 1: () => false } };
export const PHASES_FINALES = new Set(['CDM', 'EURO', 'CAN', 'ASIE', 'COPA', 'GOLD', 'OFC']);
/** Règle d'un match à passer au moteur : prolongation et tirs au but seulement quand un vainqueur est exigé. */
export function regleDe(m, x) {
  const e = m.sel.editions[x.comp],
    neutre = Boolean(x.neutre);
  if (!e || e.groupes?.[x.tour] || x.manche === 1) return { neutre };
  /* la petite finale et le début du tableau d'une Copa América vont droit aux tirs au but */
  const direct = x.tour === 'Troisième place' || (e.type === 'COPA' && x.tour !== 'Finale'),
    r = { prolongation: !direct, tab: true, neutre };
  if (x.manche === 2) {
    const a = m.sel.saison.parId.get(x.aller);
    r.cumul = [a.score[1], a.score[0]];
  }
  return r;
}

function estPremier(m, e, c) {
  return Object.keys(e.groupes).some((g) => e.groupes[g].includes(c) && tableDe(m, e, g)[0].code === c);
}
function parLigues(l, tailles) {
  const r = {};
  let i = 0;
  tailles.forEach((n, k) => ((r['ABC'[k]] = l.slice(i, i + n)), (i += n)));
  return r;
}
/** Composition des trois ligues suivantes, lue dans les groupes : vainqueurs promus, derniers relégués. */
function monteesEurope(m, e) {
  const place = (l, k) => codes(niemes(m, e, noms(e, l), k));
  if (e.annee === 2026) {
    const a = place('A', 4),
      b2 = place('B', 2),
      b4 = place('B', 4),
      c2 = place('C', 2);
    /* passage de quatre à trois ligues de dix-huit ; faute de dates, le classement remplace les barrages */
    return {
      A: [1, 2, 3].flatMap((k) => place('A', k)).concat(place('B', 1), b2.slice(0, 2)),
      B: [...a, ...b2.slice(2), ...place('B', 3), ...b4.slice(0, 2), ...place('C', 1), ...c2.slice(0, 2)],
      C: [
        ...b4.slice(2),
        ...c2.slice(2),
        ...place('C', 3),
        ...place('C', 4),
        ...[1, 2, 3].flatMap((k) => place('D', k)),
      ],
    };
  }
  const bas = (l) => [...place(l, 6), place(l, 5).at(-1)],
    haut = (l) => [...place(l, 1), place(l, 2)[0]],
    tous = (l) => noms(e, l).flatMap((g) => e.groupes[g]);
  return {
    A: [...tous('A').filter((c) => !bas('A').includes(c)), ...haut('B')],
    B: [...tous('B').filter((c) => !haut('B').includes(c) && !bas('B').includes(c)), ...bas('A'), ...haut('C')],
    C: [...tous('C').filter((c) => !haut('C').includes(c)), ...bas('B')],
  };
}

/* ---------- Programme ---------- */
const NOMS = {
  LDN: (a) => `Ligue des nations ${a}-${a + 1}`,
  CNL: (a) => `Ligue des nations Concacaf ${a}-${a + 1}`,
  QEURO: (a) => `Éliminatoires de l’Euro ${a}`,
  QCAN: (a) => `Éliminatoires de la CAN ${a}`,
  QASIE: (a) => `Barrages de la Coupe d’Asie ${a}`,
  QGOLD: (a) => `Tour préliminaire de la Gold Cup ${a}`,
  QOFC: (a) => `Tour préliminaire de la Coupe d’Océanie ${a}`,
  QCDM: (a) => `Éliminatoires du Mondial ${a}`,
  BARRAGES: (a) => `Barrages intercontinentaux ${a}`,
  CDM: (a) => `Coupe du monde ${a}`,
  EURO: (a) => `Euro ${a}`,
  CAN: (a) => `Coupe d’Afrique des nations ${a}`,
  ASIE: (a) => `Coupe d’Asie ${a}`,
  GOLD: (a) => `Gold Cup ${a}`,
  COPA: (a) => `Copa América ${a}`,
  OFC: (a) => `Coupe d’Océanie ${a}`,
};
const ZONE = { LDN: 'UEFA', CNL: 'CONCACAF', QEURO: 'UEFA', QCAN: 'CAF', QASIE: 'AFC', QGOLD: 'CONCACAF', QOFC: 'OFC' },
  ZONE_FINALE = { EURO: 'UEFA', CAN: 'CAF', ASIE: 'AFC', GOLD: 'CONCACAF', COPA: 'CONMEBOL', OFC: 'OFC' };
/** Début et fin d'une phase finale, quand l'organisateur n'a rien publié : mêmes semaines que la dernière édition. */
function datesDe(type, Y) {
  if (K.DATES_TOURNOIS[`${type}-${Y}`]) return K.DATES_TOURNOIS[`${type}-${Y}`];
  return {
    CDM: [`${Y}-06-08`, `${Y}-07-21`],
    EURO: [`${Y}-06-09`, `${Y}-07-09`],
    COPA: [`${Y}-06-09`, `${Y}-07-09`],
    CAN: [`${Y}-06-13`, `${Y}-07-11`],
    GOLD: [`${Y}-06-17`, `${Y}-07-11`],
    ASIE: [`${Y}-01-07`, `${Y}-02-05`],
    OFC: [`${Y}-07-03`, `${Y}-07-16`],
  }[type];
}
const FORMAT = { CDM: 48, EURO: 24, CAN: 24, ASIE: 24, COPA: 16, GOLD: 'GOLD', OFC: 8 };
/** Éditions à ouvrir un jour donné : [jour, type, année de l'édition, zone des éliminatoires du Mondial]. */
export function programme(A) {
  const q = A % 4,
    l = [];
  if (q === 2) {
    l.push(['08-01', 'LDN', A], ['08-01', 'CNL', A]);
    if (A === 2026) l.push(['08-01', 'QCAN', 2027]);
    else l.push(['08-01', 'QASIE', A + 1], ['02-01', 'BARRAGES', A], ['04-05', 'CDM', A], ['12-01', 'ASIE', A + 1]);
    l.push(['12-01', 'QGOLD', A + 1]);
  } else if (q === 3) {
    l.push(['01-05', 'QEURO', A + 1], ['01-05', 'QCDM', A + 3, 'AFC'], ['04-08', 'GOLD', A], ['05-02', 'QCAN', A + 1]);
    if (A === 2027) l.push(['04-20', 'CAN', 2027], ['10-20', 'ASIE', 2027]);
    l.push(['08-01', 'QCDM', A + 3, 'CONCACAF'], ['08-01', 'QCDM', A + 3, 'CONMEBOL'], ['08-01', 'QOFC', A + 1]);
  } else if (q === 0) {
    l.push(['04-10', 'EURO', A], ['04-10', 'COPA', A], ['04-15', 'CAN', A], ['05-15', 'OFC', A], ['08-01', 'LDN', A]);
    l.push(
      ['08-01', 'CNL', A],
      ['08-01', 'QCDM', A + 2, 'CAF'],
      ['08-01', 'QCDM', A + 2, 'OFC'],
      ['12-01', 'QGOLD', A + 1],
    );
  } else l.push(['04-08', 'GOLD', A], ['08-01', 'QCDM', A + 1, 'UEFA']);
  return l.map(([jour, type, annee, zone]) => ({ le: `${A}-${jour}`, type, annee, zone }));
}
export function creer(m, { type, annee, zone = null }) {
  const cle = zone ? `${type}-${zone}` : type,
    id = `${cle}-${annee}`;
  if (m.sel.editions[id]) return m.sel.editions[id];
  const finale = PHASES_FINALES.has(type),
    famille = { QCDM: 'CDM', BARRAGES: 'CDM', QEURO: 'EURO', QCAN: 'CAN', QASIE: 'ASIE', CDM: 'CDM' }[type] ?? type,
    e = {
      ...{ id, type: cle, annee, zone: zone ?? ZONE[type] ?? ZONE_FINALE[type] ?? null },
      nom: NOMS[type](annee) + (zone ? `, zone ${zone}` : ''),
      ...{ phase: 0, etat: 'attente', ouverte: m.date, regles: regleDe2(type, annee) },
      hotes: ['LDN', 'CNL', 'QGOLD', 'QOFC'].includes(type) ? [] : hotesDe(m, famille, annee),
      ...(finale
        ? { format: FORMAT[type], dates: datesDe(type, annee), petiteFinale: ['CDM', 'CAN', 'COPA'].includes(type) }
        : {}),
      ...(type === 'ASIE' && annee === 2027 ? { tirageOfficiel: K.ASIE_2027, participants: K.ASIE_2027.flat() } : {}),
    };
  return (m.sel.editions[id] = e);
}
/** D'où vient la règle appliquée : un texte publié, ou la continuité du jeu. */
function regleDe2(type, annee) {
  const officielles = {
      ...{ LDN: [2026, 'ligueNations'], QEURO: [2028, 'euro2028'], EURO: [2028, 'euro2028'], QCAN: [2027, 'can2027'] },
      ...{
        CAN: [2027, 'can2027'],
        ASIE: [2027, 'asie2027'],
        GOLD: [2027, 'goldCup2027'],
        QGOLD: [2027, 'goldCup2027'],
      },
      ...{
        COPA: [2028, 'copa2028'],
        QCDM: [2030, 'mondial2030'],
        BARRAGES: [2030, 'mondial2030'],
        CDM: [2030, 'mondial2030'],
      },
    }[type],
    officiel = officielles?.[0] === annee;
  return { statut: officiel ? 'officiel' : 'continuite', source: officiel ? officielles[1] : 'continuite' };
}
/** Fait avancer chaque édition dont la phase est entièrement jouée. Rend celles qui se terminent et les tours ouverts. */
export function avancer(m) {
  const S = m.sel,
    finies = [],
    ouvertes = [];
  for (const e of Object.values(S.editions)) {
    if (e.etat === 'fini') continue;
    for (let garde = 0; garde < 8; garde++) {
      const phases = TYPES[e.type],
        /* une phase peut n'attendre qu'une partie des groupes : la ligue A de la Concacaf finit avant les autres */
        attendus = ATTENTES[e.type]?.[e.phase];
      if (matchsDe(m, e).some((x) => !x.score && (!attendus || attendus(x)))) break;
      if (e.phase >= phases.length) {
        e.etat = 'fini';
        e.finieLe = m.date;
        /* les tableaux se figent : les matchs pourront quitter la sauvegarde */
        if (e.groupes) e.tables ??= Object.fromEntries(Object.keys(e.groupes).map((g) => [g, tableDe(m, e, g)]));
        if (e.type === 'GOLD') e.copa = meilleursGold(m, e);
        finies.push(e);
        break;
      }
      const r = phases[e.phase](m, e);
      if (r === false) break;
      e.etat = 'cours';
      if (r !== 'encore') e.phase++;
      ouvertes.push(e);
    }
  }
  return { finies, ouvertes };
}
/** Six nations de la Concacaf pour la Copa América : demi-finalistes, puis meilleurs battus des quarts. */
function meilleursGold(m, e) {
  const q = duTour(m, e, TOURS[8]),
    l = [
      ...gagnants(m, e, TOURS[8]),
      ...classes(
        m,
        q.map((x) => perdantDe(m, x)),
      ),
    ].filter((c) => zoneDe(c) === 'CONCACAF');
  return [...new Set([...l, ...classes(m, membres(m, 'CONCACAF'))])].slice(0, 6);
}
