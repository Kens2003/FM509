/**
 * Le parcours du manager, mandat par mandat : dates, contrat, matchs vraiment dirigés, saisons, trophées et revenus. Une
 * saison commencée par un autre ne lui est jamais attribuée en entier. Aucun accès à la page.
 */
import { joursEntre } from '../../donnees/services/calculAge.js';
import { rangAttendu } from '../banc.js';
import { mouvement } from '../finances.js';
import { ageDe } from '../joueurs.js';
import { classementDe } from '../saisons.js';
import { encaisser } from './compte.js';
import * as engagements from './engagements.js';
import { gagner } from './personne.js';
import * as reputation from './reputation.js';

const vide = () => ({ v: 0, n: 0, d: 0, bp: 0, bc: 0, jeunes: 0 });
export const enCours = (m) => {
  const x = m.carriere?.mandats.at(-1);
  return x && !x.fin && x.clubId === m.moi ? x : null;
};
/** `partiel` : ancienne sauvegarde ; seuls les totaux connus sont repris, à partir du mandat en cours. */
export function ouvrir(m, k, { entree, acquis = null }) {
  const c = m.clubs.get(k.clubId);
  m.carriere.mandats.push({
    ...{ id: k.id, clubId: c.id, club: c.nom, pays: c.pays, debut: k.debut, fin: null, entree, sortie: null },
    contrat: { fin: k.fin, salaire: k.salaire },
    ...vide(),
    ...(acquis ? { ...acquis, partiel: m.date } : {}),
    ...{ trophees: [], saisons: [], brut: 0, net: 0 },
  });
}
export function fermer(m, motif) {
  const x = enCours(m);
  if (!x) return;
  Object.assign(x, {
    fin: m.date,
    sortie: motif,
    contrat: { ...x.contrat, fin: m.poste.contrat?.fin ?? x.contrat.fin },
  });
}
/** La ligne de la saison en cours ; elle garde la place trouvée en arrivant. */
export function saisonDe(m, x) {
  const s = x.saisons.at(-1);
  if (s?.annee === m.annee) return s;
  const c = m.clubs.get(x.clubId),
    cl = classementDe(m, c.ligue),
    i = cl.findIndex((y) => y.clubId === c.id),
    neuve = {
      ...{ annee: m.annee, ligue: c.ligue, division: c.division, attendu: rangAttendu(m, c.id), sur: cl.length },
      ...{ arrivee: cl[i]?.mj >= 6 ? i + 1 : null, matchs: 0, ...vide() },
    };
  x.saisons.push(neuve);
  return neuve;
}
/** Un match vraiment dirigé. `feuille` : nos joueurs, avec leurs minutes. */
export function apresMatch(m, x, feuille) {
  const y = enCours(m);
  if (!y || !m.clubs.get(m.moi).ligue) return;
  const chez = x.dom === m.moi,
    [a, b] = chez ? x.score : [x.score[1], x.score[0]],
    s = saisonDe(m, y),
    jeunes = feuille.reduce((t, p) => {
      const j = m.joueurs.get(p.id);
      return t + (j && ageDe(j, m.date) <= 21 ? Math.round(Math.min(120, p.minutes)) : 0);
    }, 0),
    cle = a > b ? 'v' : a < b ? 'd' : 'n';
  s.matchs++;
  for (const l of [s, y]) {
    l[cle]++;
    l.bp += a;
    l.bc += b;
    l.jeunes += jeunes;
  }
  gagner(m, 'tactique', 0.06);
  gagner(m, 'leadership', 0.04);
  if (jeunes >= 60) gagner(m, 'jeunes', 0.08);
  if (m.clubs.get(m.moi).siege?.alerte) gagner(m, 'pression', 0.12);
}

/* ---------- Trophées et primes ---------- */
/** Une prime de contrat, payée par le club et reçue par le manager sous le même identifiant. */
function prime(m, quoi, motif) {
  const k = m.poste.contrat,
    v = k?.primes?.[quoi] ?? 0,
    c = m.clubs.get(k?.clubId),
    id = `prime|${k?.id}|${m.annee}|${quoi}`;
  if (!v || !encaisser(m, { id, type: 'prime', brut: v, mandatId: k.id, clubId: c.id, contrepartie: c.nom, motif }))
    return;
  mouvement(c.fin, -v, 'Primes du manager');
}
const TYPES = { europe: [6, 'européen'], coupe: [4, 'national'], super: [1.5, 'd’une saison'] };
/** Chaque jour : une finale gagnée avec lui sur le banc entre au palmarès. */
export function trophees(m) {
  const y = enCours(m);
  if (!y) return;
  for (const e of Object.values(m.epreuves)) {
    const id = `${e.id}-${m.annee}`;
    if (e.vainqueur !== m.moi || !TYPES[e.type] || y.trophees.some((t) => t.id === id)) continue;
    const f = m.saison.autres.filter((x) => x.comp === e.id && x.score).reduce((d, x) => (x.date > d ? x.date : d), '');
    if (f < y.debut) continue;
    y.trophees.push({ id, comp: e.id, nom: e.nom, annee: m.annee, type: e.type });
    const [n] = TYPES[e.type];
    reputation.fait(m, {
      ...{ cle: `titre-${id}`, motif: `${e.nom} remportée avec ${y.club}`, durable: true },
      effets: {
        mondiale: n,
        nationale: n,
        sportive: n,
        dirigeants: n * 0.6,
        joueurs: n * 0.6,
        supporters: n,
        medias: n * 0.6,
      },
    });
    if (e.type !== 'super') prime(m, 'titre', `Prime de titre : ${e.nom}`);
  }
}
const placesEurope = (e) => {
  const q = e.qualificationsEuropeennes;
  return new Set([
    ...(q?.ligueChampions ?? []),
    ...(q?.tourC1 ?? []),
    ...(q?.ligueEuropa ?? []),
    ...(q?.conference ?? []),
  ]);
};
export const europeAu = (m, ligue, rang) => placesEurope(m.edition(ligue)).has(rang);
/**
 * La saison de championnat est finie : on la juge une fois, d'après les moyens et les attentes, et à la mesure de ce que
 * le manager a vraiment dirigé. `mv` : montées et descentes connues.
 */
