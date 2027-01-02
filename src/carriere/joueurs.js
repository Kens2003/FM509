/**
 * Le joueur vivant d'une carrière. La base donne le point de départ et n'est jamais modifiée ; ici, un joueur change de
 * club, se fatigue, se blesse, progresse. Une seule fiche par joueur, donc jamais deux clubs à la fois. Montants en
 * centimes entiers. Aucun accès à la page.
 */
import { deplier, replier } from '../donnees/configuration/attributs.js';
import { POSTES } from '../donnees/configuration/postes.js';
import { ajouterJours, calculerAge, joursEntre } from '../donnees/services/calculAge.js';
import { moyenne } from '../donnees/services/calculMoyenne.js';
import { faireEvoluer, probabiliteRetraite } from '../donnees/services/calculPotentiel.js';
import { dureeRestante, estimerSalaire, estimerValeur } from '../donnees/services/calculValeur.js';
import { generateur } from '../donnees/services/hasard.js';
import { SALAIRE_REFERENCE, VALEUR_REFERENCE } from '../donnees/configuration/references.js';

export const SEMAINES = 52;
/** Temps de jeu promis, du plus au moins important. `part` : minutes attendues sur les matchs de l'équipe. */
export const STATUTS = [
  { cle: 'icone', nom: 'Icône du projet', part: 0.85 },
  { cle: 'pilier', nom: 'Pilier du onze', part: 0.75 },
  { cle: 'titulaire', nom: 'Titulaire de référence', part: 0.62 },
  { cle: 'rotation', nom: 'Partenaire de rotation', part: 0.42 },
  { cle: 'joker', nom: 'Joker stratégique', part: 0.24 },
  { cle: 'profondeur', nom: 'Option de profondeur', part: 0.1 },
  { cle: 'espoir', nom: 'Espoir accompagné', part: 0.12 },
  { cle: 'pari', nom: 'Pari à développer', part: 0.04 },
];
export const statut = (cle) => STATUTS.find((s) => s.cle === cle) ?? STATUTS[5];

const BLESSURES = [
  ['Contusion', 4, 9, 12, 30],
  ['Élongation à la cuisse', 10, 20, 30, 26],
  ['Entorse de la cheville', 16, 32, 45, 18],
  ['Déchirure au mollet', 28, 48, 60, 14],
  ['Lésion au genou', 50, 90, 78, 8],
  ['Rupture du ligament du genou', 170, 240, 95, 4],
];

/**
 * Fiche de la base → joueur vivant. `contrat` : contrat de la base, dont l'échéance peut manquer. `references` : valeurs
 * et salaires fixés pour le départ ; les carrières plus anciennes ne les utilisent pas.
 */
export function depuisBase(f, contrat, date, references = true) {
  const i = f.identite,
    p = f.profilSportif,
    R = generateur(f.id, 'carriere'),
    fin = contrat?.dateExpiration,
    age = calculerAge(i.dateNaissance, date) ?? 26,
    an = +date.slice(0, 4),
    salaire = references ? SALAIRE_REFERENCE[f.id] : null,
    valeur = references ? VALEUR_REFERENCE[f.id] : null;
  const j = {
    id: f.id,
    nom: i.nomUsuel,
    naissance: i.dateNaissance ?? `${an - 26}-01-01`,
    nationalite: i.nationalites?.[0] ?? null,
    poste: p.postePrincipal,
    secondaires: [...(p.postesSecondaires ?? [])],
    notes: replier(f.caracteristiques),
    moy: p.moyenne,
    niveau: p.niveauGeneral,
    potentiel: p.potentiel,
    developpement: p.developpement,
    retraiteVers: p.ageRetraite,
    perso: f.personnaliteSimulee,
    clubId: f.clubActuelId,
    proprietaireId: f.clubProprietaireId ?? f.clubActuelId,
    pret: f.enPret ? { fin: `${an + 1}-06-30`, part: 50 } : null,
    numero: p.numero,
    contrat: {
      debut: contrat?.dateDebut ?? null,
      /* échéance inconnue : simulée par le jeu, entre un et quatre ans selon l'âge */
      fin: fin
        ? /^\d{4}$/.test(fin)
          ? `${fin}-06-30`
          : fin
        : `${an + 1 + Math.floor(R() * (age > 31 ? 2 : 4))}-06-30`,
      salaire: Math.round(
        salaire
          ? salaire * 1e8
          : (contrat?.salaireHebdoEstime ?? estimerSalaire({ niveau: p.niveauGeneral ?? 60, age })) * SEMAINES,
      ),
      clause: contrat?.clauseLiberatoire ?? null,
      statut: null,
      prime: 0,
    },
    ...etatNeuf(R),
  };
  if (valeur) j.cote = (valeur * 1e8) / formule(j, date);
  else if (references) relever(j, age, date);
  return j;
}
/**
 * Les valeurs fixées à la main dépassent la formule, surtout de 22 à 25 ans : les autres joueurs de ces âges sont donc un
 * peu sous-évalués. On les relève de 3 à 8 %, de moins en moins à l'approche des trente premières valeurs du jeu.
 */
