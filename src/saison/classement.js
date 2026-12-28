/**
 * Classement d'un championnat, avec les points et les critères de départage du règlement. Les confrontations directes
 * ne comptent qu'une fois toutes jouées. Le fair-play compte les cartons. Tirage au sort et match d'appui ne tranchent
 * qu'une fois le championnat terminé, par un sort reproductible (le match d'appui n'est pas joué sur le terrain). Avant
 * cela, à égalité complète, l'ordre de la liste `clubs` est gardé.
 */
import { empreinte } from '../donnees/services/hasard.js';
import { lireMatch } from './codage.js';

const POINTS = { victoire: 3, nul: 1, defaite: 0 };
const USUEL = ['points', 'différence de buts', 'buts marqués'];

function cumuler(ids, matchs, points, lieu) {
  const r = new Map(
    ids.map((id) => [
      id,
      { clubId: id, mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, pts: 0, forme: [], vExt: 0, bExt: 0, deduits: 0 },
    ]),
  );
  for (const m of matchs)
    [m.dom, m.ext].forEach((id, i) => {
      const x = r.get(id);
      if (!x || (lieu === 'dom' && i) || (lieu === 'ext' && !i)) return;
      const e = m.score[i] - m.score[1 - i],
        k = e > 0 ? 'V' : e < 0 ? 'D' : 'N';
      x.mj++;
      x[k.toLowerCase()]++;
      x.bp += m.score[i];
      x.bc += m.score[1 - i];
      x.pts += k === 'V' ? points.victoire : k === 'N' ? points.nul : points.defaite;
      if (i) {
        x.bExt += m.score[i];
        if (k === 'V') x.vExt++;
      }
      x.forme.push(k);
    });
  return r;
}
const SEULS = {
  points: (x) => x.pts,
  'différence de buts': (x) => x.bp - x.bc,
  'buts marqués': (x) => x.bp,
  victoires: (x) => x.v,
  "buts à l'extérieur": (x) => x.bExt,
  "victoires à l'extérieur": (x) => x.vExt,
};
const DIRECTS = {
  points: (x) => x.pts,
  résultats: (x) => x.pts,
  'différence de buts': (x) => x.bp - x.bc,
  "buts à l'extérieur": (x) => x.bExt,
};
/** Points de discipline de chaque club : un jaune retire 1, un rouge 3. */
function fairPlay(ids, matchs) {
  const r = new Map(ids.map((id) => [id, 0]));
  for (const m of matchs) {
    if (!m.brut) continue;
    for (const f of (typeof m.brut === 'string' ? lireMatch(m.brut) : m.brut).faits ?? []) {
      const id = [m.dom, m.ext][f.camp];
      if (r.has(id)) r.set(id, r.get(id) - (f.type === 'red' ? 3 : f.type === 'yellow' ? 1 : 0));
    }
  }
  return r;
}
const SORT = ['tirage au sort', "match d'appui"];
export function classer(clubs, matchs, { points = POINTS, departage = USUEL, lieu } = {}) {
  const joues = matchs.filter((m) => m.score).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    lignes = cumuler(clubs, joues, points, lieu);
  const valeurs = (critere, groupe) => {
    const [nom, detail] = critere.split(' : ');
    if (nom === 'fair-play' || nom === 'points de pénalité') {
      const f = fairPlay(clubs, joues);
      return (x) => f.get(x.clubId);
    }
    if (SORT.some((s) => nom.startsWith(s))) {
      /* seulement quand tout est joué : un titre ne se tire pas au sort en cours de saison */
      if (lieu || joues.length !== matchs.length) return null;
      const cle = joues.map((m) => `${m.dom}${m.ext}${m.score.join('-')}`).join();
      return (x) => empreinte(`${cle}|${x.clubId}`);
    }
    if (nom !== 'confrontations directes') return SEULS[nom] ?? null;
    const f = DIRECTS[detail ?? 'points'],
      ids = new Set(groupe.map((x) => x.clubId)),
      l = joues.filter((m) => ids.has(m.dom) && ids.has(m.ext));
    if (!f || lieu || l.length < ids.size * (ids.size - 1)) return null;
    const entreEux = cumuler([...ids], l, points);
    return (x) => f(entreEux.get(x.clubId));
  };
  const ranger = (groupe, k) => {
    if (groupe.length < 2) return groupe;
    if (k >= departage.length) return groupe;
    const v = valeurs(departage[k], groupe);
    if (!v) return ranger(groupe, k + 1);
    const paquets = new Map();
    for (const x of groupe) paquets.set(v(x), [...(paquets.get(v(x)) ?? []), x]);
    return [...paquets].sort((a, b) => b[0] - a[0]).flatMap(([, l]) => ranger(l, k + 1));
  };
  return ranger([...lignes.values()], 0).map(({ clubId, mj, v, n, d, bp, bc, pts, forme }, i) => ({
    ...{ clubId, mj, v, n, d, bp, bc, pts },
    diff: bp - bc,
    forme: forme.slice(-5),
    place: i + 1,
  }));
}
