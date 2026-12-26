/** Codes de provenance écrits dans les fiches. confiance : de 0 à 1. */
export const PROVENANCES = {
  wp: {
    source: 'wikipedia-en',
    statut: 'verified',
    confiance: 0.85,
    methode: 'Fiche ou effectif publié dans Wikipédia en anglais',
  },
  wd: { source: 'wikidata', statut: 'verified', confiance: 0.8, methode: 'Déclaration Wikidata' },
  wpwd: {
    source: 'wikipedia-en+wikidata',
    statut: 'verified',
    confiance: 0.97,
    methode: 'Même valeur dans les deux sources',
  },
  wpx: {
    source: 'wikipedia-en',
    statut: 'verified',
    confiance: 0.55,
    methode: 'Wikipédia et Wikidata divergent : valeur de Wikipédia retenue, à contrôler',
  },
  wpfr: {
    source: 'wikipedia-fr',
    statut: 'verified',
    confiance: 0.8,
    methode: 'Encadré de l’article en français',
  },
  txt: {
    source: 'wikipedia-en',
    statut: 'estimated',
    confiance: 0.6,
    methode: "Extraction automatique du texte de l'article",
  },
  dur: {
    source: 'wikipedia',
    statut: 'calculated',
    confiance: 0.5,
    methode: 'Année de signature et durée du contrat citées dans un article : exact à un an près',
  },
  lig: {
    source: 'wikipedia-en',
    statut: 'estimated',
    confiance: 0.35,
    methode: "Poste précis supposé à partir de la ligne de l'effectif (défenseur, milieu, attaquant)",
  },
  rap: {
    source: 'wikidata',
    statut: 'estimated',
    confiance: 0.65,
    methode: 'Personne rapprochée par nom, club et métier, sans lien direct',
  },
  res: {
    source: 'wikipedia-en',
    statut: 'calculated',
    confiance: 0.95,
    methode: 'Calculé à partir des résultats publiés',
  },
  calc: { source: 'manager-foot', statut: 'calculated', confiance: 0.9, methode: 'Calculé à partir des autres champs' },
  hyp: { source: 'manager-foot', statut: 'estimated', confiance: 0.4, methode: 'Hypothèse du projet' },
  reg: {
    source: 'reglements',
    statut: 'verified',
    confiance: 0.85,
    methode: 'Règlement ou communiqué de la compétition',
  },
};
