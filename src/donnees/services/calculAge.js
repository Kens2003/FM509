/**
 * Âge et dates du jeu, au format AAAA-MM-JJ. Rien ici ne lit l'horloge de l'ordinateur ni un fuseau horaire :
 * tout se calcule sur les nombres, avec la date interne de la carrière.
 *
 * Règle du 29 février : les années non bissextiles, l'anniversaire est fêté le 1er mars.
 * Date partielle : « 1998-12 » ou « 1998 » sont acceptées ; l'âge est alors null, voir ageEstime().
 */
const FORMAT = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

export const estBissextile = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
export const joursDansMois = (a, m) => [31, estBissextile(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

/** { a, m, j } avec m et j à null si la date est partielle ; null si elle est invalide ou inconnue. */
export function lireDate(texte) {
  const t = typeof texte === 'string' && FORMAT.exec(texte);
  if (!t) return null;
  const a = +t[1],
    m = t[2] ? +t[2] : null,
    j = t[3] ? +t[3] : null;
  if (m !== null && (m < 1 || m > 12)) return null;
  if (j !== null && (j < 1 || j > joursDansMois(a, m))) return null;
  return { a, m, j };
}
const complete = (texte) => {
  const d = lireDate(texte);
  return d && d.j !== null ? d : null;
};
const deux = (n) => String(n).padStart(2, '0');
export const ecrireDate = (a, m, j) => `${String(a).padStart(4, '0')}-${deux(m)}-${deux(j)}`;

/** Âge en années révolues, ou null si une date manque, est partielle, ou si la personne n'est pas encore née. */
export function calculerAge(dateNaissance, dateJeu) {
  const n = complete(dateNaissance),
    d = complete(dateJeu);
  if (!d) throw new TypeError(`Date du jeu invalide : ${dateJeu}`);
  if (!n) return null;
  /* né le 29 février : 29 février > 28 février, donc l'âge change bien le 1er mars des années ordinaires */
  const passe = d.m > n.m || (d.m === n.m && d.j >= n.j),
    age = d.a - n.a - (passe ? 0 : 1);
  return age < 0 ? null : age;
}

/** Âge utilisable par la simulation, même avec une date partielle : milieu de la période inconnue. */
export function ageEstime(dateNaissance, dateJeu) {
  const n = lireDate(dateNaissance);
  if (!n) return { age: null, exact: false };
  if (n.j !== null) return { age: calculerAge(dateNaissance, dateJeu), exact: true };
  return { age: calculerAge(ecrireDate(n.a, n.m ?? 7, n.m ? 15 : 1), dateJeu), exact: false };
}

/** Numéro de jour absolu (calendrier grégorien) : sert aux durées, sans objet Date. */
export function numeroJour(texte) {
  const d = complete(texte);
  if (!d) return null;
  const y = d.m <= 2 ? d.a - 1 : d.a,
    ere = Math.floor(y / 400),
    ya = y - ere * 400,
    ja = Math.floor((153 * (d.m + (d.m > 2 ? -3 : 9)) + 2) / 5) + d.j - 1;
  return ere * 146097 + ya * 365 + Math.floor(ya / 4) - Math.floor(ya / 100) + ja;
}
export const joursEntre = (debut, fin) => {
  const a = numeroJour(debut),
    b = numeroJour(fin);
  return a === null || b === null ? null : b - a;
};
/** Date du jeu décalée de n jours. */
export function ajouterJours(texte, n) {
  const z = numeroJour(texte) + n,
    ere = Math.floor(z / 146097),
    je = z - ere * 146097,
    ya = Math.floor((je - Math.floor(je / 1460) + Math.floor(je / 36524) - Math.floor(je / 146096)) / 365),
    ja = je - (365 * ya + Math.floor(ya / 4) - Math.floor(ya / 100)),
    mp = Math.floor((5 * ja + 2) / 153),
    m = mp < 10 ? mp + 3 : mp - 9;
  return ecrireDate(ya + ere * 400 + (m <= 2 ? 1 : 0), m, ja - Math.floor((153 * mp + 2) / 5) + 1);
}
/** Prochain anniversaire à partir d'une date (le jour même compte). */
export function prochainAnniversaire(dateNaissance, dateJeu) {
  const n = complete(dateNaissance),
    d = complete(dateJeu);
  if (!n || !d) return null;
  for (let a = d.a; ; a++) {
    const jour = n.m === 2 && n.j === 29 && !estBissextile(a) ? ecrireDate(a, 3, 1) : ecrireDate(a, n.m, n.j);
    if (jour >= dateJeu) return jour;
  }
}
/** Saison « 2026-2027 » contenant une date : bascule au 1er juillet. */
export function saisonDe(dateJeu) {
  const d = complete(dateJeu),
    a = d.m >= 7 ? d.a : d.a - 1;
  return `${a}-${a + 1}`;
}
