/**
 * Tous les réglages de la carrière du manager. Ce sont des hypothèses de jeu, pas des règles réelles : montants,
 * durées, poids et seuils se changent ici sans toucher au reste. Montants en centimes. Aucun accès à la page.
 */
export const VERSION_CARRIERE = 1;
const EUROS = 100,
  mille = (n) => n * 1000 * EUROS;
export const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const arrondi = (v, n = 10) => Math.round(v * n) / n;

/* ---------- La personne ---------- */
export const COMPETENCES = {
  tactique: ['Intelligence tactique', 'Vos estimations de classement sont plus précises.'],
  leadership: ['Leadership', 'Les cadres vous suivent plus vite à votre arrivée.'],
  communication: ['Communication', 'Vos discussions avec les joueurs et les dirigeants portent mieux.'],
  conflits: ['Gestion des conflits', 'Une critique ou un désaccord abîme moins la relation.'],
  jeunes: ['Formation des jeunes', 'Le travail individuel des moins de 22 ans avance plus vite.'],
  negociation: ['Négociation', 'Un club accepte des demandes de contrat un peu plus hautes.'],
  recrutement: ['Recrutement', 'Les dossiers des joueurs suivis se complètent en moins de matchs.'],
  pression: ['Gestion de la pression', 'La direction vous écoute mieux quand votre place est discutée.'],
  adaptabilite: ['Adaptabilité', 'Vous vous intégrez plus vite dans un nouveau pays.'],
  medias: ['Gestion médiatique', 'Vos réponses à la presse font plus de bien, ou moins de mal.'],
};
/** Neutre : à cette valeur, une compétence ne change rien. */
export const NEUTRE = 50;
export const PLAFOND_COMPETENCE = 95,
  /* points d'expérience au plus, par compétence et par mois, hors formations */
  EXPERIENCE_MOIS = 1;
