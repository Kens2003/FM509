/**
 * Tirages : phase de ligue européenne et tours à élimination. Même graine, même tirage. Aucun accès à la page.
 *
 * Phase de ligue, règlement UEFA 2026/27 : 36 clubs. Avec quatre chapeaux de neuf (Ligue des champions, Ligue Europa),
 * chacun rencontre deux clubs de chaque chapeau, un chez lui et un à l'extérieur : 8 matchs, 144 au total. Avec six
 * chapeaux de six (Ligue Conférence), un club par chapeau : 6 matchs, 108 au total, dont trois à domicile. Jamais deux
 * clubs du même pays, et au plus deux adversaires d'un même pays, sauf si aucun tirage ne le permet.
 */
import { melanger } from '../saison/calendrier.js';

const ESSAIS = 4000,
  /* derniers essais : deux clubs d'un même pays peuvent se rencontrer, plutôt que de bloquer la saison */
  SECOURS = 400;

/** Permutation au hasard de b, sans paire interdite : p[i] = rang dans b de l'adversaire de a[i]. */
function apparier(a, b, permis, R) {
  const choix = a.map((x) =>
      melanger(
        b.map((_, k) => k).filter((k) => permis(x, b[k])),
        R,
      ),
    ),
    prisPar = Array(b.length).fill(-1);
  const placer = (i, vus) => {
    for (const k of choix[i]) {
      if (vus.has(k)) continue;
      vus.add(k);
      if (prisPar[k] < 0 || placer(prisPar[k], vus)) {
        prisPar[k] = i;
        return true;
      }
    }
    return false;
  };
  for (const i of melanger(a.keys(), R)) if (!placer(i, new Set())) return null;
  const r = Array(a.length);
  prisPar.forEach((i, k) => (r[i] = k));
  return r;
}

/**
 * Chapeaux dans l'ordre reçu, sans laisser plus d'un tiers d'un chapeau à un même pays : au-delà, un pays très représenté
 * n'aurait plus assez d'adversaires possibles et le tirage serait impossible.
 */
export function composerChapeaux(clubs, taille) {
  const reste = [...clubs],
    r = [];
  while (reste.length) {
    const chapeau = [];
    while (chapeau.length < taille && reste.length) {
      const k = reste.findIndex((c) => chapeau.filter((x) => x.pays === c.pays).length < Math.ceil(taille / 3));
      chapeau.push(...reste.splice(Math.max(0, k), 1));
    }
    r.push(chapeau);
  }
  return r;
}

