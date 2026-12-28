/**
 * La réputation du manager : huit dimensions sur 100, durables, distinctes de la confiance de son employeur et de ses
 * relations avec chacun. Chaque variation a une raison datée. Le temps efface les événements, jamais le palmarès. Aucun
 * accès à la page.
 */
import { joursEntre } from '../../donnees/services/calculAge.js';
import * as K from './reglages.js';

/* au centième : plus grossier, le lent retour vers le socle se perdrait dans l’arrondi */
const fixe = (v) => K.arrondi(K.borner(v, 1, 99), 100);
/** `v` : valeur du jour ; `socle` : ce qui reste quand plus personne ne parle du reste. */
const jauge = (v) => ({ v: fixe(v), socle: fixe(v) });
/** `valeurs` : une par dimension. La nationale se lit pays par pays. */
export function reputationNeuve(valeurs, pays) {
  const { nationale, ...r } = valeurs;
  return {
    ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, jauge(v)])),
    nationale: pays ? { [pays]: jauge(nationale) } : {},
    faits: [],
  };
}
/** Toutes les dimensions au même niveau : une ancienne carrière garde ainsi exactement sa réputation d'hier. */
export const reputationEgale = (v, pays, autres = {}) =>
  reputationNeuve({ ...Object.fromEntries(Object.keys(K.DIMENSIONS).map((k) => [k, v])), ...autres }, pays);

/** Dans un pays où il n'a jamais travaillé, seul le bruit de sa renommée mondiale le précède. */
export function lire(m, k, pays = null) {
  const r = m.carriere.reputation;
  if (k !== 'nationale') return r[k].v;
  const ici = r.nationale[pays]?.v;
  return ici ?? K.arrondi(r.mondiale.v * 0.75);
}
/** Ce que pèse son nom pour un regard donné, sur 100. */
export const pertinente = (m, regard, pays = null) =>
  Object.entries(K.REGARDS[regard]).reduce((s, [k, w]) => s + w * lire(m, k, pays), 0);

function bouger(j, n, durable) {
  /* plus une réputation est faite, plus il est dur de la pousser encore dans le même sens */
  const place = n > 0 ? (100 - j.v) / 55 : j.v / 55,
    d = K.borner(n, -K.EFFET_MAX, K.EFFET_MAX) * Math.min(1, place),
    avant = j.v;
  j.v = fixe(j.v + d);
  if (durable) j.socle = fixe(j.socle + d * K.PART_DURABLE);
  return K.arrondi(j.v - avant, 10);
}
/**
 * Un fait et ses conséquences. `cle` : un même fait ne compte qu'une fois. `durable` : titres, montées, promesses et
 * jeunes lancés, qui élèvent aussi le socle. `effets` : points par dimension.
 */
export function fait(m, { cle, motif, effets, pays = m.clubs.get(m.moi)?.pays ?? null, durable = false }) {
  const r = m.carriere.reputation;
  if (r.faits.some((x) => x.cle === cle)) return false;
  const vus = {};
  for (const [k, n] of Object.entries(effets)) {
    if (!n || (k === 'nationale' && !pays)) continue;
    if (k === 'nationale') r.nationale[pays] ??= jauge(lire(m, k, pays));
    const d = bouger(k === 'nationale' ? r.nationale[pays] : r[k], n, durable);
    if (d) vus[k] = d;
  }
  if (!Object.keys(vus).length) return false;
  r.faits.unshift({ cle, date: m.date, motif, effets: vus, ...(vus.nationale ? { pays } : {}) });
  r.faits.length = Math.min(r.faits.length, K.FAITS_MAX);
  return true;
}
/**
 * Chaque mois : le souvenir s'efface vers le socle ; les médias et les supporters suivent de loin leur avis du moment,
 * déjà tenu par presse/relations.js. Rien n'est donc compté deux fois.
 */
export function vieillir(m) {
  const r = m.carriere.reputation,
    glisser = (j, vers, part) => (j.v = fixe(j.v + (vers - j.v) * part));
  for (const [k, j] of Object.entries(r)) if (k in K.DIMENSIONS && k !== 'nationale') glisser(j, j.socle, K.EROSION);
  for (const j of Object.values(r.nationale)) glisser(j, j.socle, K.EROSION);
  if (!m.moi) return;
  /* un avis tranché laisse une trace, sans jamais suivre la presse au jour le jour */
  glisser(r.medias, K.borner(r.medias.v + (m.presse.medias - 50) * 0.5), 0.05);
  glisser(r.supporters, K.borner(r.supporters.v + (m.presse.supporters - 55) * 0.5), 0.05);
}
export const recents = (m, n = 6) => m.carriere.reputation.faits.slice(0, n);

/* ---------- Étiquettes ---------- */
const jours = (h) => joursEntre(h.debut, h.fin);
/** Chaque étiquette demande plusieurs faits et dit lesquels. Elle disparaît si les faits récents ne la portent plus. */
const REGLES = {
  formateur: [
    'Formateur',
    (c) => {
      const n = c.saisons.filter((s) => s.jeunes >= 2000).length;
      return n >= 2 && `${n} saisons avec au moins 2 000 minutes données aux joueurs de 21 ans ou moins.`;
    },
  ],
  batisseur: [
    'Bâtisseur',
    (c) => {
      const s = c.mandats.find((x) => x.saisons.filter((y) => y.complete).length >= 3);
      return s && `${s.saisons.filter((y) => y.complete).length} saisons complètes à la tête du même club.`;
    },
  ],
  maintien: [
    'Spécialiste du maintien',
    (c) => {
      const n = c.saisons.filter((s) => s.maintien).length;
      return n >= 2 && `${n} maintiens obtenus avec une équipe attendue en bas de tableau.`;
    },
  ],
  coupe: [
    'Entraîneur de coupe',
    (c) => {
      const n = c.trophees.filter((t) => t.type !== 'championnat').length;
      return n >= 2 && `${n} coupes gagnées.`;
    },
  ],
  globe: [
    'Globe-trotteur',
    (c) => {
      const n = new Set(c.mandats.map((x) => x.pays)).size;
      return n >= 3 && `Des clubs dirigés dans ${n} pays.`;
    },
  ],
  mercenaire: [
    'Mercenaire',
    (c) => {
      const n = c.mandats.slice(-5).filter((x) => ['parti', 'demission'].includes(x.sortie) && jours(x) < 400).length;
      return n >= 3 && `${n} départs choisis après moins de treize mois.`;
    },
  ],
  offensif: [
    'Entraîneur offensif',
    (c) => {
      const n = c.saisons.slice(-4).filter((s) => s.matchs >= 20 && s.bp / s.matchs >= 1.8).length;
      return n >= 2 && `${n} saisons récentes à plus de 1,8 but par match.`;
    },
  ],
  crise: [
    'Homme de crise',
    (c) => {
      const n = c.saisons.filter((s) => s.redresse).length;
      return n >= 2 && `${n} équipes reprises en difficulté, puis redressées dans la saison.`;
    },
  ],
};
export function etiquettes(m) {
  const { mandats } = m.carriere,
    c = { mandats, saisons: mandats.flatMap((x) => x.saisons), trophees: mandats.flatMap((x) => x.trophees) };
  return Object.entries(REGLES).flatMap(([id, [nom, regle]]) => {
    const raison = regle(c);
    return raison ? [{ id, nom, raison }] : [];
  });
}
