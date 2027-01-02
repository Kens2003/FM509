/**
 * L'entraîneur dirigé par le jeu. Son caractère reste caché : l'écran ne montre que ses décisions et leur raison.
 * Les mêmes fonctions servent au calcul rapide et au direct. Aucun accès à la page ; le hasard vient d'une graine.
 */
import { generateur } from '../donnees/services/hasard.js';
import { FORMATIONS, formationActuelle } from './formations.js';
import { aptitudeAu, choisirBanc, familiarite, meilleurOnze, redistribuer } from './onze.js';
import { consignesDe } from './styles.js';

export const GRADES = ['E', 'E+', 'D', 'D+', 'C', 'C+', 'B', 'B+', 'A', 'A+'];
const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/** Ce que cherche un entraîneur selon son jeu avec ballon : poussée vers l'audace et la patience. */
const TEMPERAMENT = {
  possession: [4, 14],
  transitions: [10, -6],
  ailes: [6, 0],
  direct: [6, -8],
  equilibre: [0, 6],
};
const FAMILLES = {
  ...{ passesCourtes: 'possession', position: 'possession', patiente: 'possession', combine: 'possession' },
  ...{ relance: 'possession', possessionVerticale: 'possession', vertical: 'transitions', contre: 'transitions' },
};
const DE_BASE = {
  possession: ['position', 'chasse'],
  pressing: ['transitions', 'chasse'],
  contre: ['contre', 'blocBas'],
  direct: ['direct', 'medianCompact'],
  equilibre: ['equilibre', 'blocMedian'],
};
/**
 * `profil` : ligne du catalogue importé, ou null. `defaut` : { formation, style } de la base. Rend un entraîneur
 * complet ; les traits sont tirés de son identifiant, donc toujours les mêmes.
 */
export function creerCoach(id, profil = null, defaut = {}) {
  const R = generateur(id, 'caractere'),
    [a, d] = profil ? [profil.attaque, profil.defense] : (DE_BASE[defaut.style] ?? DE_BASE.equilibre),
    [audace, patience] = TEMPERAMENT[FAMILLES[a] ?? a] ?? [0, 0],
    trait = (pousse = 0) => Math.round(borner(20 + R() * 60 + pousse, 5, 95)),
    connue = formationActuelle,
    formation = connue(profil?.formation) ?? connue(defaut.formation) ?? '4-2-3-1';
  return {
    id,
    attaque: a,
    defense: d,
    formation,
    variante: connue(profil?.variante) ?? (formation === '4-3-3' ? '4-2-3-1' : '4-3-3'),
    grade: profil?.grade ?? 'C',
    audace: trait(audace),
    souplesse: trait(),
    jeunes: trait(),
    patience: trait(patience),
    maitrise: 70,
  };
}

/** Poids du choix d'avant-match, en part de la note. */
export const POIDS_CHOIX = {
  role: 0.3,
  physique: 0.2,
  opposition: 0.2,
  familiarite: 0.15,
  forme: 0.1,
  rotation: 0.05,
};
/** Ce que l'adversaire demande à chaque poste, de -1 à 1, d'après son plan connu. */
function besoins(adverse) {
  if (!adverse) return {};
  const c = adverse.consignes,
    ailes = (c.largeur - 50) / 50,
    axe = -ailes,
    haut = (c.hauteur - 50) / 50;
  return { DD: ailes, DG: ailes, DC: axe * 0.6, MDC: axe, BU: haut, AD: haut, AG: haut, MC: (c.pression - 50) / 100 };
}
/** Ce que l'animation d'un système apporte contre ce plan adverse, en points de note : petit, et selon la souplesse. */
function reponse(formation, adverse, coach) {
  const c = adverse?.consignes;
  if (!c) return 0;
  const [, sans] = FORMATIONS[formation].formes.map((x) => x.split('-').map(Number)),
    ailes = (c.largeur - 50) / 50,
    /* face au jeu dans les couloirs, une dernière ligne fournie ; face au jeu dans l'axe, des milieux */
    derriere = sans[0] - 4,
    milieu = sans.slice(1, -1).reduce((s, n) => s + n, 0) - 4;
  return borner(ailes * derriere * 0.8 - ailes * milieu * 0.3, -1, 1) * (0.4 + coach.souplesse / 100);
}
const QUALITE = { DD: 'defense', DG: 'defense', DC: 'defense', MDC: 'defense' };

