/**
 * Zones d'un classement : une couleur, et toujours un sigle, pour qui ne voit pas les couleurs. Dans un championnat de
 * première division, les places européennes suivent les vainqueurs de coupe et les places supplémentaires du moment.
 */
import { h } from '../noyau/html.js';

const EUROPE = {
  UCL: ['LDC', 'Ligue des champions', 'z-ldc'],
  UEL: ['EL', 'Ligue Europa', 'z-el'],
  UECL: ['LC', 'Ligue Conférence', 'z-lc'],
};
const AUTRES = {
  Montée: ['M', 'z-haut'],
  'Barrages de montée': ['BM', 'z-barrage'],
  'Barrages de maintien': ['B', 'z-barrage'],
  Relégation: ['R', 'z-bas'],
  'Huitièmes de finale': ['8e', 'z-haut'],
  Barrages: ['B', 'z-barrage'],
  Éliminé: ['–', 'z-bas'],
  'Ligue des champions': ['LDC', 'z-ldc'],
  'Tour préliminaire de Ligue des champions': ['LDC', 'z-ldc', true],
  'Ligue Europa': ['EL', 'z-el'],
  'Ligue Conférence': ['LC', 'z-lc', true],
};
const EUROPEENNES = ['z-ldc', 'z-el', 'z-lc'];

/** Zone d'une ligne de classement : { sigle, nom, cls, tour, provisoire, raison }, ou null. */
export function zoneDe(s, comp, x) {
  if (!x.mj || !comp) return null;
  const calculees = comp.type === 'championnat' && comp.niveau === 1 ? s.placesEurope : null,
    e = calculees?.get(x.clubId);
  if (e) {
    const [sigle, nom, cls] = EUROPE[e.comp];
    return { ...{ sigle, nom, cls, raison: e.raison }, tour: e.acces === 'tour', provisoire: e.provisoire };
  }
  const z = comp.zones?.find(([a, b]) => x.place >= a && x.place <= b),
    [sigle, cls, tour = false] = AUTRES[z?.[2]] ?? [];
  if (!sigle || (calculees && EUROPEENNES.includes(cls))) return null;
  return { sigle, nom: z[2].replace('Tour préliminaire de ', ''), cls, tour, provisoire: false, raison: null };
}
const phrase = (z) =>
  [z.nom, z.tour && 'par un tour préliminaire', z.raison, z.provisoire && 'place provisoire']
    .filter(Boolean)
    .join(', ');
export const badgeZone = (z) =>
  z
    ? h`<b class="sigle ${z.cls} ${z.tour ? 'tour' : ''}" title="${phrase(z)}"${z.raison && h` tabindex="0" data-bulle="${phrase(z)}"`}><span aria-hidden="true">${z.sigle}${z.provisoire && '*'}</span><span class="invisible">${phrase(z)}</span></b>`
    : h`<b class="sigle"></b>`;
/** Légende : seulement les zones présentes dans ce classement. */
export function legendeZones(zones) {
  const vues = new Map();
  for (const z of zones) if (z) vues.set(`${z.cls}${z.tour}`, z);
  if (!vues.size) return '';
  const l = [...vues.values()];
  return h`<ul class="legende-zones">${l.map((z) => h`<li>${h`<b class="sigle ${z.cls} ${z.tour ? 'tour' : ''}" aria-hidden="true">${z.sigle}</b>`}${z.nom}${z.tour && EUROPEENNES.includes(z.cls) && ' (tour préliminaire)'}</li>`)}${zones.some((z) => z?.provisoire) && h`<li><b aria-hidden="true">*</b> Dépend encore d’une finale ou d’une coupe</li>`}</ul>`;
}
