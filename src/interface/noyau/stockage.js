/**
 * Accès au stockage du navigateur. Les préférences tiennent dans localStorage. Les carrières, trop grandes pour lui, vont
 * dans IndexedDB : elles sont lues une fois au démarrage, gardées en mémoire, puis écrites en arrière-plan. Une écriture
 * remplace l'ancienne version en une seule transaction : une coupure laisse la précédente intacte. Si rien n'est
 * permis, le jeu continue sans enregistrer.
 */
export const PREFIXE = 'fm509.';
const GRANDES = 'carriere.',
  BASE = 'fm509',
  TABLE = 'carrieres';
const memoire = new Map();
function essai() {
  try {
    const c = PREFIXE + 'essai';
    localStorage.setItem(c, '1');
    localStorage.removeItem(c);
    return true;
  } catch {
    return false;
  }
}
export const stockageDisponible = essai();

const petit = stockageDisponible
  ? {
      lire: (c) => localStorage.getItem(PREFIXE + c),
      ecrire: (c, v) => localStorage.setItem(PREFIXE + c, v),
      effacer: (c) => localStorage.removeItem(PREFIXE + c),
      cles: () =>
        Object.keys(localStorage)
          .filter((c) => c.startsWith(PREFIXE))
          .map((c) => c.slice(PREFIXE.length)),
    }
  : {
      lire: (c) => memoire.get(c) ?? null,
      ecrire: (c, v) => void memoire.set(c, v),
      effacer: (c) => void memoire.delete(c),
      cles: () => [...memoire.keys()],
    };

/* ---------- Carrières ---------- */
let base = null,
  suite = Promise.resolve(),
  surEchec = null;
const grandes = new Map();
const attendre = (r) =>
  new Promise((ok, non) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => non(r.error);
  });
const transaction = (mode, faire) =>
  new Promise((ok, non) => {
    const t = base.transaction(TABLE, mode);
    faire(t.objectStore(TABLE));
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => non(t.error);
  });
/** À appeler une fois au démarrage, avant toute lecture. Les carrières déjà dans localStorage sont reprises. */
export async function preparerStockage() {
  if (base || typeof indexedDB === 'undefined') return;
  try {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(TABLE);
    base = await attendre(r);
    const t = base.transaction(TABLE).objectStore(TABLE),
      [cles, valeurs] = await Promise.all([attendre(t.getAllKeys()), attendre(t.getAll())]);
    cles.forEach((c, i) => grandes.set(c, valeurs[i]));
  } catch (e) {
    console.error(e);
    base = null;
    return;
  }
  for (const c of petit.cles().filter((x) => x.startsWith(GRANDES))) {
    const v = petit.lire(c);
    try {
      if (!grandes.has(c)) {
        await transaction('readwrite', (t) => t.put(v, c));
        /* relue avant d'effacer l'ancienne copie */
        if ((await attendre(base.transaction(TABLE).objectStore(TABLE).get(c))) !== v) continue;
        grandes.set(c, v);
      }
      petit.effacer(c);
    } catch (e) {
      console.error(e);
    }
  }
}
let attente = 0,
  surEtat = null;
const rates = new Set();
/** 'cours' : écriture pas encore confirmée ; 'echec' : au moins une carrière n'a pas pu être écrite ; 'ok'. */
export const etatEcriture = () => (attente ? 'cours' : rates.size ? 'echec' : 'ok');
/** `f` est appelée à chaque changement d'état. */
export const suivreEtat = (f) => (surEtat = f);
/** `f` est appelée si une écriture en arrière-plan échoue. */
export const signalerEchec = (f) => (surEchec = f);
/** Attend la fin des écritures en cours. */
export const ecrituresFinies = () => suite;
const enFond = (cle, faire) => {
  attente++;
  surEtat?.(etatEcriture());
  suite = suite
    .then(() => transaction('readwrite', faire))
    .then(() => void rates.delete(cle))
    .catch((e) => {
      console.error(e);
      rates.add(cle);
      surEchec?.();
    })
    .finally(() => {
      attente--;
      surEtat?.(etatEcriture());
    });
};
const grande = (c) => base && c.startsWith(GRANDES);
export const stockage = {
  lire: (c) => (grande(c) ? (grandes.get(c) ?? null) : petit.lire(c)),
  ecrire(c, v) {
    if (!grande(c)) return petit.ecrire(c, v);
    grandes.set(c, v);
    enFond(c, (t) => t.put(v, c));
  },
  effacer(c) {
    if (!grande(c)) return petit.effacer(c);
    grandes.delete(c);
    enFond(c, (t) => t.delete(c));
  },
  cles: () => [...new Set([...petit.cles(), ...grandes.keys()])],
};
