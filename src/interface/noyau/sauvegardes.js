/**
 * Sauvegardes des carrières. Une carrière = une entrée. L'aperçu n'utilise jamais ce fichier.
 * Une sauvegarde illisible ou trop récente n'est ni modifiée ni effacée : elle est signalée.
 */
import { calculerAge, lireDate } from '../../donnees/services/calculAge.js';
import { refusMontant } from '../../carriere/manager/patrimoine.js';
import { stockage } from './stockage.js';

export const FORMAT = 'fm509-carriere';
export const VERSION = 4;
export const DEBUT = { saison: '2026-2027', date: '2026-07-01' };
/** MIGRATIONS[n] transforme une copie de la version n en version n + 1. */
const MIGRATIONS = {
  /* 1 → 2 : la saison (calendrier et résultats) entre dans la sauvegarde. Elle est créée à l'ouverture. */
  1: (s) => ({ ...s, donnees: { ...(s.donnees ?? {}), saison: null } }),
  /* 2 → 3 : tout le monde de la carrière est sauvegardé. L'ancienne saison sert à le reconstruire à l'ouverture. */
  2: (s) => ({ ...s, donnees: { ...(s.donnees ?? {}), monde: null } }),
  /* 3 → 4 : le football international entre dans la carrière. Le monde le crée à l'ouverture, à la date atteinte. */
  3: (s) => s,
};

export class ErreurSauvegarde extends Error {}
const refuser = (m) => {
  throw new ErreurSauvegarde(m);
};

export const AGE_MIN = 18;
export const AGE_MAX = 80;
export function erreursManager(m) {
  const e = {};
  const nom = String(m?.nom ?? '').trim();
  if (nom.length < 2) e.nom = 'Indiquez un nom d’au moins 2 caractères.';
  else if (nom.length > 40) e.nom = 'Le nom ne peut pas dépasser 40 caractères.';
  if (!m?.nationalite) e.nationalite = 'Choisissez une nationalité.';
  /* absent des carrières d'avant : elles gardent leur solde */
  if (m?.patrimoine !== undefined && refusMontant(m.patrimoine)) e.patrimoine = refusMontant(m.patrimoine);
  /* une date de naissance remplace l'âge déclaré ; les carrières d'avant n'en ont pas */
  if (m?.naissance !== undefined) {
    const age = lireDate(m.naissance)?.j ? calculerAge(m.naissance, DEBUT.date) : null;
    if (age === null) e.naissance = 'Indiquez une date de naissance complète.';
    else if (age < AGE_MIN) e.naissance = `Le manager doit avoir au moins ${AGE_MIN} ans au 1er juillet 2026.`;
    else if (age > AGE_MAX) e.naissance = `L’âge ne peut pas dépasser ${AGE_MAX} ans.`;
    return e;
  }
  const age = Number(m?.age);
  if (!Number.isInteger(age)) e.age = 'Indiquez un âge en années entières.';
  else if (age < AGE_MIN) e.age = `Le manager doit avoir au moins ${AGE_MIN} ans.`;
  else if (age > AGE_MAX) e.age = `L’âge ne peut pas dépasser ${AGE_MAX} ans.`;
  return e;
}