/** `chapeaux` : listes de { id, pays }. `parChapeau` : 2 (aller chez l'un, réception de l'autre) ou 1. */
export function tirerPhase(chapeaux, parChapeau, R) {
  const clubs = chapeaux.flat();
  for (let essai = 0; essai < ESSAIS + SECOURS; essai++) {
    const adversaires = new Map(clubs.map((c) => [c.id, new Set()])),
      parPays = new Map(clubs.map((c) => [c.id, {}])),
      paires = [],
      /* deux adversaires d'un même pays au plus ; trois, puis davantage, si aucun tirage n'y parvient */
      max = essai < ESSAIS * 0.75 ? 2 : essai < ESSAIS * 0.9 ? 3 : 8;
    const permis = (x, y) =>
      x.id !== y.id &&
      (essai >= ESSAIS || x.pays !== y.pays) &&
      !adversaires.get(x.id).has(y.id) &&
      (parPays.get(x.id)[y.pays] ?? 0) < max &&
      (parPays.get(y.id)[x.pays] ?? 0) < max;
    const noter = (x, y) => {
      adversaires.get(x.id).add(y.id);
      adversaires.get(y.id).add(x.id);
      for (const [u, v] of [
        [x, y],
        [y, x],
      ])
        parPays.get(u.id)[v.pays] = (parPays.get(u.id)[v.pays] ?? 0) + 1;
      paires.push([x, y]);
    };
    /* reçoit(a, b) : chaque club de a reçoit un club de b, et chaque club de b se déplace une fois */
    const recoit = (a, b) => {
      const p = apparier(a, b, permis, R);
      if (!p) return false;
      for (let i = 0; i < a.length; i++) {
        if (!permis(a[i], b[p[i]])) return false;
        noter(a[i], b[p[i]]);
      }
      return true;
    };
    const interne = (l) => {
      const reste = melanger(l, R);
      while (reste.length) {
        const x = reste.shift(),
          k = reste.findIndex((y) => permis(x, y));
        if (k < 0) return false;
        noter(x, reste.splice(k, 1)[0]);
      }
      return true;
    };
    let ok = true;
    for (let i = 0; ok && i < chapeaux.length; i++)
      for (let j = i; ok && j < chapeaux.length; j++) {
        if (parChapeau === 1) ok = i === j ? interne(chapeaux[i]) : recoit(chapeaux[i], chapeaux[j]);
        else ok = recoit(chapeaux[i], chapeaux[j]) && (i === j || recoit(chapeaux[j], chapeaux[i]));
      }
    if (ok) return parChapeau === 1 ? equilibrer(clubs, paires) : paires;
  }
  throw new Error('Tirage européen impossible avec ces clubs.');
}
/** Oriente chaque rencontre pour que tous reçoivent autant qu'ils se déplacent (parcours eulérien). */
function equilibrer(clubs, paires) {
  const voisins = new Map(clubs.map((c) => [c.id, []]));
  paires.forEach(([a, b], i) => {
    voisins.get(a.id).push([i, b]);
    voisins.get(b.id).push([i, a]);
  });
  const vu = new Set(),
    r = [];
  for (const depart of clubs) {
    let x = depart;
    for (;;) {
      const l = voisins.get(x.id);
      while (l.length && vu.has(l.at(-1)[0])) l.pop();
      if (!l.length) break;
      const [i, y] = l.pop();
      vu.add(i);
      r.push([x, y]);
      x = y;
    }
  }
  return r;
}

/** Répartit les rencontres en journées où chaque club joue une fois. */
export function repartirJournees(clubs, paires, journees, R) {
  for (let essai = 0; essai < ESSAIS; essai++) {
    let reste = [...paires];
    const r = [];
    for (let j = 0; j < journees; j++) {
      const l = couplage(clubs, reste, R);
      if (!l) break;
      r.push(l);
      const pris = new Set(l);
      reste = reste.filter((p) => !pris.has(p));
    }
    if (r.length === journees) return r;
  }
  throw new Error('Répartition des journées impossible.');
}
/** Couplage parfait : on sert d'abord le club qui a le moins de choix ; recherche bornée. */
function couplage(clubs, paires, R) {
  const libres = new Set(clubs.map((c) => c.id)),
    par = new Map(clubs.map((c) => [c.id, []])),
    r = [];
  for (const p of melanger(paires, R)) {
    par.get(p[0].id).push(p);
    par.get(p[1].id).push(p);
  }
  let budget = 3000;
  const possibles = (id) => par.get(id).filter((p) => libres.has(p[0].id) && libres.has(p[1].id));
  const avancer = () => {
    if (!libres.size) return true;
    if (budget-- <= 0) return false;
    let mieux = null;
    for (const id of libres) {
      const l = possibles(id);
      if (!mieux || l.length < mieux.length) mieux = l;
      if (!l.length) return false;
    }
    for (const p of mieux) {
      libres.delete(p[0].id);
      libres.delete(p[1].id);
      r.push(p);
      if (avancer()) return true;
      r.pop();
      libres.add(p[0].id);
      libres.add(p[1].id);
    }
    return false;
  };
  return avancer() ? r : null;
}

/**
 * Tableau après la phase de ligue : barrages 9e-24e, les mieux classés recevant au retour, puis huitièmes. Les places
 * voisines (1-2, 3-4…) sont tirées entre elles. Rend [mieux classé, moins bien classé].
 */