/**
 * Choix d'avant-match : onze légal, banc, formation et consignes. `effectif` : joueurs disponibles, avec
 * { cond, forme, charge, age } sur 100 en plus des champs de `onze.js`. `importance` : 0 (peut tourner) à 1.
 */
export function preparer(coach, effectif, { adverse = null, importance = 0.6, cle = [], forces = {} } = {}) {
  const R = generateur(coach.id, ...cle, 'avant-match'),
    demande = besoins(adverse),
    alea = new Map(effectif.map((j) => [j.id, R() * 0.6]));
  const valeur = (j, poste) => {
    const role = aptitudeAu(j, poste),
      cond = j.cond ?? 95,
      /* sous 70, le risque physique pèse bien plus que quelques points de note */
      physique = cond < 70 ? cond - (70 - cond) * 1.5 : cond,
      utile = QUALITE[poste] ? (j.defense ?? role) : (j.vitesse ?? role),
      opposition = role + (demande[poste] ?? 0) * (utile - role) * 0.5,
      jeune = (j.age ?? 26) < 21 ? (coach.jeunes - 50) / 12 : 0,
      rotation = 100 - (j.charge ?? 0) * (1.4 - importance);
    return (
      /* le rôle compte pour toute la différence de niveau, sinon la fraîcheur ferait seule l'équipe */
      POIDS_CHOIX.role * (role * 2.6 + jeune) +
      POIDS_CHOIX.physique * physique +
      POIDS_CHOIX.opposition * opposition * 1.6 +
      POIDS_CHOIX.familiarite * familiarite(j, poste) +
      POIDS_CHOIX.forme * (j.forme ?? 60) +
      POIDS_CHOIX.rotation * rotation -
      /* un joueur en reprise limitée ne débute que faute d'autre solution */
      (j.limite ? 500 : 0) +
      (j.priorite ?? 0) +
      alea.get(j.id)
    );
  };
  /* la formation préférée, sa déclinaison, sa variante, et rien d'autre : un entraîneur garde son identité */
  const proche = declinaison(coach),
    /* une déclinaison garde l'ossature : elle coûte moins qu'un vrai changement de système */
    prix = (f) => (f === coach.formation ? 0 : (f === proche ? 0.55 : 1) * (4 - coach.souplesse / 40)),
    options = [...new Set([coach.formation, coach.variante, proche].filter(Boolean))].map((formation) => {
      const onze = meilleurOnze(effectif, formation, valeur);
      return {
        ...{ formation, onze },
        note: onze.reduce((s, x) => s + x.v, 0) / 11 - prix(formation) + reponse(formation, adverse, coach),
      };
    });
  options.sort((a, b) => b.note - a.note);
  const { formation, onze } = options[0],
    consignes = consignesDe(coach.attaque, coach.defense),
    ecart = (forces.nous ?? 0) - (forces.eux ?? 0);
  /* face à plus fort, on resserre et on recule ; face à plus faible, on ose un peu plus */
  const pas = borner(ecart, -8, 8) * (0.6 + coach.souplesse / 125);
  consignes.hauteur = borner(consignes.hauteur + pas * 1.2, 10, 92);
  consignes.pression = borner(consignes.pression + pas, 10, 95);
  consignes.compacite = borner(consignes.compacite - pas * 0.8, 25, 95);
  consignes.soutien = borner(consignes.soutien + pas * 0.6, 10, 98);
  /* contre un bloc bien plus faible, foncer tout droit rend le ballon : on l'installe, et on cherche l'ouverture */
  if (pas > 2) {
    consignes.verticalite = borner(consignes.verticalite - (pas - 2) * 5, 10, 95);
    consignes.tempo = borner(consignes.tempo - (pas - 2) * 1.5, 30, 95);
  } else if (pas < -2) consignes.verticalite = borner(consignes.verticalite - (pas + 2) * 2, 10, 95);
  return {
    formation,
    onze: onze.map(({ poste, j }) => ({ poste, j })),
    banc: choisirBanc(effectif, onze, 12, (j) => (j.moy ?? 60) + (j.cond ?? 90) / 12),
    consignes: Object.fromEntries(Object.entries(consignes).map(([k, v]) => [k, Math.round(v)])),
    raison:
      formation === coach.formation
        ? 'Formation habituelle'
        : `Le ${formation} convient mieux aux joueurs disponibles aujourd’hui`,
  };
}

