/**
 * Composition : onze places et un banc. Fonctions pures : elles renvoient une nouvelle composition.
 * Règle constante : aucun joueur en double, aucun joueur perdu.
 * Place = { zone: 'xi' | 'banc', i } ; `banc` contient tous les autres joueurs disponibles.
 */
import { FORMATIONS, LIGNES_POSTES } from './formations.js';
import { AXES, consignesDe } from '../../tactique/styles.js';

/** Neuf axes de 0 à 100 ; le style affiché en est déduit, il n'est jamais enregistré. */
export const CONSIGNES = consignesDe('equilibre', 'blocMedian');
/** Points de départ proposés : un style avec le ballon et un style sans le ballon. */
export const STYLES = {
  equilibre: { nom: 'Équilibré', effet: 'Aucun excès : l’équipe s’adapte au match.', r: ['equilibre', 'blocMedian'] },
  possession: {
    nom: 'Possession',
    effet: 'Garder le ballon et user l’adversaire par des passes courtes.',
    r: ['position', 'oriente'],
  },
  contre: { nom: 'Contre-attaque', effet: 'Bloc bas, puis projection rapide vers l’avant.', r: ['contre', 'blocBas'] },
  pressing: { nom: 'Pressing', effet: 'Récupérer haut, au prix d’espaces dans le dos.', r: ['transitions', 'chasse'] },
  ailes: { nom: 'Ailes', effet: 'Écarter le jeu et centrer souvent.', r: ['ailes', 'medianActif'] },
  direct: { nom: 'Jeu direct', effet: 'Atteindre vite les attaquants.', r: ['direct', 'medianCompact'] },
};
/** [axe, nom, à gauche, à droite, ce que cela coûte ou apporte]. */
export const REGLAGES = {
  attaque: [
    [
      'verticalite',
      'Direction du jeu',
      'Patient',
      'Vers l’avant',
      'Vers l’avant : plus d’occasions, plus de ballons perdus.',
    ],
    ['tempo', 'Rythme', 'Posé', 'Élevé', 'Élevé : l’adversaire se replace moins bien, vos joueurs aussi.'],
    ['largeur', 'Largeur', 'Resserré', 'Sur les ailes', 'Large : l’axe est moins occupé à la perte.'],
    ['centres', 'Centres', 'Rares', 'Fréquents', 'Utile avec un buteur fort de la tête.'],
    [
      'soutien',
      'Soutien au porteur',
      'Peu d’appuis',
      'Solutions courtes',
      'Proche : passes plus sûres, moins de joueurs devant.',
    ],
  ],
  defense: [
    ['hauteur', 'Ligne défensive', 'Basse', 'Haute', 'Haute : de l’espace s’ouvre derrière vos défenseurs.'],
    ['pression', 'Pressing', 'Attendre', 'Harceler', 'Fort : deux joueurs sortent sur le porteur et se fatiguent.'],
    ['reaction', 'À la perte', 'Se replacer', 'Chasser aussitôt', 'Chasser : récupération haute ou contre subi.'],
    [
      'compacite',
      'Écart entre les lignes',
      'Espacées',
      'Serrées',
      'Serrées : l’axe est fermé, les côtés sont plus libres.',
    ],
  ],
};
export const appliquerStyle = (style) => consignesDe(...STYLES[style].r);
/** Anciennes consignes (rythme, pressing, risque…) → neuf axes, sans perdre l'intention. */
export function lireConsignes(c) {
  if (!c) return { ...CONSIGNES };
  if (AXES.some((a) => Number.isFinite(c[a]) && a !== 'largeur' && a !== 'hauteur'))
    return Object.fromEntries(AXES.map((a) => [a, borner(c[a] ?? CONSIGNES[a])]));
  const depart = STYLES[c.style] ? appliquerStyle(c.style) : { ...CONSIGNES },
    { rythme = 50, pressing = 50, risque = 50, largeur = depart.largeur, hauteur = depart.hauteur } = c;
  if (STYLES[c.style]) return depart;
  return Object.fromEntries(
    Object.entries({
      ...depart,
      ...{ tempo: rythme, verticalite: (rythme + risque) / 2, soutien: 100 - risque, largeur },
      ...{ hauteur, pression: pressing, reaction: pressing },
    }).map(([k, v]) => [k, borner(v)]),
  );
}
const borner = (v) => Math.round(Math.max(0, Math.min(100, v)));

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
  return { ...base, xi, banc, consignes: lireConsignes(compo?.consignes), tireurs };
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
