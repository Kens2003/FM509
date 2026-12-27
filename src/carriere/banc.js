/**
 * Le marché des entraîneurs : résultats comparés à ce qu'on attend d'eux, départs, intérims, nominations, et offres
 * faites au manager humain. Les raisons sont toujours enregistrées. Aucun accès à la page.
 */
import { ajouterJours } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { GRADES, creerCoach } from '../tactique/coach.js';
import { classer } from '../saison/classement.js';
import { travailNeuf } from './entrainement.js';
import * as vie from './vie.js';

export const rangAttendu = (m, id) => {
  const c = m.clubs.get(id),
    l = [...m.divisions[c.ligue]].sort((a, b) => m.clubs.get(b).force - m.clubs.get(a).force || (a < b ? -1 : 1));
  return l.indexOf(id) + 1;
};
const evoluerGrade = (g, n) => GRADES[Math.max(0, Math.min(GRADES.length - 1, GRADES.indexOf(g) + n))];

/** Entraîneurs du catalogue sans club. */
function libres(m) {
  const pris = new Set([...m.clubs.values()].flatMap((c) => [c.coach.id, c.interim?.id]).filter(Boolean));
  return [...m.profils.values()].filter((p) => !pris.has(p.id) && p.id !== 'moi');
}
/** Bilan du mois : au plus une séparation par club, jamais avant la dixième journée. */
export function banc(m) {
  for (const c of m.clubs.values()) if (c.interim && c.interim.jusque <= m.date) nommer(m, c);
  if (!m.date.endsWith('-15')) return;
  for (const [ligue, clubs] of Object.entries(m.divisions)) {
    const e = m.edition(ligue),
      cl = classer(clubs, m.saison.championnats.get(ligue).matchs, { points: e.points, departage: e.departage });
    if (cl[0].mj < 10 || cl[0].mj > e.nombreJournees - 5) continue;
    cl.forEach((x, i) => {
      const c = m.clubs.get(x.clubId),
        retard = i + 1 - rangAttendu(m, c.id),
        R = generateur(m.graine, c.id, m.date, 'banc');
      c.bilan = { date: m.date, rang: i + 1, attendu: i + 1 - retard };
      if (c.id === m.moi || c.interim || retard < clubs.length * 0.33) return;
      if (R() < 0.12 + (retard - clubs.length * 0.33) * 0.05) separer(m, c, `${i + 1}e alors que le club visait mieux`);
    });
  }
}
export function separer(m, c, motif) {
  const ancien = c.coach;
  c.interim = { id: `I${c.id}`, jusque: ajouterJours(m.date, 6), motif };
  /* l'adjoint garde le système en place, sans le même savoir-faire */
  c.coach = {
    ...ancien,
    id: `I${c.id}`,
    grade: evoluerGrade(ancien.grade, -2),
    maitrise: Math.max(40, ancien.maitrise - 10),
  };
  vie.banc(m, c, 'depart', { nom: nomDe(m, ancien.id), motif });
  if (c.ligue) vie.proposerPoste(m, c);
}
export const nomDe = (m, id) =>
  id === 'moi'
    ? m.manager
    : (m.profils.get(id)?.nom ?? m.nomsCoachs?.get(id) ?? (id?.[0] === 'I' ? 'L’entraîneur adjoint' : null));
export function nommer(m, c) {
  const R = generateur(m.graine, c.id, m.date, 'nomination'),
    vise = GRADES.indexOf(c.coach.grade) + 2,
    l = libres(m)
      .map((p) => [
        Math.abs(GRADES.indexOf(p.grade) - vise) + (c.culture.attaque === p.attaque ? -1 : 0) + R() * 1.5,
        p,
      ])
      .sort((a, b) => a[0] - b[0]);
  c.interim = null;
  if (!l.length) return;
  c.coach = { ...creerCoach(l[0][1].id, l[0][1]), maitrise: 45 };
  vie.banc(m, c, 'arrivee', { nom: l[0][1].nom });
}
/** Fin de saison : le grade suit les résultats, la culture du club évolue lentement. */
export function bilanEntraineurs(m, finals) {
  for (const [ligue, l] of Object.entries(finals))
    l.forEach((id, i) => {
      const c = m.clubs.get(id),
        ecart = rangAttendu(m, id) - (i + 1),
        seuil = m.divisions[ligue].length * 0.2,
        n = ecart >= seuil ? 1 : ecart <= -seuil ? -1 : 0;
      c.bilan = { date: m.date, rang: i + 1, attendu: i + 1 + ecart };
      const avant = c.coach.grade;
      c.coach.grade = evoluerGrade(avant, n);
      c.coach.maitrise = Math.min(92, c.coach.maitrise + 6);
      /* il change peu, et garde la trace de ce qui l'a fait changer */
      if (n < 0 && c.coach.souplesse > 60 && c.coach.variante !== c.coach.formation) {
        [c.coach.formation, c.coach.variante] = [c.coach.variante, c.coach.formation];
        c.coach.motif = `Système revu après une ${i + 1}e place`;
      }
      if (c.culture.attaque === c.coach.attaque) c.culture.attache = Math.min(95, c.culture.attache + 4);
      else if ((c.culture.attache -= 8) < 30)
        c.culture = { attaque: c.coach.attaque, defense: c.coach.defense, attache: 45 };
      if (avant !== c.coach.grade && c.id === m.moi) vie.grade(m, avant, c.coach.grade);
    });
}
/** Le manager humain rejoint un autre club. Son ancien club nomme un successeur. */
export function changerDeClub(m, vers) {
  const nouveau = m.clubs.get(vers),
    ancien = m.moi ? m.clubs.get(m.moi) : null,
    moi = ancien?.coach;
  if (!nouveau?.ligue || vers === m.moi) throw new Error('Ce poste n’est plus disponible.');
  nouveau.coach = { ...(moi ?? creerCoach('moi')), id: 'moi', maitrise: 45 };
  nouveau.interim = null;
  m.moi = vers;
  m.travail = travailNeuf();
  for (const o of m.dossiers)
    if (['attente', 'contre', 'acceptee', 'suspendue'].includes(o.statut)) o.statut = 'retiree';
  if (ancien) {
    ancien.coach = creerCoach(`I${ancien.id}`, null, { formation: moi.formation });
    nommer(m, ancien);
  }
}
