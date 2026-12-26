/**
 * Règlements de la saison 2026-2027, propres à chaque championnat et à cette saison.
 * Classements, zones et critères de départage : pages Wikipédia de la saison. Le reste : textes et communiqués cités
 * dans `sources`. Une règle qu'aucune source consultée ne confirme reste absente : elle vaut « inconnue » dans le jeu.
 * La saison suivante s'ajoute à côté, sans modifier celle-ci.
 */
const cycle = (texte, seuils) => ({ seuils, texte });
/** Sanction : au n-ième carton jaune, `matchs` de suspension ; `avantMatch` : seuil valable jusqu'à ce match. */
const ANGLETERRE = (dernier) => [
  { cartons: 5, matchs: 1, avantMatch: 19 },
  { cartons: 10, matchs: 2, avantMatch: dernier },
  { cartons: 15, matchs: 3 },
];
const ITALIE = cycle('Un match au 5e, 10e, 14e, 17e et 19e carton, puis à chaque carton.', [
  ...[5, 10, 14, 17, 19].map((cartons) => ({ cartons, matchs: 1 })),
  { cartons: 20, matchs: 1, repete: true, tousLes: 1 },
]);
const europe = (ligueChampions, tourC1, ligueEuropa, conference) => ({
  ligueChampions,
  tourC1,
  ligueEuropa,
  conference,
});
const DEPARTAGE_ES = [
  'points',
  'confrontations directes : points',
  'confrontations directes : différence de buts',
  'différence de buts',
  'buts marqués',
  'fair-play',
];
const DEPARTAGE_IT = [
  'points',
  'confrontations directes : points',
  'confrontations directes : différence de buts',
  'différence de buts',
  'buts marqués',
  'tirage au sort',
];
const DEPARTAGE_DE = [
  'points',
  'différence de buts',
  'buts marqués',
  'confrontations directes : résultats',
  "confrontations directes : buts à l'extérieur",
  "buts à l'extérieur",
  "match d'appui",
];
const JOUEURS_DE = {
  formesLocalement: 8,
  dontAuClub: 4,
  texte: 'Au moins huit joueurs formés localement sous licence, dont quatre au club.',
};

