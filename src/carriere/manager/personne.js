/**
 * Qui est le manager : identité, langues, diplôme et dix compétences. L'expérience vient de ce qui a vraiment été fait,
 * avec un plafond mensuel et des rendements décroissants. Aucune compétence ne touche un tir, une note ou un résultat.
 * Aucun accès à la page.
 */
import { calculerAge, lireDate } from '../../donnees/services/calculAge.js';
import { empreinte } from '../../donnees/services/hasard.js';
import { formationActuelle } from '../../tactique/formations.js';
import * as K from './reglages.js';

const texte = (v, n = 40) =>
  String(v ?? '')
    .normalize('NFC')
    .trim()
    .slice(0, n);
const connu = (table, v, defaut) => (Object.hasOwn(table, v ?? '') ? v : defaut);
/** Langues lues avec soin : un code connu, une maîtrise de 1 à 4, une seule fois chacune. */
function langues(l) {
  const r = {};
  for (const [code, n] of Object.entries(l ?? {}))
    if (K.LANGUES[code] && Number.isInteger(n) && n > 0) r[code] = Math.min(4, n);
  return r;
}
/** `p` : ce que l'écran de création a rempli, ou le manager d'une ancienne sauvegarde. */
export function identite(m, p) {
  const complet = texte(p?.nom ?? m.manager, 80),
    prenom = texte(p?.prenom),
    naissance = lireDate(p?.naissance)?.j ? p.naissance : null;
  return {
    id: `MGR-${m.graine.toString(36)}-${empreinte(complet).toString(36)}`,
    ...{ prenom, nom: texte(p?.nomFamille) || complet, complet, naissance },
    /* âge déclaré d'une ancienne sauvegarde : il vieillit à chaque 1er juillet, faute de date */
    age: naissance ? null : Number.isInteger(p?.age) ? { ans: p.age, le: m.date } : null,
    ...{ ville: texte(p?.ville), pays: texte(p?.pays, 3) || null, nationalite: texte(p?.nationalite, 3) || null },
    langues: langues(p?.langues),
    origine: connu(K.ORIGINES, p?.profil, null),
    personnalite: connu(K.PERSONNALITES, p?.personnalite, null),
    philosophie: connu(K.PHILOSOPHIES, p?.philosophie, null),
    formation: formationActuelle(p?.formation) ?? null,
    diplome: connu(K.DIPLOMES, p?.diplome, 'aucun'),
  };
}
export function ageDuManager(m) {
  const { naissance, age } = m.carriere.personne;
  if (naissance) return calculerAge(naissance, m.date);
  if (!age) return null;
  const saison = (d) => +d.slice(0, 4) + (d.slice(5) >= '07-01' ? 1 : 0);
  return age.ans + saison(m.date) - saison(age.le);
}
/** Compétences de départ. Sans profil connu, tout est neutre : une ancienne carrière garde ses habitudes. */
export function competencesDe(p) {
  const o = K.ORIGINES[p.origine],
    plus = K.PERSONNALITES[p.personnalite]?.[1] ?? {};
  return Object.fromEntries(
    Object.keys(K.COMPETENCES).map((k) => [
      k,
      {
        v: K.borner((o ? (o.competences[k] ?? o.base) : K.NEUTRE) + (plus[k] ?? 0), 1, K.PLAFOND_COMPETENCE),
        mois: null,
        acquis: 0,
      },
    ]),
  );
}
export const competence = (m, k) => m.carriere?.competences[k]?.v ?? K.NEUTRE;
/** De -1 à 1 : ce qu'une compétence ajoute ou retire autour du neutre. */
export const ecart = (m, k) => (competence(m, k) - K.NEUTRE) / K.NEUTRE;
const pousser = (c, n) => (c.v = K.arrondi(K.borner(c.v + n * (1 - c.v / 100), 1, K.PLAFOND_COMPETENCE), 100));
/** Expérience du terrain : plafonnée chaque mois, quelle que soit la répétition. */
export function gagner(m, k, points) {
  const c = m.carriere?.competences[k],
    mois = m.date.slice(0, 7);
  if (!c || points <= 0) return 0;
  if (c.mois !== mois) Object.assign(c, { mois, acquis: 0 });
  const n = Math.min(points, K.EXPERIENCE_MOIS - c.acquis);
  if (n <= 0) return 0;
  const avant = c.v;
  c.acquis = K.arrondi(c.acquis + n, 1000);
  pousser(c, n);
  return c.v - avant;
}
/** Apport d'une formation achevée : hors plafond mensuel, mais toujours moins utile quand on sait déjà. */
export function apprendre(m, gains, part = 1) {
  for (const [k, n] of Object.entries(gains)) pousser(m.carriere.competences[k], n * part * 1.6);
}
/* ---------- Intégration dans un pays ---------- */
export const parle = (m, pays) => {
  const code = K.LANGUE_DU_PAYS[pays];
  return code ? (m.carriere.personne.langues[code] ?? 0) : 3;
};
/** À l'arrivée : 100 si la langue est courante, moins sinon. Sans langues connues, rien ne gêne. */
export function arriver(m, pays) {
  const p = m.carriere.personne;
  m.carriere.integration = !Object.keys(p.langues).length
    ? 100
    : Math.min(100, [35, 50, 72, 100, 100][parle(m, pays)] + Math.max(0, ecart(m, 'adaptabilite') * 20));
}
export function integrer(m) {
  const c = m.carriere;
  if (!m.moi || c.integration >= 100) return;
  c.integration = Math.min(
    100,
    K.arrondi(c.integration + K.INTEGRATION_SEMAINE * (1 + ecart(m, 'adaptabilite') * 0.6)),
  );
  gagner(m, 'adaptabilite', 0.2);
}
/** Force d'une parole auprès des joueurs : la langue et le pays comptent les premiers mois. */
export const portee = (m) => (m.carriere ? 0.6 + 0.4 * (m.carriere.integration / 100) : 1);
