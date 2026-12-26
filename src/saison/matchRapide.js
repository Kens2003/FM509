/**
 * Résultat rapide des matchs que le joueur ne dirige pas. Le moteur complet demande plus de deux secondes par match :
 * il reste réservé au match du joueur. Ici le score dépend du niveau des onze alignés, de l'avantage du terrain et du
 * hasard, avec la même formule pour tous les clubs. Même graine, même match. Aucun accès à la page.
 */
import { CLES_ATTRIBUTS } from '../donnees/configuration/attributs.js';
import { composer, EffectifIncomplet } from '../donnees/adaptateurs/adaptateurMoteur.js';
import { qualitePoste } from '../donnees/services/calculNiveau.js';
import { generateur, normale } from '../donnees/services/hasard.js';

export const REGLAGES = {
  butsDomicile: 1.5,
  butsExterieur: 1.17,
  /** effet d'un point de niveau d'écart sur les buts attendus */
  ecart: 0.065,
  /** part des joueurs laissés au repos ou absents ce jour-là */
  repos: 0.07,
  jaunes: 1.9,
  rouges: 0.06,
};
/** Poids de chaque emplacement pour marquer et pour faire marquer. */
const MARQUE = { GK: 0, RB: 0.3, RCB: 0.35, LCB: 0.35, LB: 0.3, DM: 0.4, CM: 0.8, RW: 2, AM: 1.6, LW: 2, ST: 3.2 };
const PASSE = { GK: 0.05, RB: 1.1, RCB: 0.25, LCB: 0.25, LB: 1.1, DM: 0.6, CM: 1.3, RW: 2, AM: 2.3, LW: 2, ST: 1 };
const DEFENSE = new Set(['GK', 'RB', 'RCB', 'LCB', 'LB', 'DM']);
const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));

