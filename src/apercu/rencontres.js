/** Résultats rapides de l'aperçu. Les matchs du club dirigé peuvent passer par le moteur 11 contre 11. */
import { hasard, grain } from './hasard.js';
import { FORMATIONS, formationActuelle } from '../interface/tactique/formations.js';
import { affecter } from '../interface/tactique/composition.js';

const niveauDe = (j) => j.niveau ?? 60;
export const formationClub = (club) => formationActuelle(club.formation) ?? '4-3-3';

export function onze(club, joueurs, date) {
  const f = formationClub(club),
    H = hasard(grain(club.id + date)),
    dispo = joueurs.filter((j) => !j.blessure && !j.suspendu),
    bruit = new Map(dispo.map((j) => [j.id, H.R() * 7]));
  return {
    formation: f,
    xi: affecter(dispo, FORMATIONS[f].postes, (j) => (niveauDe(j) + bruit.get(j.id) + j.condition / 12) * 3),
  };
}
const MARQUE = { G: 0, DC: 0.25, DD: 0.25, DG: 0.25, MDC: 0.35, MC: 0.7, MD: 1, MG: 1, MOC: 1.6, AD: 2, AG: 2, BU: 3 };
const PASSE = { G: 0.05, DC: 0.2, DD: 1, DG: 1, MDC: 0.6, MC: 1.2, MD: 1.6, MG: 1.6, MOC: 2.4, AD: 2, AG: 2, BU: 1 };

/** Résultat rapide : score, buteurs, cartons, statistiques et notes, tous liés entre eux. */
export function jouerRapide(m, clubs, compos, coupe) {
  const H = hasard(grain(m.id + 'r')),
    eq = compos.map((c) => c.xi.map((j) => ({ j, but: 0, passe: 0, jaune: 0, fin: 90 }))),
    niv = compos.map((c) => c.xi.reduce((s, j) => s + niveauDe(j), 0) / 11),
    ecart = (niv[0] - niv[1]) / 11 + 0.16,
    attente = [1.36 * Math.exp(ecart * 0.75), 1.24 * Math.exp(-ecart * 0.75)],
    score = attente.map((x) => Math.min(7, H.poisson(x)));
  const buts = [],
    faits = [];
  score.forEach((n, camp) => {
    for (let k = 0; k < n; k++) {
      const b = H.poids(eq[camp], (x) => MARQUE[x.j.poste] * (x.j.attributs.technique.Finition / 60) ** 2),
        p = H.chance(0.72)
          ? H.poids(
              eq[camp].filter((x) => x !== b),
              (x) => PASSE[x.j.poste],
            )
          : null;
      b.but++;
      if (p) p.passe++;
      buts.push({
        min: H.entre(2, 90),
        camp,
        nom: b.j.court,
        id: b.j.id,
        passeurId: p?.j.id ?? null,
        pen: !p && H.chance(0.3),
        csc: false,
      });
    }
  });
  buts.sort((a, b) => a.min - b.min);
  const cartons = [0, 1].map((camp) => {
    const n = H.poisson(1.7),
      deja = new Set();
    for (let k = 0; k < n; k++) {
      const x = H.poids(eq[camp], (y) => (MARQUE[y.j.poste] < 0.5 ? 2 : 1));
      if (deja.has(x)) continue;
      deja.add(x);
      x.jaune = 1;
      faits.push({ min: H.entre(12, 90), type: 'yellow', camp, texte: x.j.court });
    }
    return deja.size;
  });
  const chang = [0, 1].map((camp) => {
    const entrants = compos[camp].banc.filter((j) => j.poste !== 'G').slice(0, 3);
    return entrants.map((j) => {
      const sort = H.poids(
          eq[camp].filter((x) => x.fin === 90 && x.j.poste !== 'G' && !buts.some((b) => b.id === x.j.id && b.min > 58)),
          () => 1,
        ),
        min = H.entre(58, 84);
      if (!sort) return null;
      sort.fin = min;
      faits.push({ min, type: 'sub', camp, texte: `${j.court} remplace ${sort.j.court}` });
      return { j, but: 0, passe: 0, jaune: 0, debut: min, fin: 90 };
    });
  });
  const part = Math.round(Math.max(32, Math.min(68, 50 + ecart * 9 + H.autour(0, 9)))),
    tirs = score.map((n, i) => n + H.poisson(Math.max(4, attente[i] * 6.4))),
    cadres = score.map((n, i) => Math.min(tirs[i], n + H.poisson((tirs[i] - n) * 0.26))),
    passes = [part, 100 - part].map((p) => Math.round(p * 8.6 + H.autour(0, 30)));
  for (const b of buts) faits.push({ min: b.min, type: 'goal', camp: b.camp, texte: b.nom + (b.pen ? ' (pen.)' : '') });
  faits.push(
    { min: 45, type: 'half', camp: -1, texte: 'Mi-temps' },
    { min: 90, type: 'end', camp: -1, texte: 'Fin du match' },
  );
  faits.sort((a, b) => a.min - b.min);
  const joueurs = eq.map((l, camp) =>
    [...l, ...chang[camp].filter(Boolean)].map((x) => {
      const d = score[camp] - score[1 - camp],
        def = ['G', 'DC', 'DD', 'DG', 'MDC'].includes(x.j.poste);
      const note =
        6.25 +
        x.but * 0.95 +
        x.passe * 0.6 +
        Math.max(-2, Math.min(2, d)) * 0.18 +
        (def && !score[1 - camp] ? 0.45 : 0) -
        x.jaune * 0.15 +
        H.autour(0, 0.55) +
        (niveauDe(x.j) - 78) * 0.012;
      return {
        id: x.j.id,
        nom: x.j.court,
        num: x.j.numero,
        note: Math.round(Math.max(3.5, Math.min(9.8, note)) * 10) / 10,
        debut: x.debut || 0,
        fin: x.fin,
        buts: x.but,
        passesD: x.passe,
        tirs: null,
        passes: null,
        reussies: null,
        jaunes: x.jaune,
        rouge: false,
      };
    }),
  );
  const tous = joueurs.flatMap((l, camp) => l.map((x) => ({ ...x, camp }))),
    h = tous.sort((a, b) => b.note - a.note)[0];
  const cr = {
    score,
    homme: { camp: h.camp, nom: h.nom, id: h.id, note: h.note },
    buts,
    faits,
    equipes: [0, 1].map((i) => ({
      nom: clubs[i].nom,
      stats: {
        possession: i ? 100 - part : part,
        tirs: tirs[i],
        cadres: cadres[i],
        xg: null,
        passes: passes[i],
        reussies: Math.round((passes[i] * H.entre(76, 89)) / 100),
        corners: H.poisson(4.6),
        horsJeu: H.poisson(1.6),
        fautes: 7 + H.poisson(5),
        jaunes: cartons[i],
        rouges: 0,
      },
      joueurs: joueurs[i],
    })),
    formations: compos.map((c) => c.formation),
  };
  if (coupe && score[0] === score[1]) cr.tab = H.chance(0.5) ? [4, 2] : [3, 5];
  return cr;
}
