import { METADONNEES, VERSION_SCHEMA, champ, montant, sous } from './commun.js';

export const SCHEMA_CONTRAT = {
  nom: 'contrat',
  version: VERSION_SCHEMA,
  champs: {
    id: champ('id:contrat', 'Identifiant permanent', 'calculated', { obligatoire: true }),
    joueurId: champ('id:joueur', 'Joueur', 'calculated', { obligatoire: true }),
    clubId: champ('id:club', 'Club employeur', 'verified', { obligatoire: true }),
    clubPretId: champ('id:club', "Club d'accueil en cas de prêt"),
    type: champ('texte', 'Type', 'verified', { valeurs: ['professionnel', 'jeune', 'pret'] }),
    dateSignature: champ('date', 'Signature'),
    dateDebut: champ('date', 'Début (année seule possible)'),
    dateExpiration: champ('date', 'Expiration ; la durée restante est calculée à partir de la date du jeu'),
    finPret: champ('date', 'Fin du prêt'),
    salaireHebdo: montant('Salaire hebdomadaire publié'),
    salaireAnnuel: montant('Salaire annuel publié'),
    salaireHebdoEstime: montant("Salaire hebdomadaire supposé pour l'équilibrage du jeu", 'simulated'),
    devise: champ('texte', "Devise d'origine des montants"),
    primeSignature: montant('Prime à la signature'),
    primePresence: montant('Prime de présence'),
    primeBut: montant('Prime de but'),
    primePasse: montant('Prime de passe décisive'),
    primePerformance: montant('Prime de performance'),
    primeFidelite: montant('Prime de fidélité'),
    clauseLiberatoire: montant('Clause libératoire'),
    clauseRelegation: champ('texte', 'Clause de relégation'),
    clausePromotion: champ('texte', 'Clause de promotion'),
    optionProlongation: champ('texte', 'Option de prolongation'),
    optionAchat: montant("Option d'achat d'un prêt"),
    pourcentageRevente: champ('nombre', 'Pourcentage à la revente', 'verified', { min: 0, max: 100 }),
    agent: champ('texte', 'Agent sportif'),
    statut: champ('texte', 'Statut contractuel', 'calculated', {
      valeurs: ['en cours', 'expire', 'echeance inconnue'],
    }),
    statutMarche: champ('texte', 'Statut sur le marché des transferts', 'simulated', {
      valeurs: ['non transferable', 'a l ecoute', 'transferable', 'pretable'],
    }),
    ...sous('metadonnees', METADONNEES),
  },
};

export const SCHEMA_TRANSFERT = {
  nom: 'transfert',
  version: VERSION_SCHEMA,
  champs: {
    id: champ('id:transfert', 'Identifiant permanent', 'calculated', { obligatoire: true }),
    joueurId: champ('id:joueur', 'Joueur', 'calculated', { obligatoire: true }),
    date: champ('date', 'Date (année seule possible)'),
    saison: champ('saison', 'Saison', 'calculated'),
    deClubId: champ('id:club', 'Club quitté'),
    versClubId: champ('id:club', 'Club rejoint'),
    type: champ('texte', 'Nature', 'verified', {
      valeurs: ['transfert', 'pret', 'retour de pret', 'libre', 'formation', 'inconnu'],
    }),
    montant: montant('Indemnité publiée'),
    devise: champ('texte', "Devise d'origine"),
    optionAchat: montant("Option d'achat"),
    ...sous('metadonnees', METADONNEES),
  },
};
