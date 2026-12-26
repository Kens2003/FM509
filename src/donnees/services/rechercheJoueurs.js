/** Index en mémoire et recherche rapide par nom, insensible aux accents et à la casse. */
import { normaliser } from './gestionIdentifiants.js';

const pousser = (carte, cle, v) => {
  if (cle === null || cle === undefined) return;
  const l = carte.get(cle);
  if (l) l.push(v);
  else carte.set(cle, [v]);
};

export class IndexJoueurs {
  constructor() {
    this.parId = new Map();
    this.parClub = new Map();
    this.parChampionnat = new Map();
    this.parPoste = new Map();
    this.parNationalite = new Map();
    this.mots = new Map(); // mot normalisé → identifiants
    this.triés = null;
  }
  /** Ajoute une fiche complète. L'ajouter deux fois est sans effet. */
  ajouter(j) {
    if (this.parId.has(j.id)) return;
    this.parId.set(j.id, j);
    pousser(this.parClub, j.clubActuelId, j.id);
    pousser(this.parChampionnat, j.championnatActuelId, j.id);
    pousser(this.parPoste, j.profilSportif.postePrincipal, j.id);
    for (const n of j.identite.nationalites ?? []) pousser(this.parNationalite, n, j.id);
    const { nomUsuel, nomComplet, nomMaillot } = j.identite;
    for (const m of new Set(normaliser([nomUsuel, nomComplet, nomMaillot].filter(Boolean).join(' ')).split(' ')))
      pousser(this.mots, m, j.id);
    this.triés = null;
  }
  liste(ids) {
    return (ids ?? []).map((id) => this.parId.get(id));
  }
  duClub(id) {
    return this.liste(this.parClub.get(id));
  }
  duChampionnat(id) {
    return this.liste(this.parChampionnat.get(id));
  }
  auPoste(code) {
    return this.liste(this.parPoste.get(code));
  }
  deNationalite(code) {
    return this.liste(this.parNationalite.get(code));
  }
  /** Identifiants dont un mot du nom commence par ce préfixe (recherche dichotomique). */
  prefixe(p) {
    this.triés ??= [...this.mots.keys()].sort();
    let a = 0,
      b = this.triés.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.triés[m] < p) a = m + 1;
      else b = m;
    }
    const r = new Set();
    for (; a < this.triés.length && this.triés[a].startsWith(p); a++)
      for (const id of this.mots.get(this.triés[a])) r.add(id);
    return r;
  }
  /** Tous les mots saisis doivent correspondre. Meilleure réputation d'abord. */
  rechercher(texte, limite = 20) {
    const mots = normaliser(texte).split(' ').filter(Boolean);
    if (!mots.length) return [];
    let r = this.prefixe(mots[0]);
    for (const m of mots.slice(1)) {
      const s = this.prefixe(m);
      r = new Set([...r].filter((id) => s.has(id)));
    }
    const rang = (j) => j.profilSportif.reputationInternationale ?? j.profilSportif.niveauGeneral ?? 0;
    return this.liste([...r])
      .sort((x, y) => rang(y) - rang(x) || (x.id < y.id ? -1 : 1))
      .slice(0, limite);
  }
}
