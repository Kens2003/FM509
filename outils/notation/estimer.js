/**
 * Notation : transforme les faits de la base en estimations (niveaux, 58 attributs, potentiel, personnalité, valeurs).
 * Fonctions pures et déterministes : mêmes faits, même configuration → mêmes notes, à l'octet près.
 */
import { CLES_ATTRIBUTS, CLES_ENTRAINEUR, CLES_PERSONNALITE } from '../../src/donnees/configuration/attributs.js';
import {
  FORCE_CLUB,
  HOMONYMES,
  NIVEAU_CHAMPIONNAT,
  NIVEAU_DIVISIONS,
} from '../../src/donnees/configuration/niveauxClubs.js';
import { MODELE, VERSION_NOTATION } from '../../src/donnees/configuration/notation.js';
import { POSTES } from '../../src/donnees/configuration/postes.js';
import { calculerAge, ageEstime, saisonDe } from '../../src/donnees/services/calculAge.js';
import { ecartButs, estimerAttributs, estimerNiveau } from '../../src/donnees/services/calculNiveau.js';
import { estimerPotentiel } from '../../src/donnees/services/calculPotentiel.js';
import { dureeRestante, estimerSalaire, estimerValeur } from '../../src/donnees/services/calculValeur.js';
import { normaliser } from '../../src/donnees/services/gestionIdentifiants.js';
import { generateur, normale } from '../../src/donnees/services/hasard.js';

const borner = (v, a, b) => Math.min(b, Math.max(a, v));
const entier = (v, a = 1, b = 99) => Math.round(borner(v, a, b));
const moyenne = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null);
const precedente = (s, n = 1) => `${+s.slice(0, 4) - n}-${+s.slice(5) - n}`;

/** Force d'un club : niveau de son championnat, corrigé par la différence de buts par match des dernières saisons. */
export function forceClub(club, ligne, saison) {
  const actuel = NIVEAU_CHAMPIONNAT[club.championnatActuelId],
    { parBut, saisons, matchsPleinPoids, inertie } = FORCE_CLUB;
  let s = actuel * inertie,
    p = inertie;
  const compter = (championnat, diff, matchs, poids) => {
    const w = poids * Math.min(1, matchs / matchsPleinPoids);
    s += w * (NIVEAU_CHAMPIONNAT[championnat] + (diff / matchs) * parBut);
    p += w;
  };
  if (ligne?.j) compter(club.championnatActuelId, ligne.bp - ligne.bc, ligne.j, saisons[0]);
  for (let k = 1; k < saisons.length; k++) {
    const h = club.historiqueDivisions?.[precedente(saison, k)];
    if (h?.matchs) compter(h.championnatId, h.buts[0] - h.buts[1], h.matchs, saisons[k]);
  }
  return s / p;
}

/** Niveau d'un championnat cité dans des statistiques, ou null si la table ne le connaît pas. */
export function niveauDivision(nom, pays) {
  if (!nom) return null;
  const n = normaliser(nom).replace(/^(\d) /, '$1. ');
  const h = HOMONYMES[normaliser(nom)];
  if (h && pays && pays in h) return h[pays];
  if (h && pays && pays !== 'GBR') return null;
  return NIVEAU_DIVISIONS.find(([motif]) => motif.test(n))?.[1] ?? null;
}

/** Droite de régression multiple par moindres carrés (équations normales). x : lignes de variables. */
function regression(x, y) {
  const k = x[0].length,
    m = Array.from({ length: k }, (_, i) => [
      ...Array.from({ length: k }, (_, j) => x.reduce((s, l) => s + l[i] * l[j], i === j ? 1e-6 : 0)),
      x.reduce((s, l, r) => s + l[i] * y[r], 0),
    ]);
  for (let i = 0; i < k; i++)
    for (let r = 0; r < k; r++)
      if (r !== i) {
        const f = m[r][i] / m[i][i];
        for (let c = i; c <= k; c++) m[r][c] -= f * m[i][c];
      }
  return m.map((l, i) => l[k] / l[i]);
}

