/**
 * La population du football, tenue en équilibre : autant de naissances que de départs, comptées une fois par été. On
 * recycle d'abord les joueurs sans club, puis on forme des jeunes là où un club, un poste ou un pays en manque. Les
 * coefficients restent internes : aucun écran ne les montre. Aucun accès à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { inventer } from '../competitions/externes.js';
import * as J from './joueurs.js';

/** Écart toléré avec la population de départ : la marge visée laisse de la place aux arrivées en cours de saison. */
export const BANDE = 0.02;
const MARGE = 0.004,
  PLEIN = 34,
  ANNEES = 25;
/** Un joueur actif : ni retraité, ni membre d'un effectif extérieur anonyme. Les centres et les sans-club comptent. */
export const actif = (j) => !j.retraite && !j.fictif;
export const compter = (m) => {
  let n = 0;
  for (const j of m.joueurs.values()) if (actif(j)) n++;
  return n;
};
/** Repère posé une fois, quand le monde est installé ; une ancienne carrière le pose à sa reprise. */
export function ouvrir(m, etat = null) {
  m.population = structuredClone(etat) ?? { reference: compter(m), depuis: m.date, nes: 0, ans: [] };
}
/** Répartition de départ par poste et par pays d'accueil : { postes: Map, etrangers: { pays: [[nation, poids]] } }. */
function repere(m) {
  if (m.repereDemo) return m.repereDemo;
  const postes = new Map(),
    etrangers = {};
  let n = 0;
  for (const j of m.depart.values()) {
    if (j.fictif) continue;
    n++;
    postes.set(j.poste, (postes.get(j.poste) ?? 0) + 1);
    const pays = m.base.club(j.clubId)?.identite.pays;
    if (!pays || !j.nationalite || j.nationalite === pays) continue;
    const l = (etrangers[pays] ??= {});
    l[j.nationalite] = (l[j.nationalite] ?? 0) + 1;
  }
  for (const [p, v] of postes) postes.set(p, v / n);
  return (m.repereDemo = { postes, etrangers });
}
/** Part de jeunes venus d'ailleurs dans les centres d'un pays. */
const ETRANGERS = { ENG: 0.24, ESP: 0.12, FRA: 0.16, ITA: 0.18, GER: 0.18 };
/** Nom et nationalité d'un nouveau venu : le pays du club, ou un pays dont viennent vraiment ses joueurs étrangers. */
export function origine(m, c, R, pris) {
  const l = Object.entries(repere(m).etrangers[c.pays] ?? {}),
    ailleurs = m.sel && l.length && R() < (ETRANGERS[c.pays] ?? 0.15);
  if (ailleurs) {
    let v = R() * l.reduce((s, [, w]) => s + w, 0);
    const code = (l.find(([, w]) => (v -= w) < 0) ?? l[0])[0],
      x = m.sel.identite(code, R);
    if (x && !pris.has(x.nom)) return { nomUsuel: x.nom, nom: x.court, nationalite: code };
  }
  return inventer(R, c.pays, pris, m.sel ? 0 : 0.15);
}
/** Postes qui manquent au monde, du plus déficitaire au moins déficitaire, avec leur manque. */
function manques(m) {
  const compte = new Map();
  let n = 0;
  for (const j of m.joueurs.values())
    if (actif(j)) {
      n++;
      compte.set(j.poste, (compte.get(j.poste) ?? 0) + 1);
    }
  const cible = Math.max(n, m.population.reference);
  return new Map([...repere(m).postes].map(([p, part]) => [p, part * cible - (compte.get(p) ?? 0)]));
}
/**
 * Relève de l'été. `former(club, poste, R)` crée un jeune. Les clubs trop courts sont servis d'abord, par un joueur libre
 * quand il s'en trouve un de bon niveau ; le reste des naissances va aux centres, jusqu'à retrouver l'équilibre.
 */
