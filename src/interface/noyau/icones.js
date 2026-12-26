/** Icônes Font Awesome (libres), incluses une par une dans le jeu. */
import * as fa from './iconesFA.js';
import { brut } from './html.js';

export function icone(nom, titre) {
  const d = fa[nom];
  if (!d) throw new Error(`Icône inconnue : ${nom}`);
  const [l, H, , , trace] = d.icon;
  return brut(
    `<svg class="ic" viewBox="0 0 ${l} ${H}" ${titre ? `role="img" aria-label="${titre}"` : 'aria-hidden="true"'}><path d="${[].concat(trace).join('')}"/></svg>`,
  );
}
