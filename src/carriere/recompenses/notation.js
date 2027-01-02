/**
 * Mérite d'une saison, sur 100, pour le Ballon d'or. Valeur interne : elle oriente le jury et n'est jamais montrée.
 * Seuls comptent des faits joués, présents dans les matchs simulés comme dans les matchs dirigés. La MOY, le potentiel,
 * la valeur et la réputation n'entrent pas dans le calcul. Chaque mesure est comparée aux joueurs du même poste : un
 * gardien et un buteur aussi dominants l'un que l'autre obtiennent la même note. Aucun accès à la page.
 */
export const VERSION_MODELE = 2;
export const POIDS = {
  ...{ qualite: 20, impact: 18, regularite: 10, decisif: 10 },
  ...{ titres: 22, role: 8, fairPlay: 3, leadership: 3, contexte: 6 },
};
/** Part d'un titre qui revient à tout titulaire, et points individuels à partir desquels il compte en entier. */
const PART_COLLECTIVE = 0.45,
  ACTEUR = 40;
const INDIVIDUEL = ['qualite', 'impact', 'regularite', 'decisif'];
/** Volume minimal pour une évaluation honnête. */
export const MINIMUM = { matchs: 10, minutes: 900 };
export const FAMILLES = {
  GK: 'gardien',
  CB: 'central',
  ...{ LB: 'lateral', RB: 'lateral', LWB: 'lateral', RWB: 'lateral' },
  DM: 'recuperateur',
  CM: 'relayeur',
  ...{ AM: 'offensif', LM: 'offensif', RM: 'offensif', LW: 'offensif', RW: 'offensif', SS: 'offensif' },
  ...{ ST: 'buteur', CF: 'buteur' },
};
/** Responsabilités de chaque poste, dans les seules mesures que le jeu produit pour tous les matchs. */
const IMPACT = {
  gardien: { arrets: 0.6, solidite: 0.4 },
  central: { solidite: 0.7, influence: 0.15, offensive: 0.15 },
  lateral: { solidite: 0.45, offensive: 0.4, influence: 0.15 },
  recuperateur: { influence: 0.4, solidite: 0.3, offensive: 0.3 },
  relayeur: { offensive: 0.55, influence: 0.35, solidite: 0.1 },
  offensif: { offensive: 0.85, influence: 0.15 },
  buteur: { offensive: 0.9, influence: 0.1 },
};
/** Prestige relatif : victoire, finale, demi-finale, quart. */
export const PRESTIGE = {
  UCL: [10, 6, 3, 1.5],
  UEL: [6, 3.5, 1.5],
  UECL: [4, 2.2, 1],
  D1: [7, 3, 1.5],
  /* titre, deuxième, montée */
  D2: [2.5, 1, 1.5],
  coupe: [3.5, 1.5, 0.5],
  secondaire: [1.75, 0.7],
  super: [0.75, 0.2],
};
const borner = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Pondérations ---------- */
/** Difficulté d'un match, entre 0,90 et 1,12 : force de l'adversaire et déplacement. */
export const adversite = (rival, moyenne, exterieur = false) =>
  borner(1 + (rival - moyenne) * 0.012 + (exterieur ? 0.015 : 0), 0.9, 1.12);
/** Enjeu d'un match, entre 1 et 1,15. */
export function enjeu(type, tour) {
  const t = tour ?? '',
    v = t === 'Finale' ? 0.15 : /^Demi/.test(t) ? 0.11 : /^Quart/.test(t) ? 0.08 : /^Huit/.test(t) ? 0.05 : 0;
  return 1 + v * ({ europe: 1, coupe: 0.7, super: 0.4 }[type] ?? 0);
}
/** Fiabilité d'un temps de jeu : 1 à partir de 2 000 minutes. */
export const fiabilite = (minutes) => Math.min(1, Math.sqrt(Math.max(0, minutes) / 2000));
/** Part de crédit dans un titre, selon le temps joué dans la compétition et la présence en finale. */
export function participation(part, finale = false) {
  if (!(part > 0)) return 0;
  const P = [
    [0, 0.15],
    [0.2, 0.35],
    [0.5, 0.7],
    [0.75, 0.9],
    [0.9, 1],
  ];
  let v = 1;
  for (let i = 1; i < P.length; i++)
    if (part < P[i][0]) {
      const [a, b] = [P[i - 1], P[i]];
      v = a[1] + ((b[1] - a[1]) * (part - a[0])) / (b[0] - a[0]);
      break;
    }
  return Math.min(1, v + (finale ? 0.05 : 0));
}
/** Les titres s'additionnent de moins en moins : jamais plus de 22 points. */
export const pointsTitres = (prestige) => POIDS.titres * (1 - Math.exp(-prestige / 13));

