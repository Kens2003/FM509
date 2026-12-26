/**
 * Les 58 caractéristiques sportives, notées de 0 à 100.
 * L'ordre des listes est figé : il sert au stockage compact. Toujours ajouter à la fin, jamais au milieu.
 */
export const ATTRIBUTS = {
  physiques: {
    vitesse: 'Vitesse',
    acceleration: 'Accélération',
    endurance: 'Endurance',
    force: 'Force physique',
    agilite: 'Agilité',
    equilibre: 'Équilibre',
    detente: 'Détente verticale',
    coordination: 'Coordination',
    explosivite: 'Explosivité',
    recuperation: 'Récupération physique',
  },
  techniques: {
    finition: 'Finition',
    puissanceFrappe: 'Puissance de frappe',
    tirsLoin: 'Tirs de loin',
    volees: 'Volées',
    dribble: 'Dribble',
    controle: 'Contrôle du ballon',
    passesCourtes: 'Passes courtes',
    passesLongues: 'Passes longues',
    centres: 'Centres',
    effet: 'Effet du ballon',
    tete: 'Jeu de tête',
    technique: 'Technique générale',
    coupsFrancs: 'Coups francs',
    penaltys: 'Penaltys',
    corners: 'Corners',
    touchesLongues: 'Touches longues',
    taclesDebout: 'Tacles debout',
    taclesGlisses: 'Tacles glissés',
    marquage: 'Marquage',
    interceptions: 'Interceptions',
  },
  mentales: {
    vision: 'Vision du jeu',
    intelligenceTactique: 'Intelligence tactique',
    anticipation: 'Anticipation',
    decision: 'Prise de décision',
    sangFroid: 'Sang-froid',
    concentration: 'Concentration',
    placementDefensif: 'Placement défensif',
    appels: 'Appels de balle',
    creativite: 'Créativité',
    leadership: 'Leadership',
    determination: 'Détermination',
    courage: 'Courage',
    agressivite: 'Agressivité sportive',
    collectif: 'Collectif',
    discipline: 'Discipline tactique',
    reactivite: 'Réactivité',
  },
  gardien: {
    reflexes: 'Réflexes',
    priseBalle: 'Prise de balle',
    plongeon: 'Plongeon',
    placement: 'Placement',
    sortiesAeriennes: 'Sorties aériennes',
    unContreUn: 'Un contre un',
    degagement: 'Dégagement',
    relanceMain: 'Relance à la main',
    jeuPied: 'Jeu au pied',
    communication: 'Communication',
    arretPenaltys: 'Arrêt des penaltys',
    sortiesHorsSurface: 'Sorties hors surface',
  },
};

/** Personnalité : variables de simulation, sans aucun rapport avec la personne réelle. */
export const PERSONNALITE = {
  ambition: 'Ambition',
  professionnalisme: 'Professionnalisme',
  fidelite: 'Fidélité',
  adaptabilite: 'Adaptabilité',
  regularite: 'Régularité',
  resistancePression: 'Résistance à la pression',
  grandsMatchs: 'Performance dans les grands matchs',
  apprentissage: "Capacité d'apprentissage",
  attachementClub: 'Attachement au club',
  integrationGroupe: 'Intégration au groupe',
  gout: 'Goût de la compétition',
  reactionCritiques: 'Réaction aux critiques',
};

/** Qualités de simulation d'un entraîneur. */
export const QUALITES_ENTRAINEUR = {
  tactique: 'Compétence tactique',
  gestionHumaine: 'Gestion humaine',
  developpementJeunes: 'Développement des jeunes',
  recrutement: 'Recrutement',
  adaptabilite: 'Adaptabilité',
  motivation: 'Motivation',
  gestionGroupe: 'Gestion de groupe',
  offensif: 'Capacité offensive',
  defensif: 'Capacité défensive',
  preparationPhysique: 'Préparation physique',
};

export const FAMILLES = Object.keys(ATTRIBUTS);
export const CLES_ATTRIBUTS = FAMILLES.flatMap((f) => Object.keys(ATTRIBUTS[f]));
export const CLES_PERSONNALITE = Object.keys(PERSONNALITE);
export const CLES_ENTRAINEUR = Object.keys(QUALITES_ENTRAINEUR);
export const FAMILLE_DE = Object.fromEntries(FAMILLES.flatMap((f) => Object.keys(ATTRIBUTS[f]).map((cle) => [cle, f])));

/** Tableau compact [58 notes] → { physiques: {…}, techniques: {…}, … }. */
export function deplier(notes) {
  const r = {};
  let i = 0;
  for (const f of FAMILLES) {
    r[f] = {};
    for (const cle of Object.keys(ATTRIBUTS[f])) r[f][cle] = notes?.[i++] ?? null;
  }
  return r;
}
export const replier = (carac) => CLES_ATTRIBUTS.map((cle) => carac[FAMILLE_DE[cle]]?.[cle] ?? null);
export const deplierListe = (cles, notes) => Object.fromEntries(cles.map((cle, i) => [cle, notes?.[i] ?? null]));
