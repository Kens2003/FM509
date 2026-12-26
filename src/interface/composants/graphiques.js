/** Graphiques simples : une échelle, axes lus, info au survol et au clavier. */
import { h } from '../noyau/html.js';
import { nombre } from '../noyau/format.js';

function graduations(min, max, n = 4) {
  if (min === max) max = min + 1;
  const brute = (max - min) / n,
    p = 10 ** Math.floor(Math.log10(brute)),
    pas = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= brute);
  const g = [];
  for (let v = Math.floor(min / pas) * pas; v < max + pas * 0.999; v += pas) g.push(+v.toFixed(6));
  return g;
}
const LEGENDE = (series) =>
  series.length > 1 &&
  h`<div class="legende">${series.map((s, i) => h`<span class="s${i + 1}"><i></i>${s.nom}</span>`)}</div>`;

/** Courbes. series = [{ nom, valeurs }], au plus deux ; `null` = pas de mesure. */
export function courbe(etiquettes, series, { titre, unite = '', dec = 0, min, max, fmt, inverse, hauteur = 210 } = {}) {
  const f = fmt || ((v) => nombre(v, dec) + unite),
    v = series.flatMap((s) => s.valeurs).filter((x) => x !== null),
    W = 640,
    H = hauteur,
    g = 58,
    d = 14,
    hx = 12,
    b = 28;
  if (v.length < 2) return h`<p class="doux">Pas encore assez de mesures pour tracer une évolution.</p>`;
  const gr = graduations(min ?? Math.min(...v), max ?? Math.max(...v)),
    a0 = gr[0],
    a1 = gr[gr.length - 1],
    n = etiquettes.length,
    X = (i) => g + (i * (W - g - d)) / Math.max(1, n - 1),
    Y = (y) => {
      const k = (y - a0) / (a1 - a0);
      return inverse ? hx + k * (H - hx - b) : H - b - k * (H - hx - b);
    },
    pas = Math.ceil(n / 7);
  const chemin = (vals) => {
    let t = '',
      leve = true;
    vals.forEach((y, i) => {
      if (y === null) leve = true;
      else {
        t += `${leve ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(y).toFixed(1)}`;
        leve = false;
      }
    });
    return t;
  };
  return h`<figure class="graphe">${LEGENDE(series)}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${titre}">${gr.map(
    (y) =>
      h`<line class="grille" x1="${g}" x2="${W - d}" y1="${Y(y)}" y2="${Y(y)}"/><text class="axe" x="${g - 8}" y="${Y(y) + 4}" text-anchor="end">${f(y)}</text>`,
  )}${etiquettes.map((e, i) => (i % pas === 0 || (i === n - 1 && i % pas > pas / 2)) && h`<text class="axe" x="${X(i)}" y="${H - 6}" text-anchor="middle">${e}</text>`)}${series
    .map((s, i) => {
      const dernier = s.valeurs.findLastIndex((x) => x !== null);
      return h`<path class="ligne s${i + 1}" d="${chemin(s.valeurs)}"/><circle class="bout s${i + 1}" cx="${X(dernier)}" cy="${Y(s.valeurs[dernier])}" r="4.500"/>`;
    })
    .reverse()}${etiquettes.map((e, i) => {
    const l = (W - g - d) / Math.max(1, n - 1);
    return h`<rect class="touche" x="${X(i) - l / 2}" y="${hx}" width="${l}" height="${H - hx - b}" data-info="${e} : ${series.map((s) => (series.length > 1 ? s.nom + ' ' : '') + (s.valeurs[i] === null ? 'pas de mesure' : f(s.valeurs[i]))).join(' · ')}"/>`;
  })}</svg><details class="donnees"><summary>Voir les valeurs</summary><div class="tableau-cadre"><table class="tableau"><thead><tr><th></th>${series.map((s) => h`<th class="num">${s.nom}</th>`)}</tr></thead><tbody>${etiquettes.map((e, i) => h`<tr><td>${e}</td>${series.map((s) => h`<td class="num">${s.valeurs[i] === null ? '–' : f(s.valeurs[i])}</td>`)}</tr>`)}</tbody></table></div></details></figure>`;
}

/** Barres horizontales triées par l'appelant. lignes = [{ nom, v, texte?, fort? }] */
export function barres(lignes, { fmt = (v) => nombre(v), titre = 'Comparaison' } = {}) {
  const m = Math.max(1e-9, ...lignes.map((l) => l.v));
  return h`<div class="barres" role="list" aria-label="${titre}">${lignes.map(
    (l) =>
      h`<div role="listitem" class="${l.fort ? 'fort' : ''}"><span>${l.nom}</span><i><b style="--v:${(100 * l.v) / m}%"></b></i><strong>${l.texte ?? fmt(l.v)}</strong></div>`,
  )}</div>`;
}
/** Barre segmentée avec légende chiffrée. parts = [{ nom, v, cls }] */
export function repartition(parts, { titre, fmt = (v) => nombre(v) } = {}) {
  const t = parts.reduce((s, p) => s + p.v, 0) || 1;
  return h`<div class="repartition" role="img" aria-label="${titre} : ${parts.map((p) => `${p.nom} ${fmt(p.v)}`).join(', ')}"><div>${parts.map((p) => p.v > 0 && h`<i class="${p.cls}" style="flex:${p.v / t}"></i>`)}</div><ul>${parts.map((p) => h`<li><i class="${p.cls}"></i>${p.nom}<b>${fmt(p.v)}</b></li>`)}</ul></div>`;
}