/** Poids des distinctions individuelles récentes d'un joueur. */
export function poidsDistinctions(recompenses, annee, D = MODELE.distinctions) {
  let s = 0;
  for (const [nom, saisons] of Object.entries(recompenses ?? {})) {
    const w = D.poids.find(([motif]) => motif.test(nom))?.[1];
    if (!w) continue;
    for (const t of saisons) {
      const age = annee - +t.slice(-4);
      if (age >= 0 && age < D.annees) s += w * (1 - age / D.annees);
    }
  }
  return s;
}
/** Indices observables d'un joueur, tirés de ses statistiques et de son parcours. */
function indices(j, x) {
  const { saison, forces, matchsClub, paysClub, historique, statistiques } = x,
    lignes = (statistiques[j.id] ?? []).filter((l) => l[2] === 'championnat' && l[4] !== null),
    poste = j.profilSportif?.postePrincipal,
    annee = +saison.slice(0, 4),
    debut = (l) => +l[0].slice(0, 4);
  const niveauLigne = ([, c, , nom]) =>
    forces.get(c) ?? (c.startsWith('=') ? niveauDivision(nom, null) : niveauDivision(nom, paysClub.get(c)));

  /* part des matchs joués : saison en cours et saison passée */
  const enCours = lignes.filter((l) => l[0] === saison && l[1] === j.clubActuelId).reduce((s, l) => s + l[4], 0),
    connue = lignes.some((l) => l[0] === saison),
    passee = lignes.filter((l) => l[0] === precedente(saison) || l[0] === String(annee)),
    dispo = matchsClub.get(j.clubActuelId) ?? 0;
  let joues = 0,
    possibles = 0;
  if (connue && dispo) {
    joues += Math.min(enCours, dispo);
    possibles += dispo;
  }
  if (passee.length) {
    joues +=
      Math.min(
        36,
        passee.reduce((s, l) => s + l[4], 0),
      ) * 0.55;
    possibles += 36 * 0.55;
  }
  /* sans tableau de statistiques : bilan au club dans la fiche */
  const club = (historique[j.id]?.clubs ?? []).filter((c) => c.clubId === j.clubActuelId && c.enCours).at(-1);
  if (!possibles && club?.matchs != null && club.debut) {
    const saisons = Math.max(0, annee - club.debut);
    possibles = Math.min(saisons * 36 + dispo, 90);
    joues = possibles ? (club.matchs / (saisons * 36 + dispo)) * possibles : 0;
  }

  /* parcours : niveau moyen des équipes fréquentées ces dernières années, pondéré par les matchs */
  let matchsParcours = 0,
    niveauParcours = 0;
  for (const l of lignes) {
    const age = annee - debut(l),
      n = age < MODELE.parcours.annees && age >= 0 ? niveauLigne(l) : null;
    if (n === null || !l[4]) continue;
    const w = l[4] * (1 - age / (MODELE.parcours.annees + 1));
    matchsParcours += w;
    niveauParcours += w * n;
  }
  /* efficacité : trois dernières saisons ; un but vaut selon le niveau du championnat */
  const recentes = lignes.filter((l) => annee - debut(l) < 3 && annee >= debut(l) && l[5] !== null);
  let matchsButs = recentes.reduce((s, l) => s + l[4], 0),
    buts = recentes.reduce((s, l) => s + l[5] * borner(1 + ((niveauLigne(l) ?? 66) - 74) * 0.03, 0.4, 1.25), 0);
  if (!matchsButs && club?.matchs) {
    matchsButs = club.matchs;
    buts = club.buts;
  }
  return {
    poste,
    niveauClub: forces.get(j.clubActuelId) ?? null,
    presence: possibles ? borner(joues / possibles, 0, 1) : null,
    matchsObserves: possibles,
    niveauParcours: matchsParcours ? niveauParcours / matchsParcours : null,
    matchsParcours,
    buts: matchsButs && buts !== null ? buts : null,
    matchsButs,
    selections: j.international?.nombreSelections ?? 0,
    distinctions: poidsDistinctions(historique[j.id]?.recompenses, annee),
  };
}

