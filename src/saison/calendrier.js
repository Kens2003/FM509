/**
 * Calendrier d'un championnat aller-retour. C'est un calendrier propre au jeu : seuls le nombre de journées, la date
 * de début et la date de fin viennent du règlement. Même graine, même calendrier. Aucun accès à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { samediReserve } from '../selections/reglages.js';

export function melanger(liste, R) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const k = Math.floor(R() * (i + 1));
    [l[i], l[k]] = [l[k], l[i]];
  }
  return l;
}
/** 0 = lundi, 5 = samedi. */
export const jourSemaine = (d) => ((joursEntre('2026-06-29', d) % 7) + 7) % 7;

/** Tours d'un aller simple pour n places : la place n - 1 est fixe, les autres tournent. [reçoit, se déplace] */
function tours(n) {
  const m = n - 1;
  return Array.from({ length: m }, (_, t) =>
    Array.from({ length: n / 2 }, (_, i) => {
      if (!i) return t % 2 ? [t, m] : [m, t];
      const a = (t + i) % m,
        b = (t - i + m) % m;
      return i % 2 ? [a, b] : [b, a];
    }),
  );
}
/** Deux clubs d'un même stade reçoivent leurs places de façon à ne jamais recevoir le même jour. */
function repartir(clubs, stadeDe, R) {
  const n = clubs.length,
    T = tours(n),
    recoit = Array.from({ length: n }, (_, p) => T.map((t) => t.some(([a]) => a === p))),
    places = Array(n).fill(null),
    libres = new Set(places.keys()),
    parStade = new Map();
  for (const id of clubs) {
    const st = stadeDe(id);
    if (st) parStade.set(st, [...(parStade.get(st) ?? []), id]);
  }
  for (const duo of [...parStade.values()].filter((x) => x.length === 2)) {
    const l = melanger(libres, R);
    for (const a of l) {
      const b = l.find((x) => x !== a && recoit[a].every((v, t) => v !== recoit[x][t]));
      if (b === undefined) continue;
      [places[a], places[b]] = duo;
      libres.delete(a);
      libres.delete(b);
      break;
    }
  }
  const reste = melanger(
    clubs.filter((id) => !places.includes(id)),
    R,
  );
  return places.map((id) => id ?? reste.pop());
}

/** Une fin connue au mois près est placée au premier dimanche de ce mois. */
function dateComplete(d) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  let x = `${d.slice(0, 7)}-01`;
  while (jourSemaine(x) !== 6) x = ajouterJours(x, 1);
  return x;
}

/**
 * Les week-ends retenus, puis les mercredis nécessaires, dans l'ordre. `prises` : lundis des semaines déjà occupées
 * par une coupe ; elles ne servent qu'en dernier recours. `repos` : règlement d'hiver du championnat, voir
 * `TREVES_HIVER` ; il cède, semaine par semaine, quand il ne reste plus assez de dates. Les week-ends des fenêtres FIFA ne
 * sont jamais utilisés.
 */
