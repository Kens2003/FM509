/** Hasard déterministe des données : même clé, même valeur, sur toutes les machines. */
import { mulberry } from '../../moteur/outils.js';

/** Empreinte 32 bits d'un texte (FNV-1a sur les points de code). */
export function empreinte(texte) {
  let h = 0x811c9dc5;
  for (const c of String(texte)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
/** Générateur propre à une clé, par exemple generateur('P00000001', 'attributs', 1). */
export const generateur = (...cle) => mulberry(empreinte(cle.join('|')));

/** Tirage normal centré réduit, borné à ± 2,5. */
export function normale(R) {
  let u = 0;
  while (!u) u = R();
  const v = Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * R());
  return v < -2.5 ? -2.5 : v > 2.5 ? 2.5 : v;
}
