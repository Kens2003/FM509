/**
 * Les 15 postes, leur parenté, et leur correspondance avec les emplacements du moteur de match.
 * proximite : maîtrise maximale (0 à 1) d'un autre poste pour un joueur dont ce n'est pas un poste connu.
 */
export const POSTES = {
  GK: { nom: 'Gardien', ligne: 'gardien', proximite: {} },
  LB: { nom: 'Arrière gauche', ligne: 'defense', proximite: { LWB: 0.93, RB: 0.8, CB: 0.78, LM: 0.8, LW: 0.68 } },
  RB: { nom: 'Arrière droit', ligne: 'defense', proximite: { RWB: 0.93, LB: 0.8, CB: 0.78, RM: 0.8, RW: 0.68 } },
  CB: { nom: 'Défenseur central', ligne: 'defense', proximite: { RB: 0.78, LB: 0.78, DM: 0.78 } },
  LWB: { nom: 'Piston gauche', ligne: 'defense', proximite: { LB: 0.94, LM: 0.88, RWB: 0.8, RB: 0.76, LW: 0.78 } },
  RWB: { nom: 'Piston droit', ligne: 'defense', proximite: { RB: 0.94, RM: 0.88, LWB: 0.8, LB: 0.76, RW: 0.78 } },
  DM: { nom: 'Milieu défensif', ligne: 'milieu', proximite: { CM: 0.92, CB: 0.82, AM: 0.72 } },
  CM: { nom: 'Milieu central', ligne: 'milieu', proximite: { DM: 0.91, AM: 0.89, RM: 0.78, LM: 0.78 } },
  AM: { nom: 'Milieu offensif', ligne: 'milieu', proximite: { CM: 0.88, SS: 0.92, LW: 0.85, RW: 0.85, ST: 0.78 } },
  LM: { nom: 'Milieu gauche', ligne: 'milieu', proximite: { LW: 0.94, LWB: 0.85, RM: 0.86, LB: 0.76, AM: 0.8 } },
  RM: { nom: 'Milieu droit', ligne: 'milieu', proximite: { RW: 0.94, RWB: 0.85, LM: 0.86, RB: 0.76, AM: 0.8 } },
  LW: { nom: 'Ailier gauche', ligne: 'attaque', proximite: { RW: 0.91, LM: 0.94, AM: 0.84, SS: 0.84, ST: 0.82 } },
  RW: { nom: 'Ailier droit', ligne: 'attaque', proximite: { LW: 0.91, RM: 0.94, AM: 0.84, SS: 0.84, ST: 0.82 } },
  SS: { nom: 'Second attaquant', ligne: 'attaque', proximite: { ST: 0.92, AM: 0.92, LW: 0.85, RW: 0.85 } },
  ST: { nom: 'Avant-centre', ligne: 'attaque', proximite: { SS: 0.92, LW: 0.8, RW: 0.8, AM: 0.75 } },
};
export const CODES_POSTES = Object.keys(POSTES);

/** Maîtrise hors de tout poste voisin : un joueur de champ peut dépanner, un gardien non. */
export const MAITRISE_PLANCHER = 45;
export const MAITRISE_GARDIEN = 5;

/** Emplacements du moteur → postes de la base, du plus naturel au moins naturel. */
export const EMPLACEMENTS_MOTEUR = {
  GK: ['GK'],
  RB: ['RB', 'RWB'],
  RCB: ['CB'],
  LCB: ['CB'],
  LB: ['LB', 'LWB'],
  DM: ['DM'],
  CM: ['CM'],
  RW: ['RW', 'RM'],
  AM: ['AM', 'SS'],
  LW: ['LW', 'LM'],
  ST: ['ST'],
};

/** Postes de la base → emplacements du moteur (pour le banc). */
export const VERS_MOTEUR = {
  GK: ['GK'],
  LB: ['LB'],
  RB: ['RB'],
  CB: ['RCB', 'LCB'],
  LWB: ['LB'],
  RWB: ['RB'],
  DM: ['DM'],
  CM: ['CM'],
  AM: ['AM'],
  LM: ['LW'],
  RM: ['RW'],
  LW: ['LW'],
  RW: ['RW'],
  SS: ['AM', 'ST'],
  ST: ['ST'],
};

/** Maîtrise (0 à 100) de chaque poste à partir du poste principal et des postes secondaires. */
export function maitrises(principal, secondaires = []) {
  const r = {};
  for (const code of CODES_POSTES) {
    const base = principal === 'GK' || code === 'GK' ? MAITRISE_GARDIEN : MAITRISE_PLANCHER;
    r[code] = Math.max(base, Math.round((POSTES[principal]?.proximite[code] ?? 0) * 100));
    for (const s of secondaires) r[code] = Math.max(r[code], Math.round((POSTES[s]?.proximite[code] ?? 0) * 92));
  }
  for (const s of secondaires) if (s in r) r[s] = Math.max(r[s], 94);
  if (principal in r) r[principal] = 100;
  return r;
}
