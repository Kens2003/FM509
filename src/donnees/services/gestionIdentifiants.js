/**
 * Identifiants permanents et rapprochement des sources.
 * Un identifiant est un simple numéro d'ordre : il ne dépend ni du nom, ni du club, ni de la position dans un tableau.
 * Le registre retient, pour chaque identifiant, les clés externes connues ; il ne fait que grandir.
 */
export const FORMATS = {
  joueur: ['P', 8],
  club: ['C', 6],
  entraineur: ['E', 6],
  championnat: ['L', 5],
  stade: ['S', 6],
  contrat: ['CT', 8],
  transfert: ['TR', 8],
};
export const MOTIFS = Object.fromEntries(
  Object.entries(FORMATS).map(([t, [p, n]]) => [t, new RegExp(`^${p}\\d{${n}}$`)]),
);
export const MOTIF_SAISON = /^(\d{4})-(\d{4})$/;
export const ecrireId = (type, n) => FORMATS[type][0] + String(n).padStart(FORMATS[type][1], '0');
export const numeroId = (id) => Number(/\d+$/.exec(id)[0]);
export const estId = (type, id) => MOTIFS[type].test(id ?? '');
export const estSaison = (s) => {
  const m = MOTIF_SAISON.exec(s ?? '');
  return !!m && +m[2] === +m[1] + 1;
};

/** Texte comparable : sans accents, sans ponctuation, en minuscules. Les lettres spéciales sont translittérées. */
const SPECIALES = {
  ø: 'o',
  œ: 'oe',
  æ: 'ae',
  ß: 'ss',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  ı: 'i',
  ŋ: 'n',
  ə: 'a',
  ħ: 'h',
};
export const normaliser = (texte) =>
  String(texte ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[øœæßłđðþıŋəħ]/g, (c) => SPECIALES[c])
    .replace(/[’'`.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Registre d'un type d'entité. donnees = { type, suivant, entrees: { id: { source: cle, … } } }. */
export class Registre {
  constructor(type, donnees = null) {
    this.type = type;
    this.entrees = new Map(Object.entries(donnees?.entrees ?? {}).map(([id, c]) => [id, { ...c }]));
    this.suivant = donnees?.suivant ?? 1;
    this.index = new Map();
    for (const [id, cles] of this.entrees) this.indexer(id, cles);
  }
  indexer(id, cles) {
    for (const [source, cle] of Object.entries(cles)) {
      const k = `${source}:${cle}`,
        deja = this.index.get(k);
      if (deja && deja !== id) throw new Error(`Clé externe ${k} partagée par ${deja} et ${id}`);
      this.index.set(k, id);
    }
  }
  /** Identifiant déjà connu pour l'une de ces clés externes, ou null. Lève une erreur si elles se contredisent. */
  trouver(cles) {
    const ids = new Set();
    for (const [source, cle] of Object.entries(cles)) {
      const id = cle && this.index.get(`${source}:${cle}`);
      if (id) ids.add(id);
    }
    if (ids.size > 1)
      throw new Error(`Clés externes contradictoires : ${JSON.stringify(cles)} → ${[...ids].join(', ')}`);
    return ids.size ? [...ids][0] : null;
  }
  /** Retrouve l'entité ou en crée une ; complète les clés externes nouvellement connues sans changer les anciennes. */
  attribuer(cles) {
    const propres = Object.fromEntries(Object.entries(cles).filter(([, v]) => v));
    if (!Object.keys(propres).length) throw new Error('Au moins une clé externe est nécessaire');
    let id = this.trouver(propres);
    if (!id) {
      id = ecrireId(this.type, this.suivant++);
      this.entrees.set(id, {});
    }
    const e = this.entrees.get(id);
    for (const [source, cle] of Object.entries(propres)) if (!(source in e)) e[source] = String(cle);
    this.indexer(id, e);
    return id;
  }
  exporter() {
    return { type: this.type, suivant: this.suivant, entrees: Object.fromEntries([...this.entrees].sort()) };
  }
}

/**
 * Compare deux fiches de personnes venues de sources différentes. Renvoie un score de 0 à 1.
 * Le nom seul ne suffit jamais : sans date de naissance commune, le score reste sous le seuil de fusion.
 */
export const SEUIL_FUSION = 0.8;
export function rapprocher(a, b) {
  const na = normaliser(a.nom),
    nb = normaliser(b.nom);
  if (!na || !nb) return 0;
  const ma = new Set(na.split(' ')),
    mb = new Set(nb.split(' ')),
    communs = [...ma].filter((m) => mb.has(m)).length;
  const nom = na === nb ? 1 : communs / Math.min(ma.size, mb.size);
  if (a.dateNaissance && b.dateNaissance) {
    if (a.dateNaissance !== b.dateNaissance) return Math.min(0.3, nom * 0.3);
    return nom >= 0.5 ? 0.7 + 0.3 * nom : 0.4;
  }
  let s = nom * 0.5;
  if (a.nationalite && a.nationalite === b.nationalite) s += 0.12;
  if (a.club && a.club === b.club) s += 0.12;
  return Math.min(SEUIL_FUSION - 0.01, s);
}
