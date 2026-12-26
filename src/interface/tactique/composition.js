/**
 * Composition : onze places et un banc. Fonctions pures : elles renvoient une nouvelle composition.
 * Règle constante : aucun joueur en double, aucun joueur perdu.
 * Place = { zone: 'xi' | 'banc', i } ; `banc` contient tous les autres joueurs disponibles.
 */
import { FORMATIONS, LIGNES_POSTES } from './formations.js';

export const CONSIGNES = {
  style: 'equilibre',
  rythme: 50,
  largeur: 50,
  pressing: 50,
  hauteur: 50,
  risque: 50,
};
export const STYLES = {
  equilibre: { nom: 'Équilibré', effet: 'Aucun excès : l’équipe s’adapte au match.', r: [50, 50, 50, 50, 50] },
  possession: { nom: 'Possession', effet: 'Garder le ballon et faire courir l’adversaire.', r: [35, 65, 60, 65, 30] },
  contre: { nom: 'Contre-attaque', effet: 'Bloc bas, puis projection rapide vers l’avant.', r: [80, 45, 30, 25, 60] },
  pressing: {
    nom: 'Pressing',
    effet: 'Récupérer le ballon haut, au prix d’espaces dans le dos.',
    r: [65, 55, 90, 85, 60],
  },
  direct: { nom: 'Jeu direct', effet: 'Atteindre vite les attaquants.', r: [90, 50, 50, 45, 75] },
};
export const REGLAGES = [
  ['rythme', 'Rythme', 'Jeu posé', 'Jeu rapide vers l’avant'],
  ['largeur', 'Largeur', 'Resserré dans l’axe', 'Étiré sur les ailes'],
  ['pressing', 'Intensité du pressing', 'Attendre', 'Harceler le porteur'],
  ['hauteur', 'Hauteur du bloc', 'Défendre bas', 'Défendre haut'],
  ['risque', 'Prise de risque', 'Assurer la passe', 'Tenter la passe décisive'],
];
export const appliquerStyle = (style) => ({
  style,
  ...Object.fromEntries(REGLAGES.map(([c], i) => [c, STYLES[style].r[i]])),
});

export const vierge = (formation = '4-3-3') => ({
  formation,
  xi: Array(11).fill(null),
  banc: [],
  consignes: { ...CONSIGNES },
  tireurs: { penalties: [], coupsFrancs: [], corners: [] },
});
const PROCHES = {
  DD: ['MD', 'DC'],
  DG: ['MG', 'DC'],
  DC: ['MDC', 'DD', 'DG'],
  MDC: ['MC', 'DC'],
  MC: ['MDC', 'MOC'],
  MD: ['AD', 'DD', 'MC'],
  MG: ['AG', 'DG', 'MC'],
  MOC: ['MC', 'AD', 'AG', 'BU'],
  AD: ['MD', 'AG', 'BU'],
  AG: ['MG', 'AD', 'BU'],
  BU: ['AD', 'AG', 'MOC'],
};
/** 100 = poste naturel ; sert à remplir les places et à signaler un poste inhabituel. */
export function aptitude(j, poste) {
  if (!j) return 0;
  if (j.poste === poste) return 100;
  if (j.autresPostes?.includes(poste)) return 85;
  if (j.poste === 'G' || poste === 'G') return 5;
  if (PROCHES[j.poste]?.includes(poste)) return 60;
  return LIGNES_POSTES[j.poste] === LIGNES_POSTES[poste] ? 45 : 25;
}
export const inhabituel = (j, poste) => aptitude(j, poste) < 85;
export const postesDe = (compo) => FORMATIONS[compo.formation].postes;

