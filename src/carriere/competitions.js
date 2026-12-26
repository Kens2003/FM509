/** Lecture des épreuves pour les écrans et les titres. Aucun accès à la page. */
import { toursDe } from '../competitions/epreuves.js';
import { COUPES } from '../competitions/formats.js';
import { classerPhase } from '../competitions/tirage.js';
import { classer } from '../saison/classement.js';

export const ligneCompetition = (e) => {
  const l = toursDe(e).flatMap((t) => t.dates);
  return { debut: l[0] ?? e.debut ?? null, fin: l.at(-1) ?? null, vainqueur: e.vainqueur ?? null };
};
/** Titres de la base qui correspondent à nos épreuves. */
export const TITRES = [
  {
    id: 'UCL',
    titres: ['UEFA Champions League', 'European Cup / UEFA Champions League', 'European Cup/UEFA Champions League'],
  },
  { id: 'UEL', titres: ['UEFA Europa League', 'UEFA Cup / UEFA Europa League', 'UEFA Cup/UEFA Europa League'] },
  { id: 'UECL', titres: ['UEFA Conference League'] },
  ...COUPES.map((c) => ({ id: c.id, titres: c.aussi })),
];
/** Classement d'une compétition ; `null` pour une coupe. */
export function classementDe(m, comp, { journee, lieu } = {}) {
  const e = m.epreuves[comp];
  if (e) {
    if (e.type !== 'europe') return null;
    return classerPhase(
      e.clubs,
      m.saison.autres.filter((x) => x.comp === comp && !x.tour && (!journee || x.journee <= journee)),
    );
  }
  const c = m.saison.championnats.get(comp),
    ed = m.edition(comp);
  if (!c) return null;
  return classer(
    m.divisions[comp],
    c.matchs.filter((x) => !journee || x.journee <= journee),
    { points: ed.points, departage: ed.departage, lieu },
  );
}
/** Tours d'une épreuve, avec les rencontres déjà tirées. */
export function parcoursDe(m, comp) {
  const e = m.epreuves[comp];
  if (!e) return [];
  const l = m.saison.autres.filter((x) => x.comp === comp && x.tour),
    noms = [...new Set([...toursDe(e).map((t) => t.nom), ...l.map((x) => x.tour)])],
    dates = new Map(toursDe(e).map((t) => [t.nom, t.dates[0]]));
  return noms.map((nom) => {
    const ms = l.filter((x) => x.tour === nom);
    return { nom, date: ms[0]?.date ?? dates.get(nom), matchs: ms.length ? ms : [null] };
  });
}
/** Lignes d'un joueur dans les saisons archivées, une par club. */
export function saisonsPassees(m, id) {
  const r = [];
  for (const a of [...m.archives].reverse()) {
    const parClub = new Map();
    for (const [clubId, , matchs, minutes, buts, passes, note] of a.joueurs[id] ?? []) {
      const x = parClub.get(clubId) ?? { saison: a.saison, clubId, matchs: 0, minutes: 0, buts: 0, passes: 0, note: 0 };
      x.matchs += matchs;
      x.minutes += minutes;
      x.buts += buts;
      x.passes += passes;
      x.note += note / 10;
      parClub.set(clubId, x);
    }
    for (const x of parClub.values()) r.push({ ...x, note: Math.round((100 * x.note) / x.matchs) / 100 });
  }
  return r;
}
/** Titres gagnés pendant la carrière, saison en cours comprise. */
export function titres(m) {
  const r = [],
    ajouter = (comp, saison, clubId, finalisteId) =>
      clubId && r.push({ id: `${comp}-${saison}`, comp, saison, clubId, finalisteId: finalisteId ?? null });
  for (const e of Object.values(m.epreuves))
    if (e.type !== 'barrage') ajouter(e.id, `${m.annee}-${m.annee + 1}`, e.vainqueur, e.finaliste);
  for (const [id, c] of m.saison.championnats)
    if (c.matchs.every((x) => x.score)) {
      const [un, deux] = classementDe(m, id);
      ajouter(id, `${m.annee}-${m.annee + 1}`, un.clubId, deux.clubId);
    }
  for (const a of [...m.archives].reverse()) {
    for (const e of a.epreuves) if (!/^[BM]-/.test(e.id)) ajouter(e.id, a.saison, e.vainqueur, e.finaliste);
    for (const [id, l] of Object.entries(a.classements)) ajouter(id, a.saison, l[0][0], l[1][0]);
  }
  return r;
}
