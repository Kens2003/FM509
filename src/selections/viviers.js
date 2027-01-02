/**
 * Qui peut jouer pour quelle nation. Un joueur des clubs du jeu garde sa fiche unique : la sélection ne retient que son
 * identifiant. Les autres évoluent dans des championnats que le jeu ne simule pas ; leur fiche légère se recalcule à la
 * demande depuis la graine, sans copie dans la sauvegarde. Une place devenue libre revient à un jeune du pays : la
 * population de chaque vivier reste donc stable. Aucun accès à la page.
 */
import { NATION } from '../donnees/configuration/associations.js';
import { postesJouables } from '../donnees/configuration/postesProches.js';
import { calculerAge } from '../donnees/services/calculAge.js';
import { generateur, normale } from '../donnees/services/hasard.js';
import { noter } from '../competitions/externes.js';

/** Places de chaque vivier extérieur : quatre gardiens et tous les postes doublés au moins. */
const PLACES =
    'GK GK GK GK CB CB CB CB CB CB RB RB RB LB LB LB DM DM DM CM CM CM CM CM AM AM AM LW LW RW RW ST ST ST ST ST'.split(
      ' ',
    ),
  PAR_LIGNE = {
    GK: ['GK'],
    DF: ['CB', 'RB', 'CB', 'LB', 'CB', 'RB', 'LB', 'CB'],
    MF: ['CM', 'DM', 'AM', 'CM', 'DM', 'CM', 'AM'],
    FW: ['ST', 'LW', 'RW', 'ST'],
  };
export const estExterieur = (id) => id[1] === '7';
const borner = (v, a, b) => Math.max(a, Math.min(b, v));

/** Niveau international durable d'une nation, tiré de son classement de départ : 2 000 points valent 83, 720 points 47. */
export const niveauDe = (points) => 47 + 36 * borner((points - 720) / 1290, 0, 1) ** 0.82;

/* ---------- Fiches des joueurs extérieurs ---------- */
/** Évolution d'une carrière par rapport à son sommet. */
export function courbe(age) {
  if (age < 18) return -14;
  if (age < 25) return -11 * ((25 - age) / 7) ** 1.25;
  if (age <= 30) return 0;
  return -0.55 * (age - 30) ** 1.35;
}
/** Une génération est un peu meilleure ou un peu moins bonne que la précédente ; les coefficients restent internes. */
const generation = (m, code, naissance) => {
  const R = generateur(m.graine, code, Math.floor(naissance / 5), 'generation');
  return normale(R) * 1.6;
};
/**
 * Places d'un vivier : { place, poste, reel, gen0 }. Les joueurs connus occupent les premières, selon leur ligne ; un
 * mondialiste ou un joueur très capé passe devant.
 */
