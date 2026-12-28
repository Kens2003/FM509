/**
 * Ce que change une réponse. Les effets restent petits et plafonnés sur un entretien : aucune déclaration ne décide seule
 * d'un licenciement, d'un transfert ou d'un résultat. Aucun accès à la page.
 */
import { ecart, gagner } from '../manager/personne.js';
import { promettre } from '../tempsDeJeu.js';
import { joursEntre } from '../../donnees/services/calculAge.js';
import { mecontents } from './faits.js';
import { PROFILS_PRESSE } from './journalistes.js';
import { changer, changerJoueur } from './relations.js';

/** Par ton : médias, image, supporters, direction, groupe, joueur concerné. */
const TONS = {
  calme: [0.3, 0.3, 0, 0.3, 0.1, 0.4],
  ambition: [0.8, 0.4, 1.2, 0.3, 0.2, 0.6],
  assume: [0.8, 0.6, 0.6, 0.3, 0.5, 1],
  soutien: [0.3, 0.4, 0.3, 0.1, 0.6, 2.4],
  critique: [0.9, -0.3, 0.2, 0, -0.6, -3],
  humour: [1.1, 0.4, 0.5, -0.1, 0.3, 0.4],
  pique: [0.9, -0.8, 0.5, -0.4, 0.1, 0],
  evasif: [-1.1, -0.2, -0.4, 0, 0, -0.2],
  analyse: [0.9, 0.7, 0.2, 0.3, 0.1, 0.5],
  merci: [0.4, 0.5, 1.3, 0.3, 0.3, 0.6],
  ferme: [0, 0.1, 0.2, 0.2, -0.1, -0.6],
  prudence: [0.1, 0.2, -0.1, 0.3, 0, 0.2],
  emotion: [0.9, 0.6, 1, 0, 0.3, 0.6],
};
export const NOMS_TONS = Object.keys(TONS);
const PLAFONDS = { medias: 4, image: 3, supporters: 4, direction: 2.5, groupe: 2, joueur: 6 };
const CLES = Object.keys(PLAFONDS);
/** Ajustements propres au sujet : [registre, ton, clé, effet]. */
const NUANCES = [
  ['direction', 'critique', 'direction', -1.6],
  ['finances', 'critique', 'direction', -1.1],
  ['marche', 'critique', 'direction', -0.9],
  ['depart', 'critique', 'direction', -0.8],
  ['contrat', 'critique', 'direction', -0.6],
  ['avenir', 'pique', 'direction', -0.8],
  ['avenir', 'assume', 'direction', 0.5],
  ['supporters', 'critique', 'supporters', -2.4],
  ['supporters', 'ferme', 'supporters', -0.8],
  ['descente', 'merci', 'supporters', 1],
  ['groupe', 'critique', 'groupe', -0.6],
  ['cause', 'critique', 'groupe', -0.6],
  ['poste', 'prudence', 'supporters', -0.8],
  ['poste', 'ferme', 'supporters', 1.2],
  ['maintien', 'ferme', 'supporters', 0.6],
];
/** Effet d'une réponse, avant plafond. `signe` : ambiance du sujet. */
export function mesurer({ ton, registre, signe, profil }) {
  const e = Object.fromEntries(CLES.map((k, i) => [k, TONS[ton][i]]));
  for (const [r, t, k, v] of NUANCES) if (r === registre && t === ton) e[k] += v;
  if (signe < 0 && ton === 'humour') {
    e.supporters -= 1.4;
    e.direction -= 0.4;
  }
  if (signe < 0 && ton === 'ambition') e.supporters -= 0.7;
  const [bon, mauvais] = PROFILS_PRESSE[profil].effet;
  e.medias *= e.medias > 0 ? bon : mauvais;
  return e;
}
/**
 * Applique une réponse. `cumul` : effets déjà obtenus dans l'entretien, modifié ici. `joueurId` : joueur dont on parle.
 * Rend les effets réellement appliqués.
 */