/** Remet la composition en accord avec l'effectif réel : départs retirés, arrivées sur le banc. */
export function normaliser(compo, joueurs) {
  const ids = new Set(joueurs.map((j) => j.id)),
    vus = new Set(),
    garder = (id) => id !== null && ids.has(id) && !vus.has(id) && Boolean(vus.add(id));
  const base = vierge(FORMATIONS[compo?.formation] ? compo.formation : '4-3-3');
  const xi = base.xi.map((_, i) => {
    const id = compo?.xi?.[i] ?? null;
    return garder(id) ? id : null;
  });
  const banc = (compo?.banc || []).filter(garder);
  for (const j of joueurs) if (garder(j.id)) banc.push(j.id);
  const tireurs = Object.fromEntries(
    Object.keys(base.tireurs).map((k) => [k, (compo?.tireurs?.[k] || []).filter((id) => ids.has(id))]),
  );
  return { ...base, xi, banc, consignes: { ...CONSIGNES, ...compo?.consignes }, tireurs };
}

const lirePlace = (c, p) => (p.zone === 'xi' ? c.xi[p.i] : c.banc[p.i]) ?? null;
const valide = (c, p) =>
  p && (p.zone === 'xi' ? p.i >= 0 && p.i < 11 : p.zone === 'banc' && p.i >= 0 && p.i <= c.banc.length);

/** Déplace un joueur : échange si la place est prise, affecte si elle est vide. */
export function deplacer(compo, de, vers) {
  if (!valide(compo, de) || !valide(compo, vers)) return compo;
  const a = lirePlace(compo, de),
    b = lirePlace(compo, vers);
  if (a === null || a === b || (de.zone === 'banc' && vers.zone === 'banc')) return compo;
  const xi = [...compo.xi];
  let banc = [...compo.banc];
  if (de.zone === 'xi') xi[de.i] = b;
  else if (b === null) banc.splice(de.i, 1);
  else banc[de.i] = b;
  if (vers.zone === 'xi') xi[vers.i] = a;
  else if (b === null) banc = [...banc, a];
  else banc[vers.i] = a;
  return { ...compo, xi, banc };
}

/** Répartit des joueurs sur des postes, du plus adapté au moins adapté. */
export function affecter(joueurs, postes, valeur = () => 0) {
  const paires = [];
  postes.forEach((p, i) => joueurs.forEach((j) => paires.push([aptitude(j, p.poste) * 10 + valeur(j), i, j.id])));
  paires.sort((a, b) => b[0] - a[0]);
  const xi = Array(postes.length).fill(null),
    pris = new Set();
  for (const [, i, id] of paires)
    if (xi[i] === null && !pris.has(id)) {
      xi[i] = id;
      pris.add(id);
    }
  return xi;
}
/** Change de formation avec les mêmes titulaires, replacés au mieux. */
export function changerFormation(compo, formation, joueurDe) {
  if (!FORMATIONS[formation]) return compo;
  const tit = compo.xi.filter((x) => x !== null).map(joueurDe);
  return { ...compo, formation, xi: affecter(tit, FORMATIONS[formation].postes) };
}
/** Remplit les places vides avec les joueurs disponibles du banc. */
export function completer(compo, joueurDe, disponible, valeur) {
  const vides = compo.xi.flatMap((x, i) => (x === null ? [i] : []));
  const libres = compo.banc.map(joueurDe).filter(disponible);
  const choisis = affecter(
    libres,
    vides.map((i) => postesDe(compo)[i]),
    valeur,
  );
  const xi = [...compo.xi];
  vides.forEach((i, k) => (xi[i] = choisis[k]));
  return { ...compo, xi, banc: compo.banc.filter((id) => !xi.includes(id)) };
}
/** Contraintes réelles (bloquantes) et simples avertissements. */
export function controler(compo, joueurDe, indisponible) {
  const erreurs = [],
    avis = [];
  const manque = compo.xi.filter((x) => x === null).length;
  if (manque) erreurs.push(manque === 1 ? 'Une place reste vide.' : `${manque} places restent vides.`);
  compo.xi.forEach((id, i) => {
    if (id === null) return;
    const j = joueurDe(id),
      p = postesDe(compo)[i].poste;
    if (indisponible(j)) erreurs.push(`${j.nom} est indisponible.`);
    else if (inhabituel(j, p)) avis.push(`${j.nom} : poste inhabituel (${p}).`);
  });
  return { erreurs, avis };
}