const OFFENSIF = {
  '4-2-3-1': '4-2-4',
  '4-3-3': '4-2-4',
  '4-4-2': '4-2-4',
  '4-1-4-1': '4-3-3 offensif',
  '4-5-1': '4-2-3-1',
  '4-3-3 offensif': '4-2-4',
  '4-4-1-1': '4-2-4',
  '4-4-2 losange': '4-2-4',
  '4-3-2-1': '4-2-4',
  '3-5-2': '3-4-3',
  '3-4-2-1': '3-4-3',
  '5-3-2': '3-5-2',
  '5-4-1': '3-4-3',
  '3-4-3': '4-2-4',
  '4-3-3 faux neuf': '4-3-3 offensif',
  '4-3-3 double pivot': '4-2-1-3',
  '4-2-1-3': '4-2-4',
  '4-1-2-3': '4-2-4 asymétrique',
  '4-1-2-1-2 étroit': '4-2-2-2',
  '4-3-1-2': '4-2-2-2',
  '4-2-2-2': '4-2-4',
  '4-2-2-2 meneurs excentrés': '4-2-4',
  '4-2-3-1 étroit': '4-2-2-2',
  '4-2-3-1 asymétrique': '4-2-4 asymétrique',
  '4-4-2 asymétrique': '4-2-4 asymétrique',
  '4-2-4 asymétrique': '4-2-4',
  '3-4-1-2': '3-4-3',
  '3-1-4-2': '3-4-3',
  '3-2-4-1': '3-2-2-3',
  '3-2-2-3': '4-2-4',
  '3-4-3 losange': '4-2-4',
  '3-3-3-1': '3-4-3 losange',
  '5-2-1-2': '3-4-1-2',
  '5-2-2-1': '3-2-4-1',
  '5-2-3': '3-4-3',
  '5-1-3-1': '3-1-4-2',
};
const DEFENSIF = {
  '4-2-3-1': '4-5-1',
  '4-3-3': '4-1-4-1',
  '4-3-3 offensif': '4-1-4-1',
  '4-2-4': '4-4-2',
  '4-4-2': '4-5-1',
  '4-4-1-1': '4-5-1',
  '4-1-4-1': '5-4-1',
  '4-5-1': '5-4-1',
  '4-4-2 losange': '4-1-4-1',
  '4-3-2-1': '4-5-1',
  '3-4-3': '5-4-1',
  '3-5-2': '5-3-2',
  '3-4-2-1': '5-4-1',
  '5-3-2': '5-4-1',
  '4-3-3 faux neuf': '4-5-1',
  '4-3-3 double pivot': '4-5-1',
  '4-2-1-3': '4-3-3 double pivot',
  '4-1-2-3': '4-1-4-1',
  '4-1-2-1-2 étroit': '4-1-4-1',
  '4-3-1-2': '4-5-1',
  '4-2-2-2': '4-4-1-1',
  '4-2-2-2 meneurs excentrés': '4-4-1-1',
  '4-2-3-1 étroit': '4-5-1',
  '4-2-3-1 asymétrique': '4-5-1',
  '4-4-2 asymétrique': '4-4-1-1',
  '4-2-4 asymétrique': '4-4-2 asymétrique',
  '3-4-1-2': '5-2-1-2',
  '3-1-4-2': '5-3-2',
  '3-2-4-1': '5-2-2-1',
  '3-2-2-3': '5-2-3',
  '3-4-3 losange': '5-2-3',
  '3-3-3-1': '5-1-3-1',
  '5-2-1-2': '5-3-2',
  '5-2-2-1': '5-4-1',
  '5-2-3': '5-4-1',
  '5-1-3-1': '5-4-1',
};
/** Milieu perdu : un système voisin qui y ajoute un homme, sans changer la défense. */
const MILIEU = {
  '4-4-2': '4-4-2 asymétrique',
  '4-2-4': '4-2-3-1',
  '4-2-4 asymétrique': '4-2-3-1 asymétrique',
  '4-2-1-3': '4-3-3 double pivot',
  '4-3-3': '4-3-3 faux neuf',
  '4-3-3 offensif': '4-3-3',
  '4-2-3-1': '4-2-3-1 étroit',
  '4-4-1-1': '4-2-3-1 étroit',
  '4-4-2 asymétrique': '4-3-1-2',
  '4-2-2-2 meneurs excentrés': '4-2-2-2',
  '3-4-3': '3-4-2-1',
  '3-4-2-1': '3-2-4-1',
  '3-5-2': '3-1-4-2',
  '3-2-2-3': '3-2-4-1',
  '5-4-1': '5-3-2',
  '5-2-3': '5-2-2-1',
};
/** Ailes en difficulté : un système voisin qui double les couloirs. */
const COULOIRS = {
  '4-4-2 losange': '4-4-2',
  '4-1-2-1-2 étroit': '4-4-2',
  '4-3-1-2': '4-4-2',
  '4-3-2-1': '4-3-3',
  '4-2-2-2': '4-4-2',
  '4-2-3-1 étroit': '4-2-3-1',
  '3-2-2-3': '3-4-3',
  '3-2-4-1': '3-4-2-1',
  '3-4-3 losange': '3-4-3',
};
/** Tous les changements de système qu'un banc peut décider. */
export const TRANSITIONS = { OFFENSIF, DEFENSIF, MILIEU, COULOIRS };

