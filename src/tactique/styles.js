/**
 * Le style d'une équipe est une conséquence de ses réglages. Deux signatures indépendantes : avec le ballon et sans le
 * ballon. Chaque axe va de 0 à 100. Aucun accès à la page.
 */
export const AXES_ATTAQUE = ['verticalite', 'tempo', 'largeur', 'centres', 'soutien'];
export const AXES_DEFENSE = ['hauteur', 'pression', 'reaction', 'compacite'];
export const AXES = [...AXES_ATTAQUE, ...AXES_DEFENSE];
/**
 * Réglages fins, eux aussi de 0 à 100. Ils ne définissent pas un style : à 50 ils ne changent rien, et une tactique
 * enregistrée avant leur arrivée se lit comme si tous valaient 50.
 */
export const AXES_FINS = ['risque', 'renversements', 'lateraux', 'combinaisons', 'tirs', 'appels', 'surface', 'repli'];
export const NEUTRES = Object.fromEntries(AXES_FINS.map((a) => [a, 50]));

/** Prototypes : `famille` relie une variante à son style principal. */
export const PROTOTYPES_ATTAQUE = {
  possession: { nom: 'Possession', v: [20, 45, 55, 25, 90] },
  transitions: { nom: 'Transitions rapides', v: [85, 90, 55, 35, 40] },
  ailes: { nom: 'Jeu sur les ailes', v: [55, 65, 90, 90, 50] },
  direct: { nom: 'Jeu direct', v: [95, 65, 45, 50, 20] },
  equilibre: { nom: 'Équilibre', v: [50, 50, 50, 50, 50] },
  passesCourtes: { nom: 'Redoublements courts', v: [10, 65, 45, 10, 98], famille: 'possession' },
  position: { nom: 'Jeu de position', v: [30, 50, 75, 25, 80], famille: 'possession' },
  patiente: { nom: 'Possession patiente', v: [10, 25, 60, 30, 85], famille: 'possession' },
  combine: { nom: 'Jeu combiné', v: [40, 62, 38, 22, 85], famille: 'possession' },
  relance: { nom: 'Relance courte', v: [30, 38, 60, 38, 78], famille: 'possession' },
  possessionVerticale: { nom: 'Possession verticale', v: [58, 68, 55, 28, 78], famille: 'possession' },
  vertical: { nom: 'Jeu vertical', v: [78, 75, 48, 38, 52], famille: 'transitions' },
  contre: { nom: 'Contre-attaque', v: [90, 80, 62, 45, 25], famille: 'transitions' },
};
export const PROTOTYPES_DEFENSE = {
  blocBas: { nom: 'Bloc bas', v: [20, 30, 20, 90] },
  blocMedian: { nom: 'Bloc médian', v: [50, 50, 45, 70] },
  chasse: { nom: 'Pressing haut', v: [85, 90, 75, 65] },
  reconquete: { nom: 'Reconquête immédiate', v: [70, 80, 100, 80] },
  medianCompact: { nom: 'Bloc médian compact', v: [45, 45, 40, 88], famille: 'blocMedian' },
  medianActif: { nom: 'Pressing médian', v: [55, 68, 58, 70], famille: 'blocMedian' },
  oriente: { nom: 'Pressing orienté', v: [68, 72, 62, 78], famille: 'chasse' },
  individuel: { nom: 'Marquage individuel', v: [65, 85, 60, 35], famille: 'chasse' },
};
/** Libellés du catalogue importé → prototype. Table à corriger ici si une traduction ne convient pas. */
export const LIBELLES_ATTAQUE = {
  'Tiki-taka': 'passesCourtes',
  'Jeu de position': 'position',
  'Possession patiente': 'patiente',
  'Jeu combiné': 'combine',
  'Relance courte': 'relance',
  'Possession verticale': 'possessionVerticale',
  'Jeu vertical': 'vertical',
  'Attaque verticale': 'vertical',
  'Transitions rapides': 'transitions',
  'Jeu de transition': 'transitions',
  Gegenpressing: 'transitions',
  'Contre-attaque': 'contre',
  'Jeu direct': 'direct',
  'Jeu sur les ailes': 'ailes',
  'Attaque équilibrée': 'equilibre',
};
export const LIBELLES_DEFENSE = {
  'Bloc bas': 'blocBas',
  'Bloc bas compact': 'blocBas',
  'Repli compact': 'blocBas',
  'Bloc médian': 'blocMedian',
  'Bloc médian compact': 'medianCompact',
  'Bloc médian agressif': 'medianActif',
  'Pressing médian': 'medianActif',
  'Pressing orienté': 'oriente',
  'Pressing haut': 'chasse',
  'Pressing agressif': 'chasse',
  'Contre-pressing': 'reconquete',
  'Marquage individuel': 'individuel',
};