/** Réputation, compétences, argent et savoir-faire de départ. Un passé glorieux ouvre des portes, pas un contrat. */
export const ORIGINES = {
  legende: {
    nom: 'Ancienne légende internationale',
    texte: 'Tout le monde connaît votre nom. Votre valeur d’entraîneur reste à prouver.',
    reputation: { mondiale: 78, nationale: 88, sportive: 34, dirigeants: 44, joueurs: 74, supporters: 72, medias: 74 },
    formateur: 18,
    competences: { leadership: 62, medias: 60, pression: 62, tactique: 42, negociation: 46 },
    ...{ base: 40, epargne: mille(400), grade: 'D+' },
  },
  joueur: {
    nom: 'Ancien joueur professionnel',
    texte: 'Le vestiaire vous écoute. Il vous manque encore des saisons sur un banc.',
    reputation: { mondiale: 30, nationale: 50, sportive: 28, dirigeants: 34, joueurs: 52, supporters: 48, medias: 42 },
    formateur: 18,
    competences: { leadership: 54, pression: 50, tactique: 44 },
    ...{ base: 38, epargne: mille(120), grade: 'D' },
  },
  adjoint: {
    nom: 'Ancien adjoint',
    texte: 'Vous connaissez le métier et les séances. Le grand public ne vous connaît pas.',
    reputation: { mondiale: 14, nationale: 30, sportive: 38, dirigeants: 44, joueurs: 40, supporters: 26, medias: 22 },
    formateur: 34,
    competences: { tactique: 56, conflits: 50, recrutement: 48 },
    ...{ base: 42, epargne: mille(40), grade: 'D+' },
  },
  jeunes: {
    nom: 'Ancien entraîneur de jeunes',
    texte: 'Vous savez faire grandir un joueur. Les clubs formateurs le remarquent.',
    reputation: { mondiale: 8, nationale: 26, sportive: 28, dirigeants: 34, joueurs: 30, supporters: 24, medias: 18 },
    formateur: 60,
    competences: { jeunes: 64, communication: 52, tactique: 46 },
    ...{ base: 40, epargne: mille(20), grade: 'D' },
  },
  debutant: {
    nom: 'Débutant sans expérience',
    texte: 'Personne ne vous attend. Les clubs modestes seront vos premières chances.',
    reputation: { mondiale: 3, nationale: 10, sportive: 12, dirigeants: 16, joueurs: 14, supporters: 14, medias: 8 },
    formateur: 12,
    competences: {},
    ...{ base: 34, epargne: mille(20), grade: 'E+' },
  },
  confirme: {
    nom: 'Manager confirmé',
    texte: 'Vous avez déjà dirigé des équipes professionnelles. On vous jugera plus vite.',
    reputation: { mondiale: 40, nationale: 52, sportive: 52, dirigeants: 54, joueurs: 50, supporters: 48, medias: 48 },
    formateur: 36,
    competences: { tactique: 58, pression: 56 },
    ...{ base: 52, epargne: mille(150), grade: 'C+' },
  },
};
export const PERSONNALITES = {
  calme: ['Calme', { pression: 4, conflits: 2 }],
  passionne: ['Passionnée', { leadership: 4, medias: 2 }],
  rigoureux: ['Rigoureuse', { tactique: 4, recrutement: 2 }],
  diplomate: ['Diplomate', { communication: 4, negociation: 2 }],
  curieux: ['Curieuse', { adaptabilite: 4, jeunes: 2 }],
};
export const PHILOSOPHIES = {
  offensive: ['Jeu offensif', { attaque: 'transitions', defense: 'chasse' }],
  possession: ['Possession', { attaque: 'position', defense: 'chasse' }],
  equilibre: ['Équilibre', { attaque: 'equilibre', defense: 'blocMedian' }],
  solide: ['Solidité défensive', { attaque: 'contre', defense: 'blocBas' }],
};
export const LANGUES = {
  ...{ fr: 'Français', en: 'Anglais', es: 'Espagnol', it: 'Italien', de: 'Allemand', pt: 'Portugais' },
  ...{ ht: 'Créole haïtien', nl: 'Néerlandais', ar: 'Arabe' },
};
export const MAITRISES = ['Aucune', 'Notions', 'Conversation', 'Courant', 'Maternelle'];
/** Langue du vestiaire, par pays des championnats du jeu. */
export const LANGUE_DU_PAYS = { FRA: 'fr', ENG: 'en', ESP: 'es', ITA: 'it', GER: 'de' };
/** Points d'intégration par semaine, avant l'effet de l'adaptabilité. */
export const INTEGRATION_SEMAINE = 4;

/* ---------- L'argent personnel ---------- */
/** Part retirée du brut : un taux unique et fictif, le même partout. */
export const TAUX_PRELEVEMENT = 0.3;
export const TRAINS = {
  econome: ['Économe', mille(1.2)],
  courant: ['Courant', mille(2)],
  confort: ['Confortable', mille(5)],
  prestige: ['Prestige', mille(15)],
};
export const OPERATIONS_MAX = 240;
/**
 * Patrimoine de départ : argent personnel disponible à la création, en euros entiers. Choix rapides, à régler ici. La
 * suggestion d'un profil est son `epargne` ; le montant choisi la remplace, il ne s'y ajoute jamais.
 */
export const PATRIMOINES = {
  aucun: ['Sans économies', 0],
  modeste: ['Départ modeste', 2_000],
  confortable: ['Départ confortable', 20_000],
  aise: ['Aisé', 150_000],
  millionnaire: ['Millionnaire', 1_000_000],
  fortune: ['Fortune personnelle', 10_000_000],
};
/**
 * Borne technique : mille milliards d'euros. Le compte garde des centimes entiers, exacts jusqu'à 2^53 ; cette borne en
 * prend 1,1 % et laisse le reste aux revenus d'une longue carrière.
 */
