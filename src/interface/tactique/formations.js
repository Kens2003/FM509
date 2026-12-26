/** Formations : poste, x (0 gauche – 100 droite), y (0 attaque – 100 notre but). */
const F = (texte) =>
  texte
    .trim()
    .split(/\s+/)
    .map((t) => {
      const [poste, x, y] = t.split(',');
      return { poste, x: +x, y: +y };
    });
const D4 = 'G,50,90 DD,87,71 DC,63,76 DC,37,76 DG,13,71 ';
const D3 = 'G,50,90 DC,74,75 DC,50,77 DC,26,75 ';
const D5 = 'G,50,90 DD,91,66 DC,71,76 DC,50,78 DC,29,76 DG,9,66 ';
export const FORMATIONS = {
  '4-3-3': { groupe: 'Défense à quatre', postes: F(D4 + 'MDC,50,58 MC,71,48 MC,29,48 AD,84,24 BU,50,15 AG,16,24') },
  '4-3-3 offensif': {
    groupe: 'Défense à quatre',
    postes: F(D4 + 'MC,68,54 MC,32,54 MOC,50,38 AD,84,24 BU,50,15 AG,16,24'),
  },
  '4-2-3-1': { groupe: 'Défense à quatre', postes: F(D4 + 'MDC,63,58 MDC,37,58 AD,84,34 MOC,50,36 AG,16,34 BU,50,14') },
  '4-4-2': { groupe: 'Défense à quatre', postes: F(D4 + 'MD,86,46 MC,62,51 MC,38,51 MG,14,46 BU,62,17 BU,38,17') },
  '4-4-2 losange': {
    groupe: 'Défense à quatre',
    postes: F(D4 + 'MDC,50,60 MC,72,48 MC,28,48 MOC,50,35 BU,63,16 BU,37,16'),
  },
  '4-4-1-1': { groupe: 'Défense à quatre', postes: F(D4 + 'MD,86,46 MC,62,52 MC,38,52 MG,14,46 MOC,50,31 BU,50,13') },
  '4-1-4-1': { groupe: 'Défense à quatre', postes: F(D4 + 'MDC,50,60 MD,86,40 MC,63,44 MC,37,44 MG,14,40 BU,50,15') },
  '4-5-1': { groupe: 'Défense à quatre', postes: F(D4 + 'MD,88,44 MC,69,51 MC,50,54 MC,31,51 MG,12,44 BU,50,16') },
  '4-2-4': { groupe: 'Défense à quatre', postes: F(D4 + 'MC,62,52 MC,38,52 AD,86,25 BU,61,15 BU,39,15 AG,14,25') },
  '4-3-2-1': { groupe: 'Défense à quatre', postes: F(D4 + 'MC,73,52 MDC,50,57 MC,27,52 MOC,65,33 MOC,35,33 BU,50,14') },
  '3-5-2': {
    groupe: 'Défense à trois',
    postes: F(D3 + 'MD,90,46 MC,68,50 MDC,50,59 MC,32,50 MG,10,46 BU,62,17 BU,38,17'),
  },
  '3-4-3': {
    groupe: 'Défense à trois',
    postes: F(D3 + 'MD,88,48 MC,62,53 MC,38,53 MG,12,48 AD,81,23 BU,50,14 AG,19,23'),
  },
  '3-4-2-1': {
    groupe: 'Défense à trois',
    postes: F(D3 + 'MD,88,49 MC,62,54 MC,38,54 MG,12,49 MOC,67,31 MOC,33,31 BU,50,13'),
  },
  '5-3-2': { groupe: 'Défense à cinq', postes: F(D5 + 'MC,73,50 MDC,50,55 MC,27,50 BU,62,18 BU,38,18') },
  '5-4-1': { groupe: 'Défense à cinq', postes: F(D5 + 'MD,83,43 MC,61,51 MC,39,51 MG,17,43 BU,50,16') },
};
export const POSTES = {
  G: 'Gardien',
  DD: 'Latéral droit',
  DC: 'Défenseur central',
  DG: 'Latéral gauche',
  MDC: 'Milieu défensif',
  MC: 'Milieu central',
  MD: 'Milieu droit',
  MG: 'Milieu gauche',
  MOC: 'Milieu offensif',
  AD: 'Ailier droit',
  AG: 'Ailier gauche',
  BU: 'Buteur',
};
export const LIGNES_POSTES = { G: 0, DD: 1, DC: 1, DG: 1, MDC: 2, MC: 2, MD: 2, MG: 2, MOC: 2, AD: 3, AG: 3, BU: 3 };
export const NOMS_LIGNES = ['Gardiens', 'Défenseurs', 'Milieux', 'Attaquants'];
/** Où placer chaque poste sur un mini-terrain. */
export const LIEUX = {
  G: [50, 91],
  DD: [86, 72],
  DC: [50, 77],
  DG: [14, 72],
  MDC: [50, 62],
  MC: [50, 49],
  MD: [86, 48],
  MG: [14, 48],
  MOC: [50, 34],
  AD: [84, 24],
  AG: [16, 24],
  BU: [50, 13],
};