export const REGLEMENTS = {
  L00001: {
    nombreEquipes: 20,
    departage: [
      'points',
      'différence de buts',
      'buts marqués',
      'confrontations directes : points',
      "confrontations directes : buts à l'extérieur",
      "match d'appui",
    ],
    relegations: { directes: [18, 19, 20], vers: 'L00002' },
    qualificationsEuropeennes: europe([1, 2, 3, 4], [], [5], []),
    transferts: { ete: ['2026-06-15', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] },
    inscription: {
      max: 25,
      maxNonFormesLocalement: 17,
      ageLibre: 21,
      texte: "25 joueurs au plus, dont 17 au plus non formés localement ; les moins de 21 ans s'ajoutent librement.",
    },
    remplacements: 5,
    discipline: cycle(
      'Un match à 5 cartons (avant le 19e match), deux à 10 (avant le 32e), trois à 15 ; commission à 20.',
      ANGLETERRE(32),
    ),
  },
  L00002: {
    nombreEquipes: 24,
    departage: [
      'points',
      'différence de buts',
      'buts marqués',
      'confrontations directes',
      'victoires',
      "buts à l'extérieur",
      'points de pénalité',
      "match d'appui",
    ],
    promotions: { directes: [1, 2], barrages: [3, 4, 5, 6, 7, 8], vers: 'L00001' },
    relegations: { directes: [22, 23, 24], vers: 'League One' },
    barrages: 'Six équipes depuis 2026-2027 : quarts de finale entre les 5e à 8e, les 3e et 4e entrent en demi-finale.',
    transferts: { ete: ['2026-06-15', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] },
    inscription: {
      max: 25,
      formesLocalement: 8,
      ageLibre: 21,
      texte:
        "25 joueurs au plus, dont huit formés localement ; les moins de 21 ans s'ajoutent, sauf ceux qui sont prêtés au club.",
    },
    remplacements: 5,
    discipline: cycle(
      'Un match à 5 cartons (avant le 19e match), deux à 10 (avant le 37e), trois à 15 ; commission à 20.',
      ANGLETERRE(37),
    ),
  },
  L00003: {
    nombreEquipes: 20,
    departage: [...DEPARTAGE_ES, "match d'appui"],
    relegations: { directes: [18, 19, 20], vers: 'L00004' },
    qualificationsEuropeennes: europe([1, 2, 3, 4], [], [5], [6]),
    transferts: { ete: ['2026-07-01', '2026-09-01'], hiver: ['2027-01-02', '2027-02-01'] },
    inscription: { max: 25, horsUE: 3, texte: '25 licences au plus ; trois joueurs hors Union européenne.' },
    remplacements: 5,
    discipline: cycle('Un match tous les cinq cartons ; un nouveau cycle commence ensuite.', [
      { cartons: 5, matchs: 1, repete: true },
    ]),
  },
  L00004: {
    nombreEquipes: 22,
    departage: DEPARTAGE_ES,
    promotions: { directes: [1, 2], barrages: [3, 4, 5, 6], vers: 'L00003' },
    relegations: { directes: [19, 20, 21, 22], vers: 'Primera Federación' },
    barrages:
      'Matchs aller-retour, 3e contre 6e et 4e contre 5e, puis finale ; à égalité après prolongation, le mieux classé passe. Une équipe réserve ne peut pas monter.',
    transferts: { ete: ['2026-07-01', '2026-09-01'], hiver: ['2027-01-02', '2027-02-01'] },
    inscription: { max: 25, horsUE: 2, texte: '25 licences au plus ; deux joueurs hors Union européenne.' },
    remplacements: 5,
    discipline: cycle('Un match tous les cinq cartons ; un nouveau cycle commence ensuite.', [
      { cartons: 5, matchs: 1, repete: true },
    ]),
  },
  L00005: {
    nombreEquipes: 18,
    departage: [
      'points',
      'différence de buts',
      'confrontations directes : points',
      'confrontations directes : différence de buts',
      'buts marqués',
      'victoires',
      "victoires à l'extérieur",
      'fair-play',
      'tirage au sort',
    ],
    relegations: { directes: [17, 18], barrages: [16], vers: 'L00006' },
    barrages: 'Le 16e joue son maintien contre le vainqueur des barrages de Ligue 2.',
    qualificationsEuropeennes: europe([1, 2, 3], [4], [5], [6]),
    transferts: { ete: ['2026-06-15', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] },
    inscription: {
      horsUE: 4,
      texte:
        "Quatre joueurs hors Union européenne au plus, hors pays liés par un accord d'association ou de coopération.",
    },
    remplacements: 5,
    discipline: cycle('Un match tous les cinq cartons.', [{ cartons: 5, matchs: 1, repete: true }]),
  },
  L00006: {
    nombreEquipes: 18,
    departage: [
      'points',
      'différence de buts',
      'buts marqués',
      'confrontations directes : différence de buts',
      'fair-play',
    ],
    promotions: { directes: [1, 2], barrages: [3, 4, 5], vers: 'L00005' },
    relegations: { directes: [17, 18], barrages: [16], vers: 'Ligue 3' },
    barrages: "Les 4e et 5e s'affrontent, le vainqueur joue le 3e, puis le 16e de Ligue 1.",
    transferts: { ete: ['2026-06-15', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] },
    inscription: {
      horsUE: 2,
      texte:
        "Deux joueurs hors Union européenne au plus, hors pays liés par un accord d'association ou de coopération.",
    },
    remplacements: 5,
    discipline: cycle('Un match tous les cinq cartons.', [{ cartons: 5, matchs: 1, repete: true }]),
  },
  L00007: {
    nombreEquipes: 20,
    departage: [...DEPARTAGE_IT.slice(0, 5), 'tirage au sort', "match d'appui pour la 1re et la 17e place"],
    relegations: { directes: [18, 19, 20], vers: 'L00008' },
    qualificationsEuropeennes: europe([1, 2, 3, 4], [], [5], [6]),
    transferts: { ete: ['2026-06-29', '2026-09-01'], hiver: ['2026-12-28', '2027-02-01'] },
    inscription: {
      max: 25,
      formesLocalement: 8,
      dontAuClub: 4,
      texte:
        "25 joueurs au plus, dont quatre formés au club et quatre formés en Italie ; les plus jeunes s'ajoutent librement.",
    },
    remplacements: 5,
    discipline: ITALIE,
  },
  L00008: {
    nombreEquipes: 20,
    departage: DEPARTAGE_IT,
    promotions: { directes: [1, 2], barrages: [3, 4, 5, 6, 7, 8], vers: 'L00007' },
    relegations: { directes: [18, 19, 20], barrages: [16, 17], vers: 'Serie C' },
    barrages:
      'Montée : quarts de finale entre les 5e à 8e, les 3e et 4e entrent en demi-finale. Maintien : 16e contre 17e, aller-retour ; à égalité, le moins bien classé descend.',
    transferts: { ete: ['2026-07-01', '2026-09-01'], hiver: ['2026-12-28', '2027-02-01'] },
    inscription: {
      max: 18,
      enPlusAuClub: 2,
      ageLibre: 23,
      texte:
        "18 joueurs nés jusqu'au 31 décembre 2002, deux fidèles au club depuis quatre saisons, et des jeunes nés dès 2003 sans limite.",
    },
    remplacements: 5,
    discipline: ITALIE,
  },
  L00009: {
    nombreEquipes: 18,
    departage: DEPARTAGE_DE,
    relegations: { directes: [17, 18], barrages: [16], vers: 'L00010' },
    barrages: 'Le 16e affronte le 3e de deuxième division en matchs aller-retour.',
    qualificationsEuropeennes: europe([1, 2, 3, 4], [], [5], [6]),
    transferts: { ete: ['2026-07-01', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] },
    inscription: JOUEURS_DE,
    remplacements: 5,
    discipline: cycle('Un match tous les cinq cartons.', [{ cartons: 5, matchs: 1, repete: true }]),
  },
  L00010: {
    nombreEquipes: 18,
    departage: DEPARTAGE_DE,
    promotions: { directes: [1, 2], barrages: [3], vers: 'L00009' },
    relegations: { directes: [17, 18], barrages: [16], vers: '3. Liga' },
    barrages: 'Le 3e affronte le 16e de Bundesliga ; le 16e affronte le 3e de troisième division.',
    transferts: { ete: ['2026-07-01', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] },
    inscription: JOUEURS_DE,
    remplacements: 5,
    discipline: cycle('Un match tous les cinq cartons.', [{ cartons: 5, matchs: 1, repete: true }]),
  },
};
