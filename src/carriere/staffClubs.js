/**
 * Le staff des clubs dirigés par le jeu : cinq postes clés, des contrats, des départs et un vivier commun. Une personne n'a
 * jamais deux employeurs, et un poste libre se remplit selon les moyens du club. Ce que le staff change reste mesuré par
 * rapport à un club de même niveau. Personnes fictives. Aucun accès à la page.
 */
import { inventer } from '../competitions/externes.js';
import { generateur } from '../donnees/services/hasard.js';

/** Postes suivis, et ce que chacun influence ailleurs dans le jeu. */
export const POSTES = ['adjoint', 'physique', 'medecin', 'recrutement', 'academie'];
const borner = (v, a, b) => Math.max(a, Math.min(b, v)),
  /* part des départs volontaires et des fins de contrat non reconduites */
  DEPART = 0.16,
  VIVIER = 60;
const attendu = (c) => borner(48 + (c.niveau - 60) * 1.1, 42, 86);
/** [poste, identifiant, nom, qualité, fin de contrat] */
function personne(m, R, pays, poste, q, fin) {
  const n = (m.staffMonde.n = (m.staffMonde.n ?? 0) + 1),
    { nomUsuel } = inventer(R, pays, new Set(), 0.2);
  return [poste, `SC${n}`, nomUsuel, Math.round(borner(q, 35, 94)), fin];
}
/** Installe le staff des clubs qui n'en ont pas. Sans effet sur un club déjà servi ni sur celui du manager. */
export function ouvrir(m, etat = null) {
  m.staffMonde = structuredClone(etat) ?? { n: 0, clubs: {}, libres: [] };
  completer(m);
}
function completer(m) {
  const S = m.staffMonde;
  for (const c of m.clubs.values()) {
    if (!c.ligue || S.clubs[c.id]) continue;
    const R = generateur(m.graine, c.id, 'staff-monde');
    S.clubs[c.id] = POSTES.map((p) =>
      personne(m, R, c.pays, p, attendu(c) - 7 + R() * 14, `${m.annee + 1 + Math.floor(R() * 3)}-06-30`),
    );
  }
}
/** Chaque été : contrats, départs vers mieux, puis recrutement dans un ordre qui favorise les clubs les plus forts. */
export function ete(m) {
  const S = m.staffMonde;
  if (!S || S.annee === m.annee) return;
  S.annee = m.annee;
  completer(m);
  const R = generateur(m.graine, m.annee, 'marche-staff'),
    clubs = [...m.clubs.values()]
      .filter((c) => c.ligue && c.id !== m.moi)
      .sort((a, b) => b.niveau - a.niveau || (a.id < b.id ? -1 : 1)),
    libres = S.libres;
  for (const c of clubs) {
    const garde = [];
    for (const p of S.clubs[c.id]) {
      const fini = p[4] <= m.date,
        /* un très bon élément est courtisé, un élément faible n'est pas reconduit */
        ecart = p[3] - attendu(c),
        part = fini ? (ecart < -6 ? 0.75 : DEPART * 1.5) : ecart > 9 ? DEPART : 0;
      if (R() < part) libres.push([p[0], p[1], p[2], p[3], null]);
      else {
        if (fini) p[4] = `${m.annee + 2 + Math.floor(R() * 2)}-06-30`;
        garde.push(p);
      }
    }
    S.clubs[c.id] = garde;
  }
  for (const c of clubs)
    for (const poste of POSTES) {
      if (S.clubs[c.id].some((p) => p[0] === poste)) continue;
      const vise = attendu(c),
        l = libres.filter((p) => p[0] === poste && p[3] <= vise + 9 && p[3] >= vise - 12),
        x = l.sort((a, b) => b[3] - a[3] || (a[1] < b[1] ? -1 : 1))[0],
        fin = `${m.annee + 2 + Math.floor(R() * 2)}-06-30`;
      if (x) {
        libres.splice(libres.indexOf(x), 1);
        x[4] = fin;
        S.clubs[c.id].push(x);
      } else S.clubs[c.id].push(personne(m, R, c.pays, poste, vise - 8 + R() * 12, fin));
    }
  /* les moins bons, sans emploi depuis longtemps, quittent le métier */
  S.libres = libres.sort((a, b) => b[3] - a[3]).slice(0, VIVIER);
  for (const id of Object.keys(S.clubs)) if (!m.clubs.get(id)?.ligue) delete S.clubs[id];
}
/** Une personne quitte le staff du manager pour un club : elle y prend son poste, et l'ancien titulaire se libère. */
export function rejoindre(m, club, { id, nom, metier }, qualite) {
  const l = m.staffMonde?.clubs[club];
  if (!l || !POSTES.includes(metier)) return;
  const i = l.findIndex((p) => p[0] === metier),
    x = [metier, id, nom, Math.round(qualite), `${m.annee + 2}-06-30`];
  if (i < 0) return void l.push(x);
  m.staffMonde.libres.push([...l[i].slice(0, 4), null]);
  l[i] = x;
}
/** Effet d'un poste dans un club du jeu, de -0,12 à +0,12 autour de son niveau attendu. */
export function effet(m, metier, club) {
  const c = m.clubs.get(club),
    p = m.staffMonde?.clubs[club]?.find((x) => x[0] === metier);
  return p && c ? borner((p[3] - attendu(c)) / 110, -0.12, 0.12) : 0;
}
