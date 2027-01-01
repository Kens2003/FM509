/**
 * Ce que nos recruteurs savent d'un joueur d'un autre club. Sans observation, son intérêt est inconnu, ce qui n'est pas
 * un refus. Chaque match observé resserre l'estimation du prix ; les notes cachées ne sortent jamais d'ici. Aucun accès
 * à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { joursEntre } from '../donnees/services/calculAge.js';
import { plafondAutorise } from './budgets.js';
import { disponible } from './finances.js';
import { ageDe } from './joueurs.js';
import { ecart } from './manager/personne.js';
import { effet } from './personnel.js';
import { avisDuJoueur, besoins, prixDemande, salaireAttendu, statutPour } from './marche.js';

export const SUIVIS_MAX = 15;
/** Matchs observés nécessaires pour passer au niveau suivant, et marge d'erreur du prix à chaque niveau. */
const PALIERS = [1, 3, 6],
  MARGES = [0.45, 0.3, 0.16, 0.06];
export const NIVEAUX = ['Aucune observation', 'Premier avis', 'Bien suivi', 'Dossier complet'];

export function refusSuivi(m, id) {
  const j = m.joueurs.get(id);
  if (!m.moi) return 'Vous n’avez pas de club.';
  if (!j || j.retraite) return 'Ce joueur n’est plus disponible.';
  if (j.clubId === m.moi) return 'Ce joueur est déjà dans votre club.';
  if (j.fictif) return 'Ce club n’est pas couvert par nos recruteurs.';
  return !m.suivis[id] && Object.keys(m.suivis).length >= SUIVIS_MAX
    ? `Nos recruteurs suivent déjà ${SUIVIS_MAX} joueurs. Retirez-en un.`
    : null;
}
/** Commence ou arrête le suivi d'un joueur. */
export function suivre(m, id) {
  const non = refusSuivi(m, id);
  if (non) throw new Error(non);
  if (m.suivis[id]) delete m.suivis[id];
  else m.suivis[id] = m.date;
}
/** { suivi, vus, niveau } : matchs de son club joués depuis le début du suivi, et matchs joués contre nous. */
export function renseignement(m, j) {
  const debut = m.suivis[j.id] ?? null;
  let vus = 0;
  if (j.clubId && (debut || m.adversaires().has(j.clubId)))
    for (const x of m.saison.matchs) {
      if (!x.score || (x.dom !== j.clubId && x.ext !== j.clubId)) continue;
      if ((debut && x.date >= debut) || x.dom === m.moi || x.ext === m.moi) vus++;
    }
  /* un match de son club ne prouve rien s'il est resté sur le banc ou à l'infirmerie : compte sa présence réelle */
  if (vus && j.matchsEquipe) vus = Math.round(vus * Math.min(1, (j.minutes ?? 0) / (90 * j.matchsEquipe)));
  /* un joueur libre ou à vendre fait connaître sa position */
  if (!vus && (!j.clubId || j.liste)) vus = 1;
  /* de meilleurs recruteurs complètent un dossier en moins de matchs */
  const vitesse = 1 + (effet(m, 'recrutement') + effet(m, 'recruteur')) * 1.5 + ecart(m, 'recrutement') * 0.3;
  return { suivi: Boolean(debut), vus, niveau: PALIERS.filter((n) => (n === 1 ? vus : vus * vitesse) >= n).length };
}
/** Estimation du prix demandé, [bas, haut] en centimes. Les intervalles s'emboîtent quand le suivi avance. */
export function fourchette(m, j) {
  if (!j.clubId) return [0, 0];
  const prix = prixDemande(m, j),
    marge = MARGES[renseignement(m, j).niveau],
    biais = 0.35 + generateur(m.graine, j.id, 'recruteur')() * 0.3;
  return [arrondirMontant(prix * (1 - marge * biais * 2 * 0.7)), arrondirMontant(prix * (1 + marge * (1 - biais) * 2))];
}
/** { etat: 'inconnu' | 'interesse' | 'hesite' | 'refuse', motif }. */
export function interetConnu(m, j) {
  if (!m.moi || !renseignement(m, j).niveau) return { etat: 'inconnu', motif: 'Aucune observation : à suivre.' };
  const a = avisDuJoueur(m, j, m.moi, { statut: statutPour(m, j, m.moi), salaire: salaireAttendu(m, j, m.moi) });
  return {
    oui: { etat: 'interesse', motif: 'Il est ouvert à une discussion.' },
    contre: { etat: 'hesite', motif: a.motif },
    non: { etat: 'refuse', motif: a.motif },
  }[a.reponse];
}

