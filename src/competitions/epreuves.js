/**
 * Les compétitions hors championnat d'une saison : participants, tirages successifs, qualifiés et vainqueurs. Chaque
 * tirage est enregistré sous forme de rencontres dans la saison ; relancer une étape ne crée jamais de doublon. Aucun
 * accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { fenetreDu } from '../selections/reglages.js';
import { COUPES, FORMATS_EUROPE, SUPERCOUPES, decaler } from './formats.js';
import {
  classerPhase,
  repartirJournees,
  tirerBarrages,
  tirerHuitiemes,
  composerChapeaux,
  tirerPhase,
  tirerTour,
} from './tirage.js';

const couper = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));

/**
 * Épreuves d'une saison. `divisions` : { pays: [clubs de D1 du plus fort au plus faible, clubs de D2] }.
 * `europe` : { UCL, UEL, UECL } listes ordonnées de 36 clubs. `super` : { 'S-FRA': [a, b], … }.
 */
export function creerEpreuves({ annee, divisions, europe, supercoupes }) {
  const r = {};
  for (const [id, f] of Object.entries(FORMATS_EUROPE)) {
    const clubs = europe[id];
    if (new Set(clubs).size !== 36) throw new Error(`${f.nom} : 36 clubs différents attendus.`);
    r[id] = { id, type: 'europe', nom: f.nom, pays: 'EUR', annee, clubs: [...clubs], tour: -1, vainqueur: null };
  }
  for (const c of COUPES)
    r[c.id] = {
      ...{ id: c.id, type: 'coupe', nom: c.nom, pays: c.pays, annee, clubs: divisions[c.pays].flat() },
      ...{ tour: -1, vainqueur: null },
    };
  for (const c of SUPERCOUPES) {
    const clubs = supercoupes[c.id];
    if (!clubs || new Set(clubs).size !== clubs.length || clubs.length !== 2 * c.tours.length) continue;
    r[c.id] = { id: c.id, type: 'super', nom: c.nom, pays: c.pays, annee, clubs, tour: -1, vainqueur: null };
  }
  return r;
}
const formatDe = (e) =>
  e.type === 'europe' ? FORMATS_EUROPE[e.id] : [...COUPES, ...SUPERCOUPES].find((c) => c.id === e.id);

/** Premier jour du tour qui suit celui d'une rencontre de coupe, ou null. Un report doit se jouer avant. */
export function tourSuivantLe(e, m) {
  if (!e || !m.tour) return null;
  const f = formatDe(e),
    i = f?.tours?.findIndex(([nom]) => nom === m.tour) ?? -1,
    date = i >= 0 ? f.tours[i + 1]?.[1] : null;
  return date ? decaler(date, e.annee) : null;
}
/** Règle d'un match à élimination, à passer au moteur. `null` pour un match sans enjeu de qualification. */
export function regleDe(e, m, matchDe) {
  if (!e || m.manche === 1 || (e.type === 'europe' && !m.tour)) return null;
  const regle = { prolongation: e.type !== 'super', tab: true, neutre: Boolean(m.neutre) };
  if (m.manche === 2) {
    const a = matchDe(m.aller);
    if (!a?.score) throw new Error(`Match aller non joué : ${m.aller}`);
    regle.cumul = [a.score[1], a.score[0]];
  }
  return regle;
}
/** Club qualifié à l'issue d'une rencontre décisive. */
export function qualifie(m, matchDe) {
  const a = m.manche === 2 ? matchDe(m.aller).score : [0, 0],
    d = m.score[0] + a[1] - (m.score[1] + a[0]) || (m.tab ? m.tab[0] - m.tab[1] : 0);
  if (!d) throw new Error(`Aucun qualifié : ${m.id}`);
  return d > 0 ? m.dom : m.ext;
}

