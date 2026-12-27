/**
 * Ceux qui posent les questions. Un profil change le choix des sujets (`gouts` par thème), l'insistance et la façon
 * d'entrer dans la question. Personnes et médias fictifs. Aucun accès à la page.
 */
/** `insiste` : chance de relancer. `effet` : poids sur les relations avec les médias, pour une bonne ou mauvaise réponse. */
export const PROFILS_PRESSE = {
  neutre: {
    ...{ nom: 'Généraliste', insiste: 0.3, effet: [1, 1], gouts: {} },
    accroches: ['Commençons simplement.', 'Une question pour débuter.', 'Pour nos auditeurs.', 'Revenons aux faits.'],
  },
  analytique: {
    ...{ nom: 'Analyste', insiste: 0.35, effet: [1.2, 0.8], gouts: { tactique: 1.5, resultat: 1.2, emotion: 0.6 } },
    accroches: [
      'J’ai revu les images.',
      'Regardons cela de près.',
      'Je voudrais comprendre.',
      'Entrons dans le détail.',
      'Prenons un peu de recul.',
    ],
  },
  provocateur: {
    ...{ nom: 'Polémiste', insiste: 0.6, effet: [0.8, 1.4] },
    gouts: { club: 1.4, confreres: 1.6, memoire: 1.6, joueur: 1.2, tactique: 0.7 },
    accroches: [
      'Soyons directs.',
      'Je ne vais pas tourner autour du pot.',
      'Certains le pensent tout bas.',
      'Pardonnez ma franchise.',
      'Vous n’allez pas aimer cette question.',
    ],
  },
  bienveillant: {
    ...{ nom: 'Chroniqueur', insiste: 0.15, effet: [1.3, 0.6], gouts: { emotion: 1.6, formation: 1.3, memoire: 0.6 } },
    accroches: [
      'Merci d’être avec nous.',
      'On sent que cela vous tient à cœur.',
      'Prenez votre temps.',
      'Une question plus personnelle.',
    ],
  },
  insistant: {
    ...{ nom: 'Enquêteur', insiste: 0.75, effet: [0.9, 1.2], gouts: { club: 1.3, mercato: 1.2, memoire: 1.5 } },
    accroches: [
      'J’y reviens.',
      'Permettez-moi d’insister.',
      'Beaucoup attendent une réponse.',
      'J’aimerais une réponse claire.',
      'Allons au bout du sujet.',
    ],
  },
  tacticien: {
    ...{ nom: 'Spécialiste du jeu', insiste: 0.4, effet: [1.3, 0.8] },
    gouts: { tactique: 2, terrain: 1.4, mercato: 0.5, emotion: 0.6 },
    accroches: [
      'Parlons du terrain.',
      'Une question de placement.',
      'Je m’intéresse à votre organisation.',
      'Côté jeu.',
      'Au tableau noir, maintenant.',
    ],
  },
  mercato: {
    ...{
      nom: 'Spécialiste du marché',
      insiste: 0.5,
      effet: [1, 1.1],
      gouts: { mercato: 2.4, joueur: 1.2, tactique: 0.6 },
    },
    accroches: [
      'Parlons de l’effectif.',
      'Une question de marché.',
      'Les téléphones sonnent beaucoup.',
      'Vous vous y attendez sans doute.',
    ],
  },
  local: {
    ...{ nom: 'Journaliste local', insiste: 0.3, effet: [1.2, 1] },
    gouts: { emotion: 1.5, club: 1.4, formation: 1.6, international: 0.6 },
    accroches: [
      'On vous croise chaque semaine.',
      'Je vous pose la question que l’on entend au marché.',
      'Pour ceux qui suivent le club depuis toujours.',
      'Ici, tout le monde en parle.',
    ],
  },
  international: {
    ...{ nom: 'Correspondant étranger', insiste: 0.35, effet: [1.1, 1] },
    gouts: { international: 2.2, competition: 1.5, confreres: 1.3, club: 0.7 },
    accroches: [
      'Vu de l’étranger.',
      'Nos lecteurs vous découvrent.',
      'Votre championnat est très suivi chez nous.',
      'Avec un regard extérieur.',
    ],
  },
};
/** Personnes fictives. `{ville}` : ville du club dirigé. */
export const JOURNALISTES = [
  ['Claire Vasseur', 'Radio Tribune', 'neutre'],
  ['Mathis Delorme', 'La Dépêche des sports', 'neutre'],
  ['Inès Kaplan', 'Le Cahier du jeu', 'analytique'],
  ['Victor Salviac', 'Plein Cadre', 'provocateur'],
  ['Rosa Quintero', 'Le Grand Direct', 'provocateur'],
  ['Paul Aubertin', 'Dimanche Football', 'bienveillant'],
  ['Naïma Belkadi', 'L’Enquête sportive', 'insistant'],
  ['Emil Strand', 'Demi-Espace', 'tacticien'],
  ['Julie Ferrand', 'Le Fil du marché', 'mercato'],
  ['Tomas Achard', 'Le Journal de {ville}', 'local'],
  ['Lucie Morvan', '{ville} Matin', 'local'],
  ['Anders Holt', 'World of Goals', 'international'],
].map(([nom, media, profil], i) => ({ i, nom, media, profil }));
/** Thèmes où ce journaliste est le plus à l'aise face au sujet principal. */
export const affinite = (profil, theme) => PROFILS_PRESSE[profil].gouts[theme] ?? 1;