function placesDe(m, code) {
  const S = m.sel;
  if (S.places.has(code)) return S.places.get(code);
  const caps = new Map(S.donnees.nations[code].appeles.map((x) => [x[0], x])),
    reels = S.donnees.joueurs
      .filter((j) => j[3] === code && !m.joueurs.has(j[0]))
      .map((j) => ({ j, c: caps.get(j[0]) ?? [j[0], 0, 0, 0] }))
      .sort((a, b) => b.c[3] - a.c[3] || b.c[1] - a.c[1] || (a.j[0] < b.j[0] ? -1 : 1)),
    compteurs = { GK: 0, DF: 0, MF: 0, FW: 0 },
    r = [];
  for (const { j, c } of reels) {
    const l = PAR_LIGNE[j[4]],
      poste = l[compteurs[j[4]]++ % l.length];
    r.push({ poste, reel: j, caps: c[1], mondial: c[3] });
  }
  /* il manque des places : des joueurs simulés complètent, et seulement eux */
  const manque = [...PLACES];
  for (const x of r) {
    const i = manque.indexOf(x.poste);
    if (i >= 0) manque.splice(i, 1);
  }
  for (const poste of manque) r.push({ poste, reel: null, caps: 0, mondial: 0 });
  r.length = Math.min(r.length, 99);
  r.forEach((x, place) => (x.place = place));
  S.places.set(code, r);
  return r;
}
const RETRAIT = [1.5, 3.5, 5, 6.5, 8];
/** Identité inventée : prénom d'un joueur du pays, nom d'un autre. Jamais le nom complet d'un vrai joueur. */
export function identite(m, code, R) {
  const S = m.sel;
  if (!S.noms.has(code)) {
    const l = S.donnees.joueurs.filter((j) => j[3] === code).map((j) => j[1]);
    for (const [id] of S.donnees.nations[code]?.appeles ?? []) {
      const nom = m.depart.get(id)?.nom;
      if (nom) l.push(nom);
    }
    const composes = l.filter((n) => n.includes(' ')),
      /* dernier nom et sa particule : un deuxième prénom ne passe pas dans le nom de famille */
      coupe = (n) => [
        n.slice(0, n.indexOf(' ')),
        n.match(/ ((?:(?:[a-zé’']+|Al|El|Ben|Van|De|Di|Da|Le|La) )*\S+)$/)[1],
      ];
    S.noms.set(code, {
      vrais: new Set(l),
      prenoms: composes.map((n) => coupe(n)[0]),
      noms: composes.map((n) => coupe(n)[1]),
    });
  }
  const N = S.noms.get(code);
  if (N.prenoms.length < 4) return null;
  for (let k = 0; ; k++) {
    const nom = N.noms[Math.floor(R() * N.noms.length)],
      complet = `${N.prenoms[Math.floor(R() * N.prenoms.length)]} ${nom}`;
    if (!N.vrais.has(complet) || k > 30) return { nom: complet, court: nom };
  }
}
/** Le joueur qui occupe une place à cette date : le joueur réel, puis ses successeurs. */
function occupant(m, code, x, date) {
  const an = +date.slice(0, 4),
    rang = NATION.get(code).rang,
    base = niveauDe(m.sel.donnees.nations[code].points ?? 800);
  for (let g = 0, entree = null; ; g++) {
    const reel = g === 0 && x.reel,
      id = reel
        ? x.reel[0]
        : `P7${String(rang).padStart(3, '0')}${String(x.place).padStart(2, '0')}${String(g).padStart(2, '0')}`,
      R = generateur(m.graine, id, 'vivier'),
      naissance =
        reel?.[2] ??
        `${entree === null ? 1992 + Math.floor(R() * 15) : entree - 18 - Math.floor(R() * 3)}-${String(1 + Math.floor(R() * 12)).padStart(2, '0')}-${String(1 + Math.floor(R() * 28)).padStart(2, '0')}`,
      ne = +naissance.slice(0, 4),
      /* un joueur déjà âgé au départ finit sa saison ; les autres s'arrêtent entre 33 et 37 ans */
      fin = Math.max(g ? 0 : 2027 + Math.floor(R() * 2), ne + 33 + Math.floor(R() * 5) + (x.poste === 'GK' ? 2 : 0));
    if (an < fin) return { id, naissance, ne, reel, g, R, base };
    entree = fin;
  }
}
/**
 * Une grande nation place presque tous ses bons joueurs dans les clubs du jeu : ceux qui évoluent ailleurs sont nettement en
 * dessous. Une petite nation n'a, au contraire, que ses joueurs extérieurs. Compté une fois, au départ de la carrière.
 */
function retraitExterieur(m, code) {
  const S = m.sel;
  if (!S.presence) {
    S.presence = new Map();
    for (const j of m.depart.values())
      if (!j.fictif) S.presence.set(j.nationalite, (S.presence.get(j.nationalite) ?? 0) + 1);
  }
  return 10 * Math.min(1, (S.presence.get(code) ?? 0) / 35);
}
/** Fiche du jour d'un joueur extérieur, sans ses notes détaillées. */
function fiche(m, code, x, date) {
  const o = occupant(m, code, x, date),
    { id, naissance, ne, reel, R, base } = o,
    age = calculerAge(naissance, date) ?? 26,
    /* la hiérarchie interne d'un vivier : quelques titulaires, puis des joueurs de complément */
    rang = Math.floor(R() * RETRAIT.length),
    talent = normale(R) * 1.9,
    acquis = reel ? (x.mondial ? 1.8 : 0) + Math.min(2.2, x.caps / 25) - 1.6 - (x.caps ? 0 : 1.2) : -RETRAIT[rang],
    /* un joueur réel vaut son niveau actuel : on en déduit son sommet */
    sommet =
      base +
      acquis +
      talent +
      (reel
        ? 0.4 * -courbe(calculerAge(naissance, '2026-07-01') ?? 26)
        : 1.4 + generation(m, code, ne) - retraitExterieur(m, code)),
    moy = Math.round(borner(sommet + courbe(age), 35, 88)),
    ident = reel ? null : identite(m, code, generateur(m.graine, id, 'nom'));
  return {
    ...{ id, nation: code, exterieur: true, naissance, age, poste: x.poste, moy },
    nom: reel ? reel[1] : (ident?.nom ?? `Joueur ${id.slice(-4)}`),
    court: reel ? reel[1].split(' ').slice(-1)[0] : (ident?.court ?? null),
    club: reel && +date.slice(0, 4) <= 2027 ? (reel[5] ?? null) : null,
    simule: !reel,
    taille: x.poste === 'GK' || x.poste === 'CB' ? 187 : 179,
    forme: 50 + Math.floor(generateur(m.graine, id, date.slice(0, 7), 'forme')() * 30),
    cond: 92,
  };
}
/** Notes et postes secondaires, calculés seulement pour un joueur appelé. */
const NOTES = new Map();
export function completer(j) {
  const cle = `${j.id}|${j.moy}|${j.poste}|${j.age}`;
  if (!NOTES.has(cle)) {
    if (NOTES.size > 9000) NOTES.clear();
    const { notes } = noter({ id: j.id, moy: j.moy, poste: j.poste, age: j.age, taille: j.taille });
    NOTES.set(cle, { notes, secondaires: postesJouables(j.id, j.poste, [], notes) });
  }
  return Object.assign(j, NOTES.get(cle));
}
/** Change de mois : viviers et fiches se recalculent. */
function tourner(m) {
  const S = m.sel,
    mois = m.date.slice(0, 7);
  if (S.moisViviers !== mois) {
    S.moisViviers = mois;
    S.viviers = new Map();
    /* les fiches du mois passé se refont aussi : une partie relue ne doit rien lire de différent */
    S.fiches.clear();
  }
  return mois;
}
/** Le vivier extérieur d'une nation, recalculé une fois par mois de jeu. */
export function exterieurs(m, code) {
  const S = m.sel,
    mois = tourner(m);
  if (!S.viviers.has(code)) {
    /* l'âge se lit au premier du mois : une partie relue au milieu du mois retrouve les mêmes fiches */
    const l = placesDe(m, code).map((x) => fiche(m, code, x, `${mois}-01`));
    S.viviers.set(code, l);
    for (const j of l) S.fiches.set(j.id, j);
  }
  return S.viviers.get(code);
}
/** Une personne, quel que soit l'endroit où elle joue : la fiche du monde d'abord, puis la fiche légère. */
export function personne(m, id) {
  const j = m.joueurs.get(id);
  if (j) return j;
  if (!m.sel || !id) return null;
  tourner(m);
  if (!m.sel.fiches.has(id)) {
    const code = estExterieur(id) ? [...NATION.keys()][+id.slice(2, 5) - 1] : m.sel.horsClubs.get(id);
    if (code) exterieurs(m, code);
    /* un ancien : on remonte sa place jusqu'à la bonne génération */
    if (code && !m.sel.fiches.has(id)) {
      const x = placesDe(m, code).find((y) => y.reel?.[0] === id || y.place === +id.slice(5, 7));
      for (let a = 2026; x && a < +m.date.slice(0, 4); a++) {
        const o = fiche(m, code, x, `${a}-08-01`);
        m.sel.fiches.set(o.id, { ...o, ancien: o.id !== m.sel.viviers.get(code)?.[x.place]?.id });
      }
    }
  }
  return m.sel.fiches.get(id) ?? null;
}

/* ---------- Éligibilité ---------- */
export const CHANGEMENT = { matchsMax: 3, ageMax: 21, attente: 3 };
/**
 * Lien d'un joueur avec une association : { nation, officiels, tournoi, avant21, derniere }. Tant qu'aucun match officiel
 * n'est joué, le choix reste ouvert entre ses nationalités.
 */
export function lienDe(m, id) {
  const S = m.sel;
  if (S.liens[id]) return S.liens[id];
  if (estExterieur(id)) return { nation: [...NATION.keys()][+id.slice(2, 5) - 1], officiels: 1 };
  const appele = S.appelesDepart.get(id),
    i = m.fiches.get(id)?.international;
  if (appele) return { nation: appele.code, officiels: appele.caps ? 4 : 0, tournoi: Boolean(appele.mondial) };
  if (i?.selectionActuelle && i.nombreSelections && NATION.has(i.selectionActuelle))
    return { nation: i.selectionActuelle, officiels: 4, tournoi: false };
  return null;
}
/** Nationalités sportives possibles ; une origine inconnue reste inconnue. */
export function admissibles(m, j) {
  const i = m.fiches.get(j.id)?.international?.selectionsAdmissibles ?? [],
    l = i.length ? i : [j.nationalite];
  return l.filter((c) => NATION.has(c));
}
/** { etat, raison } : `eligible`, `interdit`, `inconnu` ou `changement` (possible après une demande). */
export function eligibilite(m, id, code) {
  const j = personne(m, id);
  if (!j) return { etat: 'inconnu', raison: 'Joueur introuvable.' };
  const lien = lienDe(m, id);
  if (lien?.nation === code) return { etat: 'eligible', raison: null };
  const l = j.exterieur ? [j.nation] : admissibles(m, j);
  if (!l.length) return { etat: 'inconnu', raison: 'Nationalité sportive non déterminée.' };
  if (!l.includes(code)) return { etat: 'interdit', raison: 'Aucun lien connu avec cette association.' };
  if (!lien?.officiels) return { etat: 'eligible', raison: null };
  if (lien.tournoi) return { etat: 'interdit', raison: 'A déjà disputé une phase finale avec un autre pays.' };
  if (lien.officiels > CHANGEMENT.matchsMax || lien.avant21 === false || !lien.derniere)
    return { etat: 'interdit', raison: 'A déjà joué en match officiel avec un autre pays.' };
  return m.date.slice(0, 4) - lien.derniere.slice(0, 4) >= CHANGEMENT.attente
    ? { etat: 'changement', raison: 'Changement d’association possible après accord de la FIFA.' }
    : { etat: 'interdit', raison: 'Trois ans doivent séparer son dernier match officiel et un changement.' };
}
/** Nation pour laquelle un joueur des clubs se présente aujourd'hui. */
export function nationDe(m, j) {
  const lien = lienDe(m, j.id);
  if (lien) return lien.nation;
  return admissibles(m, j)[0] ?? null;
}
/** Joueurs des clubs, rangés par nation ; refait à chaque fenêtre. */
export function indexer(m) {
  const r = new Map();
  for (const j of m.joueurs.values()) {
    /* les effectifs inventés des clubs extérieurs restent anonymes : aucun international n'en vient */
    if (j.retraite || j.fictif) continue;
    const c = nationDe(m, j);
    if (!c) continue;
    if (!r.has(c)) r.set(c, []);
    r.get(c).push(j);
  }
  /* un binational sans match officiel et sans place dans son premier pays peut tenter sa chance ailleurs */
  for (const [c, l] of [...r]) {
    l.sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1));
    for (const j of l.slice(45)) {
      const autre = admissibles(m, j).find((x) => x !== c && !m.sel.suspendues.includes(x));
      if (!autre || lienDe(m, j.id)?.officiels) continue;
      if (niveauDe(m.sel.points[autre] ?? 800) > j.moy + 6) continue;
      if (!r.has(autre)) r.set(autre, []);
      r.get(autre).push(j);
      l.splice(l.indexOf(j), 1);
    }
  }
  return r;
}
/** Tout le vivier d'une nation : clubs du jeu et championnats extérieurs. */
export function vivier(m, code) {
  const S = m.sel;
  if (S.indexDu !== m.date) {
    S.index = indexer(m);
    S.indexDu = m.date;
  }
  return [...(S.index.get(code) ?? []), ...exterieurs(m, code)];
}