export const PATRIMOINE_MAX = 1_000_000_000_000;
/**
 * Bourse : une seule fois par carrière, sans emploi et sans diplôme, elle règle au centre ce qui manque pour ce diplôme.
 * `origines` : profils concernés, ou null pour tous (un ancien joueur sans argent serait sinon bloqué pour toujours).
 */
export const BOURSE = { active: true, diplome: 'C', origines: null };

/* ---------- Agents ---------- */
/** `reseau` : chance, deux fois par mois, d'apporter une piste. `marge` : points de négociation gagnés. */
export const AGENTS = {
  local: {
    ...{ nom: 'Agence de quartier', cout: mille(0.3), mois: 6, reseau: 0.12, marge: 3, minimum: 0 },
    texte: 'Pour débuter : des contacts dans les divisions inférieures.',
  },
  national: {
    ...{ nom: 'Cabinet national', cout: mille(1), mois: 12, reseau: 0.2, marge: 6, minimum: 20 },
    texte: 'Des contacts dans tout le pays et une aide sérieuse aux contrats.',
  },
  international: {
    ...{ nom: 'Agence internationale', cout: mille(5), mois: 12, reseau: 0.3, marge: 10, minimum: 45 },
    texte: 'Des relations à l’étranger, pour un manager déjà reconnu.',
  },
};
/** Mois dus quand on rompt avant le terme. */
export const RUPTURE_AGENT = 2;

/* ---------- Formations ---------- */
export const DIPLOMES = {
  C: { nom: 'Diplôme C', mois: 3, cout: mille(1.5), avant: null, gains: { tactique: 4, communication: 3 } },
  B: { nom: 'Diplôme B', mois: 6, cout: mille(5), avant: 'C', gains: { tactique: 5, jeunes: 4 } },
  A: { nom: 'Diplôme A', mois: 12, cout: mille(12), avant: 'B', gains: { tactique: 6, leadership: 5 } },
  PRO: { nom: 'Diplôme Pro', mois: 18, cout: mille(25), avant: 'A', gains: { tactique: 6, pression: 5, medias: 4 } },
};
export const MODULES = {
  tactique: { nom: 'Module tactique', mois: 2, cout: mille(5), gains: { tactique: 6 } },
  psychologie: { nom: 'Module psychologie', mois: 3, cout: mille(8), gains: { conflits: 5, pression: 4 } },
  langue: { nom: 'Cours de langue', mois: 4, cout: mille(3), gains: { adaptabilite: 2 }, langue: true },
  stage: { nom: 'Stage dans un club', mois: 2, cout: mille(15), gains: { recrutement: 5, jeunes: 4, adaptabilite: 3 } },
  negociation: { nom: 'Module négociation', mois: 2, cout: mille(7.5), gains: { negociation: 7 } },
};
/** Heures d'étude possibles à la fois : un diplôme compte 2, un module 1. */
export const CAPACITE_ETUDES = { enPoste: 2, libre: 3 };
/** Un module déjà suivi rapporte de moins en moins, et pas avant ce délai. */
export const DELAI_MODULE = 300,
  /* une formation payée par le club se rembourse en partie si l'on part avant ce délai */
  FIDELITE_FORMATION = 365;

/**
 * Quand le club paie une formation. La note part de la confiance de la direction ; réputation, résultats, prix et caractère
 * la déplacent. `seuils` : note minimale de chaque réponse. `marge` : argent libre du club, en nombre de fois le prix.
 */
export const FINANCEMENT = {
  part: 0.5,
  seuils: { integral: 64, prolongation: 56, partiel: 45 },
  marge: { rien: 2, partiel: 4 },
  ...{ reputation: 0.15, resultats: 8, caractere: 10 },
  cher: { part: 0.0006, points: 12 },
  /* au-delà de ce nombre d'années restantes, une année de plus n'intéresse pas le club */
  contratLong: 3,
  ...{ reponse: 3, reflexion: 14, rappel: 120 },
};