const ROLES = {
  GK: [
    ['gardien libéro', 'jeuPied sortiesHorsSurface relanceMain'],
    ['gardien de ligne', 'reflexes placement plongeon'],
  ],
  CB: [
    ['défenseur relanceur', 'passesCourtes passesLongues sangFroid'],
    ['stoppeur', 'force tete marquage'],
    ['couvreur', 'vitesse anticipation interceptions'],
  ],
  lateral: [
    ['latéral offensif', 'centres dribble appels'],
    ['latéral défensif', 'marquage taclesDebout placementDefensif'],
  ],
  DM: [
    ['récupérateur', 'taclesDebout interceptions agressivite'],
    ['meneur reculé', 'passesLongues vision technique'],
  ],
  CM: [
    ['relayeur', 'endurance collectif appels'],
    ['meneur de jeu', 'vision passesCourtes creativite'],
    ['récupérateur', 'taclesDebout interceptions agressivite'],
  ],
  AM: [
    ['meneur de jeu', 'vision passesCourtes creativite'],
    ['attaquant de soutien', 'finition appels tirsLoin'],
  ],
  cote: [
    ['ailier de débordement', 'centres vitesse acceleration'],
    ['ailier intérieur', 'finition tirsLoin technique'],
  ],
  SS: [
    ['neuf et demi', 'vision technique creativite'],
    ['chasseur de buts', 'finition appels sangFroid'],
  ],
  ST: [
    ['avant-centre de surface', 'finition sangFroid volees'],
    ['pivot', 'tete force controle'],
    ['attaquant de profondeur', 'vitesse acceleration appels'],
  ],
};
const rolesDe = (p) => ROLES[p] ?? (/B$/.test(p) ? ROLES.lateral : ROLES.cote);
const STYLES = [
  ['rapide', 'vitesse acceleration explosivite'],
  ['dribbleur', 'dribble agilite controle'],
  ['passeur', 'passesCourtes passesLongues vision'],
  ['frappeur', 'tirsLoin puissanceFrappe coupsFrancs'],
  ['aérien', 'tete detente'],
  ['infatigable', 'endurance recuperation'],
  ['puissant', 'force equilibre'],
  ['agressif', 'agressivite courage taclesGlisses'],
  ['meneur', 'leadership determination communication'],
];
const indice = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
const noteDe = (notes, cles) => moyenne(cles.split(' ').map((c) => notes[indice[c]]));

/** Estimations d'un joueur à partir de son niveau. */
function estimerJoueur(j, { niveau, confiance }, x, contexte) {
  const age = contexte.age,
    poste = j.profilSportif.postePrincipal,
    n = Math.round(niveau),
    notes = estimerAttributs({
      id: j.id,
      niveau: n,
      poste,
      age,
      tailleCm: j.identite.tailleCm ?? null,
      efficacite: x.buts === null ? 0 : ecartButs(poste, x.buts, x.matchsButs),
      capitaine: !!j.profilSportif.capitaine,
    }),
    R = generateur(j.id, 'profil', VERSION_NOTATION),
    ligne = POSTES[poste].ligne,
    technique = noteDe(notes, 'technique controle dribble'),
    deux = j.identite.piedFort === 'B';
  const roles = rolesDe(poste)
      .map(([nom, cles]) => [nom, noteDe(notes, cles)])
      .sort((a, b) => b[1] - a[1]),
    styles =
      ligne === 'gardien'
        ? []
        : STYLES.map(([nom, cles]) => [nom, noteDe(notes, cles) - n])
            .filter(([, e]) => e >= 5)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 2)
            .map(([nom]) => nom);
  const notoriete = x.editions ? borner(Math.log(x.editions) / Math.log(110), 0, 1) : 0,
    reputation = 0.72 * n + 26 * notoriete;
  const RP = generateur(j.id, 'personnalite', VERSION_NOTATION),
    personnalite = CLES_PERSONNALITE.map(() => entier(62 + 14 * normale(RP), 15, 97));
  const potentiel = estimerPotentiel({ id: j.id, niveau: n, age, poste });
  const annees = dureeRestante(contexte.contrat, contexte.date);
  return {
    notes,
    personnalite,
    profil: {
      niveauGeneral: n,
      confianceNiveau: confiance,
      ...potentiel,
      mauvaisPied: deux ? entier(technique + 4) : entier(38 + 0.32 * technique + 11 * normale(R), 20, 92),
      gestesTechniques: entier(technique - 6 + 7 * normale(R), 8, 97),
      statutEffectif: contexte.statut,
      rolesPreferes: [roles[0][0]],
      styles,
      reputationLocale: entier(reputation + 9 + (j.profilSportif.capitaine ? 5 : 0)),
      reputationNationale: entier(reputation + 2),
      reputationInternationale: entier(reputation - 10 + 10 * notoriete),
    },
    valeur: estimerValeur({ niveau: n, potentiel: potentiel.potentiel, age, poste, anneesContrat: annees }),
    salaire: contexte.championnat ? estimerSalaire({ niveau: n, age, championnatId: contexte.championnat }) : null,
  };
}

