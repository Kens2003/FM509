/** Réponses aux messages qui appartiennent à un système : chacun traite les siennes. Aucun accès à la page. */
import * as direction from './direction.js';
import * as formation from './formation.js';
import * as etudes from './manager/etudes.js';
import * as mandats from './mandats.js';
import * as tempsDeJeu from './tempsDeJeu.js';

const SYSTEMES = {
  monter: formation.repondre,
  ecarte: formation.repondre,
  temps: tempsDeJeu.repondre,
  mandat: mandats.repondre,
  moyens: direction.repondre,
  etude: etudes.repondre,
};
export const repondre = (m, suite, choix) => SYSTEMES[suite.type]?.(m, suite, choix);
/** Un message resté sans réponse à son échéance se ferme, et son silence a parfois un prix. */
export function jour(m) {
  for (const x of m.messages) {
    const d = x.decision;
    if (!d?.suite || d.reponse || !d.echeance || d.echeance >= m.date) continue;
    d.reponse = 'expire';
    if (d.suite.type === 'temps') tempsDeJeu.silence(m, d.suite);
  }
}