/* ---------- Le rapport des recruteurs ---------- */
const borner = (v) => Math.max(0, Math.min(100, v));
/** Ce qui compte pour nous : besoin, rôle, argent, envie du joueur, marge d'avenir, suivi déjà fait. */
const METIER = {
  ...{ GK: 'gardien', CB: 'défenseur central', LB: 'latéral gauche', RB: 'latéral droit', DM: 'milieu défensif' },
  ...{ LWB: 'piston gauche', RWB: 'piston droit', CM: 'milieu', AM: 'milieu offensif', LM: 'milieu gauche' },
  ...{ RM: 'milieu droit', LW: 'ailier gauche', RW: 'ailier droit', ST: 'avant-centre', SS: 'second attaquant' },
};
const POIDS = { besoin: 30, role: 20, finance: 20, interet: 15, avenir: 10, suivi: 5 };
/** Joueurs conseillés, le plus utile d'abord : { joueurId, raison, besoin }. Ni note ni avenir chiffré n'en sortent. */
export function rapport(m, exclus = new Set()) {
  const c = m.clubs.get(m.moi),
    budget = disponible(c.fin),
    marge = plafondAutorise(m, m.moi) - m.masse(m.moi),
    r = [];
  for (const b of besoins(m, m.moi).slice(0, 5)) {
    const l = m
      .parPoste(b.base)
      .filter((j) => j.clubId !== m.moi && !j.fictif && !j.pret && !j.intransferable && !exclus.has(j.id))
      .filter((j) => j.moy >= c.niveau - 7 && j.moy <= c.niveau + 5 && !r.some((x) => x.joueurId === j.id))
      .map((j) => [
        j.moy + (ageDe(j, m.date) <= 22 ? 3 : 0) + generateur(m.graine, j.id, m.date.slice(0, 7), 'rapport')() * 3,
        j,
      ])
      .sort((x, y) => y[0] - x[0])
      .slice(0, 12);
    for (const [, j] of l) {
      const prix = j.clubId ? prixDemande(m, j) : 0,
        salaire = salaireAttendu(m, j, m.moi);
      /* un nom hors de portée ne rend service à personne */
      if (prix > budget * 1.15 || salaire > marge) continue;
      const avis = avisDuJoueur(m, j, m.moi, { statut: statutPour(m, j, m.moi), salaire }).reponse;
      if (avis === 'non') continue;
      const d = {
          besoin: borner(b.score * 1.5),
          role: borner(55 + (j.moy - b.moy) * 9),
          finance: borner(100 - (75 * prix) / Math.max(1, budget)),
          interet: avis === 'oui' ? 90 : 60,
          avenir: borner(30 + (26 - ageDe(j, m.date)) * 7),
          suivi: m.suivis[j.id] ? 100 : 20,
        },
        note = Object.entries(POIDS).reduce((s, [k, w]) => s + (d[k] * w) / 100, 0),
        fort = !j.clubId
          ? 'libre de tout contrat'
          : j.liste
            ? 'son club l’a placé sur la liste des transferts'
            : j.contrat && joursEntre(m.date, j.contrat.fin) < 200
              ? 'son contrat se termine bientôt'
              : d.role > 75
                ? 'il serait titulaire chez nous'
                : d.avenir > 60
                  ? 'jeune, il peut grandir avec nous'
                  : 'son prix entre dans nos moyens';
      r.push({ joueurId: j.id, note, besoin: b.poste, raison: `${METIER[j.poste] ?? 'joueur'}, ${fort}` });
    }
  }
  r.sort((x, y) => y.note - x.note || (x.joueurId < y.joueurId ? -1 : 1));
  /* deux joueurs au plus pour un même besoin */
  const compte = {};
  return r.filter((x) => (compte[x.besoin] = (compte[x.besoin] ?? 0) + 1) <= 2).map(({ note, ...x }) => (void note, x));
}
