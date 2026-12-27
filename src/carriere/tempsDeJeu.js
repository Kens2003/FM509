/**
 * Le temps de jeu de nos joueurs, lu sur leurs huit derniers matchs possibles : ni les blessures ni les suspensions ne
 * comptent contre le manager. Un écart durable ouvre une discussion, une promesse se vérifie sur le terrain. Aucun accès
 * à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import * as J from './joueurs.js';
import { toucher } from './presse/consequences.js';
import { changer, changerJoueur, relationAvec } from './presse/relations.js';
import * as vie from './vie.js';

export const FENETRE = 8,
  MINIMUM = 4,
  /* écart, en part des minutes, à partir duquel le joueur vient en parler */
  ECART = 0.15,
  PROMESSE = { vise: 3, sur: 5 };
/** Part des minutes que chaque place dans le groupe laisse attendre : [plancher, plafond]. */
export const ATTENTES = {
  icone: [0.75, 0.9],
  pilier: [0.75, 0.9],
  titulaire: [0.6, 0.75],
  rotation: [0.3, 0.55],
  joker: [0.15, 0.35],
  profondeur: [0.05, 0.25],
  espoir: [0.1, 0.3],
  pari: [0.05, 0.2],
};
const attenteDe = (j) => ATTENTES[j.contrat?.statut] ?? ATTENTES.profondeur;
/** { matchs, part, attendu, ecart } sur la fenêtre, ou null tant qu'elle est trop courte. `ecart` négatif : il joue moins. */
export function lire(j) {
  const l = j.suivi?.matchs ?? [];
  if (l.length < MINIMUM || !j.contrat) return null;
  const part = l.reduce((s, [, min]) => s + Math.min(90, min), 0) / (90 * l.length),
    [bas, haut] = attenteDe(j);
  return {
    matchs: l.length,
    part,
    attendu: [bas, haut],
    ecart: part < bas ? part - bas : part > haut ? part - haut : 0,
  };
}
/** Avant que les suspensions ne soient purgées : qui pouvait jouer, et combien il a joué. */
export function apresMatch(m, x, joue) {
  for (const j of m.effectif(m.moi)) {
    const p = joue.get(j.id);
    if (!p && !J.disponible(j, x.comp)) continue;
    const s = (j.suivi ??= { matchs: [] });
    s.matchs = [...s.matchs, [x.date, p?.minutes ?? 0]].slice(-FENETRE);
    if (s.promesse) suivre(m, j, s, p);
  }
}
const titulaire = (p) => Boolean(p && (p.debut === 0 || (p.debut === undefined && p.minutes >= 60)));
function suivre(m, j, s, p) {
  const x = s.promesse;
  x.matchs++;
  if (titulaire(p)) x.titularisations++;
  if (x.titularisations >= x.vise) {
    s.promesse = null;
    oublierPromesse(m, j.id);
    changerJoueur(m, j.id, 5);
    toucher(j, 6);
    vie.poster(m, {
      ...{ type: 'staff', de: j.nom, lien: `joueur/${j.id}`, objet: `${j.nom} vous remercie` },
      corps: [`[[j:${j.id}]] a retrouvé sa place, comme vous l’aviez dit. Il compte vous le rendre sur le terrain.`],
    });
  } else if (x.sur - x.matchs < x.vise - x.titularisations) {
    s.promesse = null;
    s.rompue = m.date;
    oublierPromesse(m, j.id);
    changerJoueur(m, j.id, -7);
    toucher(j, -5);
    const cadre = ['icone', 'pilier'].includes(j.contrat?.statut);
    if (cadre) {
      for (const y of m.effectif(m.moi)) if (y !== j && !y.blessure) toucher(y, -1);
      changer(m, 'supporters', -1);
    }
    vie.poster(m, {
      ...{ type: 'staff', de: j.nom, lien: `joueur/${j.id}`, objet: `${j.nom} n’a pas oublié votre promesse` },
      corps: [
        `Vous aviez parlé de ${x.vise} titularisations en ${x.sur} matchs. [[j:${j.id}]] en a eu ${x.titularisations}.`,
        'Il ne se fiera plus à une parole : seules les compositions compteront.',
      ],
    });
  }
}
const oublierPromesse = (m, id) =>
  (m.presse.memoire = m.presse.memoire.filter((x) => !(x.quoi === 'tempsDeJeu' && x.j === id)));