function statutDe(rang, age, niveau, equipe) {
  if (rang < 5) return 'cadre';
  if (rang < 11) return 'titulaire';
  if (age !== null && age <= 21 && niveau < equipe - 1) return 'espoir';
  return rang < 18 ? 'rotation' : 'remplacant';
}

/** base : faits assemblés (sans estimation). Renvoie { clubs, joueurs, entraineurs, diagnostic }. */
export function estimerBase(base) {
  const date = base.dateDonnees,
    saison = base.editions[0]?.saison ?? saisonDe(date),
    lignes = new Map(),
    diagnostic = new Map();
  for (const e of base.editions) for (const l of e.classement?.lignes ?? []) if (l.clubId) lignes.set(l.clubId, l);
  const forces = new Map(base.clubs.map((c) => [c.id, forceClub(c, lignes.get(c.id), saison)])),
    matchsClub = new Map([...lignes].map(([id, l]) => [id, l.j])),
    paysClub = new Map([
      ...base.references.map((r) => [r[0], r[2]]),
      ...base.clubs.map((c) => [c.id, c.identite.pays]),
    ]),
    x = { saison, forces, matchsClub, paysClub, historique: base.historique, statistiques: base.statistiques };

  const age = (j) => calculerAge(j.identite.dateNaissance, date) ?? ageEstime(j.identite.dateNaissance, date).age;
  const tous = base.joueurs
    .filter((j) => j.profilSportif?.postePrincipal)
    .map((j) => {
      const ind = indices(j, x);
      /* hors des dix championnats, le niveau du club est celui du parcours récent, sinon du club propriétaire */
      ind.niveauClub ??=
        ind.niveauParcours ?? (forces.has(j.clubProprietaireId) ? forces.get(j.clubProprietaireId) - 8 : 60);
      return {
        j,
        ind: {
          ...ind,
          age: age(j),
          editions: j.profilSportif.editionsWikipedia ?? null,
          sansArticle: !j.idsExternes?.wikipedia,
        },
      };
    });

  /* notoriété : nombre d'éditions de Wikipédia, comparé à celui des joueurs de même niveau de club et de même âge */
  const observes = tous.filter((t) => t.ind.editions && t.ind.age !== null),
    variables = ({ ind }) => [1, ind.niveauClub, ind.age, ind.age ** 2, Math.sqrt(ind.selections)];
  if (observes.length >= 30) {
    const y = observes.map((t) => Math.log(t.ind.editions)),
      b = regression(observes.map(variables), y),
      residu = (t) => Math.log(t.ind.editions) - variables(t).reduce((s, v, i) => s + v * b[i], 0),
      ecart = Math.sqrt(moyenne(observes.map((t) => residu(t) ** 2)));
    for (const t of tous) t.ind.notorieteReduite = observes.includes(t) ? borner(residu(t) / ecart, -2.5, 2.5) : null;
  } else for (const t of tous) t.ind.notorieteReduite = null;

  /* deux passages : le premier situe chaque sélection nationale, le second s'en sert */
  for (const t of tous) t.brut = estimerNiveau({ ...t.ind, niveauSelection: null });
  const nations = new Map();
  for (const t of tous) {
    const p = t.j.international?.selectionActuelle;
    if (p) nations.set(p, [...(nations.get(p) ?? []), t.brut.niveau]);
  }
  for (const [p, l] of nations) {
    l.sort((a, b) => b - a);
    /* une sélection dont peu de joueurs évoluent ici est complétée par des joueurs plus modestes */
    nations.set(p, moyenne(Array.from({ length: 14 }, (_, i) => l[i] ?? 62)));
  }
  for (const t of tous)
    t.final = estimerNiveau({ ...t.ind, niveauSelection: nations.get(t.j.international?.selectionActuelle) ?? null });

  /* rang dans l'effectif */
  const parClub = new Map();
  for (const t of tous) {
    const c = t.j.clubActuelId;
    if (c && forces.has(c)) parClub.set(c, [...(parClub.get(c) ?? []), t]);
  }
  const niveauEquipe = new Map(),
    statuts = new Map();
  for (const [c, l] of parClub) {
    l.sort((a, b) => b.final.niveau - a.final.niveau || (a.j.id < b.j.id ? -1 : 1));
    niveauEquipe.set(c, moyenne(l.slice(0, 16).map((t) => Math.round(t.final.niveau))));
    l.forEach((t, i) => statuts.set(t.j.id, statutDe(i, t.ind.age, t.final.niveau, niveauEquipe.get(c))));
  }
  const contrats = new Map(base.contrats.map((c) => [c.id, c])),
    clubs = new Map(base.clubs.map((c) => [c.id, c])),
    joueurs = {};
  for (const t of tous) {
    joueurs[t.j.id] = estimerJoueur(t.j, t.final, t.ind, {
      age: t.ind.age,
      date,
      contrat: contrats.get(t.j.contratActuelId),
      statut: statuts.get(t.j.id) ?? null,
      championnat:
        clubs.get(t.j.clubActuelId)?.championnatActuelId ?? clubs.get(t.j.clubProprietaireId)?.championnatActuelId,
    });
    diagnostic.set(t.j.id, { ...t.ind, ...t.final });
  }
  const estClubs = {},
    editions = new Map(base.editions.map((e) => [e.championnatId, e]));
  for (const c of base.clubs)
    estClubs[c.id] = estimerClub(c, { forces, niveauEquipe, parClub, joueurs, editions, stades: base.stades });
  const entraineurs = Object.fromEntries(base.entraineurs.map((e) => [e.id, estimerEntraineur(e, estClubs, date)]));
  return { clubs: estClubs, joueurs, entraineurs, diagnostic };
}

