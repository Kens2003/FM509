/** Joueurs fictifs : identité, attributs sur 100, contrat. */
import { hasard, grain } from './hasard.js';
import { NOMS } from './clubs.js';

export const GROUPES = {
  technique: ['Passe', 'Contrôle', 'Dribble', 'Finition', 'Tir de loin', 'Centre', 'Tête', 'Tacle'],
  physique: ['Vitesse', 'Accélération', 'Endurance', 'Puissance', 'Détente', 'Agilité'],
  mental: ['Vision', 'Placement', 'Anticipation', 'Décisions', 'Concentration', 'Volume de jeu'],
};
/** Qualités dominantes et faibles par poste, en écart au niveau. */
const PROFILS = {
  G: {
    Passe: -8,
    Contrôle: -14,
    Dribble: -38,
    Finition: -45,
    'Tir de loin': -40,
    Centre: -45,
    Tête: -35,
    Tacle: -40,
    Placement: 6,
    Concentration: 6,
    Détente: 6,
    Agilité: 5,
  },
  DC: { Tacle: 9, Tête: 8, Puissance: 7, Placement: 7, Finition: -24, Dribble: -16, Centre: -22, 'Tir de loin': -16 },
  DD: { Centre: 6, Vitesse: 7, Endurance: 7, Tacle: 4, Finition: -18, Tête: -8 },
  DG: { Centre: 6, Vitesse: 7, Endurance: 7, Tacle: 4, Finition: -18, Tête: -8 },
  MDC: { Tacle: 8, Placement: 7, Endurance: 6, Passe: 4, Finition: -16, Centre: -10 },
  MC: { Passe: 8, Vision: 6, 'Volume de jeu': 6, Contrôle: 5, Finition: -7, Tête: -8 },
  MD: { Centre: 8, Vitesse: 5, Endurance: 5, Tête: -12, Tacle: -6 },
  MG: { Centre: 8, Vitesse: 5, Endurance: 5, Tête: -12, Tacle: -6 },
  MOC: { Vision: 9, Passe: 7, Contrôle: 8, 'Tir de loin': 5, Tacle: -22, Tête: -12 },
  AD: { Vitesse: 9, Dribble: 9, Accélération: 9, Centre: 5, Tacle: -24, Tête: -14 },
  AG: { Vitesse: 9, Dribble: 9, Accélération: 9, Centre: 5, Tacle: -24, Tête: -14 },
  BU: { Finition: 10, Tête: 4, Placement: 5, Détente: 4, Tacle: -30, Centre: -12 },
};
const AUTRES = {
  DD: ['MD'],
  DG: ['MG'],
  DC: ['MDC'],
  MDC: ['MC'],
  MC: ['MOC', 'MDC'],
  MD: ['AD'],
  MG: ['AG'],
  MOC: ['MC', 'AG'],
  AD: ['AG', 'MD'],
  AG: ['AD', 'MG'],
  BU: ['AD', 'MOC'],
  G: [],
};
const EFFECTIF = 'G G DD DD DC DC DC DC DG DG MDC MDC MC MC MC MOC MOC AD AD AG AG BU BU'.split(' ');
const NUMEROS = {
  G: [1, 16, 30],
  DD: [2, 22],
  DC: [4, 5, 15, 25],
  DG: [3, 13],
  MDC: [6, 14],
  MC: [8, 18, 20],
  MOC: [10, 21],
  AD: [7, 17],
  AG: [11, 19],
  BU: [9, 12],
};

function attributs(H, poste, niveau) {
  const r = {};
  for (const [g, noms] of Object.entries(GROUPES)) {
    r[g] = {};
    for (const n of noms)
      r[g][n] = Math.round(Math.max(12, Math.min(97, H.autour(niveau + (PROFILS[poste][n] || 0), 8))));
    if (poste === 'G' && g === 'technique')
      r[g] = {
        Réflexes: borne(H.autour(niveau + 6, 6)),
        'Prise de balle': borne(H.autour(niveau + 3, 6)),
        Sorties: borne(H.autour(niveau, 7)),
        ...r[g],
      };
  }
  return r;
}
const borne = (v) => Math.round(Math.max(12, Math.min(97, v)));
export const niveauDe = (j) => {
  const cles = Object.entries(PROFILS[j.poste])
      .filter(([, v]) => v > 0)
      .map(([k]) => k),
    tous = Object.assign({}, ...Object.values(j.attributs)),
    l = [...cles, 'Décisions', 'Contrôle'].filter((k) => k in tous && !(j.poste === 'G' && k === 'Contrôle')),
    x = j.poste === 'G' ? [...l, 'Réflexes', 'Réflexes', 'Prise de balle'] : l;
  return x.reduce((s, k) => s + tous[k], 0) / x.length;
};
const arrondi = (v, p) => Math.round(v / p) * p;