/** Onze du jour : le meilleur, sans les quelques joueurs au repos. */
export function alignement(joueurs, R) {
  const presents = joueurs.filter(() => R() >= REGLAGES.repos);
  try {
    return composer(presents);
  } catch (e) {
    if (!(e instanceof EffectifIncomplet)) throw e;
    return composer(joueurs);
  }
}
/** `equipes` : les deux effectifs de la base, domicile d'abord. */
export function jouerRapide(cle, equipes) {
  const R = generateur(...cle, 'rapide'),
    entre = (a, b) => a + Math.floor(R() * (b - a + 1)),
    poisson = (x) => {
      const l = Math.exp(-x);
      let k = 0,
        p = R();
      while (p > l) {
        k++;
        p *= R();
      }
      return k;
    },
    tirer = (liste, poids) => {
      const t = liste.reduce((s, x) => s + poids(x), 0);
      let v = R() * t;
      for (const x of liste) if ((v -= poids(x)) < 0) return x;
      return null;
    },
    borner = (v, a, b) => Math.max(a, Math.min(b, v));
  const compos = equipes.map((l) => alignement(l, R)),
    fiche = (j, emplacement, debut) => ({
      j,
      emplacement,
      debut,
      fin: 90,
      buts: 0,
      passesD: 0,
      jaunes: 0,
      rouge: false,
      niveau: qualitePoste(j.notes, j.poste),
    }),
    feuilles = compos.map((c) => c.onze.map((x) => fiche(x.joueur, x.emplacement, 0))),
    niveaux = feuilles.map((l) => l.reduce((s, x) => s + x.niveau, 0) / 11),
    ecart = niveaux[0] - niveaux[1],
    attendus = [
      REGLAGES.butsDomicile * Math.exp(REGLAGES.ecart * ecart),
      REGLAGES.butsExterieur * Math.exp(-REGLAGES.ecart * ecart),
    ],
    score = attendus.map((x) => Math.min(9, poisson(x))),
    faits = [];

  feuilles.forEach((l, camp) => {
    /* exclusion, puis remplacements : un exclu n'est pas remplacé */
    if (R() < REGLAGES.rouges) {
      const x = l[entre(1, 10)];
      x.rouge = true;
      x.fin = entre(35, 89);
      faits.push({ min: x.fin, type: 'red', camp, x });
    }
    const banc = compos[camp].banc.filter((j) => j.poste !== 'GK').slice(0, 9);
    for (let k = entre(3, 5); k > 0 && banc.length; k--) {
      const sort = tirer(
        l.filter((x) => x.emplacement !== 'GK' && !x.debut && x.fin === 90),
        (x) => (DEFENSE.has(x.emplacement) ? 1 : 2.2),
      );
      if (!sort) break;
      const [j] = banc.splice(Math.floor(R() * Math.min(5, banc.length)), 1),
        x = fiche(j, sort.emplacement, entre(50, 86));
      sort.fin = x.debut;
      l.push(x);
      faits.push({ min: x.debut, type: 'sub', camp, x, sort });
    }
  });
  const present = (x, min) => x.debut < min && min <= x.fin,
    note = (x, c) => x.j.notes[RANG[c]] / 60;
  score.forEach((n, camp) => {
    for (let k = 0; k < n; k++) {
      const min = entre(2, 90),
        l = feuilles[camp].filter((x) => present(x, min)),
        x = tirer(l, (y) => MARQUE[y.emplacement] * note(y, 'finition') ** 2),
        pen = R() < 0.09,
        passeur =
          !pen && R() < 0.76
            ? tirer(
                l.filter((y) => y !== x),
                (y) => PASSE[y.emplacement] * note(y, 'vision') ** 2,
              )
            : null;
      x.buts++;
      if (passeur) passeur.passesD++;
      faits.push({ min, type: 'goal', camp, x, passeur, pen });
    }
  });
  feuilles.forEach((l, camp) => {
    for (let k = poisson(REGLAGES.jaunes); k > 0; k--) {
      const min = entre(8, 90),
        x = tirer(
          l.filter((y) => present(y, min) && !y.jaunes),
          (y) => (y.emplacement === 'GK' ? 0.2 : DEFENSE.has(y.emplacement) ? 1.6 : 1),
        );
      if (!x) continue;
      x.jaunes = 1;
      faits.push({ min, type: 'yellow', camp, x });
    }
  });
  const ordre = { goal: 0, yellow: 1, red: 2, sub: 3 };
  faits.sort((a, b) => a.min - b.min || ordre[a.type] - ordre[b.type]);

  const part = Math.round(borner(50 + ecart * 1.1 + normale(R) * 6, 27, 73));
  const stats = score.map((n, i) => {
    const rate = poisson(3.6 + attendus[i] * 3.2),
      passes = Math.round((i ? 100 - part : part) * 4.2 + normale(R) * 14);
    return {
      possession: i ? 100 - part : part,
      tirs: n + rate,
      cadres: n + Array.from({ length: rate }, () => R() < 0.3).filter(Boolean).length,
      passes,
      reussies: Math.round((passes * borner(83 + (niveaux[i] - 76) * 0.35 + normale(R) * 2, 74, 91)) / 100),
      corners: poisson(2.4),
      horsJeu: poisson(1),
      fautes: poisson(6.4),
    };
  });
  feuilles.forEach((l, camp) => {
    const diff = borner(score[camp] - score[1 - camp], -3, 3),
      encaisses = score[1 - camp];
    for (const x of l) {
      const temps = (x.fin - x.debut) / 90,
        defend = DEFENSE.has(x.emplacement);
      x.note =
        Math.round(
          borner(
            6.35 +
              x.buts * 0.95 +
              x.passesD * 0.6 +
              temps *
                (diff * 0.2 +
                  (defend ? (encaisses ? -0.1 * (encaisses - 1) : 0.45) : 0) +
                  (x.niveau - niveaux[1 - camp]) * 0.018) +
              normale(R) * (0.2 + 0.3 * temps) -
              x.jaunes * 0.15 -
              (x.rouge ? 1.3 : 0),
            3.5,
            9.9,
          ) * 10,
        ) / 10;
    }
  });
  return { score, faits, stats, feuilles };
}
