/** Ce qui peut interrompre une longue avance : des mots et des réglages de départ, sans aucun calcul. Voir avance.js. */
/** Alertes facultatives : nom, explication et réglage de départ. */
export const ALERTES = {
  emploi: ['Offres d’emploi', 'Un club vous propose son banc.', true],
  candidature: ['Réponses à vos candidatures', 'Un club répond, refuse ou met fin à une discussion.', true],
  entretien: ['Entretiens', 'Un club veut vous rencontrer.', true],
  contrat: ['Propositions de contrat', 'Votre club veut prolonger avec vous.', true],
  transfert: [
    'Transferts de votre équipe',
    'Réponses à vos offres, départs, arrivées et demandes de votre directeur sportif.',
    true,
  ],
  blessure: ['Blessures graves', 'Un joueur absent au moins six semaines.', true],
  direction: ['Messages et réunions de la direction', 'Convocations, réponses à vos demandes, avertissements.', true],
  formation: ['Vos formations', 'Réponse du club, fin d’un module ou d’un diplôme.', true],
  echeance: ['Échéances de contrat', 'Votre contrat, votre agent ou ceux de vos joueurs arrivent à leur terme.', true],
  equipe: ['Questions de vos joueurs et du staff', 'Quelqu’un attend une réponse de votre part.', true],
  resultats: ['Résultats des autres clubs', 'Nouvelles des compétitions.', false],
  actualites: ['Actualités générales', 'Articles de presse et bruits de couloir.', false],
};
export const ALERTES_DEFAUT = Object.fromEntries(Object.entries(ALERTES).map(([k, [, , v]]) => [k, v]));
/** Préférence qui porte une alerte : « emploi » devient « arretEmploi ». */
export const clePreference = (k) => `arret${k[0].toUpperCase()}${k.slice(1)}`;
/** Arrêts que rien ne désactive, dits tels quels dans les réglages. */
export const OBLIGATOIRES = [
  'Jour de match',
  'Offre formelle pour un de vos joueurs',
  'Conférence de presse',
  'Décision qui bloque le calendrier',
  'Dernier jour pour répondre à une proposition',
  'Fin de saison',
];