export function creerEffectif(club, paysNoms, compteur, { jeunes = false } = {}) {
  const H = hasard(grain(club.id + (jeunes ? 'jeunes' : 'pros'))),
    pris = new Set(),
    vus = {};
  const postes = jeunes ? 'G DC DC DD DG MDC MC MC MOC AD AG BU'.split(' ') : EFFECTIF;
  return postes.map((poste, k) => {
    let prenom, nom, nat;
    do {
      if (H.chance(0.68)) {
        prenom = H.un(NOMS[paysNoms][0]);
        nom = H.un(NOMS[paysNoms][1]);
        nat = club.pays;
      } else [nat, prenom, nom] = ((x) => [x[0], H.un(x[1]), H.un(x[2])])(H.un(NOMS.monde));
    } while (pris.has(nom) || compteur.noms.has(`${prenom} ${nom}`));
    pris.add(nom);
    compteur.noms.add(`${prenom} ${nom}`);
    vus[poste] = (vus[poste] || 0) + 1;
    const second = vus[poste] > 1;
    const age = jeunes
      ? H.entre(16, 19)
      : Math.max(18, Math.min(36, Math.round(H.autour(second ? 23 : 27, second ? 6 : 6))));
    const niveau = jeunes
      ? club.niveau - H.entre(20, 28)
      : club.niveau + H.autour(second ? -5 : 1.5, 5) - Math.max(0, 21 - age) * 1.4;
    const j = {
      id: `j${compteur.n++}`,
      prenom,
      nom: `${prenom} ${nom}`,
      court: nom,
      clubId: club.id,
      jeune: jeunes,
      numero: jeunes ? 31 + k : (NUMEROS[poste][vus[poste] - 1] ?? 26 + k),
      poste,
      autresPostes: AUTRES[poste].slice(0, H.entre(0, AUTRES[poste].length)),
      age,
      naissance: `${2026 - age}-${String(H.entre(1, 6)).padStart(2, '0')}-${String(H.entre(1, 28)).padStart(2, '0')}`,
      nationalite: nat,
      pied: ['DG', 'MG'].includes(poste) || H.chance(0.2) ? 'Gauche' : H.chance(0.08) ? 'Les deux' : 'Droit',
      taille: H.entre(poste === 'G' || poste === 'DC' ? 184 : 168, poste === 'G' || poste === 'DC' ? 197 : 188),
      attributs: attributs(H, poste, niveau),
      condition: H.entre(88, 100),
      blessure: null,
      suspendu: null,
      surListe: false,
    };
    const n = niveauDe(j),
      jeune = age < 24 ? 1 + (24 - age) * 0.13 : age > 29 ? Math.max(0.12, 1 - (age - 29) * 0.15) : 1;
    j.valeur = Math.max(50000, arrondi(Math.exp((n - 40) / 7.2) * 42000 * jeune, n > 65 ? 500000 : 50000));
    j.contrat = {
      debut: `${H.entre(2022, 2026)}-07-01`,
      fin: `${H.poids([2027, 2028, 2029, 2030], (y) => (y === 2027 ? 0.7 : 1))}-06-30`,
      salaire: jeunes
        ? arrondi(H.entre(18000, 42000), 1000)
        : Math.max(60000, arrondi(Math.exp((n - 40) / 10) * 26000, 10000)),
      prime: arrondi(H.entre(0, 12) * 2500, 5000),
      liberation: H.chance(0.3) ? arrondi(j.valeur * 1.9, 500000) : null,
    };
    return j;
  });
}