const FORMATIONS = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '3-4-3', '5-3-2'];
/** Recettes annuelles typiques, en millions d'euros, d'un club moyen de chaque championnat (ordre de grandeur du jeu). */
const RECETTES = {
  L00001: 330,
  L00002: 45,
  L00003: 180,
  L00004: 14,
  L00005: 110,
  L00006: 16,
  L00007: 150,
  L00008: 18,
  L00009: 200,
  L00010: 42,
};
const centimes = (millions) => Math.round(millions * 1000) * 100000;

function estimerClub(c, x) {
  const R = generateur(c.id, 'club', VERSION_NOTATION),
    force = x.forces.get(c.id),
    equipe = x.niveauEquipe.get(c.id) ?? force,
    base = NIVEAU_CHAMPIONNAT[c.championnatActuelId],
    ecart = force - base,
    titres = Object.values(c.palmares ?? {}).reduce((s, l) => s + l.length, 0),
    grandeur = Math.log1p(titres) / Math.log(120),
    effectif = (x.parClub.get(c.id) ?? []).map((t) => x.joueurs[t.j.id]),
    capacite = x.stades.find((s) => s.id === c.stadeId)?.capacite ?? 15000;
  const revenus = RECETTES[c.championnatActuelId] * Math.exp(ecart * 0.16 + (grandeur - 0.45) * 0.7),
    billetterie = Math.min(revenus * 0.35, (capacite * 0.8 * 19 * (15 + Math.max(0, force - 65) * 1.6)) / 1e6),
    droitsTele = revenus * (c.division === 1 ? 0.45 : 0.4),
    reste = revenus - billetterie - droitsTele,
    salaires = effectif.reduce((s, e) => s + (e.salaire ?? 0) * 52, 0),
    masse = salaires / 1e8,
    solidite = revenus - masse * 1.35;
  const note = (v) => entier(v + 4 * normale(R), 15, 98),
    infra = 0.55 * force + 0.25 * (50 + 45 * grandeur) + 0.2 * (50 + ecart * 3) + 6;
  const rang = R(),
    edition = x.editions.get(c.championnatActuelId),
    place = edition?.classement?.lignes.findIndex((l) => l.clubId === c.id) ?? -1,
    n = edition?.nombreEquipes ?? 20;
  const favori = ecart > 3.3,
    objectif = favori
      ? c.division === 1
        ? 'titre'
        : 'montée'
      : ecart > 2
        ? c.division === 1
          ? 'qualification européenne'
          : 'barrages de montée'
        : ecart > -1.5
          ? 'milieu de tableau'
          : 'maintien';
  return {
    sportif: {
      niveauEquipe: Math.round(equipe),
      indiceForce: Math.round(force * 10) / 10,
      formation: FORMATIONS[Math.floor(rang * rang * FORMATIONS.length)],
      style:
        ecart > 3
          ? R() < 0.55
            ? 'possession'
            : 'pressing'
          : ecart > -1
            ? ['equilibre', 'pressing', 'possession'][Math.floor(R() * 3)]
            : ['contre', 'direct', 'equilibre'][Math.floor(R() * 3)],
      objectif: place >= 0 && place >= n - 3 && ecart < 2 ? 'maintien' : objectif,
      politiqueRecrutement: favori
        ? 'joueurs confirmés'
        : R() < 0.5
          ? 'jeunes à fort potentiel'
          : 'opportunités et joueurs libres',
      importanceJeunes: note(60 - ecart * 1.5),
      reputationNationale: entier(force * 0.72 + 26 * grandeur + 4),
      reputationInternationale: entier(force * 0.72 + 30 * grandeur - 8 - (c.division > 1 ? 8 : 0)),
    },
    infrastructures: {
      niveauEntrainement: note(infra),
      niveauFormation: note(infra - 2),
      niveauMedical: note(infra - 1),
      niveauRecrutement: note(infra),
    },
    financesSimulees: {
      revenus: centimes(revenus),
      billetterie: centimes(billetterie),
      droitsTele: centimes(droitsTele),
      sponsoring: centimes(reste * 0.6),
      commercial: centimes(reste * 0.4),
      masseSalariale: salaires,
      budgetSalarial: Math.round(salaires * 1.12),
      depenses: centimes(Math.max(masse * 1.35, revenus * 0.9)),
      budgetTransferts: centimes(Math.max(revenus * 0.02, solidite * 0.5)),
      tresorerie: centimes(revenus * 0.18),
      valeurEffectif: effectif.reduce((s, e) => s + (e.valeur ?? 0), 0),
      situation: revenus > 400 ? 'riche' : solidite > revenus * 0.3 ? 'solide' : solidite > 0 ? 'stable' : 'fragile',
      capaciteInvestissement: entier(18 + 13 * Math.log(revenus)),
    },
  };
}

function estimerEntraineur(e, clubs, date) {
  const R = generateur(e.id, 'entraineur', VERSION_NOTATION),
    c = clubs[e.clubActuelId],
    experience = Math.min(25, e.anneesExperience ?? 3),
    force = c?.sportif.indiceForce ?? 65,
    notoriete = e.editionsWikipedia ? Math.log(e.editionsWikipedia) / Math.log(80) : 0,
    base = 0.62 * force + 14 + experience * 0.35 + 7 * Math.min(1, notoriete);
  return {
    reputation: entier(0.6 * force + 0.4 * experience + 26 * Math.min(1, notoriete)),
    formation: c?.sportif.formation ?? null,
    style: c?.sportif.style ?? null,
    qualites: CLES_ENTRAINEUR.map(() => entier(base + 6 * normale(R), 25, 96)),
  };
}