const NOMS_AXES = {
  verticalite: ['un jeu patient', 'un jeu tourné vers l’avant'],
  tempo: ['un rythme posé', 'un rythme élevé'],
  largeur: ['un jeu resserré dans l’axe', 'des ailes très occupées'],
  centres: ['peu de centres', 'beaucoup de centres'],
  soutien: ['peu de solutions courtes', 'des solutions courtes autour du porteur'],
  hauteur: ['une ligne basse', 'une ligne haute'],
  pression: ['un adversaire laissé venir', 'un pressing intense'],
  reaction: ['un repli à la perte', 'une chasse immédiate à la perte'],
  compacite: ['des lignes espacées', 'des lignes serrées'],
};
/** 100 moins la moyenne pondérée des écarts. Un axe absent ne compte pas ; `null` si aucun axe n'est connu. */
export function proximite(valeurs, prototype, poids = null) {
  let s = 0,
    t = 0;
  prototype.forEach((p, i) => {
    const v = valeurs[i],
      w = poids?.[i] ?? 1;
    if (!Number.isFinite(v)) return;
    s += Math.abs(v - p) * w;
    t += w;
  });
  return t ? 100 - s / t : null;
}
export const SEUIL_STYLE = 65;
export const SEUIL_MELANGE = 5;

function identifier(valeurs, axes, prototypes, poids) {
  const l = Object.entries(prototypes)
    .map(([cle, p]) => ({ cle, nom: p.nom, famille: p.famille ?? cle, score: proximite(valeurs, p.v, poids) }))
    .filter((x) => x.score !== null)
    .sort((a, b) => b.score - a.score);
  if (!l.length) return { nom: 'Non évalué', cles: [], scores: [], raisons: [] };
  /* une variante et son style principal ne forment pas une combinaison : seule une autre famille en crée une */
  const [un] = l,
    deux = l.find((x) => x.famille !== un.famille),
    raisons = axes
      .map((a, i) => [a, valeurs[i]])
      .filter(([, v]) => Number.isFinite(v))
      .sort((a, b) => Math.abs(b[1] - 50) - Math.abs(a[1] - 50))
      .slice(0, 2)
      .map(([a, v]) => (Math.abs(v - 50) < 8 ? null : NOMS_AXES[a][v > 50 ? 1 : 0]))
      .filter(Boolean);
  const surMesure = un.score < SEUIL_STYLE,
    melange = !surMesure && deux && un.score - deux.score < SEUIL_MELANGE;
  return {
    nom: surMesure ? 'Sur mesure' : melange ? `${un.nom} et ${deux.nom.toLowerCase()}` : un.nom,
    cles: surMesure ? [] : melange ? [un.cle, deux.cle] : [un.cle],
    famille: surMesure ? null : un.famille,
    scores: l,
    raisons: raisons.length ? raisons : ['aucun réglage extrême'],
  };
}
/** `consignes` : un objet dont les clés sont les axes. */
export const styleAttaque = (consignes, poids) =>
  identifier(
    AXES_ATTAQUE.map((a) => consignes?.[a]),
    AXES_ATTAQUE,
    PROTOTYPES_ATTAQUE,
    poids,
  );
export const styleDefense = (consignes, poids) =>
  identifier(
    AXES_DEFENSE.map((a) => consignes?.[a]),
    AXES_DEFENSE,
    PROTOTYPES_DEFENSE,
    poids,
  );
/** Réglages d'un couple de styles, pour partir d'une base puis ajuster. */
export const consignesDe = (attaque = 'equilibre', defense = 'blocMedian') => ({
  ...Object.fromEntries(AXES_ATTAQUE.map((a, i) => [a, PROTOTYPES_ATTAQUE[attaque].v[i]])),
  ...Object.fromEntries(AXES_DEFENSE.map((a, i) => [a, PROTOTYPES_DEFENSE[defense].v[i]])),
});
