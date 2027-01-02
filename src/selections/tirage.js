/**
 * Tirages : chapeaux, hôtes placés, interdictions. La prochaine équipe placée est toujours celle qui a le moins de groupes
 * possibles ; une impasse fait revenir en arrière, et une règle n'est jamais assouplie. Même graine, même tirage. Aucun
 * accès à la page.
 */
import { melanger } from '../saison/calendrier.js';

export class TirageImpossible extends Error {}
const ESSAIS = 60_000;
/**
 * `chapeaux` : listes de codes, une équipe de chaque par groupe. `places` : { code: groupe } déjà fixés. `permis(groupe,
 * code)` : l'équipe peut-elle rejoindre ce groupe, liste de codes ? Rend les groupes, chacun dans l'ordre des chapeaux.
 */
export function tirerGroupes(chapeaux, n, R, { places = {}, permis = () => true } = {}) {
  const grille = Array.from({ length: n }, () => Array(chapeaux.length).fill(null)),
    reste = [];
  chapeaux.forEach((l, c) => {
    if (l.length > n) throw new TirageImpossible(`Chapeau ${c + 1} : ${l.length} équipes pour ${n} groupes.`);
    for (const e of l)
      if (places[e] === undefined)
        reste.push({
          e,
          c,
          ordre: melanger(
            Array.from({ length: n }, (_, i) => i),
            R,
          ),
        });
      else grille[places[e]][c] = e;
  });
  let k = 0;
  const libres = (x) =>
    x.ordre.filter((g) => {
      if (grille[g][x.c]) return false;
      return permis(grille[g].filter(Boolean), x.e);
    });
  const poser = (l) => {
    if (!l.length) return true;
    if (++k > ESSAIS) throw new TirageImpossible('Tirage trop contraint.');
    let choix = null,
      voies = null;
    /* chapeau après chapeau ; dans un chapeau, la plus contrainte d'abord */
    const c = Math.min(...l.map((x) => x.c));
    for (const x of l) {
      const v = libres(x);
      if (!v.length) return false;
      if (x.c === c && (!voies || v.length < voies.length)) [choix, voies] = [x, v];
    }
    const suite = l.filter((x) => x !== choix);
    for (const g of voies) {
      grille[g][choix.c] = choix.e;
      if (poser(suite)) return true;
      grille[g][choix.c] = null;
    }
    return false;
  };
  if (!poser(reste))
    throw new TirageImpossible(
      `Aucun tirage ne respecte les règles. Équipes en cause : ${reste
        .filter((x) => !libres(x).length)
        .map((x) => x.e)
        .join(', ')}.`,
    );
  return grille.map((g) => g.filter(Boolean));
}
/** Découpe une liste classée en chapeaux de `n`. */
export const chapeauxDe = (l, n) =>
  Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));

/** Toutes les affiches d'un groupe, journée par journée. `retour` : aller-retour. Un nombre impair donne des exempts. */
export function journees(equipes, retour = false) {
  const l = equipes.length % 2 ? [...equipes, null] : [...equipes],
    n = l.length,
    r = [];
  for (let t = 0; t < n - 1; t++) {
    const j = [];
    for (let i = 0; i < n / 2; i++) {
      const a = l[i],
        b = l[n - 1 - i];
      if (a !== null && b !== null) j.push((t + i) % 2 ? [b, a] : [a, b]);
    }
    r.push(j);
    l.splice(1, 0, l.pop());
  }
  return retour ? [...r, ...r.map((j) => j.map(([a, b]) => [b, a]))] : r;
}
/**
 * Groupe trop grand pour que tous se rencontrent : `n` équipes, `n / 2` bandes de deux, et chacun affronte un adversaire de
 * chaque bande, la sienne comprise. `groupe` est donné du plus fort au plus faible. Rend `n / 2` journées complètes.
 */
export function rencontresPartielles(groupe, R) {
  const k = groupe.length / 2,
    bandes = chapeauxDe(groupe, 2).map((b) => (R() < 0.5 ? b : [b[1], b[0]])),
    tours = [
      bandes.map(([a, b]) => [a, b]),
      ...journees(
        melanger(
          Array.from({ length: k }, (_, i) => i),
          R,
        ),
      ).map((j) =>
        j.flatMap(([x, y]) => [
          [bandes[x][0], bandes[y][0]],
          [bandes[x][1], bandes[y][1]],
        ]),
      ),
    ];
  return equilibrer(melanger(tours, R));
}
/** Autant de matchs à domicile qu'à l'extérieur, à un près. */
function equilibrer(tours) {
  const d = new Map();
  return tours.map((j) =>
    j.map(([a, b]) => {
      const e = (d.get(a) ?? 0) - (d.get(b) ?? 0),
        [x, y] = e > 0 ? [b, a] : [a, b];
      d.set(x, (d.get(x) ?? 0) + 1);
      d.set(y, (d.get(y) ?? 0) - 1);
      return [x, y];
    }),
  );
}
/** Meilleurs troisièmes : à chaque vainqueur attendu, un troisième d'un groupe permis. Premier choix valable, sans hasard. */
export function placerTroisiemes(cases, groupes) {
  const r = {},
    pris = new Set(),
    poser = (i) => {
      if (i === cases.length) return true;
      for (const g of groupes)
        if (!pris.has(g) && cases[i].permis.includes(g)) {
          pris.add(g);
          r[cases[i].id] = g;
          if (poser(i + 1)) return true;
          pris.delete(g);
        }
      return false;
    };
  if (!poser(0)) throw new TirageImpossible('Aucune place pour les meilleurs troisièmes.');
  return r;
}