/* ---------- Comparaison au poste ---------- */
/** Inverse approché de la loi normale (Acklam simplifié, assez précis pour un classement). */
function quantile(p) {
  const t = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p))),
    x = t - (2.30753 + 0.27061 * t) / (1 + 0.99229 * t + 0.04481 * t * t);
  return p < 0.5 ? -x : x;
}
/** Échelle robuste d'une mesure : moitié rang, moitié écart à la médiane. */
export function echelle(valeurs) {
  const l = valeurs.filter(Number.isFinite).sort((a, b) => a - b),
    n = l.length;
  if (!n) return () => null;
  const mediane = l[n >> 1],
    ecarts = l.map((v) => Math.abs(v - mediane)).sort((a, b) => a - b),
    sigma = ecarts[n >> 1] * 1.4826 || Math.sqrt(l.reduce((s, v) => s + (v - mediane) ** 2, 0) / n) || 1;
  const f = (v) => {
    if (!Number.isFinite(v)) return null;
    let a = 0,
      b = n;
    while (a < b) {
      const c = (a + b) >> 1;
      if (l[c] < v) a = c + 1;
      else b = c;
    }
    let egaux = a;
    while (egaux < n && l[egaux] === v) egaux++;
    const rang = quantile(borner((a + (egaux - a) / 2 + 0.25) / (n + 0.5), 0.0005, 0.9995));
    return 0.5 * rang + 0.5 * borner((v - mediane) / sigma, -5, 5);
  };
  f.mediane = mediane;
  return f;
}
/** Place dans la famille → part des points. Un joueur moyen du poste en reçoit un huitième, un joueur hors norme presque tout. */
const part = (z) => (z === null ? null : 1 / (1 + Math.exp(-(z - 1.75) * 1.1)));

/* ---------- Mérite ---------- */
/**
 * `saisons` : [{ id, postes: { CB: minutes }, matchs, minutes, note, offensive, solidite, influence, arrets, hauts,
 * grands: { n, note, faits }, homme, jaunes, rouges, prestige, role, surprise, adaptation }]. Une mesure absente vaut
 * null : elle est indisponible, jamais nulle. Rend [{ id, merite, detail }], du meilleur au moins bon.
 */
