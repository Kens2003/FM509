/**
 * Petits textes à trous : lecture des bibliothèques, formulations au choix, accords de « de », « à » et « que ». Un texte
 * est identifié par une empreinte : l'ordre des lignes peut changer sans casser une sauvegarde. Aucun accès à la page.
 */
import { empreinte } from '../../donnees/services/hasard.js';

export const typographier = (t) =>
  t
    .replaceAll("'", '’')
    .replace(/ ([?!:;»])/g, '\u00a0$1')
    .replace(/« /g, '«\u00a0');
/** `cle > texte` ou `ton : texte`, une ligne chacun. */
export const lire = (bloc, separateur) =>
  bloc
    .trim()
    .split('\n')
    .map((l) => {
      const i = l.indexOf(separateur);
      if (i < 1) throw new Error(`Ligne illisible : ${l}`);
      const texte = l.slice(i + separateur.length).trim();
      return {
        ...{ id: empreinte(texte).toString(36), cle: l.slice(0, i).trim(), texte: typographier(texte) },
        trous: [...new Set([...texte.matchAll(/\{(?:\w+:)?(\w+)\}/g)].map((x) => x[1]))],
      };
    });
/** Nombre de formulations différentes d'un texte. */
export const formes = (t) => [...t.matchAll(/\[([^\]]*)\]/g)].reduce((n, x) => n * x[1].split('|').length, 1);

const VOYELLE = /^[aeiouyàâäéèêëîïôöùûüœæ]/i;
const FORMES = {
  de: (x) =>
    /^Le /.test(x)
      ? `du ${x.slice(3)}`
      : /^Les /.test(x)
        ? `des ${x.slice(4)}`
        : VOYELLE.test(x)
          ? `d’${x}`
          : `de ${x}`,
  a: (x) => (/^Le /.test(x) ? `au ${x.slice(3)}` : /^Les /.test(x) ? `aux ${x.slice(4)}` : `à ${x}`),
  que: (x) => (VOYELLE.test(x) ? `qu’${x}` : `que ${x}`),
};
/** `valeurs` : { trou: texte }. `R` choisit les formulations ; sans lui, la première. */
export function composer(texte, valeurs = {}, R = () => 0) {
  return texte
    .replace(/\[([^\]]*)\]/g, (_, l) => {
      const c = l.split('|');
      return c[Math.floor(R() * c.length)];
    })
    .replace(/((?<=^|\s)(?:de|à|que) )?\{(?:(\w+):)?(\w+)\}/g, (_, avant, forme, k) => {
      const v = String(valeurs[k] ?? '…');
      if (forme) return FORMES[forme](v);
      return avant ? FORMES[{ d: 'de', à: 'a', q: 'que' }[avant[0]]](v) : v;
    });
}