export function tirerBarrages(classement, R) {
  const p = (n) => classement[n - 1];
  return [
    [9, 24],
    [11, 22],
    [13, 20],
    [15, 18],
  ].flatMap(([haut, bas]) => {
    const h = melanger([p(haut), p(haut + 1)], R),
      b = melanger([p(bas), p(bas - 1)], R);
    return [
      [h[0], b[0]],
      [h[1], b[1]],
    ];
  });
}
/** Ordre du tableau pour que 1 et 2 ne puissent se croiser qu'en finale. `barrages` : vainqueurs, même ordre. */
export function tirerHuitiemes(classement, barrages, R) {
  const p = (n) => classement[n - 1],
    /* 1-2 contre les vainqueurs issus de 15-18, 3-4 contre 13-20, 5-6 contre 11-22, 7-8 contre 9-24 */
    lignes = [
      [1, 6],
      [3, 4],
      [5, 2],
      [7, 0],
    ].map(([haut, b]) => {
      const h = melanger([p(haut), p(haut + 1)], R);
      return [
        [h[0], barrages[b]],
        [h[1], barrages[b + 1]],
      ];
    });
  const [a, b, c, d] = lignes;
  return [a[0], d[0], b[0], c[0], a[1], d[1], b[1], c[1]];
}
/** Tour de coupe : appariement libre. */
export function tirerTour(clubs, R) {
  const l = melanger(clubs, R);
  return Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]]);
}

/**
 * Classement de la phase de ligue, article 18 : points, différence, buts, buts à l'extérieur, victoires, victoires à
 * l'extérieur, puis points, différence et buts des adversaires rencontrés, puis cartons (rouge 3, jaune 1), puis
 * coefficient.
 */
export function classerPhase(clubs, matchs) {
  const t = new Map(
    clubs.map((c, i) => [
      c.id ?? c,
      {
        ...{ clubId: c.id ?? c, mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, pts: 0, bExt: 0, vExt: 0, cartons: 0 },
        ...{ forme: [], adv: [], rang: i },
      },
    ]),
  );
  const joues = matchs.filter((m) => m.score).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const m of joues)
    [m.dom, m.ext].forEach((id, i) => {
      const x = t.get(id),
        e = m.score[i] - m.score[1 - i];
      x.mj++;
      x[e > 0 ? 'v' : e < 0 ? 'd' : 'n']++;
      x.forme.push(e > 0 ? 'V' : e < 0 ? 'D' : 'N');
      x.pts += e > 0 ? 3 : e < 0 ? 0 : 1;
      x.bp += m.score[i];
      x.bc += m.score[1 - i];
      x.adv.push(i ? m.dom : m.ext);
      x.cartons += m.discipline?.[i] ?? 0;
      if (i) {
        x.bExt += m.score[i];
        if (e > 0) x.vExt++;
      }
    });
  const somme = (x, f) => x.adv.reduce((s, id) => s + f(t.get(id)), 0),
    diff = (x) => x.bp - x.bc,
    criteres = [
      (x) => x.pts,
      diff,
      (x) => x.bp,
      (x) => x.bExt,
      (x) => x.v,
      (x) => x.vExt,
      (x) => somme(x, (y) => y.pts),
      (x) => somme(x, diff),
      (x) => somme(x, (y) => y.bp),
      (x) => -x.cartons,
      (x) => -x.rang,
    ];
  return [...t.values()]
    .map((x) => ({ x, k: criteres.map((f) => f(x)) }))
    .sort((a, b) => {
      for (let i = 0; i < criteres.length; i++) if (a.k[i] !== b.k[i]) return b.k[i] - a.k[i];
      return 0;
    })
    .map(({ x: { clubId, mj, v, n, d, bp, bc, pts, forme } }, i) => ({
      ...{ clubId, mj, v, n, d, bp, bc, pts },
      diff: bp - bc,
      forme: forme.slice(-5),
      place: i + 1,
    }));
}