export function noterSaisons(saisons) {
  const groupes = new Map(),
    suivis = saisons.map((x) => {
      const parts = new Map();
      for (const [p, min] of Object.entries(x.postes)) {
        const f = FAMILLES[p] ?? 'relayeur';
        parts.set(f, (parts.get(f) ?? 0) + min);
      }
      const total = [...parts.values()].reduce((s, v) => s + v, 0) || 1;
      return { x, r: fiabilite(x.minutes), parts: [...parts].map(([f, v]) => [f, v / total]) };
    });
  for (const y of suivis) {
    const f = [...y.parts].sort((a, b) => b[1] - a[1])[0][0];
    if (y.x.minutes >= MINIMUM.minutes && y.x.matchs >= MINIMUM.matchs) groupes.set(f, [...(groupes.get(f) ?? []), y]);
  }
  /** Mesure brute → écart au poste, après retour vers la médiane pour les petits temps de jeu. */
  const comparer = (lire, confiance = (y) => y.r) => {
    const E = new Map([...groupes].map(([f, l]) => [f, echelle(l.map((y) => lire(y, f)))]));
    return (y, f) => {
      const e = E.get(f),
        v = lire(y, f);
      if (!e || !Number.isFinite(v)) return null;
      return e(e.mediane + confiance(y) * (v - e.mediane));
    };
  };
  const melanger = (termes) => {
    const l = termes.filter(([z]) => z !== null),
      t = l.reduce((s, [, w]) => s + w, 0);
    return t ? l.reduce((s, [z, w]) => s + z * w, 0) / t : null;
  };
  /** Un mélange de mesures est remis à l'échelle du poste : aucun poste n'est tassé par sa formule. */
  const composer = (f) => comparer(f, () => 1);
  const mesure = Object.fromEntries(
      ['offensive', 'solidite', 'influence', 'arrets'].map((k) => [k, comparer((y) => y.x[k])]),
    ),
    hauts = comparer((y) => y.x.hauts),
    presence = comparer(
      (y) => y.x.minutes,
      () => 1,
    ),
    sur = (y) => Math.min(1, Math.sqrt((y.x.grands?.n ?? 0) / 10)) * y.r,
    grandeNote = comparer((y) => (y.x.grands?.n ? y.x.grands.note : null), sur),
    grandsFaits = comparer((y) => (y.x.grands?.n ? y.x.grands.faits : null), sur);
  const M = {
      qualite: comparer((y) => y.x.note),
      impact: composer((y, f) => melanger(Object.entries(IMPACT[f]).map(([k, w]) => [mesure[k](y, f), w]))),
      regularite: composer((y, f) =>
        melanger([
          [hauts(y, f), 0.6],
          [presence(y, f), 0.4],
        ]),
      ),
      decisif: composer((y, f) =>
        melanger([
          [grandeNote(y, f), 0.7],
          [grandsFaits(y, f), 0.3],
        ]),
      ),
      leadership: comparer((y) => y.x.homme),
    },
    surprise = echelle(saisons.map((x) => x.surprise));
  return suivis
    .map((y) => {
      const { x } = y,
        d = {};
      for (const [k, f] of Object.entries(M)) {
        const l = y.parts.map(([fam, w]) => [part(f(y, fam)), w]).filter(([v]) => v !== null),
          t = l.reduce((s, [, w]) => s + w, 0);
        d[k] = t ? (POIDS[k] * l.reduce((s, [v, w]) => s + v * w, 0)) / t : null;
      }
      d.titres = pointsTitres(x.prestige ?? 0);
      /* un pilier d'une équipe sans titre garde une part de ces points : son rôle est réel */
      d.role = POIDS.role * (x.role ?? 0) * (0.4 + 0.6 * (1 - Math.exp(-(x.prestige ?? 0) / 6)));
      d.fairPlay = POIDS.fairPlay * borner(1 - (1.2 * (x.jaunes + 3 * x.rouges)) / Math.max(1, x.matchs), 0, 1);
      const c = [part(surprise(x.surprise)), x.adaptation ?? null].filter((v) => v !== null);
      d.contexte = c.length ? (POIDS.contexte * c.reduce((s, v) => s + v, 0)) / c.length : null;
      /* une mesure indisponible est remplacée par le niveau du joueur dans les autres mesures du même bloc */
      const bloc = (cles) => {
        const l = cles.filter((k) => d[k] !== null),
          max = l.reduce((s, k) => s + POIDS[k], 0),
          tous = cles.reduce((s, k) => s + POIDS[k], 0);
        return max ? (tous * l.reduce((s, k) => s + d[k], 0)) / max : 0;
      };
      /* un trophée honore d'abord ceux qui l'ont gagné : un joueur discret d'une grande équipe en garde une part réduite */
      const individuel = bloc(INDIVIDUEL),
        partage = PART_COLLECTIVE + (1 - PART_COLLECTIVE) * Math.min(1, individuel / ACTEUR);
      d.titres *= partage;
      d.role *= partage;
      const merite = individuel + d.titres + d.role + bloc(['fairPlay', 'leadership', 'contexte']);
      return { id: x.id, merite: borner(merite, 0, 100), detail: d };
    })
    .sort((a, b) => b.merite - a.merite || (a.id < b.id ? -1 : 1));
}
