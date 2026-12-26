/** Accès au stockage du navigateur. S'il est refusé, le jeu continue sans enregistrer. */
export const PREFIXE = 'fm509.';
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

export const stockage = stockageDisponible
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