/** Une promesse précise : trois titularisations sur les cinq prochains matchs possibles. */
export function promettre(m, j) {
  const s = (j.suivi ??= { matchs: [] });
  s.promesse = { date: m.date, matchs: 0, titularisations: 0, ...PROMESSE };
}
const cause = (m, j) => {
  const devant = m.effectif(m.moi).filter((x) => x !== j && x.poste === j.poste && J.disponible(x) && x.moy >= j.moy);
  return devant.length ? devant.sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1))[0] : null;
};
/** Chaque lundi : deux conversations au plus, les plus fondées d'abord, jamais deux fois la même en trois mois. */
export function semaine(m) {
  if (!m.moi) return;
  const l = [];
  for (const j of m.effectif(m.moi)) {
    const x = lire(j);
    if (!x || x.ecart > -ECART || j.suivi.promesse || j.liste || j.blessure) continue;
    if (j.suivi.parle && joursEntre(j.suivi.parle, m.date) < (j.suivi.muet ? 150 : 90)) continue;
    /* un joueur patient attend que sa série de matchs soit complète */
    if ((j.perso?.ambition ?? 55) < 60 && x.matchs < FENETRE) continue;
    l.push([x.ecart - relationAvec(m, j.id) * -0.004, j, x]);
  }
  for (const [, j, x] of l.sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1)).slice(0, 2)) {
    j.suivi.parle = m.date;
    const rival = cause(m, j),
      pct = (v) => `${Math.round(v * 100)} %`,
      jeune = J.ageDe(j, m.date) <= 22;
    vie.poster(m, {
      ...{ type: 'staff', de: j.nom, lien: `joueur/${j.id}`, objet: `${j.nom} veut parler de son temps de jeu` },
      corps: [
        `[[j:${j.id}]] a joué ${pct(x.part)} des minutes de ses ${x.matchs} derniers matchs possibles. Sa place dans le groupe en laisse attendre au moins ${pct(x.attendu[0])}.`,
        rival
          ? `À son poste, [[j:${rival.id}]] lui passe devant.`
          : 'À son poste, personne ne lui barre vraiment la route.',
        ...(j.suivi.rompue ? ['Une première promesse n’a pas été tenue : il restera méfiant.'] : []),
      ],
      decision: {
        ...{ suite: { type: 'temps', joueurId: j.id }, bloquante: false, reponse: null },
        echeance: ajouterJours(m.date, 21),
        options: [
          {
            ...{ id: 'promettre', nom: 'Lui promettre du temps de jeu' },
            confirmer: `Il attendra ${PROMESSE.vise} titularisations sur ses ${PROMESSE.sur} prochains matchs possibles.`,
          },
          { id: 'expliquer', nom: 'Lui expliquer la concurrence', confirmer: 'Il garde sa place actuelle.' },
          jeune
            ? {
                id: 'preter',
                nom: 'Lui chercher un prêt',
                confirmer: 'Il est ouvert à un prêt : les clubs le sauront.',
              }
            : { id: 'partir', nom: 'Le laisser partir', confirmer: 'Il est placé sur la liste des transferts.' },
        ],
      },
    });
  }
}
export function repondre(m, { joueurId }, choix) {
  const j = m.joueurs.get(joueurId);
  if (j?.clubId !== m.moi) return;
  if (choix === 'promettre') {
    promettre(m, j);
    changerJoueur(m, joueurId, j.suivi.rompue ? 1 : 3);
  } else if (choix === 'expliquer') {
    /* face à un meilleur que lui, l'explication s'entend ; sinon elle sonne creux */
    changerJoueur(m, joueurId, cause(m, j) ? -0.5 : -3);
  } else if (choix === 'preter') {
    j.motifListe = 'pret';
    changerJoueur(m, joueurId, 1);
  } else if (choix === 'partir') {
    j.liste = true;
    changerJoueur(m, joueurId, 0.5);
  }
}
/** Sans réponse, le silence en est une : le joueur la prend pour un non. */
export const silence = (m, { joueurId }) => {
  const j = m.joueurs.get(joueurId);
  if (j?.clubId !== m.moi) return;
  changerJoueur(m, joueurId, -2.5);
  if (j.suivi) j.suivi.muet = true;
};