export function relever(m, former) {
  const clubs = [...m.clubs.values()].filter((c) => c.ligue),
    R = generateur(m.graine, m.annee, 'demographie'),
    vide = manques(m),
    libres = [...m.joueurs.values()]
      .filter((j) => actif(j) && !j.clubId && !j.appel && J.ageDe(j, m.date) <= 33)
      .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1));
  const naitre = (c, poste) => {
    former(c, poste, generateur(m.graine, c.id, m.annee, 'releve', m.population.nes));
    vide.set(poste, (vide.get(poste) ?? 0) - 1);
  };
  const recycler = (c, poste) => {
    const i = libres.findIndex((j) => j.poste === poste && j.moy >= c.niveau - 9 && j.moy <= c.niveau + 3);
    if (i < 0) return false;
    const [j] = libres.splice(i, 1),
      refus = m.appliquer({
        ...{ id: `op-${m.date}-${c.id}-${j.id}-releve`, type: 'libre', joueurId: j.id, de: null, vers: c.id },
        ...{ montant: 0, salaire: J.salaireDe(j, m.date, c.ligue), duree: 1 },
      });
    return !refus.length;
  };
  const BASE = 'GK GK GK CB CB CB CB LB LB RB RB DM DM CM CM CM AM LW LW RW RW ST ST ST'.split(' ');
  for (const c of clubs) {
    const l = m.effectif(c.id).map((j) => j.poste),
      besoin = [];
    for (let k = l.filter((p) => p === 'GK').length; k < 2; k++) besoin.push('GK');
    /* la place la plus vide par rapport à un effectif normal */
    const reste = [...BASE];
    for (const p of [...l, ...besoin]) if (reste.includes(p)) reste.splice(reste.indexOf(p), 1);
    for (let k = l.length + besoin.length; k < 22; k++)
      besoin.push(reste.splice(Math.floor(R() * reste.length), 1)[0] ?? 'CM');
    for (const p of besoin) if (!recycler(c, p)) naitre(c, p);
  }
  /* le reste de la promotion mondiale : un tirage par place, pondéré par la formation de chaque club */
  const places = clubs.filter((c) => c.id !== m.formation?.clubId && m.effectif(c.id).length < PLEIN),
    poids = new Map(places.map((c) => [c, 0.35 + (c.jeunes ?? 50) / 100]));
  let n = Math.round(m.population.reference * (1 - MARGE)) - compter(m);
  for (; n > 0 && poids.size; n--) {
    let v = R() * [...poids.values()].reduce((s, w) => s + w, 0);
    const c = ([...poids].find(([, w]) => (v -= w) < 0) ?? [...poids][0])[0],
      total = [...vide.values()].reduce((s, w) => s + Math.max(0, w), 0);
    let t = R() * total;
    const poste = total ? ([...vide].find(([, w]) => (t -= Math.max(0, w)) < 0) ?? ['CM'])[0] : 'CM';
    naitre(c, poste);
    /* un club servi attend que les autres le soient */
    if (m.effectif(c.id).length >= PLEIN) poids.delete(c);
    else poids.set(c, poids.get(c) * 0.3);
  }
  for (const c of clubs) m.mesurer(c.id);
}
/** Bilan de l'année, une seule fois. `avant` : actifs à la fin de la saison, avant retraites et arrivées. */
export function bilan(m, avant) {
  const p = m.population,
    vivants = compter(m),
    postes = {},
    pays = {};
  if (p.ans.some((x) => x.annee === m.annee - 1)) return;
  for (const j of m.joueurs.values())
    if (actif(j)) {
      postes[j.poste] = (postes[j.poste] ?? 0) + 1;
      if (j.nationalite) pays[j.nationalite] = (pays[j.nationalite] ?? 0) + 1;
    }
  const debut = p.ans.at(-1)?.vivants ?? p.reference;
  p.ans.push({
    ...{ annee: m.annee - 1, debut, nes: p.nes, retraites: debut + p.nes - vivants, vivants },
    ...{ avant, libres: [...m.joueurs.values()].filter((j) => actif(j) && !j.clubId).length },
    ecart: Math.round((vivants / p.reference - 1) * 1e4) / 100,
    ...{ postes, pays },
  });
  /* le détail des vieilles années n'est plus utile */
  for (const x of p.ans.slice(0, -2)) delete x.pays;
  p.ans = p.ans.slice(-ANNEES);
  p.nes = 0;
}
