/**
 * Parler à un joueur : féliciter, critiquer, évoquer son temps de jeu. L'effet dépend de la vérité du moment (ses notes,
 * ses minutes) et reste petit. Un échange tous les douze jours par joueur. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { statut } from './joueurs.js';
import { ecart, gagner, portee } from './manager/personne.js';
import { lire, promettre } from './tempsDeJeu.js';
import { toucher } from './presse/consequences.js';
import { notesRecentes } from './presse/faits.js';
import { changerJoueur } from './presse/relations.js';

const DELAI = 12;
export const SUJETS = {
  feliciter: 'Le féliciter',
  critiquer: 'Lui dire ce qui ne va pas',
  promettre: 'Lui promettre plus de temps de jeu',
  expliquer: 'Lui expliquer la concurrence',
};
export function refusEchange(m, id) {
  const j = m.joueurs.get(id);
  if (!m.moi || j?.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
  const d = m.presse.causeries?.[id],
    reste = d ? DELAI - joursEntre(d, m.date) : 0;
  return reste > 0 ? `Vous lui avez parlé récemment. Attendez ${reste} jour${reste > 1 ? 's' : ''}.` : null;
}
/** Part des minutes reçues face à celle promise au contrat : négatif quand il joue moins que prévu. */
export const ecartTemps = (j) => {
  const x = lire(j);
  if (x) return x.ecart;
  return j.matchsEquipe >= 4 && j.contrat ? j.minutes / (90 * j.matchsEquipe) - statut(j.contrat.statut).part : 0;
};
/** Rend la réaction du joueur, en une phrase. */
export function parler(m, id, sujet) {
  const non = refusEchange(m, id) ?? (SUJETS[sujet] ? null : 'Ce sujet n’existe pas.');
  if (non) throw new Error(non);
  const j = m.joueurs.get(id),
    l = notesRecentes(m, id, 4),
    note = l.length ? l.reduce((s, x) => s + x, 0) / l.length : null,
    [lien, forme, texte] = reagir(sujet, note, ecartTemps(j));
  /* la langue, l'intégration et la communication portent les mots ; le calme adoucit un désaccord */
  changerJoueur(m, id, lien > 0 ? lien * portee(m) : lien * (1 - ecart(m, 'conflits') * 0.4));
  gagner(m, 'communication', 0.12);
  if (lien < 0) gagner(m, 'conflits', 0.15);
  if (forme) toucher(j, forme);
  if (sujet === 'promettre') {
    m.presse.memoire = m.presse.memoire.filter((x) => !(x.quoi === 'tempsDeJeu' && x.j === id));
    m.presse.memoire.push({ date: m.date, quoi: 'tempsDeJeu', j: id });
    promettre(m, j);
  }
  /* seules les conversations récentes comptent */
  m.presse.causeries = Object.fromEntries(
    Object.entries({ ...m.presse.causeries, [id]: m.date }).filter(([, d]) => joursEntre(d, m.date) < DELAI),
  );
  return texte;
}
function reagir(sujet, note, ecart) {
  if (sujet === 'feliciter') {
    if (note === null) return [0.5, 0, 'Il vous remercie, un peu surpris : il n’a pas joué récemment.'];
    if (note >= 7) return [3, 3, 'Ces mots lui font plaisir. Il veut continuer ainsi.'];
    return note >= 6.4
      ? [1.5, 1, 'Il apprécie et promet de faire encore mieux.']
      : [-0.5, 0, 'Il ne comprend pas ces compliments : il se sait en difficulté.'];
  }
  if (sujet === 'critiquer') {
    if (note === null) return [-1.5, 0, 'Il répond qu’il ne peut pas progresser sans jouer.'];
    return note < 6.4
      ? [-0.5, 3, 'Il reconnaît ses erreurs et veut réagir dès le prochain match.']
      : [-4, -2, 'Il trouve la critique injuste au vu de ses derniers matchs.'];
  }
  if (sujet === 'promettre')
    return ecart < -0.15
      ? [3.5, 2, 'Il vous fait confiance et attend la suite. Il n’oubliera pas cette promesse.']
      : [1, 0, 'Il est satisfait de son temps de jeu, mais il retient votre promesse.'];
  return ecart < -0.28
    ? [-1.5, 0, 'Il écoute, sans cacher sa déception.']
    : [0.5, 1, 'Il comprend votre choix et veut gagner sa place.'];
}
