/**
 * Rapport d'avant-match et mémoire tactique des entraîneurs. Tout vient de matchs réellement joués ; ce qui n'a pas été
 * observé est dit inconnu. Aucune consigne adverse non publique, aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { lireMatch } from '../saison/codage.js';
import { consignesDe, styleAttaque, styleDefense } from '../tactique/styles.js';
import { appliquerDelta } from '../tactique/coach.js';
import { effet } from './personnel.js';
import { estRival } from './chronique.js';

const moyenne = (l) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : 0);
const lire = (x) => {
  try {
    return typeof x.brut === 'string' ? lireMatch(x.brut) : (x.brut ?? null);
  } catch {
    return null;
  }
};
/** Les derniers matchs joués d'un club, du plus ancien au plus récent. */
const derniers = (m, id, n = 5) =>
  (m.clubs.has(id) ? m.saison : m.sel.saison).matchs
    .filter((x) => x.score && (x.dom === id || x.ext === id) && x.date <= m.date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-n);

/** `clubId` : l'adversaire, club ou nation. La finesse dépend de l'analyste du club dirigé. */
export function rapport(m, clubId) {
  const c = m.clubs.get(clubId) ?? m.sel.coachs[clubId],
    l = derniers(m, clubId),
    finesse = effet(m, 'analyste'),
    faits = [],
    tendances = [],
    inconnues = [],
    suggestions = [];
  const vus = l.map((x) => {
    const camp = x.dom === clubId ? 0 : 1,
      d = lire(x);
    return { x, camp, d, pour: x.score[camp], contre: x.score[1 - camp] };
  });
  if (!l.length) inconnues.push('Aucun match joué à observer.');
  else {
    const v = vus.filter((x) => x.pour > x.contre).length,
      n = vus.filter((x) => x.pour === x.contre).length;
    faits.push(`${l.length} dernier(s) match(s) : ${v} victoire(s), ${n} nul(s), ${l.length - v - n} défaite(s).`);
    faits.push(
      `Buts : ${vus.reduce((s, x) => s + x.pour, 0)} marqués, ${vus.reduce((s, x) => s + x.contre, 0)} encaissés.`,
    );
    const avec = vus.filter((x) => x.d?.stats);
    if (avec.length) {
      const st = (k) => Math.round(moyenne(avec.map((x) => x.d.stats[x.camp][k])));
      faits.push(`En moyenne : ${st('possession')} % de possession, ${st('tirs')} tirs, ${st('corners')} corners.`);
      const formations = avec.map((x) => x.d.formations?.[x.camp]).filter(Boolean);
      if (formations.length && finesse > -0.2) faits.push(`Dispositifs vus : ${[...new Set(formations)].join(', ')}.`);
      const buts = avec.flatMap((x) => (x.d.faits ?? []).filter((f) => f.type === 'goal' && f.camp !== x.camp));
      const arretes = buts.filter((f) => ['corner', 'freekick'].includes(f.origine)).length;
      if (arretes >= 2 && finesse >= 0) faits.push(`${arretes} buts encaissés sur coup de pied arrêté.`);
    }
  }
  if (c.interim) inconnues.push('Nouvel entraîneur : les anciennes habitudes ne valent plus.');
  else {
    const consignes = consignesDe(c.coach.attaque, c.coach.defense);
    tendances.push(`Avec ballon : ${styleAttaque(consignes).nom}.`, `Sans ballon : ${styleDefense(consignes).nom}.`);
    if (finesse >= 0) tendances.push(`Système habituel de l’entraîneur : ${c.coach.formation}.`);
    const proposer = (id, texte, delta) => suggestions.push({ id, texte, delta });
    if (consignes.hauteur >= 60) proposer('dos', 'Jouer dans le dos de leur défense haute.', { verticalite: 14 });
    if (consignes.hauteur <= 40) proposer('patience', 'Face à un bloc bas, écarter le jeu.', { largeur: 14 });
    if (consignes.pression >= 60) proposer('appuis', 'Rapprocher les appuis contre leur pressing.', { soutien: 14 });
    if (consignes.largeur >= 60) proposer('couloirs', 'Fermer les couloirs.', { compacite: -8, largeur: 8 });
    if (consignes.verticalite >= 60) proposer('recul', 'Reculer un peu contre leur jeu direct.', { hauteur: -12 });
  }
  inconnues.push('Leur onze et leurs consignes du jour ne sont pas connus.');
  if (l.length < 3) inconnues.push('Trop peu de matchs pour parler de tendance sûre.');
  return {
    clubId,
    fiabilite: l.length >= 5 && finesse >= 0 ? 'bonne' : l.length >= 3 ? 'moyenne' : 'faible',
    ...{ faits, tendances, inconnues, suggestions: suggestions.slice(0, finesse >= 0 ? 3 : 2) },
  };
}

/* ---------- Mémoire tactique ---------- */
const MEMOIRE = { max: 8, jours: 540, entraineurs: 300 };
/** Après un match contre le manager ou un rival, l'entraîneur garde ce qu'il a vu. */
export function observer(m, x) {
  const d = lire(x);
  if (!d?.stats) return;
  for (const camp of [0, 1]) {
    const nous = camp ? x.ext : x.dom,
      eux = camp ? x.dom : x.ext;
    if (nous === m.moi || !(eux === m.moi || estRival(m, nous, eux))) continue;
    const coach = m.clubs.get(nous)?.coach;
    if (!coach?.id || coach.id[0] === 'I') continue;
    const s = d.stats[1 - camp],
      liste = ((m.memoireTactique[coach.id] ??= {})[eux] ??= []);
    if (liste.some((o) => o.match === x.id && o.date === x.date)) continue;
    liste.push({ match: x.id, date: x.date, possession: s.possession, tirs: s.tirs, corners: s.corners });
    if (liste.length > MEMOIRE.max) liste.shift();
  }
  const cles = Object.keys(m.memoireTactique);
  for (const k of cles.slice(0, Math.max(0, cles.length - MEMOIRE.entraineurs))) delete m.memoireTactique[k];
}
/** Contre-plan léger, nul sans au moins deux observations récentes. Il peut se tromper : l'adversaire change. */
export function contrePlan(m, coach, adverse) {
  const l = (m.memoireTactique[coach.id]?.[adverse] ?? []).filter((o) => joursEntre(o.date, m.date) <= MEMOIRE.jours);
  if (l.length < 2) return null;
  /* un entraîneur souple s'adapte davantage ; une observation ancienne pèse moins */
  const force = (0.3 + coach.souplesse / 140) * Math.min(1, l.length / 5),
    possession = moyenne(l.map((o) => o.possession)),
    tirs = moyenne(l.map((o) => o.tirs)),
    delta = {};
  if (possession >= 55) Object.assign(delta, { compacite: Math.round(10 * force), hauteur: Math.round(-6 * force) });
  else if (possession <= 45) Object.assign(delta, { pression: Math.round(8 * force), soutien: Math.round(6 * force) });
  if (tirs >= 14) delta.hauteur = (delta.hauteur ?? 0) - Math.round(6 * force);
  return Object.keys(delta).length ? delta : null;
}
export const ajuster = (plan, delta) => (delta ? { ...plan, consignes: appliquerDelta(plan.consignes, delta) } : plan);