/**
 * Déclinaisons d'un système : même ossature, autre animation. Un entraîneur n'en connaît qu'une, choisie par ses idées
 * et toujours la même : son identité ne change pas d'un match à l'autre.
 */
const DECLINAISONS = {
  '4-3-3': {
    ...{ possession: ['4-1-2-3', '4-3-3 faux neuf'], transitions: ['4-2-1-3', '4-3-3 double pivot'] },
    ...{ ailes: ['4-2-1-3'], direct: ['4-2-4 asymétrique', '4-3-3 double pivot'], equilibre: ['4-3-3 double pivot'] },
  },
  '4-2-3-1': {
    ...{ possession: ['4-2-3-1 asymétrique', '4-2-3-1 étroit'], transitions: ['4-2-2-2', '4-2-1-3'] },
    ...{
      ailes: ['4-2-3-1 asymétrique'],
      direct: ['4-2-2-2 meneurs excentrés'],
      equilibre: ['4-2-3-1 étroit'],
    },
  },
  '4-4-2': {
    ...{ possession: ['4-2-2-2'], transitions: ['4-2-2-2', '4-4-2 asymétrique'], ailes: ['4-4-2 asymétrique'] },
    ...{ direct: ['4-2-2-2 meneurs excentrés'], equilibre: ['4-4-2 asymétrique', '4-3-1-2'] },
  },
  '4-4-2 losange': { possession: ['4-1-2-1-2 étroit'], equilibre: ['4-3-1-2', '4-1-2-1-2 étroit'] },
  '3-5-2': { possession: ['3-1-4-2'], transitions: ['3-4-1-2', '5-2-1-2'], equilibre: ['3-4-1-2', '3-1-4-2'] },
  '3-4-2-1': { possession: ['3-2-4-1'], transitions: ['5-2-2-1', '3-3-3-1'], equilibre: ['3-2-4-1', '5-2-2-1'] },
  '3-4-3': { possession: ['3-2-2-3', '3-4-3 losange'], transitions: ['3-3-3-1', '5-2-3'], equilibre: ['5-2-3'] },
  '5-3-2': { equilibre: ['5-2-1-2', '5-1-3-1'] },
  '5-4-1': { equilibre: ['5-2-3', '5-2-2-1'] },
};
/** La déclinaison que cet entraîneur pratique, ou null. */
export function declinaison(coach) {
  const d = DECLINAISONS[coach.formation],
    l = d?.[FAMILLES[coach.attaque] ?? coach.attaque] ?? d?.equilibre;
  return l ? l[Math.floor(generateur(coach.id, 'declinaison')() * l.length)] : null;
}
/** Délai minimal entre deux décisions, en minutes de jeu. */
export const REPOS_DECISION = 9;