/** Rencontres d'un tour. `paires` : [reçoit à l'aller, reçoit au retour]. */
function rencontres(e, paires, { tour, nom, dates, jours, neutre = false }) {
  return paires.flatMap(([a, b], i) => {
    const base = { comp: e.id, journee: tour + 1, tour: nom, neutre, fixe: neutre, heure: i % 2 ? '18:45' : '21:00' },
      id = `${e.id}-${e.annee}-T${tour + 1}-${i + 1}`,
      /* un tour réparti sur trois soirs est centré sur le mercredi */
      d = (date) => {
        let q = neutre ? date : ajouterJours(date, (i % jours) - (jours === 3 ? 1 : 0));
        /* un tour qui déborde sur une fenêtre FIFA attend le retour des internationaux */
        for (let k = 0; !neutre && k < 3 && fenetreDu(q); k++) q = ajouterJours(q, 1);
        return q;
      };
    if (dates.length === 1) return [{ ...base, id, date: d(dates[0]), manche: null, aller: null, dom: a, ext: b }];
    return [
      { ...base, id: `${id}a`, date: d(dates[0]), manche: 1, aller: null, dom: a, ext: b },
      { ...base, id: `${id}r`, date: d(dates[1]), manche: 2, aller: `${id}a`, dom: b, ext: a },
    ];
  });
}

/** Avance une épreuve d'une étape si le tour en cours est terminé. Rend les nouvelles rencontres, sinon null. */
export function etape(e, { graine, saison, paysDe }) {
  if (e.vainqueur) return null;
  const R = generateur(graine, e.id, e.annee, e.tour + 1, 'tirage'),
    matchDe = (id) => saison.parId.get(id),
    siens = saison.autres.filter((m) => m.comp === e.id);
  if (siens.some((m) => !m.score)) return null;
  if (e.type === 'barrage') return etapeBarrage(e, siens, matchDe);
  const f = formatDe(e),
    dates = (l) => l.map((d) => decaler(d, e.annee));
  if (e.type === 'europe') {
    if (e.tour < 0) {
      const chapeaux = composerChapeaux(
          e.clubs.map((id) => ({ id, pays: paysDe(id) })),
          36 / f.chapeaux,
        ),
        journees = repartirJournees(chapeaux.flat(), tirerPhase(chapeaux, f.parChapeau, R), f.journees.length, R);
      e.tour = 0;
      return journees.flatMap((l, j) => {
        const date = decaler(f.journees[j].date, e.annee),
          derniere = j === f.journees.length - 1;
        return l.map(([a, b], i) => ({
          ...{ id: `${e.id}-${e.annee}-J${j + 1}-${i + 1}`, comp: e.id, journee: j + 1, tour: null, manche: null },
          ...{ date: derniere ? date : ajouterJours(date, i % f.etale), heure: derniere || i % 3 ? '21:00' : '18:45' },
          /* la dernière journée se joue en même temps pour tous */
          ...{ dom: a.id, ext: b.id, neutre: false, aller: null, fixe: derniere },
        }));
      });
    }
    const phase = siens.filter((m) => !m.tour),
      ordre = classerPhase(e.clubs, phase).map((x) => x.clubId),
      passes = siens.filter((m) => m.tour && m.journee === e.tour && m.manche !== 1),
      gagnants = passes.map((m) => qualifie(m, matchDe));
    let paires;
    if (e.tour === 0) paires = tirerBarrages(ordre, R).map(([h, b]) => [b, h]);
    else if (e.tour === 1) paires = tirerHuitiemes(ordre, gagnants, R).map(([h, b]) => [b, h]);
    else if (gagnants.length === 1) return finir(e, passes[0], matchDe);
    else {
      const rang = (id) => ordre.indexOf(id);
      /* le mieux classé de la phase de ligue reçoit au retour */
      paires = couper(gagnants, 2).map(([a, b]) => (rang(a) < rang(b) ? [b, a] : [a, b]));
    }
    const [nom, ...d] = f.tours[e.tour];
    e.tour++;
    return rencontres(e, paires, {
      tour: e.tour - 1,
      nom,
      dates: dates(d),
      jours: d.length > 1 ? f.etale : 1,
      neutre: d.length === 1,
    });
  }
  /* coupes et supercoupes */
  let engages, exemptes;
  if (e.tour < 0) {
    if (e.type === 'super') engages = e.clubs;
    else {
      /* seuls les moins bien classés passent par le tour préliminaire */
      const n = 2 * (e.clubs.length - 32);
      exemptes = e.clubs.slice(0, e.clubs.length - n);
      engages = e.clubs.slice(e.clubs.length - n);
      e.exemptes = exemptes;
    }
  } else {
    const passes = siens.filter((m) => m.journee === e.tour + 1 && m.manche !== 1);
    if (e.tour === f.tours.length - 1) return finir(e, passes[0], matchDe);
    engages = passes.map((m) => qualifie(m, matchDe));
    if (e.tour === 0 && e.exemptes) {
      engages = [...e.exemptes, ...engages];
      delete e.exemptes;
    }
  }
  e.tour++;
  const [nom, ...d] = f.tours[e.tour],
    derniere = e.tour === f.tours.length - 1;
  return rencontres(e, tirerTour(engages, R), {
    ...{ tour: e.tour, nom, dates: dates(d), jours: d.length > 1 || engages.length <= 4 ? 1 : 3 },
    neutre: derniere || e.type === 'super',
  });
}
function finir(e, m, matchDe) {
  e.vainqueur = qualifie(m, matchDe);
  e.finaliste = e.vainqueur === m.dom ? m.ext : m.dom;
  return [];
}