const RELEVE = [
  [21, 0.05],
  [25, 0.08],
  [29, 0.03],
];
const PREMIERES = 98.9e8;
function relever(j, age, date) {
  const h = RELEVE.find(([a]) => age <= a)?.[1];
  if (!h || !(j.moy >= 72)) return;
  const v = formule(j, date),
    part = Math.max(0, Math.min(1, (PREMIERES - v) / 25e8));
  if (part) j.cote = Math.round((1 + h * part) * 1000) / 1000;
}
export const etatNeuf = (R) => ({
  cond: 88 + Math.floor(R() * 12),
  forme: 60,
  charges: [],
  blessure: null,
  jaunes: {},
  suspensions: {},
  liste: false,
  minutes: 0,
  matchsEquipe: 0,
  recrute: null,
  retraite: null,
  comps: [],
});

export const ageDe = (j, date) => calculerAge(j.naissance, date) ?? 26;
function formule(j, date) {
  return estimerValeur({
    niveau: j.moy,
    potentiel: Math.max(j.moy, j.potentiel),
    age: ageDe(j, date),
    poste: j.poste,
    anneesContrat: j.clubId ? dureeRestante({ dateExpiration: j.contrat?.fin }, date) : 0,
  });
}
/**
 * Valeur du jour : niveau, âge, poste et contrat. `cote` : écart de départ entre la valeur de référence et ce calcul ;
 * il suit le joueur, donc sa valeur bouge comme les autres, puis il s'efface un peu chaque saison (voir `vieillir`).
 */
export function valeurDe(j, date) {
  const v = formule(j, date);
  if (!j.cote) return v;
  /* au-dessous du million, l'arrondi est plus fin : une petite valeur ne tombe jamais à zéro */
  const pas = v * j.cote >= 1e8 ? 1e7 : 1e5;
  return Math.round((v * j.cote) / pas) * pas;
}
/** Salaire annuel que ses qualités justifient dans un championnat. */
export const salaireDe = (j, date, ligue) =>
  estimerSalaire({ niveau: j.moy, age: ageDe(j, date), championnatId: ligue }) * SEMAINES;

export const disponible = (j, comp = null) =>
  !j.retraite &&
  !j.blessure &&
  !j.transit &&
  !j.appel &&
  !(comp && (j.suspensions[comp] ?? 0) > 0) &&
  j.clubId !== null;

/* ---------- Charge, fatigue et blessures ---------- */
/** Minutes jouées sur les `n` derniers jours, date exclue. */
export const charge = (j, date, n) =>
  j.charges.reduce((s, [d, m]) => (joursEntre(d, date) <= n && d <= date ? s + m : s), 0);
