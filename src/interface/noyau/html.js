/** Gabarits HTML : toute valeur insérée est échappée, sauf si elle vient déjà de `h`. */
class Brut {
  constructor(texte) {
    this.texte = texte;
  }
  toString() {
    return this.texte;
  }
}
const SPECIAUX = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const echapper = (t) => String(t).replace(/[&<>"']/g, (c) => SPECIAUX[c]);
export const brut = (texte) => new Brut(texte);

function rendre(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Brut) return v.texte;
  if (Array.isArray(v)) return v.map(rendre).join('');
  return echapper(v);
}
export const h = (morceaux, ...valeurs) =>
  new Brut(morceaux.reduce((s, m, i) => s + m + (i < valeurs.length ? rendre(valeurs[i]) : ''), ''));