export function appliquer(m, effets, cumul, joueurId = null) {
  const r = {};
  for (const k of CLES) {
    const avant = cumul[k] ?? 0,
      apres = Math.max(-PLAFONDS[k], Math.min(PLAFONDS[k], avant + effets[k]));
    r[k] = k === 'joueur' && !joueurId ? 0 : apres - avant;
    cumul[k] = Math.round((avant + r[k]) * 100) / 100;
  }
  /* un manager à l'aise devant les micros en tire un peu plus de bien et un peu moins de mal */
  const aise = ecart(m, 'medias') * 0.25;
  for (const k of ['medias', 'image', 'supporters']) changer(m, k, r[k] * (r[k] > 0 ? 1 + aise : 1 - aise));
  gagner(m, 'medias', 0.08);
  const siege = m.clubs.get(m.moi)?.siege;
  if (siege) {
    siege.confiance = Math.max(0, Math.min(100, siege.confiance + r.direction));
    if (r.direction < -0.5) siege.conflit = Math.min(20, siege.conflit - r.direction * 1.5);
  }
  if (r.groupe) for (const j of m.effectif(m.moi)) if (!j.blessure) toucher(j, r.groupe);
  const j = joueurId && m.joueurs.get(joueurId);
  if (j && j.clubId === m.moi && r.joueur) {
    changerJoueur(m, j.id, r.joueur);
    toucher(j, r.joueur * 0.8);
  }
  return r;
}
/** Un mot du manager agit un peu sur la forme, qui se joue surtout sur le terrain. */
export const toucher = (j, n) => (j.forme = Math.max(5, Math.min(95, Math.round((j.forme + n) * 10) / 10)));

/* ---------- Déclarations retenues ---------- */
const MEMOIRE = 24;
const AMBITIEUX = new Set(['objectif', 'course', 'seriePlus', 'avenir', 'suiteAmbition', 'titre', 'montee', 'tour']);
export function retenir(m, { ton, registre, sujet, v }) {
  const p = m.presse,
    noter = (x) => {
      p.memoire = p.memoire.filter((y) => !(y.quoi === x.quoi && (y.j ?? null) === (x.j ?? null)));
      p.memoire.push({ date: m.date, ...x });
      if (p.memoire.length > MEMOIRE) p.memoire.shift();
    };
  if (ton === 'ambition' && AMBITIEUX.has(registre)) noter({ quoi: 'ambition' });
  if (['jeune', 'formation'].includes(registre) && ['ambition', 'soutien'].includes(ton)) noter({ quoi: 'jeunes' });
  if (v.j && m.joueurs.get(v.j)?.clubId === m.moi) {
    if (registre === 'soutenir' && ton === 'soutien')
      noter({ quoi: 'soutien', j: v.j, panne: sujet === 'attaquantPanne' });
    if (registre === 'mecontent' && ['soutien', 'assume'].includes(ton)) {
      noter({ quoi: 'tempsDeJeu', j: v.j });
      /* dite devant les micros, la promesse se compte comme les autres */
      promettre(m, m.joueurs.get(v.j));
    }
    if (ton === 'critique' && ['soutenir', 'rouge', 'penalty', 'mecontent'].includes(registre))
      noter({ quoi: 'critique', j: v.j });
  }
  if (ton === 'pique' && ['rivalite', 'adversaire', 'derby', 'derbyApres', 'confrereArrive'].includes(registre)) {
    const coach = v.coach ?? m.clubs.get(v.adv ?? v.autre)?.coach?.id;
    if (coach && coach !== 'moi') p.rivaux[coach] = Math.min(6, (p.rivaux[coach] ?? 0) + 2);
  }
}
/** Une fois par mois : une promesse de temps de jeu oubliée se paie auprès du joueur, une seule fois. */
export function verifierPromesses(m) {
  const plaignants = new Set(mecontents(m).map((j) => j.id));
  for (const x of m.presse.memoire) {
    if (x.quoi !== 'tempsDeJeu' || x.vu || joursEntre(x.date, m.date) < 45) continue;
    x.vu = true;
    if (m.joueurs.get(x.j)?.clubId === m.moi) changerJoueur(m, x.j, plaignants.has(x.j) ? -5 : 4);
  }
}
