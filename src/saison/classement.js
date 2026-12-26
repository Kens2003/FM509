/**
 * Classement d'un championnat, avec les points et les critères de départage du règlement. Les confrontations directes
 * ne comptent qu'une fois toutes jouées. Fair-play, tirage au sort et match d'appui ne sont pas simulés : à égalité
 * complète, l'ordre de la liste `clubs` est gardé.
 */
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
export function classer(clubs, matchs, { points = POINTS, departage = USUEL, lieu } = {}) {
  const joues = matchs.filter((m) => m.score).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    lignes = cumuler(clubs, joues, points, lieu);
  const valeurs = (critere, groupe) => {
    const [nom, detail] = critere.split(' : ');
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