/** Effet d'un match : la charge courte pèse le plus. */
export function apresMatch(j, date, minutes, note) {
  if (minutes <= 0) return;
  j.charges.push([date, minutes]);
  j.minutes += minutes;
  const end = j.notes[ENDURANCE] ?? 70;
  j.cond = Math.max(30, Math.round(j.cond - minutes * (0.3 - (end - 70) * 0.0018)));
  if (Number.isFinite(note))
    j.forme = Math.round(j.forme * 0.72 + Math.min(100, Math.max(0, (note - 4.5) * 24)) * 0.28);
}
const ENDURANCE = (() => {
  const v = deplier(Array.from({ length: 58 }, (_, i) => i));
  return v.physiques.endurance;
})();
/** Trois semaines de reprise : le protocole choisi pèse sur le risque de rechute. */
const repriseApres = (b, date) => ({
  debut: date,
  jusque: ajouterJours(date, 21),
  limite: b.limite ?? null,
  facteur: { prudent: 0.7, anticipe: 1.8 }[b.protocole] ?? 1,
});
/** Une nuit de repos. */
export function repos(j, date) {
  if (j.charges.length && joursEntre(j.charges[0][0], date) > 28) j.charges.shift();
  if (j.cond >= 99 && !j.blessure && !j.reprise) return;
  const lourd = charge(j, date, 14) > 420 ? 0.75 : 1;
  j.cond = Math.min(
    j.blessure ? 88 : 99,
    Math.round((j.cond + (j.blessure ? 1.5 : 7 - Math.max(0, j.cond - 70) * 0.09) * lourd) * 10) / 10,
  );
  if (j.blessure && j.blessure.fin <= date) {
    j.reprise = repriseApres(j.blessure, date);
    j.blessure = null;
  }
  if (j.reprise && j.reprise.jusque <= date) j.reprise = null;
}
/** Risque de blessure sur un match : base, fatigue, âge et enchaînement. */
export const risque = (j, date, minutes) =>
  0.011 *
  (minutes / 90) *
  (1 + Math.max(0, 80 - j.cond) / 30) *
  (1 + Math.max(0, ageDe(j, date) - 29) * 0.05) *
  (charge(j, date, 7) > 200 ? 1.35 : 1) *
  (j.reprise?.facteur ?? 1) *
  (j.reprise?.limite && minutes > j.reprise.limite + 5 ? 2 : 1);
/** `soins` : durée de l'absence, 1 pour un suivi habituel. */
export function blesser(j, date, R, soins = 1) {
  const t = BLESSURES.reduce((s, b) => s + b[4], 0);
  let v = R() * t;
  const [type, court, long, gravite] = BLESSURES.find((b) => (v -= b[4]) < 0) ?? BLESSURES[0],
    min = Math.max(2, Math.round(court * soins)),
    max = Math.max(min + 1, Math.round(long * soins));
  j.blessure = {
    type,
    gravite,
    debut: date,
    retourMin: ajouterJours(date, min),
    retourMax: ajouterJours(date, max),
    fin: ajouterJours(date, min + Math.floor(R() * (max - min + 1))),
  };
  j.reprise = null;
  return j.blessure;
}

/* ---------- Évolution annuelle ---------- */
/** `part` : temps de jeu de la saison, de 0 à 1. `rythme` et `decalage` : effet de l'entraînement, voir entrainement.js. Le joueur garde des notes décimales ; la MOY reste entière. */
export function vieillir(j, date, part, graine, { rythme = 1, decalage = [] } = {}) {
  const age = ageDe(j, date),
    R = generateur(graine, j.id, date, 'progression');
  j.notes = faireEvoluer(j.notes, {
    ...{ age, poste: j.poste, niveau: j.niveau ?? j.moy, potentiel: j.potentiel, developpement: j.developpement },
    ...{ duree: 1, facteur: (0.6 + part * 0.75) * rythme, R },
  }).map((v, i) => Math.min(99, Math.max(1, Math.round((v + (decalage[i] ?? 0)) * 2) / 2)));
  const avant = j.moy;
  j.moy = moyenne(j.notes, j.poste);
  j.niveau = (j.niveau ?? avant) + (j.moy - avant);
  j.potentiel = Math.max(j.potentiel, j.moy);
  if (j.cote) j.cote = 1 + (j.cote - 1) * 0.8;
  /* l'âge tiré à la création n'est qu'un repère : un joueur encore fort continue, un joueur diminué s'arrête plus tôt */
  if (age < 33 && j.moy >= 75) return false;
  return R() < probabiliteRetraite(age, (j.retraiteVers ?? 36) + Math.max(-1, Math.min(3, (j.moy - 78) / 4)));
}

