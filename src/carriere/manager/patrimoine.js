/**
 * Le patrimoine de départ : l'argent personnel choisi à la création, sans lien avec le profil, le diplôme ou la
 * réputation. Lecture de la saisie, contrôle, estimation du prochain diplôme et bourse. Rien ici ne dépense. Montants en
 * centimes, sauf la saisie, en euros. Aucun accès à la page.
 */
import { joursDansMois, joursEntre, lireDate, ecrireDate } from '../../donnees/services/calculAge.js';
import { fraisAVenir } from './compte.js';
import * as K from './reglages.js';

/** Même jour, `n` mois plus tard ; un 31 devient le dernier jour du mois. */
export function moisPlusTard(date, n) {
  const d = lireDate(date),
    k = d.m - 1 + n,
    a = d.a + Math.floor(k / 12),
    mois = (k % 12) + 1;
  return ecrireDate(a, mois, Math.min(d.j, joursDansMois(a, mois)));
}

/* ---------- Le montant ---------- */
/** Raison pour laquelle un montant en euros ne convient pas, ou null. */
export function refusMontant(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 'Indiquez un montant en euros.';
  if (v < 0) return 'Le montant ne peut pas être négatif.';
  if (!Number.isInteger(v)) return 'Indiquez un nombre entier d’euros, sans centimes.';
  return v > K.PATRIMOINE_MAX
    ? `Le montant ne peut pas dépasser ${K.PATRIMOINE_MAX.toLocaleString('fr-FR')} €, la limite du compte personnel.`
    : null;
}
/** Lit « 20 000 » ou « 20 000 € ». Rend { montant } en euros, ou { erreur }. */
export function lireMontant(texte) {
  const t = String(texte ?? '')
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace(/€$/, '');
  if (!t) return { erreur: 'Indiquez un montant. Pour commencer sans argent, écrivez 0.' };
  if (/^[-−]/.test(t)) return { erreur: refusMontant(-1) };
  if (/^\d+[.,]\d*$/.test(t)) return { erreur: 'Indiquez un nombre entier d’euros, sans virgule ni point.' };
  if (!/^\d+$/.test(t)) return { erreur: 'Écrivez seulement des chiffres. Les espaces de milliers sont acceptés.' };
  const montant = Number(t),
    erreur = refusMontant(montant);
  return erreur ? { erreur } : { montant };
}
/** Montant proposé pour un profil, en euros. */
export const suggestion = (profil) => (K.ORIGINES[profil]?.epargne ?? 0) / 100;
/** Ce que la création a choisi, contrôlé une seconde fois. Rend { montant, train } en centimes ; absent : null. */
export function lireDepart(p) {
  const v = p?.patrimoine,
    choisi = v !== undefined && v !== null,
    non = choisi ? refusMontant(v) : null;
  if (non) throw new Error(`Patrimoine de départ : ${non}`);
  if (p?.train !== undefined && !K.TRAINS[p.train]) throw new Error('Ce train de vie n’existe pas.');
  return { montant: choisi ? v * 100 : null, train: p?.train ?? null };
}

/* ---------- La bourse ---------- */
/**
 * Ce que la bourse réglerait au centre, en centimes, ou 0. Elle complète tout l'argent du manager et ne passe jamais par
 * son compte. `x` : { origine, diplome, enPoste, solde, deja }.
 */
export function bourseDe(id, x) {
  const { active, diplome, origines } = K.BOURSE,
    { cout } = K.DIPLOMES[diplome];
  return active &&
    id === diplome &&
    x.diplome === 'aucun' &&
    !x.enPoste &&
    !x.deja &&
    (!origines || origines.includes(x.origine))
    ? Math.max(0, cout - x.solde)
    : 0;
}

/* ---------- Ce que l'argent permet ---------- */
export const prochain = (diplome) => {
  const l = Object.keys(K.DIPLOMES);
  return l[l.indexOf(diplome) + 1] ?? null;
};
/**
 * Estimation du prochain diplôme si l'on s'inscrivait à `date`. Rien n'est dépensé. `x` : { solde, train, diplome,
 * origine, enPoste, deja, depuis, recu } ; `recu` : revenu net d'un mois, moins l'agent. Le solde simulé s'arrête à zéro, comme dans le
 * jeu ; `manque` dit ce qu'il aurait fallu en plus.
 */
export function estimer(date, x) {
  const id = prochain(x.diplome),
    frais = K.TRAINS[x.train][1],
    variation = (x.recu ?? 0) - frais,
    r = { frais, autonomie: variation >= 0 ? null : Math.floor(x.solde / -variation), diplome: null };
  if (!id) return r;
  const { nom, mois, cout } = K.DIPLOMES[id],
    fin = moisPlusTard(date, mois),
    bourse = bourseDe(id, x),
    possible = x.solde >= cout || bourse > 0,
    apres = possible ? x.solde - (cout - bourse) : null,
    mensualites = fraisAVenir(frais, x.depuis ?? date, date, fin),
    net = mensualites.reduce((s, y) => s + (x.recu ?? 0) - y.montant, 0);
  return {
    ...r,
    diplome: {
      ...{ id, nom, mois, cout, debut: date, fin, jours: joursEntre(date, fin), bourse, possible, apres },
      ...{ mensualites, total: mensualites.reduce((s, y) => s + y.montant, 0) },
      final: possible ? Math.max(0, apres + net) : null,
      manque: possible ? Math.max(0, -(apres + net)) : cout - x.solde,
    },
  };
}