/* ---------- Réputation ---------- */
export const DIMENSIONS = {
  mondiale: 'Mondiale',
  nationale: 'Nationale',
  sportive: 'Sportive',
  dirigeants: 'Auprès des dirigeants',
  joueurs: 'Auprès des joueurs',
  supporters: 'Auprès des supporters',
  medias: 'Médiatique',
  formateur: 'Formateur',
};
/** Ce que chacun regarde. Chaque ligne fait 1. */
export const REGARDS = {
  emploi: { sportive: 0.35, dirigeants: 0.25, nationale: 0.2, mondiale: 0.2 },
  direction: { dirigeants: 0.4, sportive: 0.4, mondiale: 0.2 },
  joueur: { joueurs: 0.5, mondiale: 0.25, sportive: 0.25 },
  staff: { mondiale: 0.4, sportive: 0.3, dirigeants: 0.3 },
};
/** Un seul événement ne déplace jamais une dimension de plus que cela, avant rendement décroissant. */
export const EFFET_MAX = 7,
  /* part de l'écart avec le socle perdue chaque mois ; le palmarès élève ce socle pour de bon */
  EROSION = 0.012,
  PART_DURABLE = 0.45,
  FAITS_MAX = 40;

/* ---------- Demandes à la direction ---------- */
export const POIDS_DEMANDE = { finances: 30, reputation: 20, resultats: 20, relation: 10, besoin: 10, passe: 10 };
/** Seuils du score, du meilleur au moins bon ; `ecart` : part d'incertitude, en points. */
export const SEUILS_DEMANDE = { accord: 60, partiel: 54, condition: 48, report: 45, ecart: 9 };
/** Ce que change le caractère du président : seuils décalés, puis incertitude. */
export const PRESIDENTS = {
  patiente: [-1, 1],
  exigeante: [3, 1],
  instable: [0, 1.5],
  fidele: [-2, 0.9],
  jeunes: [0, 1],
  resultats: [2, 1],
  prudente: [4, 0.8],
};

/* ---------- Emploi ---------- */
export const DELAIS_EMPLOI = { entretien: 10, reflexion: 2, offre: 8 };
/** Notes au-dessus desquelles les chances sont dites bonnes ou moyennes. */
export const SEUILS_CHANCES = { bonnes: 60, moyennes: 38 };
/**
 * Bancs ouverts par chaque diplôme, par division : tous, ou seulement les petits clubs. Règle de jeu, pas règlement réel.
 */
export const ACCES = {
  C: { 2: 'petits' },
  B: { 2: 'tous' },
  A: { 1: 'petits', 2: 'tous' },
  PRO: { 1: 'tous', 2: 'tous' },
};
/** Petits clubs : cette part des clubs les moins réputés de chaque championnat, arrondie au-dessus, figée pour la saison. */
export const PETITS_CLUBS = { part: 0.3 };
/**
 * Points de dossier selon le diplôme, par division. Les points négatifs ne servent qu'aux carrières de défi : ailleurs,
 * le diplôme ouvre ou ferme déjà le poste, et l'insuffisance ne compte pas deux fois.
 */
export const POIDS_DIPLOME = { aucun: -7, C: -5, B: -2, A: 0, PRO: 3 };
/** Points de dossier par point d'écart entre la réputation et le niveau du club. */
export const PENTE_NOM = { dessous: 4.5, dessus: 6 };
/** Un club de seconde division attendu dans la moitié basse (part du classement) écoute plus volontiers un inconnu. */
export const PARI = { rang: 0.5, points: 16 };
/** Dossier d'un manager sans club quand un club modeste vient à lui : l'entretien part d'au moins cette note. */
export const NOTE_SECOURS = 58;
export const TOURS_MAX = 3,
  /* discussions gardées avec sa propre direction */
  RENEGOCIATIONS_MAX = 10;