/**
 * Relecture du match à un arrêt utile. `situation` : { minute, ecart (nos buts moins les leurs), formation, hommes,
 * hommesAdverses, coteFaible ('DD' | 'DG' | null), danger (0 à 1, menace subie), milieu (0 à 1, contrôle perdu au
 * milieu), gene (0 à 1, attaquants dans le même espace), derniere (minute), blesses, enjeu }.
 * Rend { type: 'conserver' | 'cote' | 'bloc' | 'systeme', formation?, consignes?, motif }.
 */
export function relire(coach, s, cle = []) {
  const R = generateur(coach.id, ...cle, s.minute, s.ecart, 'relecture'),
    audace = coach.audace + (s.enjeu ?? 0) * 10,
    reste = 90 - Math.min(90, s.minute),
    options = [];
  if (s.derniere !== undefined && s.derniere !== null && s.minute - s.derniere < REPOS_DECISION)
    return { type: 'conserver', motif: 'Le dernier changement est trop récent.' };
  /* un match plié en fin de partie ne se bouleverse plus */
  if (Math.abs(s.ecart) >= 3 && s.minute >= 80) return { type: 'conserver', motif: 'Le match est joué.' };
  const ajouter = (type, gain, motif, plus = {}) => options.push({ type, gain: gain + R() * 0.8, motif, ...plus });
  const tard = borner((s.minute - 50) / 40, 0, 1);
  if (s.hommes < 11 && s.formation !== '4-4-1-1')
    ajouter('bloc', 9, 'À dix, resserrer les lignes.', { consignes: { hauteur: -15, compacite: 15, pression: -15 } });
  if (s.ecart < 0) {
    ajouter(
      'systeme',
      -s.ecart * 3 + tard * 7 + (audace - 50) * 0.16,
      'Mené au score : ajouter un joueur devant malgré l’espace laissé derrière.',
      { formation: OFFENSIF[s.formation], consignes: { tempo: 12, verticalite: 10, hauteur: 8 } },
    );
    ajouter('bloc', 2 + tard * 4 + (audace - 50) * 0.05, 'Mené au score : avancer le bloc et accélérer.', {
      consignes: { hauteur: 12, pression: 12, tempo: 10 },
    });
  }
  if (s.ecart > 0 && s.minute >= 65)
    ajouter(
      s.ecart === 1 && audace < 45 ? 'systeme' : 'bloc',
      2 + tard * 6 + (50 - audace) * 0.12,
      'Protéger l’avantage : bloc plus bas et plus serré.',
      {
        ...(s.ecart === 1 && audace < 45 ? { formation: DEFENSIF[s.formation] } : {}),
        consignes: { hauteur: -14, compacite: 10, tempo: -10, soutien: 5 },
      },
    );
  if (s.coteFaible)
    ajouter(
      'cote',
      4 + (s.danger ?? 0.4) * 6 + (50 - audace) * 0.06,
      s.coteFaible === 'DG'
        ? 'Le côté gauche souffre : le renforcer sans tout changer.'
        : 'Le côté droit souffre : le renforcer sans tout changer.',
      { cote: s.coteFaible, consignes: { compacite: 6 } },
    );
  /* le milieu nous échappe : un homme de plus dans l'axe, jamais pour protéger un avantage tardif */
  if ((s.milieu ?? 0) > 0 && s.ecart <= 0 && s.minute >= 30 && MILIEU[s.formation])
    ajouter('systeme', 2.5 + s.milieu * 7, 'Le milieu nous échappe : y ajouter un joueur.', {
      formation: MILIEU[s.formation],
      consignes: { soutien: 6, compacite: 5 },
    });
  /* deux attaquants se gênent : écarter le jeu avant de toucher au système */
  if ((s.gene ?? 0) > 0.5 && s.minute >= 20)
    ajouter(
      'bloc',
      2 + s.gene * 5 + (s.ecart <= 0 ? 1 : -1),
      'Les attaquants occupent le même espace : écarter le jeu.',
      {
        consignes: { largeur: 14 },
      },
    );
  /* un système sans joueur de couloir ne peut pas toujours régler une aile en changeant un seul homme */
  if (s.coteFaible && (s.danger ?? 0) > 0.55 && COULOIRS[s.formation])
    ajouter('systeme', 4.5 + s.danger * 6, 'Les couloirs sont trop exposés : doubler les côtés.', {
      formation: COULOIRS[s.formation],
    });
  const mieux = options
      .filter((o) => o.type !== 'systeme' || o.formation)
      .sort((a, b) => b.gain - a.gain || (a.type < b.type ? -1 : 1))[0],
    /* un entraîneur patient attend une raison plus forte ; en fin de match, on hésite moins */
    seuil = 4.5 + coach.patience / 25 - coach.souplesse / 40 - (reste < 20 ? 1.5 : 0);
  if (!mieux || mieux.gain < seuil) return { type: 'conserver', motif: 'Le plan donne satisfaction.' };
  return mieux;
}
export const appliquerDelta = (consignes, delta = {}) => ({
  ...consignes,
  ...Object.fromEntries(Object.entries(delta).map(([k, v]) => [k, Math.round(borner(consignes[k] + v, 5, 97))])),
});