export function creneaux(debut, fin, n, prises = new Set(), repos = null) {
  /* samedi du week-end qui contient la date, du vendredi au lundi */
  const j = jourSemaine(debut),
    premier = ajouterJours(debut, j === 0 ? -2 : 5 - j),
    jf = jourSemaine(fin),
    dernier = ajouterJours(fin, jf === 0 ? -2 : 5 - jf),
    a = debut.slice(0, 4),
    b = String(+a + 1);
  let l = [];
  for (let d = premier; d <= dernier; d = ajouterJours(d, 7)) if (!samediReserve(d)) l.push(d);
  const milieux = (dates) => dates.slice(1, -2).filter((d) => dates.includes(ajouterJours(d, 7))),
    jour = (t) => `${t < '07' ? b : a}-${t}`,
    [de, jusque] = repos?.treve ? repos.treve.map(jour) : ['9', '0'];
  /* la trêve du championnat d'abord, tant que les journées en semaine suffisent à la compenser */
  const pause = l.filter((d) => d >= de && d <= jusque);
  while (pause.length) {
    const sans = l.filter((d) => !pause.includes(d));
    if (n - sans.length <= milieux(sans).filter((d) => !prises.has(ajouterJours(d, 2))).length) {
      l = sans;
      break;
    }
    pause.pop();
  }
  /* repos restant : autour de la trêve, ou en février là où l'on joue pendant les fêtes */
  const centre = jour(repos?.centre ?? '12-30'),
    hiver = l
      .filter((d) => d > `${a}-12-15` && d < `${b}-02-28`)
      .sort((x, y) => Math.abs(joursEntre(centre, x)) - Math.abs(joursEntre(centre, y)));
  while (l.length > n && hiver.length) {
    const d = hiver.shift();
    l = l.filter((x) => x !== d);
  }
  while (l.length > n) l.splice(Math.floor(l.length / 2), 1);
  const r = l.map((date) => ({ date, semaine: false }));
  let manque = n - l.length;
  if (manque > 0) {
    let toutes = milieux(l);
    /* la journée des fêtes, entre Noël et le Nouvel An */
    const fete = repos?.fetes ? toutes.find((d) => d > `${a}-12-23` && d < `${a}-12-31`) : null;
    if (fete) {
      r.push({ date: ajouterJours(fete, 4), semaine: true });
      toutes = toutes.filter((d) => d !== fete);
      manque--;
    }
    const libres = toutes.filter((d) => !prises.has(ajouterJours(d, 2))),
      semaines = libres.length >= manque ? libres : toutes;
    if (semaines.length < manque) throw new Error('Pas assez de dates entre le début et la fin du championnat.');
    for (let k = 0; k < manque; k++) {
      const d = semaines[Math.floor(((k + 0.5) * semaines.length) / manque)];
      r.push({ date: ajouterJours(d, 4), semaine: true });
    }
  }
  return r.sort((x, y) => (x.date < y.date ? -1 : 1));
}
const HEURES = { 4: ['20:45'], 5: ['15:00', '17:00', '19:00', '21:00'], 6: ['13:00', '15:00', '17:00', '20:45'] };

/** Toutes les rencontres, dans l'ordre des journées. */
export function creerCalendrier(
  { id, clubs, debut, fin, journees, repos = null },
  graine,
  stadeDe = () => null,
  prises,
) {
  const n = clubs.length;
  if (n < 2 || n % 2 || journees !== 2 * (n - 1))
    throw new Error(`Format non pris en charge : ${n} clubs, ${journees} journées`);
  const R = generateur(graine, 'calendrier', id),
    places = repartir(clubs, stadeDe, R),
    aller = tours(n),
    toutes = [...aller, ...aller.map((t) => t.map(([a, b]) => [b, a]))],
    terme = dateComplete(fin),
    dates = creneaux(debut, terme, journees, prises, repos);
  return toutes.flatMap((paires, k) => {
    const { date, semaine } = dates[k],
      fermeture = k === journees - 1,
      apresSemaine = dates[k - 1]?.semaine && joursEntre(dates[k - 1].date, date) < 7;
    return melanger(paires, R).map(([a, b], i) => {
      let d = date,
        heure = ['19:00', '21:00'][i % 2];
      if (fermeture) [d, heure] = [terme, '21:00'];
      else if (!semaine) {
        const jour = i === 0 && !apresSemaine ? 4 : i <= n / 4 ? 5 : 6;
        d = ajouterJours(date, jour - 5);
        if (d < debut) d = debut;
        /* personne ne joue le jour de Noël */
        if (d.endsWith('-12-25')) d = ajouterJours(d, 1);
        heure = HEURES[jourSemaine(d)]?.[i % HEURES[jourSemaine(d)].length] ?? '20:45';
      }
      return {
        id: `${id}-${k + 1}-${i + 1}`,
        comp: id,
        journee: k + 1,
        date: d,
        heure,
        dom: places[a],
        ext: places[b],
      };
    });
  });
}