export function bilanDeSaison(m, mv = null) {
  const y = enCours(m),
    c = m.clubs.get(m.moi);
  if (!y || !c?.ligue || y.saisons.at(-1)?.annee !== m.annee) return;
  const s = y.saisons.at(-1),
    l = m.saison.championnats.get(c.ligue).matchs.filter((x) => [x.dom, x.ext].includes(c.id));
  if (s.juge || l.some((x) => !x.score)) return;
  const e = m.edition(c.ligue),
    miens = l.filter((x) => x.date >= y.debut).length,
    part = miens / l.length,
    rang = classementDe(m, c.ligue).findIndex((x) => x.clubId === c.id) + 1,
    descend = mv ? mv.descendent[c.ligue].includes(c.id) : (e.relegations?.directes ?? []).includes(rang),
    monte = mv
      ? c.division === 2 && Object.values(mv.montent).some((x) => x.includes(c.id))
      : (e.promotions?.directes ?? []).includes(rang),
    coupe = y.trophees.some((t) => t.annee === m.annee && t.type === 'coupe'),
    n = s.sur;
  Object.assign(s, {
    ...{ juge: true, rang, part: Math.round(part * 100), complete: part >= 0.95, relegue: descend, montee: monte },
    europe: c.division === 1 && (europeAu(m, c.ligue, rang) || coupe),
    maintien: part >= 0.4 && !descend && c.division === 1 && s.attendu > n * 0.72,
    redresse: Boolean(s.arrivee && part >= 0.3 && s.arrivee - rang >= 3),
  });
  if (rang === 1 && part >= 0.5) {
    const nom = m.base.championnats.get(c.ligue).nomCourt;
    y.trophees.push({ id: `${c.ligue}-${m.annee}`, comp: c.ligue, nom, annee: m.annee, type: 'championnat' });
    prime(m, 'titre', `Prime de titre : ${nom}`);
  }
  if (s.europe || (c.division === 2 && monte)) prime(m, 'europe', monte ? 'Prime de montée' : 'Prime de qualification');
  noterSaison(m, s, c, part);
  engagements.jugerSaison(m, s);
}
/** L'écart avec la place attendue fait la réputation, plus que la place elle-même. */
function noterSaison(m, s, c, part) {
  if (part < 0.2) return;
  const poids = Math.min(1, part * 1.2),
    n = s.sur,
    /* un petit budget qui dépasse son rang marque autant les esprits qu'un favori champion */
    surprise = ((s.attendu - s.rang) / n) * 16 + (s.rang === 1 ? 4 : 0) + (s.maintien ? 3 : 0) + (s.montee ? 5 : 0),
    v = (surprise - (s.relegue ? 5 : 0)) * poids,
    place = `${s.rang}${s.rang === 1 ? 're' : 'e'} place, ${s.attendu}${s.attendu === 1 ? 're' : 'e'} attendue`;
  reputation.fait(m, {
    ...{ cle: `saison-${c.id}-${s.annee}`, durable: v > 0, pays: c.pays },
    motif: `${c.nom} ${s.annee}-${s.annee + 1} : ${place}${part < 0.95 ? `, ${s.part} % des matchs dirigés` : ''}`,
    effets: {
      ...{ sportive: v, dirigeants: v * 0.7, nationale: v * 0.9, supporters: v * 0.5, joueurs: v * 0.5 },
      mondiale: v * (c.division === 1 ? 0.45 : 0.15),
    },
  });
  if (s.jeunes >= 1500)
    reputation.fait(m, {
      ...{ cle: `jeunes-${c.id}-${s.annee}`, durable: true },
      motif: `${s.jeunes.toLocaleString('fr-FR')} minutes données aux jeunes à ${c.nom}`,
      effets: { formateur: Math.min(6, s.jeunes / 700) },
    });
}
/** Un départ en dehors des règles du jeu laisse des traces ; un renvoi aussi, moins pour un nouveau venu. */
export function noterDepart(m, c, motif) {
  const y = enCours(m),
    court = y && joursEntre(y.debut, m.date) < 200,
    effets = {
      licencie: { dirigeants: -4, sportive: -3, medias: -1.5, nationale: -2 },
      demission: court ? { dirigeants: -5, supporters: -2 } : { dirigeants: -2 },
      parti: court ? { dirigeants: -4, supporters: -2 } : {},
    }[motif];
  if (effets && Object.keys(effets).length)
    reputation.fait(m, {
      ...{ cle: `depart-${y?.id ?? c.id}-${m.date}`, pays: c.pays, effets },
      motif: { licencie: 'Renvoi', demission: 'Démission', parti: 'Départ rapide' }[motif] + ` à ${c.nom}`,
    });
}