/**
 * Système où ces joueurs se rangent le mieux, parmi l'actuel et ses voisins. On ne quitte l'actuel que pour un gain net :
 * une expulsion ou une blessure ne suffit pas, à elle seule, à tout changer.
 */
export function mieuxRanger(coach, formation, joueurs, ecart = 3) {
  const valeur = (f) => {
      const l = redistribuer(joueurs, f).filter((x) => x.poste !== 'G');
      return l.reduce((s, x) => s + aptitudeAu(x.j, x.poste), 0) / l.length;
    },
    voisins = [
      ...Object.values(TRANSITIONS).map((t) => t[formation]),
      ...[coach.formation, coach.variante, declinaison(coach)],
    ];
  let choix = formation,
    max = valeur(formation) + ecart;
  for (const f of new Set(voisins.filter((f) => FORMATIONS[f] && f !== formation))) {
    const v = valeur(f);
    if (v > max) [choix, max] = [f, v];
  }
  return choix;
}

/** Règles de remplacement communes à tous les matchs de clubs du jeu. */
export const REMPLACEMENTS = { max: 5, fenetres: 3, banc: 12, prolongation: { max: 1, fenetres: 1 } };

/**
 * Remplacements souhaités à un arrêt : les plus fatigués, les avertis, puis un renfort si l'équipe est menée.
 * `terrain` : [{ poste, j, energie, jaunes }]. `banc` : joueurs. Rend [{ sort, entre, motif }].
 */
export function remplacements(coach, { terrain, banc, minute, ecart, reste, cle = [], forces = false }) {
  if (!reste || (!forces && minute < 45)) return [];
  const R = generateur(coach.id, ...cle, minute, 'changements'),
    /* une reprise limitée interdit d'entrer trop tôt */
    libres = banc.filter((b) => !b.limite || 90 - minute <= b.limite + 5),
    r = [];
  const envie = (x) =>
    (100 - x.energie) * 0.9 +
    x.jaunes * 14 +
    (ecart < 0 && ['DM', 'MDC', 'DC'].includes(x.poste) ? 4 : 0) +
    (minute - 60) * 0.35 +
    R() * 6 -
    (x.poste === 'G' ? 200 : 0);
  for (const x of [...terrain].map((y) => ({ y, e: envie(y) })).sort((a, b) => b.e - a.e)) {
    if (r.length >= Math.min(reste, minute < 60 ? 1 : 2) || x.e < 34) break;
    const { poste, j } = x.y,
      actuel = aptitudeAu(j, poste) * (0.8 + x.y.energie / 500),
      choix = libres
        .filter((b) => (b.poste === 'GK') === (poste === 'G'))
        .map((b) => ({ b, v: aptitudeAu(b, poste) * (0.9 + (b.cond ?? 95) / 1000) + (coach.jeunes - 50) / 40 }))
        .sort((a, b) => b.v - a.v)[0];
    if (!choix || choix.v < actuel - 7) continue;
    libres.splice(libres.indexOf(choix.b), 1);
    r.push({
      sort: x.y,
      entre: choix.b,
      motif: x.y.jaunes ? 'Il est averti.' : x.y.energie < 60 ? 'Il est fatigué.' : 'Apporter de la fraîcheur.',
    });
  }
  return r;
}