export function verifier(objet) {
  if (!objet || typeof objet !== 'object' || objet.format !== FORMAT)
    refuser('Ce fichier n’est pas une sauvegarde de FM509.');
  if (!Number.isInteger(objet.version) || objet.version < 1) refuser('La version de cette sauvegarde est illisible.');
  if (objet.version > VERSION) refuser('Cette sauvegarde vient d’une version plus récente du jeu.');
  let s = structuredClone(objet);
  while (s.version < VERSION) s = { ...MIGRATIONS[s.version](s), version: s.version + 1 };
  if (Object.keys(erreursManager(s.manager)).length)
    refuser('Le profil du manager est incomplet dans cette sauvegarde.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !/^\d{4}-\d{4}$/.test(s.saison) || typeof s.nom !== 'string')
    refuser('Cette sauvegarde est endommagée.');
  if (typeof s.id !== 'string' || !/^[\w-]{4,60}$/.test(s.id)) refuser('Cette sauvegarde est endommagée.');
  s.donnees = s.donnees && typeof s.donnees === 'object' ? s.donnees : {};
  const monde = s.donnees.monde,
    estObjet = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  if (monde != null && !(estObjet(monde) && estObjet(monde.joueurs) && estObjet(monde.clubs)))
    refuser('Cette sauvegarde est endommagée : les joueurs ou les clubs de la carrière manquent.');
  if (monde != null && !Object.keys(monde.clubs).length)
    refuser('Cette sauvegarde ne contient aucun club ni aucun joueur : elle n’a pas été importée.');
  const sel = monde?.selections;
  if (
    sel != null &&
    !(estObjet(sel) && estObjet(sel.etat?.points) && estObjet(sel.etat.coachs) && estObjet(sel.saison))
  )
    refuser('Cette sauvegarde est endommagée : les sélections nationales sont illisibles.');
  s.tempsJeu = Number.isFinite(s.tempsJeu) && s.tempsJeu > 0 ? s.tempsJeu : 0;
  return s;
}
export function analyser(texte) {
  let o;
  try {
    o = JSON.parse(texte);
  } catch {
    refuser('Ce fichier est illisible ou incomplet.');
  }
  return verifier(o);
}

const cleDe = (id) => `carriere.${id}`;
const nouvelId = () => Date.now().toString(36) + '-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);

export function creer({ manager, clubId = null, clubNom = null, defi = null, nation = null }) {
  const e = erreursManager(manager);
  if (Object.keys(e).length) refuser(Object.values(e)[0]);
  const s = {
    format: FORMAT,
    version: VERSION,
    id: nouvelId(),
    nom: `Carrière de ${manager.nom.trim()}`,
    manager: {
      ...manager,
      nom: manager.nom.trim(),
      age: manager.naissance ? calculerAge(manager.naissance, DEBUT.date) : Number(manager.age),
    },
    clubId,
    clubNom,
    nation,
    ...DEBUT,
    creeLe: Date.now(),
    sauveLe: 0,
    tempsJeu: 0,
    /* premier jour : le briefing du directeur sportif attend, puis le tutoriel */
    donnees: { ...(defi ? { defi } : {}), ...(nation && !clubId ? { nation } : {}), guide: { etat: 'nouveau' } },
  };
  return ecrire(s);
}
export function ecrire(s) {
  const copie = { ...s, sauveLe: Date.now() };
  try {
    stockage.ecrire(cleDe(copie.id), JSON.stringify(copie));
  } catch {
    refuser('Sauvegarde impossible : l’espace de stockage du navigateur est plein.');
  }
  return copie;
}
export function charger(id) {
  const t = stockage.lire(cleDe(id));
  if (t === null) refuser('Cette sauvegarde n’existe plus.');
  return analyser(t);
}
export function lister() {
  return stockage
    .cles()
    .filter((c) => c.startsWith('carriere.'))
    .map((c) => {
      const id = c.slice(9);
      try {
        return { id, sauvegarde: charger(id) };
      } catch (e) {
        return { id, erreur: e.message };
      }
    })
    .sort((a, b) => (b.sauvegarde?.sauveLe ?? 0) - (a.sauvegarde?.sauveLe ?? 0));
}
export function renommer(id, nom) {
  const n = String(nom).trim();
  if (!n || n.length > 60) refuser('Indiquez un nom de 1 à 60 caractères.');
  return ecrire({ ...charger(id), nom: n });
}
export const dupliquer = (id) => {
  const s = charger(id);
  return ecrire({ ...s, id: nouvelId(), nom: `${s.nom} (copie)`.slice(0, 60) });
};
export const supprimer = (id) => stockage.effacer(cleDe(id));
export const contenuBrut = (id) => stockage.lire(cleDe(id));
/** Un import s'ajoute toujours : il ne remplace jamais une carrière existante. */
export const importer = (texte) => ecrire({ ...analyser(texte), id: nouvelId() });