/* ---------- Barrages de montée et de maintien ---------- */
/**
 * `forme` : 'eliminatoire' (deux confrontations à deux manches), 'six', 'quatre' ou 'france'. `clubs` : du mieux au
 * moins bien classé. `contre` : club de la division du dessus qui défend sa place, s'il y en a un.
 */
export const creerBarrage = (id, { nom, pays, annee, forme, clubs, contre = null, debut, aller = true }) => ({
  ...{ id, type: 'barrage', nom, pays, annee, forme, clubs: [...clubs, ...(contre ? [contre] : [])] },
  ...{ contre, debut, retour: aller, tour: -1, vainqueur: null, attente: null },
});
function etapeBarrage(e, siens, matchDe) {
  const passes = siens.filter((m) => m.journee === e.tour + 1 && m.manche !== 1),
    g = passes.map((m) => qualifie(m, matchDe)),
    rang = (id) => (id === e.contre ? -1 : e.clubs.indexOf(id)),
    trier = (l) => [...l].sort((a, b) => rang(a) - rang(b)),
    c = e.clubs,
    date = (k) => ajouterJours(e.debut, k);
  let paires,
    nom,
    dates,
    neutre = false;
  const t = e.tour + 1,
    decale = { six: 0, quatre: 4, france: 0, duel: 8 }[e.forme];
  if (e.forme === 'six' && t === 0)
    [paires, nom, dates] = [
      [
        [c[2], c[5]],
        [c[3], c[4]],
      ],
      'Premier tour',
      [date(0)],
    ];
  else if ((e.forme === 'six' && t === 1) || (e.forme === 'quatre' && t === 0)) {
    const l = e.forme === 'six' ? trier(g) : [c[2], c[3]];
    [paires, nom, dates] = [
      [
        [l[1], c[0]],
        [l[0], c[1]],
      ],
      'Demi-finales',
      [date(4 - decale), date(8 - decale)],
    ];
  } else if (e.forme === 'france' && t < 2) {
    if (t === 0) [paires, nom, dates] = [[[c[1], c[2]]], 'Premier barrage', [date(0)]];
    else [paires, nom, dates] = [[[c[0], g[0]]], 'Deuxième barrage', [date(4)]];
  } else if ((e.forme === 'france' && t === 2) || (e.forme === 'duel' && t === 0)) {
    const defie = e.forme === 'duel' ? c[0] : g[0];
    [paires, nom, dates] = [[[defie, e.contre]], 'Barrage décisif', [date(8 - decale), date(12 - decale)]];
  } else if ((e.forme === 'six' && t === 2) || (e.forme === 'quatre' && t === 1)) {
    const [haut, bas] = trier(g);
    neutre = !e.retour;
    [paires, nom, dates] = [
      [[bas, haut]],
      'Finale',
      e.retour ? [date(12 - decale), date(16 - decale)] : [date(13 - decale)],
    ];
  } else return finir(e, passes[0], matchDe);
  e.tour = t;
  return rencontres(e, paires, { tour: t, nom, dates, jours: 1, neutre });
}

/** Les tours d'une épreuve, pour l'affichage du tableau. */
export function toursDe(e) {
  if (e.type === 'barrage') return [];
  const f = formatDe(e);
  return f.tours.map(([nom, ...d]) => ({ nom, dates: d.map((x) => decaler(x, e.annee)) }));
}