/* ---------- Vers les écrans et le moteur ---------- */
/** Fiche au format de la base. `origine` : fiche réelle, si elle existe. */
export function ficheDe(j, origine = null, date = null) {
  const o = origine ?? { identite: {}, profilSportif: {} };
  return {
    ...o,
    id: j.id,
    clubActuelId: j.clubId,
    clubProprietaireId: j.proprietaireId,
    enPret: Boolean(j.pret),
    identite: {
      ...{ nomUsuel: j.nom, nom: j.court ?? j.nom.split(' ').slice(1).join(' ') },
      ...{ dateNaissance: j.naissance, nationalites: [j.nationalite], piedFort: j.pied, tailleCm: j.taille },
      ...o.identite,
    },
    profilSportif: {
      ...o.profilSportif,
      ...{ postePrincipal: j.poste, postesSecondaires: j.secondaires, numero: j.numero, moyenne: j.moy },
      niveauGeneral: j.niveau ?? j.moy,
    },
    caracteristiques: deplier(j.notes.map(Math.round)),
    valeur: { estimeeMoteur: date ? valeurDe(j, date) : null },
  };
}
export const ligneDe = (j) => POSTES[j.poste].ligne;

/* ---------- Sauvegarde ---------- */
const NOTES = 58;
/** Un caractère par note, au demi-point. */
const ecrireNotes = (n) => String.fromCharCode(...n.map((v) => 200 + Math.round(v * 2)));
const lireNotes = (t) => [...t].map((c) => (c.charCodeAt(0) - 200) / 2);
const FIXES = [
  'nom',
  'court',
  'naissance',
  'nationalite',
  'poste',
  'secondaires',
  'developpement',
  'retraiteVers',
  'perso',
  'pied',
  'taille',
  'fictif',
];
const MOBILES = [
  /* rassemblement en cours avec une sélection, et retraite décidée pendant une phase finale */
  'appel',
  'finit',
  'clubId',
  'proprietaireId',
  'pret',
  'numero',
  'contrat',
  'cond',
  'forme',
  'charges',
  'blessure',
  'reprise',
  'jaunes',
  'suspensions',
  'liste',
  'minutes',
  'matchsEquipe',
  'recrute',
  'retraite',
  'comps',
  'motifListe',
  'interesse',
  'potentiel',
  'niveau',
  'cote',
  'habits',
  'apprend',
  'equipe',
  'sanction',
  'statsJeunes',
  'transit',
  'intransferable',
  'suivi',
  'cours',
  'sansSuite',
  'sansClub',
  /* prix affiché par le manager, étude d'un remplaçant, club quitté en fin de contrat */
  'prixListe',
  'releve',
  'sortie',
];
/** Valeurs de repos : un joueur né pendant la partie ne les écrit pas, ce qui garde la sauvegarde légère. */
const REPOS = {
  ...Object.fromEntries(MOBILES.map((k) => [k, null])),
  ...{ charges: [], comps: [], jaunes: {}, suspensions: {}, liste: false, intransferable: false },
  ...{ minutes: 0, matchsEquipe: 0 },
};
const AU_REPOS = Object.fromEntries(Object.entries(REPOS).map(([k, v]) => [k, JSON.stringify(v)]));
/** Ce qui a changé depuis la fiche de départ, et rien d'autre. */
export function ecrire(j, depart) {
  /* un retraité ne garde que son identité et sa dernière note */
  if (j.retraite) {
    const r = { retraite: j.retraite, clubId: null, proprietaireId: null, contrat: null, pret: null, moy: j.moy };
    if (!depart) for (const k of FIXES) if (k !== 'perso' && j[k] !== undefined) r[k] = j[k];
    return r;
  }
  const r = {};
  for (const k of MOBILES) {
    const v = JSON.stringify(j[k] ?? null);
    if (depart ? JSON.stringify(j[k]) !== JSON.stringify(depart[k]) : v !== AU_REPOS[k]) r[k] = j[k] ?? null;
  }
  if (!depart) for (const k of FIXES) if (j[k] !== undefined) r[k] = j[k];
  if (!depart || j.notes.some((v, i) => v !== depart.notes[i]))
    Object.assign(r, { n: ecrireNotes(j.notes), moy: j.moy });
  return r;
}
export function lire(id, r, depart) {
  const { n, ...reste } = r;
  return {
    ...(depart ?? structuredClone(REPOS)),
    ...structuredClone(reste),
    id,
    notes: n ? lireNotes(n) : (depart?.notes ?? Array(NOTES).fill(Math.round(r.moy ?? 60))),
  };
}
